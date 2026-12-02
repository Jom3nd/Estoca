"""Password hashing, JWT verification, and refresh-token persistence."""

import hashlib
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError, jwt
from sqlalchemy.orm import Session

from app.auth.models import RefreshToken
from app.core.config import settings
from app.core.database import get_db
from app.models.user import User

try:
    from argon2 import PasswordHasher
    from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError
except ImportError as exc:
    raise RuntimeError("Instale argon2-cffi para habilitar a autenticação.") from exc


password_hasher = PasswordHasher(time_cost=2, memory_cost=65536, parallelism=2)
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(plain_text: str) -> str:
    return password_hasher.hash(plain_text)


def verify_password(plain_text: str, hashed: str) -> bool:
    try:
        return password_hasher.verify(hashed, plain_text)
    except (VerifyMismatchError, InvalidHashError, VerificationError):
        return False


def create_access_token(user: User) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user.id),
        "role": user.role,
        "typ": "access",
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.secret_key.get_secret_value(), algorithm=settings.algorithm)


def decode_access_token(token: str) -> dict | None:
    try:
        payload = jwt.decode(
            token,
            settings.secret_key.get_secret_value(),
            algorithms=[settings.algorithm],
        )
    except JWTError:
        return None
    if payload.get("typ") != "access" or not payload.get("sub"):
        return None
    return payload


def _token_digest(token: str) -> str:
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


def issue_refresh_token(db: Session, user_id: int) -> str:
    token = secrets.token_urlsafe(48)
    expires_at = datetime.now(timezone.utc) + timedelta(days=settings.refresh_token_expire_days)
    db.add(
        RefreshToken(
            user_id=user_id,
            token_hash=_token_digest(token),
            expires_at=expires_at,
        )
    )
    return token


def rotate_refresh_token(db: Session, token: str, user_id: int) -> str | None:
    stored = (
        db.query(RefreshToken)
        .filter(RefreshToken.token_hash == _token_digest(token))
        .with_for_update()
        .first()
    )
    if (
        stored is None
        or stored.user_id != user_id
        or stored.revoked
        or stored.expires_at <= datetime.now(timezone.utc)
    ):
        return None
    stored.revoked = True
    return issue_refresh_token(db, user_id)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> dict:
    payload = decode_access_token(credentials.credentials) if credentials else None
    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Não autenticado.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Token inválido.")
    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário inativo ou inexistente.")
    return user.to_dict()


def authorize(allowed_roles: list[str]):
    def dependency(current_user: dict = Depends(get_current_user)) -> dict:
        if current_user["role"] not in allowed_roles:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Acesso não permitido.")
        return current_user

    return dependency
