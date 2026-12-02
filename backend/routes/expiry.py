from fastapi import APIRouter, HTTPException
from datetime import datetime, timezone
from bson import ObjectId

from database import get_db
from models.deal import DealCreate
from ml.expiry_optimizer import get_expiry_recommendations

router = APIRouter()


def serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    for f in ["created_at", "expiry_date"]:
        if doc.get(f) and not isinstance(doc[f], str):
            doc[f] = doc[f].isoformat()
    return doc


# ── GET at-risk products (expiring within N days) ─────────────────────────────
@router.get("/at-risk")
async def get_at_risk(days: int = 10):
    db = get_db()
    now = datetime.now(timezone.utc)

    products = await db.products.find({"quantity": {"$gt": 0}}).to_list(1000)
    at_risk = []

    for p in products:
        expiry = p.get("expiry_date")
        if not expiry:
            continue
        if isinstance(expiry, str):
            expiry = datetime.fromisoformat(expiry)
        # Make expiry timezone-aware if naive
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)

        days_left = (expiry - now).days
        if 0 <= days_left <= days:
            p["days_left"] = days_left
            at_risk.append(serialize(p))

    at_risk.sort(key=lambda x: x["days_left"])
    return at_risk


# ── GET ML recommendations for expiring products ──────────────────────────────
@router.get("/recommendations")
async def get_recommendations(days: int = 10):
    db = get_db()
    now = datetime.now(timezone.utc)

    products = await db.products.find({"quantity": {"$gt": 0}}).to_list(1000)
    results = []

    for p in products:
        expiry = p.get("expiry_date")
        if not expiry:
            continue
        if isinstance(expiry, str):
            expiry = datetime.fromisoformat(expiry)
        if expiry.tzinfo is None:
            expiry = expiry.replace(tzinfo=timezone.utc)

        days_left = (expiry - now).days
        if 0 <= days_left <= days:
            # Get avg daily sales for this product from sales collection
            pipeline = [
                {"$match": {"product_id": str(p["_id"]), "type": "sale"}},
                {"$group": {"_id": None, "total_qty": {"$sum": "$quantity"}, "count": {"$sum": 1}}}
            ]
            sales_data = await db.sales.aggregate(pipeline).to_list(1)
            avg_daily = 0
            if sales_data:
                total = sales_data[0]["total_qty"]
                # Spread over last 30 days as estimate
                avg_daily = round(total / 30, 2)

            rec = get_expiry_recommendations(
                product=dict(p),
                days_left=days_left,
                avg_daily_sales=avg_daily
            )
            rec["product_id"]   = str(p["_id"])
            rec["product_name"] = p["product_name"]
            rec["category"]     = p.get("category", "")
            rec["quantity"]     = p["quantity"]
            rec["unit"]         = p.get("unit", "units")
            rec["cost_price"]   = p["cost_price"]
            rec["selling_price"]= p["selling_price"]
            rec["expiry_date"]  = expiry.date().isoformat()
            rec["days_left"]    = days_left
            results.append(rec)

    results.sort(key=lambda x: x["days_left"])
    return results


# ── POST create and send a deal ───────────────────────────────────────────────
@router.post("/deals", status_code=201)
async def create_deal(data: DealCreate):
    db = get_db()

    doc = data.model_dump()
    doc["status"]     = "sent"
    doc["created_at"] = datetime.now(timezone.utc)

    result = await db.deals.insert_one(doc)
    new    = await db.deals.find_one({"_id": result.inserted_id})
    return serialize(new)


# ── GET all deals ─────────────────────────────────────────────────────────────
@router.get("/deals")
async def get_deals():
    db     = get_db()
    deals  = await db.deals.find().sort("created_at", -1).to_list(200)
    return [serialize(d) for d in deals]


# ── PATCH update deal status ──────────────────────────────────────────────────
@router.patch("/deals/{deal_id}/status")
async def update_deal_status(deal_id: str, status: str):
    db = get_db()
    if status not in ["sent", "accepted", "rejected", "expired"]:
        raise HTTPException(status_code=400, detail="Invalid status")
    await db.deals.update_one(
        {"_id": ObjectId(deal_id)},
        {"$set": {"status": status}}
    )
    return {"message": f"Deal status updated to {status}"}
