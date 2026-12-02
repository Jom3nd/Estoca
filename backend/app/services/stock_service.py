from sqlalchemy.orm import Session

from app.core.exceptions import DomainError
from app.models.movement import Movement
from app.models.notice import Notice
from app.models.product import Product
from app.schemas.movement import MovementCreate
from app.services.notice_service import add_notice
from app.services.product_service import get_product


def apply_movement(
    db: Session,
    actor_id: int,
    product: Product,
    movement_type: str,
    qty: int,
    note: str,
) -> Movement:
    old_stock = product.stock
    new_stock = old_stock + qty if movement_type == "entrada" else old_stock - qty
    if new_stock < 0:
        raise DomainError(409, f"Estoque insuficiente: disponível {old_stock}, necessário {qty}.")

    product.stock = new_stock
    movement = Movement(
        product_id=product.id,
        user_id=actor_id,
        type=movement_type,
        qty=qty,
        note=note,
    )
    db.add(movement)
    db.flush()

    if new_stock > product.min_stock:
        product.below_min_alerted = False
    elif old_stock > product.min_stock and not product.below_min_alerted:
        add_notice(
            db,
            owner_id=product.user_id,
            text=f"{product.name} atingiu estoque mínimo ({new_stock} de {product.min_stock} {product.unit}).",
            tone="warn",
            roles=["gerente", "vendedor"],
            event_key=f"stock-min:{product.id}:{movement.id}",
        )
        product.below_min_alerted = True
    return movement


def create_movement(db: Session, owner_id: int, data: MovementCreate) -> Movement:
    product = get_product(db, owner_id, data.product_id, lock=True)
    note = (data.note or "").strip()
    if not note:
        note = "Entrada manual" if data.type == "entrada" else "Saída manual"
    movement = apply_movement(db, owner_id, product, data.type, data.qty, note)
    db.commit()
    db.refresh(movement)
    return movement


def list_movements(db: Session, owner_id: int, product_id: int | None = None) -> list[Movement]:
    query = db.query(Movement).join(Product).filter(Product.user_id == owner_id)
    if product_id is not None:
        query = query.filter(Movement.product_id == product_id)
    return query.order_by(Movement.created_at.desc(), Movement.id.desc()).all()


def minimum_stock_notices(db: Session, owner_id: int) -> list[Notice]:
    return (
        db.query(Notice)
        .filter(Notice.owner_id == owner_id, Notice.event_key.like("stock-min:%"))
        .order_by(Notice.created_at.desc(), Notice.id.desc())
        .all()
    )