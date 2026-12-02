from sqlalchemy import Boolean, Column, DateTime, ForeignKey, Index, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.sql import func

from app.core.database import Base


class Notice(Base):
    __tablename__ = "notices"

    id = Column(Integer, primary_key=True)
    owner_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    customer_id = Column(Integer, ForeignKey("customers.id", ondelete="CASCADE"))
    event_key = Column(String(160), unique=True)
    text = Column(Text, nullable=False)
    tone = Column(String(10), nullable=False)
    roles = Column(JSONB, nullable=False, default=list)
    read = Column(Boolean, nullable=False, default=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())

    __table_args__ = (
        Index("ix_notices_owner_created", "owner_id", "created_at"),
        Index("ix_notices_customer_created", "customer_id", "created_at"),
    )
