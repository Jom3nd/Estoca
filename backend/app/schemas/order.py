from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict


OrderStatus = Literal["separacao", "enviado", "entregue", "cancelado"]


class OrderItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: int
    qty: int
    unit_price: Decimal


class OrderHistoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    status: OrderStatus
    created_at: datetime


class OrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    proposal_id: int
    customer_id: int
    seller_id: int
    items: list[OrderItemOut]
    status: OrderStatus
    created_at: datetime
    history: list[OrderHistoryOut]