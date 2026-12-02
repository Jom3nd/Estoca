from decimal import Decimal

from sqlalchemy import case, func
from sqlalchemy.orm import Session

from app.models.order import Order
from app.models.product import Product
from app.models.proposal import Proposal


def summary(db: Session, owner_id: int) -> dict:
    product_count, total_units, stock_value, low_stock_count = (
        db.query(
            func.count(Product.id),
            func.coalesce(func.sum(Product.stock), 0),
            func.coalesce(func.sum(Product.stock * Product.price), Decimal("0")),
            func.coalesce(func.sum(case((Product.stock <= Product.min_stock, 1), else_=0)), 0),
        )
        .filter(Product.user_id == owner_id, Product.is_active.is_(True))
        .one()
    )
    open_proposals = (
        db.query(func.count(Proposal.id))
        .filter(
            Proposal.seller_id == owner_id,
            Proposal.status.in_(("rascunho", "enviada", "aprovada")),
        )
        .scalar()
    )
    active_orders = (
        db.query(func.count(Order.id))
        .filter(Order.seller_id == owner_id, Order.status.in_(("separacao", "enviado")))
        .scalar()
    )
    return {
        "product_count": product_count,
        "total_stock_units": total_units,
        "stock_value": stock_value,
        "low_stock_count": low_stock_count,
        "open_proposal_count": open_proposals,
        "active_order_count": active_orders,
    }