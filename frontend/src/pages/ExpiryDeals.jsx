import { useEffect, useState } from "react";
import {
  getRecommendations, getBuyersByCategory,
  createDeal, getDeals, updateDealStatus
} from "../service/api";

const ZONE = {
  critical: { color: "#f87171", bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.25)", label: "Critical — 1-2 days" },
  urgent:   { color: "#fb923c", bg: "rgba(251,146,60,0.08)",  border: "rgba(251,146,60,0.25)",  label: "Urgent — 3-5 days"   },
  warning:  { color: "#fbbf24", bg: "rgba(251,191,36,0.08)",  border: "rgba(251,191,36,0.25)",  label: "Warning — 6-10 days" },
};

const DEAL_STATUS = {
  sent:     { color: "#6ee7f7", label: "Sent"     },
  accepted: { color: "#86efac", label: "Accepted" },
  rejected: { color: "#f87171", label: "Rejected" },
  expired:  { color: "#64748b", label: "Expired"  },
};

export default function ExpiryDeals() {
  const [recs,        setRecs]        = useState([]);
  const [deals,       setDeals]       = useState([]);
  const [buyerMap,    setBuyerMap]    = useState({});   // productId → buyers[]
  const [selBuyers,   setSelBuyers]   = useState({});   // productId → [buyerId]
  const [msgPreview,  setMsgPreview]  = useState(null); // productId showing preview
  const [loading,     setLoading]     = useState(true);

  const load = async () => {
    try {
      const [r, d] = await Promise.all([getRecommendations(10), getDeals()]);
      setRecs(r.data.filter(p => p.needs_deal));
      setDeals(d.data);

      // Load buyers per category
      const catSet = [...new Set(r.data.map(p => p.category).filter(Boolean))];
      const results = await Promise.all(catSet.map(c => getBuyersByCategory(c)));
      const map = {};
      catSet.forEach((c, i) => { map[c] = results[i].data; });
      setBuyerMap(map);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const toggleBuyer = (productId, buyerId) => {
    setSelBuyers(prev => {
      const cur = prev[productId] || [];
      return {
        ...prev,
        [productId]: cur.includes(buyerId)
          ? cur.filter(id => id !== buyerId)
          : [...cur, buyerId],
      };
    });
  };

  const handleSendDeal = async (rec) => {
    const buyers = selBuyers[rec.product_id] || [];
    if (buyers.length === 0) return alert("Please select at least one buyer");

    const msg = generateMsg(rec);
    try {
      await createDeal({
        product_id:     rec.product_id,
        product_name:   rec.product_name,
        original_price: rec.selling_price,
        deal_price:     rec.deal_price,
        discount_pct:   rec.discount_pct,
        quantity:       rec.surplus_units,
        unit:           rec.unit,
        buyer_ids:      buyers,
        expiry_date:    rec.expiry_date,
        message:        msg,
      });
      alert(`✅ Deal sent to ${buyers.length} buyer(s)!`);
      setSelBuyers(prev => ({ ...prev, [rec.product_id]: [] }));
      setMsgPreview(null);
      load();
    } catch (e) {
      alert("Failed to send deal");
    }
  };

  const handleStatusChange = async (dealId, status) => {
    await updateDealStatus(dealId, status);
    load();
  };

  const generateMsg = (rec) =>
    `🛒 *DEAL ALERT from NexusFlow Store*\n\n` +
    `Product: *${rec.product_name}*\n` +
    `Qty Available: ${rec.surplus_units} ${rec.unit}\n` +
    `Original Price: ₹${rec.selling_price}/${rec.unit}\n` +
    `🏷️ *DEAL PRICE: ₹${rec.deal_price}/${rec.unit} (${rec.discount_pct}% OFF)*\n` +
    `Valid Until: ${rec.expiry_date}\n\n` +
    `Interested? Reply *YES* to reserve.\n` +
    `📞 Contact us on WhatsApp now!`;

  const totalPrevented = recs.reduce((a, r) => a + (r.loss_prevented || 0), 0);

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 256, color: "rgba(255,255,255,0.4)" }}>
      🏷️ Analyzing expiry data...
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* Banner */}
      <div style={{ padding: "16px 20px", borderRadius: 14, background: "linear-gradient(135deg,rgba(248,113,113,0.08),rgba(251,146,60,0.05))", border: "1px solid rgba(248,113,113,0.2)", display: "flex", alignItems: "center", gap: 16 }}>
        <span style={{ fontSize: 32 }}>🏷️</span>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15, color: "#f87171" }}>Expiry Loss Prevention — AI Discount Optimizer</div>
          <div style={{ fontSize: 12, color: "rgba(255,255,255,0.45)", marginTop: 4, lineHeight: 1.6 }}>
            ML calculates optimal discount % based on days left + stock surplus. Send deals to nearby buyers before products expire.
          </div>
        </div>
        <div style={{ textAlign: "center", flexShrink: 0 }}>
          <div style={{ fontSize: 28, fontWeight: 800, color: "#86efac" }}>₹{totalPrevented.toLocaleString()}</div>
          <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginTop: 2 }}>Potential loss prevented</div>
        </div>
      </div>

      {/* How it works */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 12 }}>
        {[
          { icon: "🔍", label: "1. ML Detects",     desc: "Finds products expiring in ≤10 days with surplus stock" },
          { icon: "🧮", label: "2. Calculates",     desc: "Optimal discount % to recover cost and prevent total loss" },
          { icon: "📲", label: "3. Notify Buyers",  desc: "Send WhatsApp deal alerts to nearby general stores" },
        ].map(s => (
          <div key={s.label} style={{ borderRadius: 12, padding: "14px 16px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", display: "flex", gap: 12, alignItems: "flex-start" }}>
            <span style={{ fontSize: 22 }}>{s.icon}</span>
            <div>
              <div style={{ fontWeight: 700, fontSize: 12, color: "#fff", marginBottom: 4 }}>{s.label}</div>
              <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", lineHeight: 1.5 }}>{s.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* At-Risk Products */}
      <div>
        <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5, color: "rgba(255,255,255,0.4)", marginBottom: 12 }}>
          ⚠️ At-Risk Products ({recs.length})
        </div>

        {recs.length === 0 ? (
          <div style={{ textAlign: "center", padding: "56px 0", borderRadius: 16, border: "1px solid rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.3)", fontSize: 13 }}>
            ✅ No products at risk right now — all stock is healthy!
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {recs.map(rec => {
              const z         = ZONE[rec.zone] || ZONE.warning;
              const buyers    = buyerMap[rec.category] || [];
              const selected  = selBuyers[rec.product_id] || [];
              const showing   = msgPreview === rec.product_id;

              return (
                <div key={rec.product_id} style={{ borderRadius: 16, padding: "18px 20px", background: z.bg, border: `1px solid ${z.border}` }}>

                  {/* Top row */}
                  <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, flexWrap: "wrap" }}>
                        <span style={{ fontWeight: 700, fontSize: 15 }}>{rec.product_name}</span>
                        <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 20, background: `${z.color}20`, color: z.color, border: `1px solid ${z.color}40`, fontWeight: 700 }}>{z.label}</span>
                        <span style={{ fontSize: 10, padding: "2px 8px", borderRadius: 20, background: "rgba(129,140,248,0.12)", color: "#818cf8" }}>{rec.category}</span>
                      </div>
                      <div style={{ display: "flex", gap: 20, fontSize: 12, color: "rgba(255,255,255,0.5)", flexWrap: "wrap" }}>
                        <span>Stock: <strong style={{ color: "#fff" }}>{rec.quantity} {rec.unit}</strong></span>
                        <span>Expires: <strong style={{ color: z.color }}>{rec.expiry_date} ({rec.days_left}d left)</strong></span>
                        <span>Daily sales: <strong style={{ color: "#fff" }}>~{rec.avg_daily_sales} {rec.unit}/day</strong></span>
                        <span>Surplus: <strong style={{ color: "#fbbf24" }}>{rec.surplus_units} {rec.unit}</strong></span>
                      </div>
                    </div>

                    {/* ML Rec Box */}
                    <div style={{ borderRadius: 12, padding: "14px 18px", background: "rgba(0,0,0,0.3)", border: "1px solid rgba(255,255,255,0.08)", minWidth: 200, textAlign: "center", flexShrink: 0 }}>
                      <div style={{ fontSize: 10, color: "rgba(255,255,255,0.4)", marginBottom: 6, letterSpacing: 1 }}>🤖 ML RECOMMENDS</div>
                      <div style={{ fontSize: 32, fontWeight: 800, color: z.color }}>{rec.discount_pct}% OFF</div>
                      <div style={{ fontSize: 14, fontWeight: 700, marginTop: 4 }}>
                        ₹{rec.deal_price} <span style={{ fontSize: 11, fontWeight: 400, color: "rgba(255,255,255,0.4)" }}>per {rec.unit}</span>
                      </div>
                      <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginTop: 6 }}>
                        Recovery: <span style={{ color: "#6ee7f7" }}>₹{rec.recovery_amount}</span>
                      </div>
                      <div style={{ fontSize: 11, color: "#86efac", marginTop: 2 }}>
                        Loss prevented: ₹{rec.loss_prevented}
                      </div>
                    </div>
                  </div>

                  {/* Buyer Selection */}
                  <div style={{ marginTop: 16, paddingTop: 14, borderTop: `1px solid ${z.border}` }}>
                    {buyers.length === 0 ? (
                      <div style={{ fontSize: 12, color: "rgba(255,255,255,0.35)", fontStyle: "italic" }}>
                        No buyers found for {rec.category} — add buyers in Logistics → Suppliers tab
                      </div>
                    ) : (
                      <>
                        <div style={{ fontSize: 12, fontWeight: 600, color: "rgba(255,255,255,0.5)", marginBottom: 8 }}>
                          Select nearby buyers to notify:
                        </div>
                        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
                          {buyers.map(b => {
                            const sel = selected.includes(b.id);
                            return (
                              <button key={b.id} onClick={() => toggleBuyer(rec.product_id, b.id)}
                                style={{ padding: "6px 14px", borderRadius: 20, border: `1px solid ${sel ? "rgba(134,239,172,0.4)" : "rgba(255,255,255,0.12)"}`, background: sel ? "rgba(134,239,172,0.12)" : "rgba(255,255,255,0.04)", color: sel ? "#86efac" : "rgba(255,255,255,0.55)", fontSize: 11, fontWeight: 600, cursor: "pointer", transition: "all 0.2s" }}>
                                {sel ? "✓ " : ""}{b.name} ({b.distance}km) {b.whatsapp ? "📱" : ""}
                              </button>
                            );
                          })}
                        </div>

                        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                          {selected.length > 0 && (
                            <button onClick={() => setMsgPreview(showing ? null : rec.product_id)}
                              style={{ padding: "8px 16px", borderRadius: 10, border: "1px solid rgba(110,231,247,0.3)", background: "rgba(110,231,247,0.08)", color: "#6ee7f7", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                              {showing ? "Hide" : "Preview"} WhatsApp Message
                            </button>
                          )}
                          <button onClick={() => handleSendDeal(rec)}
                            style={{ padding: "8px 20px", borderRadius: 10, border: "none", background: z.color, color: "#080d1a", fontSize: 12, fontWeight: 800, cursor: "pointer" }}>
                            🚀 Send Deal to {selected.length || 0} Buyer{selected.length !== 1 ? "s" : ""}
                          </button>
                        </div>

                        {/* WhatsApp Preview */}
                        {showing && (
                          <div style={{ marginTop: 14, padding: "14px 18px", borderRadius: 12, background: "rgba(37,211,102,0.05)", border: "1px solid rgba(37,211,102,0.2)", fontFamily: "monospace", fontSize: 12, lineHeight: 1.9, color: "rgba(255,255,255,0.7)", whiteSpace: "pre-line" }}>
                            {generateMsg(rec)}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Deal Tracker */}
      {deals.length > 0 && (
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5, color: "rgba(255,255,255,0.4)", marginBottom: 12 }}>
            📋 Deal Tracker ({deals.length})
          </div>
          <div style={{ borderRadius: 16, overflow: "hidden", border: "1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1.5fr 1fr", padding: "10px 18px", background: "rgba(255,255,255,0.04)", fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: 0.5, color: "rgba(255,255,255,0.4)", gap: 10 }}>
              <div>Product</div><div>Discount</div><div>Qty</div><div>Recovery</div><div>Sent</div><div>Status</div>
            </div>
            {deals.map((d, i) => {
              const s = DEAL_STATUS[d.status] || DEAL_STATUS.sent;
              return (
                <div key={d.id} style={{ display: "grid", gridTemplateColumns: "2fr 1fr 1fr 1fr 1.5fr 1fr", padding: "12px 18px", fontSize: 12, gap: 10, borderTop: "1px solid rgba(255,255,255,0.05)", alignItems: "center" }}>
                  <div style={{ fontWeight: 600 }}>{d.product_name}</div>
                  <div style={{ color: "#fbbf24", fontWeight: 700 }}>{d.discount_pct}% OFF</div>
                  <div style={{ color: "rgba(255,255,255,0.6)" }}>{d.quantity} {d.unit}</div>
                  <div style={{ color: "#6ee7f7" }}>₹{(d.deal_price * d.quantity).toFixed(0)}</div>
                  <div style={{ color: "rgba(255,255,255,0.4)", fontSize: 11 }}>{new Date(d.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <span style={{ padding: "3px 10px", borderRadius: 20, fontSize: 11, fontWeight: 700, background: `${s.color}15`, color: s.color }}>{s.label}</span>
                    {d.status === "sent" && (
                      <button onClick={() => handleStatusChange(d.id, "accepted")}
                        style={{ padding: "2px 8px", borderRadius: 8, border: "1px solid rgba(134,239,172,0.3)", background: "rgba(134,239,172,0.08)", color: "#86efac", fontSize: 10, fontWeight: 700, cursor: "pointer" }}>
                        ✓
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
