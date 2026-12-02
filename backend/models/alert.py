from pydantic import BaseModel
from typing import Optional, Literal
from datetime import datetime


AlertType = Literal["critical", "warning", "expiry", "info"]


class AlertCreate(BaseModel):
    type:       AlertType
    title:      str
    message:    str
    product_id: Optional[str] = None
    product:    Optional[str] = None   # product name for display


class AlertResponse(BaseModel):
    id:         str
    type:       AlertType
    title:      str
    message:    str
    product_id: Optional[str] = None
    product:    Optional[str] = None
    dismissed:  bool
    created_at: datetime