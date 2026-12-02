from decimal import Decimal

from pydantic import BaseModel


class ReportSummary(BaseModel):
    product_count: int
    total_stock_units: int
    stock_value: Decimal
    low_stock_count: int
    open_proposal_count: int
    active_order_count: int