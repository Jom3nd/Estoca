from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.auth.security import authorize
from app.core.database import get_db
from app.schemas.movement import MovementCreate, MovementOut
from app.schemas.notice import NoticeOut
from app.schemas.product import ProductOut
from app.services.product_service import list_products
from app.services.stock_service import create_movement, list_movements, minimum_stock_notices

router = APIRouter(prefix="/stock", tags=["stock"])
staff = authorize(["gerente", "vendedor"])


@router.get("", response_model=list[ProductOut])
def stock(
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return list_products(db, current_user["id"])


@router.get("/movements", response_model=list[MovementOut])
def movements(
    product_id: int | None = Query(default=None, gt=0),
    limit: int = Query(default=100, ge=1, le=500),
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return list_movements(db, current_user["id"], product_id)[:limit]


@router.post("/movements", response_model=MovementOut, status_code=status.HTTP_201_CREATED)
def move_stock(
    data: MovementCreate,
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return create_movement(db, current_user["id"], data)


@router.get("/minimum-alerts", response_model=list[NoticeOut])
def minimum_alerts(
    current_user: dict = Depends(staff),
    db: Session = Depends(get_db),
):
    return minimum_stock_notices(db, current_user["id"])