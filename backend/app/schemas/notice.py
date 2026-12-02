from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class NoticeOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    text: str
    tone: Literal["info", "warn", "ok"]
    roles: list[str]
    customer_id: int | None
    created_at: datetime
    read: bool