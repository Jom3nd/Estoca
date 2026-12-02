from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, Numeric, String, Text
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Proposal(Base):
    __tablename__ = "proposals"

    id = Column(Integer, primary_key=True)
    code = Column(String(24), nullable=False, unique=True)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="RESTRICT"), nullable=False)
    seller_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    status = Column(String(20), nullable=False, default="rascunho")
    discount = Column(Numeric(5, 2), nullable=False, default=0)
    note = Column(Text)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    customer = relationship("Customer")
    seller = relationship("User")
    items = relationship("ProposalItem", cascade="all, delete-orphan", order_by="ProposalItem.id")

    __table_args__ = (
        CheckConstraint("discount >= 0 AND discount <= 30", name="ck_proposals_discount_range"),
        CheckConstraint(
            "status IN ('rascunho', 'enviada', 'aprovada', 'recusada', 'convertida')",
            name="ck_proposals_status",
        ),
        Index("ix_proposals_seller_status", "seller_id", "status"),
        Index("ix_proposals_customer_id", "customer_id"),
    )


class ProposalItem(Base):
    __tablename__ = "proposal_items"

    id = Column(Integer, primary_key=True)
    proposal_id = Column(Integer, ForeignKey("proposals.id", ondelete="CASCADE"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    qty = Column(Integer, nullable=False)
    unit_price = Column(Numeric(12, 2), nullable=False)

    product = relationship("Product")

    __table_args__ = (
        CheckConstraint("qty > 0", name="ck_proposal_items_qty_positive"),
        CheckConstraint("unit_price >= 0", name="ck_proposal_items_price_nonnegative"),
        Index("ix_proposal_items_product_id", "product_id"),
    )
