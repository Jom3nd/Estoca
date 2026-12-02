from sqlalchemy.orm import Session

from app.core.exceptions import DomainError
from app.models.customer import Customer
from app.models.proposal import Proposal
from app.models.user import User
from app.schemas.customer import CustomerCreate, CustomerUpdate


def list_customers(db: Session, owner_id: int) -> list[Customer]:
    return (
        db.query(Customer)
        .filter(Customer.user_id == owner_id, Customer.is_active.is_(True))
        .order_by(Customer.company, Customer.name)
        .all()
    )


def get_customer(db: Session, owner_id: int, customer_id: int, lock: bool = False) -> Customer:
    query = db.query(Customer).filter(
        Customer.id == customer_id,
        Customer.user_id == owner_id,
        Customer.is_active.is_(True),
    )
    if lock:
        query = query.with_for_update()
    customer = query.first()
    if customer is None:
        raise DomainError(404, "Cliente não encontrado.")
    return customer


def create_customer(db: Session, owner_id: int, data: CustomerCreate) -> Customer:
    email = str(data.email).lower()
    customer = Customer(
        user_id=owner_id,
        name=data.name.strip(),
        company=data.company.strip(),
        email=email,
        phone=data.phone.strip() if data.phone else None,
        city=data.city.strip() if data.city else None,
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return customer


def update_customer(
    db: Session,
    owner_id: int,
    customer_id: int,
    data: CustomerUpdate,
) -> Customer:
    customer = get_customer(db, owner_id, customer_id, lock=True)
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    if "email" in changes:
        changes["email"] = str(changes["email"]).lower()
        if customer.account and customer.account.email.lower() != changes["email"]:
            customer.account_user_id = None
    for field, value in changes.items():
        if field != "email":
            setattr(customer, field, value.strip() if isinstance(value, str) else value)
    if "email" in changes:
        customer.email = changes["email"]
    db.commit()
    db.refresh(customer)
    return customer


def link_customer_account(
    db: Session,
    owner_id: int,
    customer_id: int,
    email: str,
) -> Customer:
    customer = get_customer(db, owner_id, customer_id, lock=True)
    account = (
        db.query(User)
        .filter(
            User.email == email.lower(),
            User.role == "cliente",
            User.is_active.is_(True),
        )
        .first()
    )
    if account is None or account.email.lower() != customer.email.lower():
        raise DomainError(404, "Conta de cliente compatível não encontrada.")
    customer.account_user_id = account.id
    db.commit()
    db.refresh(customer)
    return customer


def delete_customer(db: Session, owner_id: int, customer_id: int) -> None:
    customer = get_customer(db, owner_id, customer_id, lock=True)
    has_proposals = db.query(Proposal.id).filter(Proposal.customer_id == customer_id).first()
    if has_proposals:
        customer.is_active = False
    else:
        db.delete(customer)
    db.commit()
