from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.sql import func

from app.core.database import Base


class Movement(Base):
    __tablename__ = "movements"

    id = Column(Integer, primary_key=True)
    product_id = Column(Integer, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    type = Column(String(10), nullable=False)
    qty = Column(Integer, nullable=False)
    note = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    __table_args__ = (
        CheckConstraint("type IN ('entrada', 'saida')", name="ck_movements_type"),
        CheckConstraint("qty > 0", name="ck_movements_qty_positive"),
        Index("ix_movements_product_created", "product_id", "created_at"),
        Index("ix_movements_user_id", "user_id"),
    )
