def get_expiry_recommendations(product: dict, days_left: int, avg_daily_sales: float) -> dict:
    """
    ML logic to calculate optimal discount for expiring products.

    Logic:
    - Predict how many units will sell naturally before expiry
    - Calculate surplus that won't sell
    - Apply urgency + surplus ratio to determine discount %
    - Calculate recovery amount and loss prevented
    """
    qty           = product.get("quantity", 0)
    cost_price    = product.get("cost_price", 0)
    selling_price = product.get("selling_price", 0)

    # Fallback: if no sales history, assume 10% of stock sells per day
    if avg_daily_sales <= 0:
        avg_daily_sales = max(1, qty * 0.1)

    # Predicted units sold naturally before expiry
    predicted_sold = min(qty, avg_daily_sales * days_left)
    surplus        = max(0, qty - predicted_sold)

    if surplus == 0:
        return {
            "needs_deal":      False,
            "reason":          "Stock will sell naturally before expiry",
            "predicted_sold":  round(predicted_sold, 1),
            "surplus_units":   0,
            "discount_pct":    0,
            "deal_price":      selling_price,
            "recovery_amount": 0,
            "loss_prevented":  0,
            "zone":            "safe",
        }

    # Urgency factor — higher as expiry approaches
    urgency       = max(0.0, min(1.0, 1 - (days_left / 10)))

    # Surplus ratio — how much of stock is surplus
    surplus_ratio = surplus / qty if qty > 0 else 0

    # Discount = urgency drives 60%, surplus ratio drives 40%
    # Capped at 60% max discount
    discount = min(0.60, (urgency * 0.6) + (surplus_ratio * 0.4))
    discount = round(discount, 2)

    deal_price      = round(selling_price * (1 - discount), 2)
    recovery_amount = round(deal_price * surplus, 2)
    total_cost      = round(cost_price * surplus, 2)
    loss_prevented  = round(recovery_amount - total_cost, 2)

    # Zone classification
    if days_left <= 2:
        zone = "critical"
    elif days_left <= 5:
        zone = "urgent"
    else:
        zone = "warning"

    return {
        "needs_deal":      True,
        "zone":            zone,
        "predicted_sold":  round(predicted_sold, 1),
        "surplus_units":   round(surplus, 1),
        "discount_pct":    round(discount * 100, 1),
        "deal_price":      deal_price,
        "recovery_amount": recovery_amount,
        "loss_prevented":  loss_prevented,
        "total_at_risk":   round(selling_price * surplus, 2),
        "avg_daily_sales": avg_daily_sales,
    }


def generate_whatsapp_message(product_name: str, unit: str, surplus: float,
                               original_price: float, deal_price: float,
                               discount_pct: float, expiry_date: str,
                               store_name: str = "NexusFlow Store") -> str:
    """Generate a WhatsApp deal message for nearby buyers."""
    return (
        f"🛒 *DEAL ALERT from {store_name}*\n\n"
        f"Product: *{product_name}*\n"
        f"Qty Available: {surplus} {unit}\n"
        f"Original Price: ₹{original_price}/{unit}\n"
        f"🏷️ *DEAL PRICE: ₹{deal_price}/{unit} ({discount_pct}% OFF)*\n"
        f"Valid Until: {expiry_date}\n\n"
        f"Interested? Reply *YES* to reserve.\n"
        f"📞 Contact us on WhatsApp now!"
    )