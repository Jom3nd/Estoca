from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class ProposalItemInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_id: int = Field(gt=0)
    qty: int = Field(gt=0)


class ProposalCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    customer_id: int = Field(gt=0)
    items: list[ProposalItemInput] = Field(min_length=1)
    discount: Decimal = Field(default=Decimal("0"), ge=0, le=30, decimal_places=2)
    note: str | None = Field(default=None, max_length=2000)
    send: bool = False


class ProposalUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    items: list[ProposalItemInput] | None = Field(default=None, min_length=1)
    discount: Decimal | None = Field(default=None, ge=0, le=30, decimal_places=2)
    note: str | None = Field(default=None, max_length=2000)

    @field_validator("items", "discount")
    @classmethod
    def reject_null_updates(cls, value):
        if value is None:
            raise ValueError("O campo não pode ser nulo.")
        return value


class ProposalItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    product_id: int
    qty: int
    unit_price: Decimal


class ProposalOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    customer_id: int
    seller_id: int
    items: list[ProposalItemOut]
    discount: Decimal
    status: Literal["rascunho", "enviada", "aprovada", "recusada", "convertida"]
    created_at: datetime
    note: str | None