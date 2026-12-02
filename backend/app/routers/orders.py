from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.auth.security import authorize, get_current_user
from app.core.database import get_db
from app.schemas.order import OrderOut
from app.services.order_service import advance_order, cancel_order, list_orders

router = APIRouter(prefix="/orders", tags=["orders"])
staff = authorize(["gerente", "vendedor"])


@router.get("", response_model=list[OrderOut])
def orders(
    current_user: dict = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return list_orders(db, current_user)


@router.post("/{order_id}/advance", response_model=OrderOut)
def advance(
    order_id: int,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return advance_order(db, current_user["id"], order_id)


@router.post("/{order_id}/cancel", response_model=OrderOut)
def cancel(
    order_id: int,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return cancel_order(db, current_user["id"], order_id)