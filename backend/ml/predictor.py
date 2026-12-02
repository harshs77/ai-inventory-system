import numpy as np
from sklearn.linear_model import LinearRegression
from sklearn.metrics import r2_score

FUTURE_MONTHS = ["Mar", "Apr", "May", "Jun"]


def _fit_and_predict(values: list[float], steps: int = 3):
    """
    Fit a LinearRegression on a list of values and predict `steps` future points.
    Returns (predictions, r2_score).
    """
    n = len(values)
    X = np.arange(n).reshape(-1, 1)
    y = np.array(values, dtype=float)

    model = LinearRegression()
    model.fit(X, y)

    r2 = float(r2_score(y, model.predict(X)))

    future_X = np.arange(n, n + steps).reshape(-1, 1)
    preds = model.predict(future_X)
    return [max(0, round(float(p), 2)) for p in preds], round(r2, 4)


def moving_average(values: list[float], window: int = 3) -> list:
    result = []
    for i in range(len(values)):
        if i < window - 1:
            result.append(None)
        else:
            avg = sum(values[i - window + 1: i + 1]) / window
            result.append(round(avg, 2))
    return result


def run_prediction(history: list[dict]) -> dict:
    """
    Takes monthly history list: [{"month": "Jan", "revenue": ..., "profit": ..., "units": ...}]
    Returns predictions for next 3 months + moving averages + model stats.
    """
    revenues = [h["revenue"] for h in history]
    profits  = [h["profit"]  for h in history]
    units    = [h["units"]   for h in history]

    rev_preds,    rev_r2    = _fit_and_predict(revenues, 3)
    profit_preds, profit_r2 = _fit_and_predict(profits,  3)
    unit_preds,   unit_r2   = _fit_and_predict(units,    3)

    # Determine next 3 month labels from last month in history
    all_months  = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"]
    last_month  = history[-1]["month"]
    last_idx    = all_months.index(last_month)
    next_months = [all_months[(last_idx + i + 1) % 12] for i in range(3)]

    predictions = [
        {
            "month":     next_months[i],
            "revenue":   rev_preds[i],
            "profit":    profit_preds[i],
            "units":     unit_preds[i],
            "predicted": True
        }
        for i in range(3)
    ]

    # Attach moving averages to history
    rev_ma = moving_average(revenues, window=min(3, len(revenues)))
    history_with_ma = [
        {**h, "ma": rev_ma[i], "predicted": False}
        for i, h in enumerate(history)
    ]

    # Overall model confidence (average r2 across all 3 models)
    avg_r2 = round((rev_r2 + profit_r2 + unit_r2) / 3, 4)

    return {
        "future":      predictions,
        "history_ma":  history_with_ma,
        "r2": {
            "revenue": rev_r2,
            "profit":  profit_r2,
            "units":   unit_r2,
            "average": avg_r2
        },
        "reorder_recommendations": _reorder_suggestions(unit_preds, next_months)
    }


def _reorder_suggestions(unit_preds: list[float], months: list[str]) -> list[dict]:
    """Simple suggestion: if predicted units > avg historical, flag for reorder."""
    return [
        {
            "month":           months[i],
            "expected_units":  unit_preds[i],
            "suggestion":      "High demand expected — consider restocking early" if unit_preds[i] > unit_preds[0] else "Normal demand expected"
        }
        for i in range(len(months))
    ]