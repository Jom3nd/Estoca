from sqlalchemy.orm import Session

from app.core.exceptions import DomainError
from app.models.customer import Customer
from app.models.order import Order, OrderStatusHistory
from app.models.product import Product
from app.models.proposal import Proposal
from app.services.notice_service import add_notice
from app.services.stock_service import apply_movement


NEXT_STATUS = {"separacao": "enviado", "enviado": "entregue"}


def list_orders(db: Session, current_user: dict) -> list[Order]:
    query = db.query(Order)
    if current_user["role"] == "cliente":
        query = query.join(Customer).filter(Customer.account_user_id == current_user["id"])
    else:
        query = query.filter(Order.seller_id == current_user["id"])
    return query.order_by(Order.created_at.desc(), Order.id.desc()).all()


def _order(db: Session, order_id: int, owner_id: int, lock: bool = False) -> Order:
    query = db.query(Order).filter(Order.id == order_id, Order.seller_id == owner_id)
    if lock:
        query = query.with_for_update()
    order = query.first()
    if order is None:
        raise DomainError(404, "Pedido não encontrado.")
    return order


def advance_order(db: Session, owner_id: int, order_id: int) -> Order:
    order = _order(db, order_id, owner_id, lock=True)
    next_status = NEXT_STATUS.get(order.status)
    if next_status is None:
        raise DomainError(409, "Este pedido não pode avançar.")
    order.status = next_status
    db.add(OrderStatusHistory(order_id=order.id, status=next_status, changed_by=owner_id))
    text = (
        f"Seu pedido {order.code} saiu para entrega."
        if next_status == "enviado"
        else f"Seu pedido {order.code} foi entregue. Obrigado pela confiança!"
    )
    add_notice(
        db,
        owner_id=owner_id,
        customer_id=order.customer_id,
        text=text,
        tone="ok",
        roles=["cliente"],
        event_key=f"order-status:{order.id}:{next_status}",
    )
    db.commit()
    db.refresh(order)
    return order


def cancel_order(db: Session, owner_id: int, order_id: int) -> Order:
    order = _order(db, order_id, owner_id, lock=True)
    if order.status != "separacao":
        raise DomainError(409, "Só pedidos em separação podem ser cancelados.")
    items = sorted(order.items, key=lambda order_item: order_item.product_id)
    products = []
    for item in items:
        product = (
            db.query(Product)
            .filter(Product.id == item.product_id, Product.user_id == owner_id)
            .with_for_update()
            .first()
        )
        if product is None:
            raise DomainError(409, "Não foi possível restaurar o estoque do pedido.")
        products.append((item, product))
    for item, product in products:
        apply_movement(db, owner_id, product, "entrada", item.qty, f"Cancelamento {order.code}")
    order.status = "cancelado"
    db.add(OrderStatusHistory(order_id=order.id, status="cancelado", changed_by=owner_id))
    proposal = db.query(Proposal).filter(Proposal.id == order.proposal_id).with_for_update().first()
    if proposal is not None:
        proposal.status = "aprovada"
    add_notice(
        db,
        owner_id=owner_id,
        customer_id=order.customer_id,
        text=f"Seu pedido {order.code} foi cancelado.",
        tone="warn",
        roles=["cliente"],
        event_key=f"order-status:{order.id}:cancelado",
    )
    db.commit()
    db.refresh(order)
    return order