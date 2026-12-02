from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from app.core.exceptions import DomainError
from app.models.order import Order, OrderItem
from app.models.product import Product
from app.models.proposal import Proposal, ProposalItem
from app.schemas.product import ProductCreate, ProductUpdate


def list_products(db: Session, owner_id: int) -> list[Product]:
    return (
        db.query(Product)
        .filter(Product.user_id == owner_id, Product.is_active.is_(True))
        .order_by(Product.name, Product.id)
        .all()
    )


def get_product(db: Session, owner_id: int, product_id: int, lock: bool = False) -> Product:
    query = db.query(Product).filter(
        Product.id == product_id,
        Product.user_id == owner_id,
        Product.is_active.is_(True),
    )
    if lock:
        query = query.with_for_update()
    product = query.first()
    if product is None:
        raise DomainError(404, "Produto não encontrado.")
    return product


def create_product(db: Session, owner_id: int, data: ProductCreate) -> Product:
    product = Product(
        sku=data.sku.strip().upper(),
        name=data.name.strip(),
        category=data.category.strip(),
        unit=data.unit.strip(),
        price=data.price,
        stock=0,
        min_stock=data.min_stock,
        user_id=owner_id,
    )
    db.add(product)
    try:
        db.flush()
        if data.stock:
            from app.models.movement import Movement

            product.stock = data.stock
            db.add(
                Movement(
                    product_id=product.id,
                    user_id=owner_id,
                    type="entrada",
                    qty=data.stock,
                    note="Saldo inicial",
                )
            )
        db.commit()
    except IntegrityError:
        db.rollback()
        raise DomainError(409, "Já existe um produto com este SKU.")
    db.refresh(product)
    return product


def update_product(db: Session, owner_id: int, product_id: int, data: ProductUpdate) -> Product:
    product = get_product(db, owner_id, product_id, lock=True)
    changes = data.model_dump(exclude_unset=True, exclude_none=True)
    if "sku" in changes:
        changes["sku"] = changes["sku"].strip().upper()
    for field, value in changes.items():
        setattr(product, field, value.strip() if isinstance(value, str) else value)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise DomainError(409, "Já existe um produto com este SKU.")
    db.refresh(product)
    return product


def delete_product(db: Session, owner_id: int, product_id: int) -> None:
    product = get_product(db, owner_id, product_id, lock=True)
    active_proposal = (
        db.query(ProposalItem)
        .join(Proposal)
        .filter(
            ProposalItem.product_id == product_id,
            Proposal.seller_id == owner_id,
            Proposal.status.in_(("rascunho", "enviada", "aprovada")),
        )
        .first()
    )
    active_order = (
        db.query(OrderItem)
        .join(Order)
        .filter(
            OrderItem.product_id == product_id,
            Order.seller_id == owner_id,
            Order.status.in_(("separacao", "enviado")),
        )
        .first()
    )
    if active_proposal or active_order:
        raise DomainError(409, "Produto em proposta ou pedido ativo não pode ser excluído.")
    product.is_active = False
    db.commit()