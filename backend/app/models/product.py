from sqlalchemy import Boolean, CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, Numeric, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True)
    sku = Column(String(80), nullable=False)
    name = Column(String(200), nullable=False)
    category = Column(String(100), nullable=False, default="Geral")
    unit = Column(String(30), nullable=False, default="un")
    price = Column(Numeric(12, 2), nullable=False)
    stock = Column(Integer, nullable=False, default=0)
    min_stock = Column(Integer, nullable=False, default=0)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    is_active = Column(Boolean, nullable=False, default=True)
    below_min_alerted = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    owner = relationship("User")

    __table_args__ = (
        CheckConstraint("stock >= 0", name="ck_products_stock_nonnegative"),
        CheckConstraint("min_stock >= 0", name="ck_products_min_stock_nonnegative"),
        CheckConstraint("price >= 0", name="ck_products_price_nonnegative"),
        Index("uq_products_user_sku", "user_id", "sku", unique=True),
        Index("ix_products_user_id", "user_id"),
        Index("ix_products_name", "name"),
    )
