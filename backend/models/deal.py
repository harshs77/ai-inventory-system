from pydantic import BaseModel
from typing import Optional, List, Literal
from datetime import datetime

DealStatus = Literal["sent", "accepted", "rejected", "expired"]


class DealCreate(BaseModel):
    product_id:     str
    product_name:   str
    original_price: float
    deal_price:     float
    discount_pct:   float
    quantity:       float
    unit:           str
    buyer_ids:      List[str]
    expiry_date:    str
    message:        Optional[str] = None


class DealResponse(BaseModel):
    id:             str
    product_id:     str
    product_name:   str
    original_price: float
    deal_price:     float
    discount_pct:   float
    quantity:       float
    unit:           str
    buyer_ids:      List[str]
    expiry_date:    str
    message:        Optional[str] = None
    status:         DealStatus
    created_at:     datetime
