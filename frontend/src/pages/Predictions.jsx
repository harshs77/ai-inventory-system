import { useEffect, useState } from "react";
import {
  AreaChart, Area, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";
import { getPredictions } from "../service/api";

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "rgba(15,20,40,0.97)", border: "1px solid rgba(110,231,247,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 12 }}>
      <p style={{ color: "#6ee7f7", fontWeight: 700, marginBottom: 6 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color, marginBottom: 2 }}>
          {p.name}: <strong>₹{Number(p.value).toLocaleString()}</strong>
        </p>
      ))}
    </div>
  );
};

function PredCard({ label, value, delta, color }) {
  return (
    <div style={{
      borderRadius: 14, padding: "20px", position: "relative", overflow: "hidden",
      background: "rgba(255,255,255,0.03)", border: `1px solid ${color}22`,
      transition: "transform 0.2s", cursor: "default"
    }}>
      <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 2, background: color }} />
      <p style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5, color: "rgba(255,255,255,0.4)", marginBottom: 10 }}>{label}</p>
      <p style={{ fontSize: 26, fontWeight: 800, color }}>{value}</p>
      <p style={{ fontSize: 11, marginTop: 6, color: "rgba(255,255,255,0.35)" }}>{delta}</p>
    </div>
  );
}

export default function Predictions() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await getPredictions();
        setData(res.data);
      } catch (e) {
        setError(e?.response?.data?.detail || "Failed to load predictions");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 256, color: "rgba(255,255,255,0.4)" }}>
      🤖 Running ML model...
    </div>
  );

  if (error) return (
    <div style={{ borderRadius: 16, padding: 40, textAlign: "center", background: "rgba(248,113,113,0.06)", border: "1px solid rgba(248,113,113,0.2)" }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>⚠️</div>
      <h3 style={{ fontSize: 18, fontWeight: 700, color: "#fff", marginBottom: 8 }}>Not enough data</h3>
      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.45)" }}>{error}</p>
      <p style={{ fontSize: 13, color: "rgba(255,255,255,0.3)", marginTop: 8 }}>
        Record at least 2 months of sales using the Sell button in Inventory.
      </p>
    </div>
  );

  const { history, predictions, model_info } = data;
  const future    = predictions.future;
  const historyMa = predictions.history_ma;
  const r2        = predictions.r2;
  const reorder   = predictions.reorder_recommendations;

  const fullChart = [
    ...historyMa.map(h => ({ ...h, predicted: false })),
    ...future.map(f => ({ ...f, ma: null })),
  ];

  const COLORS = ["#6ee7f7", "#86efac", "#f9a8d4"];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>

      {/* ML Info Banner */}
      <div style={{ display: "flex", alignItems: "center", gap: 16, borderRadius: 14, padding: "16px 20px", background: "rgba(110,231,247,0.05)", border: "1px solid rgba(110,231,247,0.2)" }}>
        <span style={{ fontSize: 36 }}>🤖</span>
        <div style={{ flex: 1 }}>
          <p style={{ fontWeight: 700, fontSize: 14, color: "#6ee7f7" }}>{model_info.type} · scikit-learn</p>
          <p style={{ fontSize: 12, marginTop: 3, color: "rgba(255,255,255,0.45)" }}>
            Trained on {model_info.data_points} months of data · Forecasting {model_info.forecast_months} months ahead · Avg R² =&nbsp;
            <strong style={{ color: "#86efac" }}>{r2.average}</strong>
          </p>
        </div>
        <div style={{ display: "flex", gap: 20 }}>
          {[{ label: "Revenue R²", val: r2.revenue }, { label: "Profit R²", val: r2.profit }, { label: "Units R²", val: r2.units }].map(m => (
            <div key={m.label} style={{ textAlign: "center" }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: m.val > 0.8 ? "#86efac" : m.val > 0.5 ? "#fbbf24" : "#f87171" }}>{m.val}</div>
              <div style={{ fontSize: 9, textTransform: "uppercase", letterSpacing: 1, color: "rgba(255,255,255,0.3)" }}>{m.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Prediction Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16 }}>
        {future.map((f, i) => (
          <PredCard
            key={f.month}
            label={`${f.month} Revenue Forecast`}
            value={`₹${Number(f.revenue).toLocaleString()}`}
            delta={`Profit: ₹${Number(f.profit).toLocaleString()} · Units: ${f.units}`}
            color={COLORS[i]}
          />
        ))}
      </div>

      {/* Revenue Forecast Chart */}
      <div style={{ borderRadius: 16, padding: 24, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
        <h3 style={{ fontWeight: 700, fontSize: 15, color: "#fff", marginBottom: 4 }}>Revenue — Historical vs ML Forecast</h3>
        <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 20 }}>
          Solid dots = actual · Hollow dots = predicted · Yellow dashed = 3-month moving average
        </p>

        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={fullChart}>
            <defs>
              <linearGradient id="gRevP" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#6ee7f7" stopOpacity={0.25} />
                <stop offset="95%" stopColor="#6ee7f7" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="month" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
            <Tooltip content={<CustomTooltip />} />
            <Area
              type="monotone" dataKey="revenue" stroke="#6ee7f7" strokeWidth={2.5}
              fill="url(#gRevP)" name="Revenue"
              dot={(props) => {
                const { cx, cy, payload } = props;
                return payload.predicted
                  ? <circle key={cx+cy} cx={cx} cy={cy} r={5} fill="#080d1a" stroke="#a78bfa" strokeWidth={2.5} />
                  : <circle key={cx+cy} cx={cx} cy={cy} r={4} fill="#6ee7f7" />;
              }}
            />
            <Line
              type="monotone" dataKey="ma" stroke="#fcd34d" strokeWidth={1.5}
              strokeDasharray="5 3" dot={false} name="Moving Avg (3M)"
            />
          </AreaChart>
        </ResponsiveContainer>

        {/* ── Fixed Legend ── */}
        <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 18, flexWrap: "wrap" }}>

          {/* Historical Revenue */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "rgba(255,255,255,0.55)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{ width: 20, height: 2, background: "#6ee7f7", borderRadius: 2 }} />
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#6ee7f7", flexShrink: 0 }} />
            </div>
            Historical Revenue
          </div>

          {/* Predicted */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "rgba(255,255,255,0.55)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{ width: 20, height: 2, background: "#a78bfa", borderRadius: 2 }} />
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#080d1a", border: "2px solid #a78bfa", flexShrink: 0 }} />
            </div>
            Predicted
          </div>

          {/* Moving Avg */}
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "rgba(255,255,255,0.55)" }}>
            <svg width="28" height="10" style={{ flexShrink: 0 }}>
              <line x1="0" y1="5" x2="28" y2="5" stroke="#fcd34d" strokeWidth="2" strokeDasharray="5,3" />
            </svg>
            3-Month Moving Avg
          </div>

        </div>
      </div>

      {/* Profit Forecast Chart */}
      <div style={{ borderRadius: 16, padding: 24, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
        <h3 style={{ fontWeight: 700, fontSize: 15, color: "#fff", marginBottom: 4 }}>Profit Trend + Forecast</h3>
        <p style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 20 }}>Yellow hollow dots = predicted months</p>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={[...history, ...future]}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
            <XAxis dataKey="month" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
            <Tooltip content={<CustomTooltip />} />
            <Line
              type="monotone" dataKey="profit" stroke="#86efac" strokeWidth={2.5} name="Profit"
              dot={(props) => {
                const { cx, cy, payload } = props;
                return payload.predicted
                  ? <circle key={cx+cy} cx={cx} cy={cy} r={5} fill="#080d1a" stroke="#fcd34d" strokeWidth={2.5} />
                  : <circle key={cx+cy} cx={cx} cy={cy} r={4} fill="#86efac" />;
              }}
            />
          </LineChart>
        </ResponsiveContainer>

        {/* Profit Legend */}
        <div style={{ display: "flex", alignItems: "center", gap: 28, marginTop: 18, flexWrap: "wrap" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "rgba(255,255,255,0.55)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{ width: 20, height: 2, background: "#86efac", borderRadius: 2 }} />
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#86efac", flexShrink: 0 }} />
            </div>
            Historical Profit
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: "rgba(255,255,255,0.55)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{ width: 20, height: 2, background: "#fcd34d", borderRadius: 2 }} />
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#080d1a", border: "2px solid #fcd34d", flexShrink: 0 }} />
            </div>
            Predicted Profit
          </div>
        </div>
      </div>

      {/* Reorder Recommendations */}
      {reorder?.length > 0 && (
        <div style={{ borderRadius: 16, padding: 24, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <h3 style={{ fontWeight: 700, fontSize: 15, color: "#fff", marginBottom: 16 }}>🤖 Demand Forecast & Reorder Tips</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {reorder.map(r => (
              <div key={r.month} style={{ display: "flex", alignItems: "center", gap: 16, padding: "12px 16px", borderRadius: 10, background: "rgba(110,231,247,0.05)", border: "1px solid rgba(110,231,247,0.12)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, padding: "4px 12px", borderRadius: 8, background: "rgba(110,231,247,0.12)", color: "#6ee7f7", minWidth: 40, textAlign: "center" }}>
                  {r.month}
                </div>
                <div style={{ flex: 1 }}>
                  <p style={{ fontSize: 13, color: "#fff", fontWeight: 600 }}>{r.suggestion}</p>
                  <p style={{ fontSize: 11, marginTop: 3, color: "rgba(255,255,255,0.4)" }}>Expected units: {Math.round(r.expected_units)}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
