from uuid import uuid4

from sqlalchemy.orm import Session

from app.core.exceptions import DomainError
from app.models.customer import Customer
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.product import Product
from app.models.proposal import Proposal, ProposalItem
from app.services.notice_service import add_notice
from app.services.product_service import get_product
from app.services.stock_service import apply_movement


def _proposal(db: Session, proposal_id: int, owner_id: int, lock: bool = False) -> Proposal:
    query = db.query(Proposal).filter(
        Proposal.id == proposal_id,
        Proposal.seller_id == owner_id,
    )
    if lock:
        query = query.with_for_update()
    proposal = query.first()
    if proposal is None:
        raise DomainError(404, "Proposta não encontrada.")
    return proposal


def _items_for_proposal(db: Session, owner_id: int, items: list) -> list[ProposalItem]:
    product_ids = [item.product_id for item in items]
    if len(set(product_ids)) != len(product_ids):
        raise DomainError(422, "Cada produto deve aparecer uma única vez na proposta.")
    products = (
        db.query(Product)
        .filter(
            Product.user_id == owner_id,
            Product.is_active.is_(True),
            Product.id.in_(product_ids),
        )
        .order_by(Product.id)
        .with_for_update()
        .all()
    )
    by_id = {product.id: product for product in products}
    if len(by_id) != len(product_ids):
        raise DomainError(404, "Um ou mais produtos não foram encontrados.")
    return [
        ProposalItem(
            product_id=item.product_id,
            qty=item.qty,
            unit_price=by_id[item.product_id].price,
        )
        for item in items
    ]


def list_proposals(db: Session, current_user: dict) -> list[Proposal]:
    query = db.query(Proposal)
    if current_user["role"] == "cliente":
        query = query.join(Customer).filter(Customer.account_user_id == current_user["id"])
    else:
        query = query.filter(Proposal.seller_id == current_user["id"])
    return query.order_by(Proposal.created_at.desc(), Proposal.id.desc()).all()


def create_proposal(db: Session, owner_id: int, data) -> Proposal:
    customer = (
        db.query(Customer)
        .filter(
            Customer.id == data.customer_id,
            Customer.user_id == owner_id,
            Customer.is_active.is_(True),
        )
        .with_for_update()
        .first()
    )
    if customer is None:
        raise DomainError(404, "Cliente não encontrado.")
    proposal = Proposal(
        code=f"tmp-{uuid4().hex[:20]}",
        customer_id=customer.id,
        seller_id=owner_id,
        status="enviada" if data.send else "rascunho",
        discount=data.discount,
        note=data.note.strip() if data.note else None,
        items=_items_for_proposal(db, owner_id, data.items),
    )
    db.add(proposal)
    db.flush()
    proposal.code = f"PRP-{proposal.id:06d}"
    if data.send:
        add_notice(
            db,
            owner_id=owner_id,
            customer_id=customer.id,
            text=f"Nova proposta {proposal.code} enviada para você.",
            tone="info",
            roles=["cliente"],
            event_key=f"proposal-sent:{proposal.id}",
        )
    db.commit()
    db.refresh(proposal)
    return proposal


def update_proposal(db: Session, owner_id: int, proposal_id: int, data) -> Proposal:
    proposal = _proposal(db, proposal_id, owner_id, lock=True)
    if proposal.status != "rascunho":
        raise DomainError(409, "Itens e condições só podem ser editados em rascunhos.")
    changes = data.model_dump(exclude_unset=True)
    if "items" in changes:
        proposal.items = _items_for_proposal(db, owner_id, data.items)
    if "discount" in changes:
        proposal.discount = data.discount
    if "note" in changes:
        proposal.note = data.note.strip() if data.note else None
    db.commit()
    db.refresh(proposal)
    return proposal


def send_proposal(db: Session, owner_id: int, proposal_id: int) -> Proposal:
    proposal = _proposal(db, proposal_id, owner_id, lock=True)
    if proposal.status != "rascunho":
        raise DomainError(409, "Só propostas em rascunho podem ser enviadas.")
    proposal.status = "enviada"
    add_notice(
        db,
        owner_id=owner_id,
        customer_id=proposal.customer_id,
        text=f"Nova proposta {proposal.code} enviada para você.",
        tone="info",
        roles=["cliente"],
        event_key=f"proposal-sent:{proposal.id}",
    )
    db.commit()
    db.refresh(proposal)
    return proposal


def decide_proposal(db: Session, proposal_id: int, customer_user_id: int, approve: bool) -> Proposal:
    proposal = db.query(Proposal).filter(Proposal.id == proposal_id).with_for_update().first()
    if proposal is None:
        raise DomainError(404, "Proposta não encontrada.")
    customer = db.query(Customer).filter(Customer.id == proposal.customer_id).first()
    if customer is None or customer.account_user_id != customer_user_id:
        raise DomainError(404, "Proposta não encontrada.")
    if proposal.status != "enviada":
        raise DomainError(409, "Esta proposta não está aguardando resposta.")
    proposal.status = "aprovada" if approve else "recusada"
    add_notice(
        db,
        owner_id=proposal.seller_id,
        text=f"O cliente {customer.company} {'aprovou' if approve else 'recusou'} a proposta {proposal.code}.",
        tone="ok" if approve else "warn",
        roles=["gerente", "vendedor"],
        event_key=f"proposal-decision:{proposal.id}",
    )
    db.commit()
    db.refresh(proposal)
    return proposal


def convert_proposal(db: Session, owner_id: int, proposal_id: int) -> Order:
    proposal = _proposal(db, proposal_id, owner_id, lock=True)
    if proposal.status != "aprovada":
        raise DomainError(409, "Somente propostas aprovadas podem ser convertidas.")
    products = []
    for item in sorted(proposal.items, key=lambda proposal_item: proposal_item.product_id):
        products.append((item, get_product(db, owner_id, item.product_id, lock=True)))
    for item, product in products:
        if product.stock < item.qty:
            raise DomainError(
                409,
                f"Estoque insuficiente de {product.name}: disponível {product.stock} {product.unit}, necessário {item.qty}.",
            )

    order = Order(
        code=f"tmp-{uuid4().hex[:20]}",
        proposal_id=proposal.id,
        customer_id=proposal.customer_id,
        seller_id=owner_id,
        status="separacao",
        items=[
            OrderItem(product_id=item.product_id, qty=item.qty, unit_price=item.unit_price)
            for item in proposal.items
        ],
    )
    db.add(order)
    db.flush()
    order.code = f"PED-{order.id:06d}"
    db.add(OrderStatusHistory(order_id=order.id, status="separacao", changed_by=owner_id))
    for item, product in products:
        apply_movement(db, owner_id, product, "saida", item.qty, f"Pedido {order.code}")
    proposal.status = "convertida"
    add_notice(
        db,
        owner_id=owner_id,
        customer_id=proposal.customer_id,
        text=f"Seu pedido {order.code} foi criado e está em separação.",
        tone="ok",
        roles=["cliente"],
        event_key=f"order-created:{order.id}",
    )
    db.commit()
    db.refresh(order)
    return order
