from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.core.database import Base


class Customer(Base):
    __tablename__ = "customers"

    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    company = Column(String(200), nullable=False)
    email = Column(String(320), nullable=False)
    phone = Column(String(40))
    city = Column(String(120))
    user_id = Column(Integer, ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    account_user_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"))
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    owner = relationship("User", foreign_keys=[user_id])
    account = relationship("User", foreign_keys=[account_user_id])

    __table_args__ = (
        Index("ix_customers_user_id", "user_id"),
        Index("ix_customers_account_user_id", "account_user_id"),
        Index("ix_customers_email", "email"),
    )
