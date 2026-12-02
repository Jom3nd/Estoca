from pydantic import BaseModel

from app.schemas.movement import MovementOut
from app.schemas.product import ProductOut


class StockSummary(BaseModel):
    products: list[ProductOut]
    movements: list[MovementOut]