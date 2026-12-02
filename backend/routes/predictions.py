from fastapi import APIRouter, HTTPException
from database import get_db
from ml.predictor import run_prediction

router = APIRouter()


@router.get("/")
async def get_predictions():
    """
    Fetch last 12 months of sales from MongoDB,
    run Linear Regression, return forecast for next 3 months.
    """
    db = get_db()

    pipeline = [
        {"$match": {"type": "sale"}},
        {"$group": {
            "_id": {
                "year":  {"$year":  "$recorded_at"},
                "month": {"$month": "$recorded_at"}
            },
            "revenue": {"$sum": "$revenue"},
            "profit":  {"$sum": "$profit"},
            "units":   {"$sum": "$quantity"}
        }},
        {"$sort": {"_id.year": 1, "_id.month": 1}},
        {"$limit": 12}
    ]
    sales = await db.sales.aggregate(pipeline).to_list(12)

    if len(sales) < 2:
        raise HTTPException(
            status_code=400,
            detail="Not enough sales data for predictions. Record at least 2 months of sales."
        )

    months_labels = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    history = [
        {
            "month":   months_labels[r["_id"]["month"] - 1],
            "revenue": round(r["revenue"], 2),
            "profit":  round(r["profit"],  2),
            "units":   round(r["units"],   2)
        }
        for r in sales
    ]

    predictions = run_prediction(history)
    return {
        "history":     history,
        "predictions": predictions,
        "model_info":  {
            "type":       "Linear Regression",
            "data_points": len(history),
            "forecast_months": 3
        }
    }