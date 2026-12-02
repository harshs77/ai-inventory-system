from fastapi import APIRouter, HTTPException
from datetime import datetime, timezone
from bson import ObjectId

from database import get_db
from models.product import ProductCreate, ProductUpdate, RestockRequest, SellRequest

router = APIRouter()


# ── Helpers ───────────────────────────────────────────────────────────────────
def generate_sku(category: str, name: str, count: int) -> str:
    name_part     = name[:3].upper()
    category_part = category[:2].upper()
    seq           = str(count + 1).zfill(3)
    return f"{name_part}-{category_part}-{seq}"


def serialize(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    if doc.get("expiry_date") and not isinstance(doc["expiry_date"], str):
        doc["expiry_date"] = doc["expiry_date"].isoformat()
    if doc.get("created_at") and not isinstance(doc["created_at"], str):
        doc["created_at"] = doc["created_at"].isoformat()
    return doc


def serialize_batch(doc: dict) -> dict:
    doc["id"] = str(doc.pop("_id"))
    for f in ["expiry_date", "created_at"]:
        if doc.get(f) and not isinstance(doc[f], str):
            doc[f] = doc[f].isoformat()
    return doc


async def create_alert_if_needed(db, product: dict):
    qty     = product.get("quantity", 0)
    reorder = product.get("reorder_level", 0)
    name    = product.get("product_name", "Unknown")
    pid     = str(product.get("_id", ""))

    alert = None
    if qty == 0:
        alert = {
            "type": "critical", "title": "Out of Stock",
            "message": f"{name} has 0 units remaining.",
            "product": name, "product_id": pid,
            "dismissed": False, "created_at": datetime.now(timezone.utc)
        }
    elif qty < reorder:
        alert = {
            "type": "warning", "title": "Low Stock",
            "message": f"{name} is below reorder level ({qty} / min {reorder}).",
            "product": name, "product_id": pid,
            "dismissed": False, "created_at": datetime.now(timezone.utc)
        }

    if alert:
        existing = await db.alerts.find_one({
            "product_id": pid, "type": alert["type"], "dismissed": False
        })
        if not existing:
            await db.alerts.insert_one(alert)


async def update_product_expiry_from_batches(db, product_id: str):
    batches = await db.batches.find(
        {"product_id": product_id, "quantity": {"$gt": 0}}
    ).sort("expiry_date", 1).to_list(100)

    if batches:
        total_qty    = sum(b["quantity"] for b in batches)
        earliest_exp = batches[0]["expiry_date"]
        await db.products.update_one(
            {"_id": ObjectId(product_id)},
            {"$set": {"quantity": total_qty, "expiry_date": earliest_exp}}
        )
    else:
        await db.products.update_one(
            {"_id": ObjectId(product_id)},
            {"$set": {"quantity": 0}}
        )


# ── GET all products ──────────────────────────────────────────────────────────
@router.get("/")
async def get_products():
    db = get_db()
    products = await db.products.find().sort("created_at", -1).to_list(1000)
    return [serialize(p) for p in products]


# ── GET all write-offs (must be before /{product_id} route!) ─────────────────
@router.get("/write-offs")
async def get_write_offs():
    db = get_db()
    write_offs = await db.write_offs.find().sort("written_off_at", -1).to_list(500)
    result = []
    for w in write_offs:
        w["id"] = str(w.pop("_id"))
        for f in ["expiry_date", "written_off_at"]:
            if w.get(f) and not isinstance(w[f], str):
                w[f] = w[f].isoformat()
        result.append(w)
    return result


# ── GET single product ────────────────────────────────────────────────────────
@router.get("/{product_id}")
async def get_product(product_id: str):
    db = get_db()
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return serialize(product)


# ── GET batches for a product ─────────────────────────────────────────────────
@router.get("/{product_id}/batches")
async def get_product_batches(product_id: str):
    db = get_db()
    batches = await db.batches.find(
        {"product_id": product_id, "quantity": {"$gt": 0}}
    ).to_list(100)
    # Sort: batches WITH expiry first (ascending), nulls go to the END
    batches.sort(key=lambda b: (
        b.get("expiry_date") is None,
        b.get("expiry_date") or datetime.max
    ))
    return [serialize_batch(b) for b in batches]


# ── POST create product ───────────────────────────────────────────────────────
@router.post("/", status_code=201)
async def create_product(data: ProductCreate):
    db = get_db()

    if not data.sku:
        count    = await db.products.count_documents({})
        data.sku = generate_sku(data.category, data.product_name, count)

    if await db.products.find_one({"sku": data.sku}):
        raise HTTPException(status_code=400, detail=f"SKU '{data.sku}' already exists")

    doc = data.model_dump()
    doc["created_at"] = datetime.now(timezone.utc)
    if doc.get("expiry_date"):
        doc["expiry_date"] = datetime.combine(doc["expiry_date"], datetime.min.time())

    result  = await db.products.insert_one(doc)
    prod_id = str(result.inserted_id)

    # Create first batch automatically — include selling_price
    if doc.get("quantity", 0) > 0:
        await db.batches.insert_one({
            "product_id":    prod_id,
            "product_name":  doc["product_name"],
            "batch_number":  "BATCH-001",
            "quantity":      doc["quantity"],
            "cost_price":    doc["cost_price"],
            "selling_price": doc["selling_price"],
            "expiry_date":   doc.get("expiry_date"),
            "created_at":    datetime.now(timezone.utc)
        })

    doc["_id"] = result.inserted_id
    await create_alert_if_needed(db, doc)
    new_product = await db.products.find_one({"_id": result.inserted_id})
    return serialize(new_product)


# ── PUT update product ────────────────────────────────────────────────────────
@router.put("/{product_id}")
async def update_product(product_id: str, data: ProductUpdate):
    db      = get_db()
    updates = {k: v for k, v in data.model_dump().items() if v is not None}
    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")

    if "expiry_date" in updates and updates["expiry_date"]:
        updates["expiry_date"] = datetime.combine(updates["expiry_date"], datetime.min.time())

    result = await db.products.update_one(
        {"_id": ObjectId(product_id)}, {"$set": updates}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")

    updated = await db.products.find_one({"_id": ObjectId(product_id)})
    await create_alert_if_needed(db, updated)
    return serialize(updated)


# ── POST restock (creates a NEW batch) ───────────────────────────────────────
@router.post("/{product_id}/restock")
async def restock_product(product_id: str, data: RestockRequest):
    db      = get_db()
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    batch_count = await db.batches.count_documents({"product_id": product_id})
    batch_num   = str(batch_count + 1).zfill(3)

    # Use provided prices or fall back to product's current prices
    batch_cost  = data.cost_price    if data.cost_price    is not None else product["cost_price"]
    batch_price = data.selling_price if data.selling_price is not None else product["selling_price"]

    # Parse expiry date from string "YYYY-MM-DD"
    new_expiry = None
    if data.expiry_date:
        try:
            new_expiry = datetime.strptime(str(data.expiry_date).strip(), "%Y-%m-%d")
            print(f"✅ Expiry parsed successfully: {new_expiry}")
        except Exception as e:
            print(f"❌ Expiry parse failed: {e} — value was: {repr(data.expiry_date)}")
            new_expiry = None

    print(f"\n=== RESTOCK DEBUG ===")
    print(f"batch_num:     BATCH-{batch_num}")
    print(f"quantity:      {data.quantity}")
    print(f"expiry_date:   {new_expiry}")
    print(f"cost_price:    {batch_cost}")
    print(f"selling_price: {batch_price}")
    print(f"====================\n")

    await db.batches.insert_one({
        "product_id":    product_id,
        "product_name":  product["product_name"],
        "batch_number":  f"BATCH-{batch_num}",
        "quantity":      data.quantity,
        "cost_price":    batch_cost,
        "selling_price": batch_price,
        "expiry_date":   new_expiry,
        "created_at":    datetime.now(timezone.utc)
    })

    # Update product's price to latest batch if changed
    price_updates = {}
    if data.cost_price    is not None: price_updates["cost_price"]    = data.cost_price
    if data.selling_price is not None: price_updates["selling_price"] = data.selling_price
    if price_updates:
        await db.products.update_one(
            {"_id": ObjectId(product_id)}, {"$set": price_updates}
        )

    await update_product_expiry_from_batches(db, product_id)

    await db.sales.insert_one({
        "product_id":   product_id,
        "product_name": product["product_name"],
        "type":         "restock",
        "quantity":     data.quantity,
        "cost_price":   batch_cost,
        "recorded_at":  datetime.now(timezone.utc)
    })

    updated = await db.products.find_one({"_id": ObjectId(product_id)})
    return {
        "message":       "Restocked — new batch created",
        "batch_number":  f"BATCH-{batch_num}",
        "new_quantity":  updated["quantity"],
        "batch_cost":    batch_cost,
        "batch_price":   batch_price,
        "price_changed": bool(price_updates),
        "expiry_date":   new_expiry.isoformat() if new_expiry else None,
        "product":       serialize(updated)
    }


# ── POST sell (FEFO + per-batch pricing) ─────────────────────────────────────
@router.post("/{product_id}/sell")
async def sell_product(product_id: str, data: SellRequest):
    db      = get_db()
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if product["quantity"] < data.quantity:
        raise HTTPException(status_code=400, detail="Insufficient stock")

    now = datetime.now(timezone.utc)
    batches = await db.batches.find(
        {"product_id": product_id, "quantity": {"$gt": 0}}
    ).to_list(100)
    # FEFO: earliest expiry first, nulls go to END, skip expired batches
    batches = [b for b in batches if not b.get("expiry_date") or b["expiry_date"].replace(tzinfo=timezone.utc) >= now]
    batches.sort(key=lambda b: (
        b.get("expiry_date") is None,
        b.get("expiry_date") or datetime.max
    ))
    if not batches:
        raise HTTPException(status_code=400, detail="No valid (non-expired) stock to sell. Write off expired batches first.")

    remaining     = data.quantity
    total_revenue = 0.0
    total_cost    = 0.0
    batch_details = []

    for batch in batches:
        if remaining <= 0:
            break
        deduct           = min(batch["quantity"], remaining)
        batch_sell_price = batch.get("selling_price") or product["selling_price"]
        batch_cost_price = batch.get("cost_price")    or product["cost_price"]
        batch_revenue    = round(deduct * batch_sell_price, 2)
        batch_cost       = round(deduct * batch_cost_price,  2)

        total_revenue += batch_revenue
        total_cost    += batch_cost

        await db.batches.update_one(
            {"_id": batch["_id"]},
            {"$inc": {"quantity": -deduct}}
        )

        batch_details.append({
            "batch_number": batch["batch_number"],
            "qty_deducted": deduct,
            "sell_price":   batch_sell_price,
            "cost_price":   batch_cost_price,
            "revenue":      batch_revenue,
            "cost":         batch_cost,
            "profit":       round(batch_revenue - batch_cost, 2),
        })
        remaining -= deduct

    total_revenue = round(total_revenue, 2)
    total_cost    = round(total_cost,    2)
    total_profit  = round(total_revenue - total_cost, 2)

    await update_product_expiry_from_batches(db, product_id)

    await db.sales.insert_one({
        "product_id":    product_id,
        "product_name":  product["product_name"],
        "category":      product.get("category", ""),
        "type":          "sale",
        "quantity":      data.quantity,
        "revenue":       total_revenue,
        "cost":          total_cost,
        "profit":        total_profit,
        "batch_details": batch_details,
        "recorded_at":   datetime.now(timezone.utc)
    })

    updated = await db.products.find_one({"_id": ObjectId(product_id)})
    await create_alert_if_needed(db, updated)
    return {
        "message":         "Sale recorded (FEFO + per-batch pricing)",
        "new_quantity":    updated["quantity"],
        "total_revenue":   total_revenue,
        "total_cost":      total_cost,
        "total_profit":    total_profit,
        "batch_breakdown": batch_details
    }


# ── POST write off a single expired batch ────────────────────────────────────
@router.post("/{product_id}/batches/{batch_id}/write-off")
async def write_off_batch(product_id: str, batch_id: str):
    db      = get_db()
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    batch = await db.batches.find_one({"_id": ObjectId(batch_id), "product_id": product_id})
    if not batch:
        raise HTTPException(status_code=404, detail="Batch not found")

    qty      = batch["quantity"]
    cost     = batch.get("cost_price") or product["cost_price"]
    loss     = round(qty * cost, 2)
    name     = product["product_name"]
    expiry   = batch.get("expiry_date")

    # Record the loss
    await db.write_offs.insert_one({
        "product_id":   product_id,
        "product_name": name,
        "batch_id":     batch_id,
        "batch_number": batch["batch_number"],
        "quantity":     qty,
        "unit":         product.get("unit", "units"),
        "cost_price":   cost,
        "total_loss":   loss,
        "expiry_date":  expiry,
        "reason":       "Expired — written off",
        "written_off_at": datetime.now(timezone.utc)
    })

    # Delete the expired batch
    await db.batches.delete_one({"_id": ObjectId(batch_id)})

    # Recalculate product qty and expiry from remaining batches
    await update_product_expiry_from_batches(db, product_id)

    # Clear related alerts for this product
    await db.alerts.delete_many({"product_id": product_id})

    updated = await db.products.find_one({"_id": ObjectId(product_id)})
    return {
        "message":        f"Batch {batch['batch_number']} written off",
        "batch_number":   batch["batch_number"],
        "qty_written_off": qty,
        "total_loss":     loss,
        "new_product_qty": updated.get("quantity", 0),
        "product":        serialize(updated)
    }


# ── DELETE product (cascade cleanup) ─────────────────────────────────────────
@router.delete("/{product_id}")
async def delete_product(product_id: str):
    db      = get_db()
    product = await db.products.find_one({"_id": ObjectId(product_id)})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    name = product["product_name"]
    await db.products.delete_one({"_id": ObjectId(product_id)})
    await db.batches.delete_many({"product_id": product_id})
    await db.alerts.delete_many({"product_id": product_id})
    await db.deals.delete_many({"product_id": product_id})

    return {
        "message": f"'{name}' deleted successfully",
        "cleaned": ["product", "batches", "alerts", "deals"],
        "kept":    ["sales history (for revenue accuracy)"]
    }
