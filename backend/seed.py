"""Provision an initial administrator or staff account from environment variables."""

import os

from sqlalchemy import func

from app.auth.security import hash_password
from app.core.database import Base, SessionLocal, engine
from app.models import Customer, Movement, Notice, Order, OrderItem, OrderStatusHistory, Product, Proposal, ProposalItem, User


def main() -> None:

    email = os.getenv("ESTOCA_BOOTSTRAP_ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ESTOCA_BOOTSTRAP_ADMIN_PASSWORD", "")
    full_name = os.getenv("ESTOCA_BOOTSTRAP_ADMIN_NAME", "").strip()
    role = os.getenv("ESTOCA_BOOTSTRAP_ROLE", "gerente").strip()
    if not email or len(password) < 12 or not full_name:
        raise SystemExit(
            "Defina ESTOCA_BOOTSTRAP_ADMIN_EMAIL, ESTOCA_BOOTSTRAP_ADMIN_PASSWORD "
            "(mínimo 12 caracteres) e ESTOCA_BOOTSTRAP_ADMIN_NAME."
        )
    if role not in {"admin", "gerente", "vendedor"}:
        raise SystemExit("ESTOCA_BOOTSTRAP_ROLE deve ser admin, gerente ou vendedor.")

    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        existing = db.query(User).filter(func.lower(User.email) == email).first()
        if existing:
            raise SystemExit("Já existe uma conta com esse e-mail; nenhum dado foi alterado.")
        db.add(
            User(
                email=email,
                full_name=full_name,
                hashed_password=hash_password(password),
                role=role,
                is_superuser=role in {"admin", "gerente"},
            )
        )
        db.commit()
    print("Conta de equipe criada.")


if __name__ == "__main__":
    main()