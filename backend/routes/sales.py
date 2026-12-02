from fastapi import APIRouter
from database import get_db

router = APIRouter()


# ── GET monthly sales summary (for Dashboard charts) ─────────────────────────
@router.get("/monthly")
async def monthly_sales():
    db = get_db()
    pipeline = [
        {"$match": {"type": "sale"}},
        {"$group": {
            "_id": {
                "year":  {"$year":  "$recorded_at"},
                "month": {"$month": "$recorded_at"}
            },
            "revenue": {"$sum": "$revenue"},
            "cost":    {"$sum": "$cost"},
            "profit":  {"$sum": "$profit"},
            "units":   {"$sum": "$quantity"}
        }},
        {"$sort": {"_id.year": 1, "_id.month": 1}},
        {"$limit": 12}
    ]
    results = await db.sales.aggregate(pipeline).to_list(12)

    months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    return [
        {
            "month":   months[r["_id"]["month"] - 1],
            "year":    r["_id"]["year"],
            "revenue": round(r["revenue"], 2),
            "cost":    round(r["cost"],    2),
            "profit":  round(r["profit"],  2),
            "units":   round(r["units"],   2)
        }
        for r in results
    ]


# ── GET category-wise revenue breakdown ──────────────────────────────────────
@router.get("/by-category")
async def sales_by_category():
    db = get_db()
    pipeline = [
        {"$match": {"type": "sale"}},
        {"$group": {
            "_id":     "$category",
            "revenue": {"$sum": "$revenue"},
            "units":   {"$sum": "$quantity"}
        }},
        {"$sort": {"revenue": -1}}
    ]
    results = await db.sales.aggregate(pipeline).to_list(20)
    total = sum(r["revenue"] for r in results) or 1
    return [
        {
            "name":    r["_id"] or "Uncategorized",
            "revenue": round(r["revenue"], 2),
            "units":   round(r["units"],   2),
            "value":   round((r["revenue"] / total) * 100, 1)
        }
        for r in results
    ]


# ── GET overall totals ────────────────────────────────────────────────────────
@router.get("/totals")
async def sales_totals():
    db = get_db()
    pipeline = [
        {"$match": {"type": "sale"}},
        {"$group": {
            "_id":     None,
            "revenue": {"$sum": "$revenue"},
            "cost":    {"$sum": "$cost"},
            "profit":  {"$sum": "$profit"},
            "units":   {"$sum": "$quantity"}
        }}
    ]
    result = await db.sales.aggregate(pipeline).to_list(1)
    if not result:
        return {"revenue": 0, "cost": 0, "profit": 0, "units": 0}
    r = result[0]
    return {
        "revenue": round(r["revenue"], 2),
        "cost":    round(r["cost"],    2),
        "profit":  round(r["profit"],  2),
        "units":   round(r["units"],   2)
    }