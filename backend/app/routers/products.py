from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.orm import Session

from app.auth.security import authorize
from app.core.database import get_db
from app.schemas.product import ProductCreate, ProductOut, ProductUpdate
from app.services.product_service import (
    create_product,
    delete_product,
    list_products,
    update_product,
)

router = APIRouter(prefix="/products", tags=["products"])
staff = authorize(["gerente", "vendedor"])


@router.get("", response_model=list[ProductOut])
def products(
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return list_products(db, current_user["id"])


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def add_product(
    data: ProductCreate,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return create_product(db, current_user["id"], data)


@router.patch("/{product_id}", response_model=ProductOut)
def edit_product(
    product_id: int,
    data: ProductUpdate,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return update_product(db, current_user["id"], product_id, data)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def remove_product(
    product_id: int,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    delete_product(db, current_user["id"], product_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)