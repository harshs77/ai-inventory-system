from fastapi import APIRouter, HTTPException
from datetime import datetime, timezone
from bson import ObjectId

from database import get_db
from models.buyer import BuyerCreate

router = APIRouter()


def serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    if doc.get("created_at") and not isinstance(doc["created_at"], str):
        doc["created_at"] = doc["created_at"].isoformat()
    return doc


# ── GET all buyers ────────────────────────────────────────────────────────────
@router.get("/")
async def get_buyers():
    db = get_db()
    buyers = await db.buyers.find().sort("distance", 1).to_list(500)
    return [serialize(b) for b in buyers]


# ── GET buyers by category ────────────────────────────────────────────────────
@router.get("/by-category/{category}")
async def get_buyers_by_category(category: str):
    db = get_db()
    buyers = await db.buyers.find(
        {"categories": {"$in": [category]}}
    ).sort("distance", 1).to_list(100)
    return [serialize(b) for b in buyers]


# ── POST create buyer ─────────────────────────────────────────────────────────
@router.post("/", status_code=201)
async def create_buyer(data: BuyerCreate):
    db  = get_db()
    doc = data.model_dump()
    doc["created_at"] = datetime.now(timezone.utc)

    result = await db.buyers.insert_one(doc)
    new    = await db.buyers.find_one({"_id": result.inserted_id})
    return serialize(new)


# ── PUT update buyer ──────────────────────────────────────────────────────────
@router.put("/{buyer_id}")
async def update_buyer(buyer_id: str, data: BuyerCreate):
    db = get_db()
    result = await db.buyers.update_one(
        {"_id": ObjectId(buyer_id)},
        {"$set": data.model_dump()}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Buyer not found")
    updated = await db.buyers.find_one({"_id": ObjectId(buyer_id)})
    return serialize(updated)


# ── DELETE buyer ──────────────────────────────────────────────────────────────
@router.delete("/{buyer_id}")
async def delete_buyer(buyer_id: str):
    db = get_db()
    result = await db.buyers.delete_one({"_id": ObjectId(buyer_id)})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Buyer not found")
    return {"message": "Buyer deleted"}
