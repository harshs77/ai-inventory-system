from pydantic import BaseModel, Field
from typing import Optional
from datetime import date, datetime


class ProductCreate(BaseModel):
    product_name:  str
    category:      str
    quantity:      float
    unit:          str
    cost_price:    float
    selling_price: float
    expiry_date:   Optional[date] = None
    reorder_level: float = 10
    sku:           Optional[str] = None

    model_config = {"json_schema_extra": {"example": {
        "product_name":  "Milk",
        "category":      "Dairy",
        "quantity":      170,
        "unit":          "liters",
        "cost_price":    40,
        "selling_price": 55,
        "expiry_date":   "2026-02-25",
        "reorder_level": 50
    }}}


class ProductUpdate(BaseModel):
    product_name:  Optional[str]   = None
    category:      Optional[str]   = None
    quantity:      Optional[float] = None
    unit:          Optional[str]   = None
    cost_price:    Optional[float] = None
    selling_price: Optional[float] = None
    expiry_date:   Optional[date]  = None
    reorder_level: Optional[float] = None


class ProductResponse(BaseModel):
    id:            str
    sku:           str
    product_name:  str
    category:      str
    quantity:      float
    unit:          str
    cost_price:    float
    selling_price: float
    expiry_date:   Optional[date]  = None
    reorder_level: float
    created_at:    datetime


# ── Restock — full details per batch ─────────────────────────────────────────
class RestockRequest(BaseModel):
    quantity:      float           = Field(..., gt=0,  description="Units to add")
    expiry_date:   Optional[str]   = Field(None,       description="Expiry date YYYY-MM-DD string")
    cost_price:    Optional[float] = Field(None, ge=0, description="Cost price for this batch")
    selling_price: Optional[float] = Field(None, ge=0, description="Selling price for this batch")


class SellRequest(BaseModel):
    quantity: float = Field(..., gt=0, description="Units to sell")