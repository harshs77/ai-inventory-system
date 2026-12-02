from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class BuyerCreate(BaseModel):
    name:       str
    type:       str                  # General Store / Kirana / Supermarket
    phone:      str
    distance:   float                # km from your store
    address:    Optional[str] = None
    categories: List[str] = []       # preferred product categories
    whatsapp:   bool = True

    model_config = {"json_schema_extra": {"example": {
        "name":       "Raja General Store",
        "type":       "General Store",
        "phone":      "9876543210",
        "distance":   1.2,
        "address":    "12, MG Road, Hyderabad",
        "categories": ["Dairy", "Bakery"],
        "whatsapp":   True
    }}}


class BuyerResponse(BaseModel):
    id:         str
    name:       str
    type:       str
    phone:      str
    distance:   float
    address:    Optional[str] = None
    categories: List[str]
    whatsapp:   bool
    created_at: datetime
