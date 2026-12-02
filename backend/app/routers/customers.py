from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.auth.security import authorize
from app.core.database import get_db
from app.schemas.customer import CustomerAccountLink, CustomerCreate, CustomerOut, CustomerUpdate
from app.services.customer_service import (
    create_customer,
    delete_customer,
    link_customer_account,
    list_customers,
    update_customer,
)

router = APIRouter(prefix="/customers", tags=["customers"])
staff = authorize(["gerente", "vendedor"])
manager = authorize(["gerente"])


@router.get("", response_model=list[CustomerOut])
def customers(
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return list_customers(db, current_user["id"])


@router.post("", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def add_customer(
    data: CustomerCreate,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return create_customer(db, current_user["id"], data)


@router.patch("/{customer_id}", response_model=CustomerOut)
def edit_customer(
    customer_id: int,
    data: CustomerUpdate,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return update_customer(db, current_user["id"], customer_id, data)


@router.post("/{customer_id}/account-link", response_model=CustomerOut)
def link_account(
    customer_id: int,
    data: CustomerAccountLink,
    current_user: dict = Depends(manager),
    db: Session = Depends(get_db),
):
    return link_customer_account(db, current_user["id"], customer_id, str(data.email))


@router.delete("/{customer_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_customer(
    customer_id: int,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    delete_customer(db, current_user["id"], customer_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)