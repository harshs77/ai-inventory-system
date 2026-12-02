import { useEffect, useState } from "react";
import { getAlerts, getAlertSummary, dismissAlert, dismissAllAlerts } from "../service/api";

const TYPE_CONFIG = {
  critical: { bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.3)", dot: "#f87171", label: "Critical" },
  warning:  { bg: "rgba(251,191,36,0.08)",  border: "rgba(251,191,36,0.3)",  dot: "#fbbf24", label: "Warning"  },
  expiry:   { bg: "rgba(167,139,250,0.08)", border: "rgba(167,139,250,0.3)", dot: "#a78bfa", label: "Expiry"   },
  info:     { bg: "rgba(110,231,247,0.08)", border: "rgba(110,231,247,0.3)", dot: "#6ee7f7", label: "ML Info"  },
};

const ICONS = { critical: "⚠️", warning: "📉", expiry: "🗓️", info: "🤖" };

function AlertCard({ alert, onDismiss }) {
  const c = TYPE_CONFIG[alert.type] || TYPE_CONFIG.info;

  const timeAgo = (dateStr) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const m = Math.floor(diff / 60000);
    if (m < 1)  return "Just now";
    if (m < 60) return `${m} min ago`;
    const h = Math.floor(m / 60);
    if (h < 24) return `${h} hr ago`;
    return `${Math.floor(h / 24)} day ago`;
  };

  return (
    <div
      className="flex items-start gap-4 rounded-xl px-4 py-3.5 animate-slide-in"
      style={{ background: c.bg, border: `1px solid ${c.border}` }}
    >
      <div
        className="w-2 h-2 rounded-full mt-2 flex-shrink-0"
        style={{ background: c.dot, boxShadow: `0 0 8px ${c.dot}` }}
      />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between gap-2 mb-1">
          <span className="text-[13px] font-bold text-white">
            {ICONS[alert.type]} {alert.title}
          </span>
          <span className="text-[10px] flex-shrink-0" style={{ color: "rgba(255,255,255,0.35)" }}>
            {timeAgo(alert.created_at)}
          </span>
        </div>
        <p className="text-[12px] leading-relaxed" style={{ color: "rgba(255,255,255,0.55)" }}>
          {alert.message}
        </p>
        {alert.product && (
          <span
            className="inline-block mt-2 text-[10px] font-semibold px-2 py-0.5 rounded-full"
            style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.4)" }}
          >
            {alert.product}
          </span>
        )}
      </div>
      <button
        onClick={() => onDismiss(alert.id)}
        className="text-lg flex-shrink-0 transition-colors hover:text-white"
        style={{ background: "none", border: "none", color: "rgba(255,255,255,0.25)", cursor: "pointer" }}
      >
        ×
      </button>
    </div>
  );
}

export default function Alerts() {
  const [alerts,  setAlerts]  = useState([]);
  const [summary, setSummary] = useState({ critical: 0, warning: 0, expiry: 0, info: 0, total: 0 });
  const [filter,  setFilter]  = useState("all");
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [a, s] = await Promise.all([getAlerts(), getAlertSummary()]);
      setAlerts(a.data);
      setSummary(s.data);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleDismiss = async (id) => {
    await dismissAlert(id);
    setAlerts(prev => prev.filter(a => a.id !== id));
    load(); // refresh summary
  };

  const handleDismissAll = async () => {
    if (!window.confirm("Dismiss all alerts?")) return;
    await dismissAllAlerts();
    setAlerts([]);
    load();
  };

  const filtered = filter === "all" ? alerts : alerts.filter(a => a.type === filter);

  const summaryCards = [
    { key: "critical", label: "Critical",    color: "#f87171" },
    { key: "warning",  label: "Warnings",    color: "#fbbf24" },
    { key: "expiry",   label: "Expiring",    color: "#a78bfa" },
    { key: "info",     label: "ML Insights", color: "#6ee7f7" },
  ];

  if (loading) return (
    <div className="flex items-center justify-center h-64" style={{ color: "rgba(255,255,255,0.4)" }}>
      Loading...
    </div>
  );

  return (
    <div className="flex flex-col gap-5 animate-fade-in">

      {/* Summary Cards */}
      <div className="grid grid-cols-4 gap-3">
        {summaryCards.map(s => (
          <button
            key={s.key}
            onClick={() => setFilter(filter === s.key ? "all" : s.key)}
            className="text-left rounded-xl px-5 py-4 transition-all duration-200 card-hover"
            style={{
              background: filter === s.key ? `${s.color}15` : "rgba(255,255,255,0.03)",
              border: `1px solid ${filter === s.key ? s.color + "55" : "rgba(255,255,255,0.07)"}`,
            }}
          >
            <div className="text-3xl font-extrabold" style={{ color: s.color }}>
              {summary[s.key] || 0}
            </div>
            <div className="text-[11px] mt-1" style={{ color: "rgba(255,255,255,0.45)" }}>{s.label}</div>
          </button>
        ))}
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-2 flex-wrap">
          {["all", "critical", "warning", "expiry", "info"].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-4 py-1.5 rounded-lg text-[12px] font-semibold transition-all capitalize"
              style={{
                background: filter === f ? "rgba(110,231,247,0.12)" : "transparent",
                border: "1px solid rgba(255,255,255,0.1)",
                color: filter === f ? "#6ee7f7" : "rgba(255,255,255,0.4)",
              }}
            >
              {f === "info" ? "ML Insights" : f}
            </button>
          ))}
        </div>
        {alerts.length > 0 && (
          <button
            onClick={handleDismissAll}
            className="text-[12px] px-4 py-1.5 rounded-lg font-semibold transition-all"
            style={{ background: "rgba(248,113,113,0.1)", border: "1px solid rgba(248,113,113,0.25)", color: "#f87171" }}
          >
            Dismiss All
          </button>
        )}
      </div>

      {/* Alert List */}
      <div className="flex flex-col gap-3">
        {filtered.length === 0 ? (
          <div
            className="text-center py-16 rounded-2xl text-sm"
            style={{ background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.3)" }}
          >
            ✓ All clear — no alerts in this category
          </div>
        ) : (
          filtered.map(a => (
            <AlertCard key={a.id} alert={a} onDismiss={handleDismiss} />
          ))
        )}
      </div>
    </div>
  );
}
