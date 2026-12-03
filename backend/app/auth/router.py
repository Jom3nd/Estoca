"""Authentication endpoints."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import func
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import RefreshToken
from app.auth.security import (
    _token_digest,
    authorize,
    create_access_token,
    get_current_user,
    hash_password,
    issue_refresh_token,
    rotate_refresh_token,
    verify_password,
)
from app.core.config import settings
from app.core.database import get_db
from app.models.user import User
from app.schemas.auth.register import (
    CreateUserRequest,
    LoginRequest,
    LoginResponse,
    RefreshTokenRequest,
    RefreshTokenResponse,
    RegisterRequest,
    RegisterResponse,
    UpdateUserRequest,
    UserInfo,
)

router = APIRouter(prefix="/auth", tags=["authentication"])
refresh_bearer = HTTPBearer(auto_error=False)


def _token_response(db: Session, user: User) -> dict:
    refresh_token = issue_refresh_token(db, user.id)
    access_token = create_access_token(user)
    db.commit()
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": settings.access_token_expire_minutes * 60,
        "user": user.to_dict(),
    }


@router.post("/register", response_model=RegisterResponse, status_code=status.HTTP_201_CREATED)
def register(request: RegisterRequest, db: Session = Depends(get_db)):
    if request.role != "cliente":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Contas de equipe devem ser provisionadas por um administrador.",
        )
    user = User(
        email=str(request.email).lower(),
        full_name=request.full_name.strip(),
        hashed_password=hash_password(request.password),
        role="cliente",
    )
    db.add(user)
    try:
        db.flush()
        response = _token_response(db, user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="E-mail já cadastrado.")
    return response


@router.get("/users", response_model=list[UserInfo])
def list_users(
    db: Session = Depends(get_db),
    _: dict = Depends(authorize(["admin"])),
):
    users = db.query(User).order_by(User.created_at.desc(), User.id.desc()).all()
    return [user.to_dict() for user in users]


@router.post("/users", response_model=UserInfo, status_code=status.HTTP_201_CREATED)
def create_user(
    request: CreateUserRequest,
    db: Session = Depends(get_db),
    _: dict = Depends(authorize(["admin"])),
):
    user = User(
        email=str(request.email).lower(),
        full_name=request.full_name.strip(),
        hashed_password=hash_password(request.password),
        role=request.role,
        is_superuser=request.role in {"admin", "gerente"},
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="E-mail já cadastrado.")
    return user.to_dict()


@router.patch("/users/{user_id}", response_model=UserInfo)
def update_user(
    user_id: int,
    request: UpdateUserRequest,
    db: Session = Depends(get_db),
    current_user: dict = Depends(authorize(["admin"])),
):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado.")
    if user.id == current_user["id"] and request.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Você não pode remover seu próprio acesso de administrador.",
        )
    if user.role == "admin" and request.role != "admin":
        active_admins = db.query(User).filter(User.role == "admin", User.is_active.is_(True)).count()
        if active_admins <= 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="O último administrador ativo não pode perder esse perfil.",
            )

    user.email = str(request.email).lower()
    user.full_name = request.full_name.strip()
    user.role = request.role
    user.is_superuser = request.role in {"admin", "gerente"}
    if request.password:
        user.hashed_password = hash_password(request.password)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="E-mail já cadastrado.")
    return user.to_dict()


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: dict = Depends(authorize(["admin"])),
):
    user = db.query(User).filter(User.id == user_id).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuário não encontrado.")
    if user.id == current_user["id"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Você não pode excluir sua própria conta de administrador.",
        )
    if user.role == "admin":
        active_admins = db.query(User).filter(User.role == "admin", User.is_active.is_(True)).count()
        if active_admins <= 1:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="O último administrador ativo não pode ser excluído.",
            )

    db.delete(user)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Este usuário possui registros vinculados e não pode ser excluído.",
        )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/login", response_model=LoginResponse)
def login(request: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == str(request.email).lower()).first()
    if user is None or not verify_password(request.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="E-mail ou senha inválidos.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    if not user.is_active:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Conta desativada.")
    return _token_response(db, user)


@router.post("/refresh", response_model=RefreshTokenResponse)
def refresh(
    request: RefreshTokenRequest | None = None,
    credentials: HTTPAuthorizationCredentials | None = Depends(refresh_bearer),
    db: Session = Depends(get_db),
):
    token = request.refresh_token if request else None
    token = token or (credentials.credentials if credentials else None)
    if not token:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token obrigatório.")

    stored = (
        db.query(RefreshToken)
        .filter(RefreshToken.token_hash == _token_digest(token))
        .with_for_update()
        .first()
    )
    if (
        stored is None
        or stored.revoked
        or stored.expires_at <= datetime.now(timezone.utc)
    ):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token inválido ou expirado.")
    user = db.query(User).filter(User.id == stored.user_id, User.is_active.is_(True)).first()
    if user is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Usuário inativo ou inexistente.")

    refresh_token = rotate_refresh_token(db, token, user.id)
    if refresh_token is None:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token inválido ou expirado.")
    access_token = create_access_token(user)
    db.commit()
    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "expires_in": settings.access_token_expire_minutes * 60,
        "user": user.to_dict(),
    }


@router.post("/logout")
def logout(
    request: RefreshTokenRequest | None = None,
    credentials: HTTPAuthorizationCredentials | None = Depends(refresh_bearer),
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    token = request.refresh_token if request else None
    token = token or (credentials.credentials if credentials else None)
    if token:
        stored = (
            db.query(RefreshToken)
            .filter(
                RefreshToken.user_id == current_user["id"],
                RefreshToken.token_hash == _token_digest(token),
                RefreshToken.revoked.is_(False),
            )
            .first()
        )
        if stored:
            stored.revoked = True
            db.commit()
    return {"detail": "Logout realizado com sucesso."}


@router.get("/me", response_model=UserInfo)
def me(current_user: dict = Depends(get_current_user)):
    return current_user
