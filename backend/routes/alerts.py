from fastapi import APIRouter
from collections import defaultdict
from datetime import datetime, timezone
from bson import ObjectId

from database import get_db

router = APIRouter()


def serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    if doc.get("created_at") and not isinstance(doc["created_at"], str):
        doc["created_at"] = doc["created_at"].isoformat()
    return doc


async def generate_alerts_from_inventory(db) -> list:
    """
    Generate alerts live from current inventory data.
    No reliance on stored alerts — always fresh and accurate.
    """
    now     = datetime.now(timezone.utc)
    alerts  = []
    products = await db.products.find().to_list(1000)

    for p in products:
        pid  = str(p["_id"])
        name = p["product_name"]
        qty  = p.get("quantity", 0)
        reorder = p.get("reorder_level", 0)
        expiry  = p.get("expiry_date")

        # ── Out of Stock ──────────────────────────────────────────────────────
        if qty == 0:
            alerts.append({
                "id":         f"oos_{pid}",
                "type":       "critical",
                "title":      "Out of Stock",
                "message":    f"{name} has 0 units remaining. Restock immediately!",
                "product":    name,
                "product_id": pid,
                "dismissed":  False,
                "created_at": now.isoformat(),
            })

        # ── Low Stock ─────────────────────────────────────────────────────────
        elif qty <= reorder and reorder > 0:
            alerts.append({
                "id":         f"low_{pid}",
                "type":       "warning",
                "title":      "Low Stock",
                "message":    f"{name} is below reorder level ({qty} / min {reorder} {p.get('unit','units')}). Consider restocking.",
                "product":    name,
                "product_id": pid,
                "dismissed":  False,
                "created_at": now.isoformat(),
            })

        # ── Expiry Alerts ─────────────────────────────────────────────────────
        if expiry and qty > 0:
            if isinstance(expiry, str):
                try:
                    expiry = datetime.fromisoformat(expiry)
                except Exception:
                    expiry = None

            if expiry:
                if expiry.tzinfo is None:
                    expiry = expiry.replace(tzinfo=timezone.utc)
                days_left = (expiry - now).days

                if days_left < 0:
                    alerts.append({
                        "id":         f"exp_{pid}",
                        "type":       "critical",
                        "title":      "Product Expired!",
                        "message":    f"{name} expired {abs(days_left)} day(s) ago! Remove from stock immediately.",
                        "product":    name,
                        "product_id": pid,
                        "dismissed":  False,
                        "created_at": now.isoformat(),
                    })
                elif days_left <= 2:
                    alerts.append({
                        "id":         f"exp_{pid}",
                        "type":       "critical",
                        "title":      "Expiring Tomorrow!",
                        "message":    f"{name} expires in {days_left} day(s) ({expiry.strftime('%d %b')}). Create a deal now!",
                        "product":    name,
                        "product_id": pid,
                        "dismissed":  False,
                        "created_at": now.isoformat(),
                    })
                elif days_left <= 5:
                    alerts.append({
                        "id":         f"exp_{pid}",
                        "type":       "expiry",
                        "title":      "Expiring Soon",
                        "message":    f"{name} expires in {days_left} day(s) ({expiry.strftime('%d %b')}). Consider discounting.",
                        "product":    name,
                        "product_id": pid,
                        "dismissed":  False,
                        "created_at": now.isoformat(),
                    })
                elif days_left <= 10:
                    alerts.append({
                        "id":         f"exp_{pid}",
                        "type":       "expiry",
                        "title":      "Expiry Warning",
                        "message":    f"{name} expires in {days_left} day(s) ({expiry.strftime('%d %b')}). Monitor closely.",
                        "product":    name,
                        "product_id": pid,
                        "dismissed":  False,
                        "created_at": now.isoformat(),
                    })

    # ── ML Insights ──────────────────────────────────────────────────────────
    # Find products with high sales velocity vs low stock
    sales = await db.sales.find({"type":"sale"}).sort("recorded_at",-1).to_list(200)
    
    # Count recent sales per product
    sales_count = defaultdict(int)
    for s in sales:
        pid = s.get("product_id")
        if pid:  # skip old records without product_id
            sales_count[pid] += s.get("quantity", 0)

    for p in products:
        pid  = str(p["_id"])
        qty  = p.get("quantity", 0)
        sold = sales_count.get(pid, 0)
        name = p["product_name"]

        # High velocity + low stock warning
        if sold > 0 and qty > 0 and qty < sold * 0.3:
            alerts.append({
                "id":         f"ml_vel_{pid}",
                "type":       "info",
                "title":      "🤖 ML: High Demand Detected",
                "message":    f"{name} has sold {sold:.0f} units recently but only {qty} remain. Restock soon to avoid stockout.",
                "product":    name,
                "product_id": pid,
                "dismissed":  False,
                "created_at": now.isoformat(),
            })

        # Slow moving stock warning
        reorder = p.get("reorder_level", 0)
        if qty > reorder * 5 and sold == 0:
            alerts.append({
                "id":         f"ml_slow_{pid}",
                "type":       "info",
                "title":      "🤖 ML: Slow Moving Stock",
                "message":    f"{name} has {qty} units with no recent sales. Consider discounting to move stock.",
                "product":    name,
                "product_id": pid,
                "dismissed":  False,
                "created_at": now.isoformat(),
            })

    # Sort: critical first, then expiry, then warning, then info
    order = {"critical": 0, "expiry": 1, "warning": 2, "info": 3}
    alerts.sort(key=lambda a: order.get(a["type"], 9))
    return alerts


# ── GET all alerts — live from inventory ──────────────────────────────────────
@router.get("/")
async def get_alerts():
    db     = get_db()
    alerts = await generate_alerts_from_inventory(db)
    return alerts


# ── GET alert summary counts ──────────────────────────────────────────────────
@router.get("/summary")
async def alert_summary():
    db     = get_db()
    alerts = await generate_alerts_from_inventory(db)
    summary = {"critical": 0, "warning": 0, "expiry": 0, "info": 0, "total": 0}
    for a in alerts:
        t = a["type"]
        if t in summary:
            summary[t] += 1
        summary["total"] += 1
    # rename info to match frontend "ML Insights" card
    return summary


# ── PATCH dismiss — no-op for live alerts (kept for API compatibility) ────────
@router.patch("/{alert_id}/dismiss")
async def dismiss_alert(alert_id: str):
    # Live alerts can't be permanently dismissed
    # but we keep this endpoint so frontend doesn't break
    return {"message": "Alert noted"}


# ── PATCH dismiss all — clears stored alerts (live ones regenerate) ───────────
@router.patch("/dismiss-all")
async def dismiss_all():
    db = get_db()
    await db.alerts.update_many(
        {"dismissed": False}, {"$set": {"dismissed": True}}
    )
    return {"message": "All alerts cleared"}
