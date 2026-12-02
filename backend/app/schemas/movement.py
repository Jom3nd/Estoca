from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class MovementCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    product_id: int = Field(gt=0)
    type: Literal["entrada", "saida"]
    qty: int = Field(gt=0)
    note: str | None = Field(default=None, max_length=500)


class MovementOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    product_id: int
    user_id: int
    type: Literal["entrada", "saida"]
    qty: int
    note: str
    created_at: datetime