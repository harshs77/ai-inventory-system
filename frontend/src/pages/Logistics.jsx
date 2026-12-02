import { useEffect, useState } from "react";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import {
  getProducts, getAtRisk, getBuyers, createBuyer, deleteBuyer
} from "../service/api";

const STATUS = {
  active:  { color: "#86efac" },
  delayed: { color: "#f87171" },
  review:  { color: "#fbbf24" },
};

const URGENCY = {
  critical: { color: "#f87171", bg: "rgba(248,113,113,0.1)", border: "rgba(248,113,113,0.3)" },
  high:     { color: "#fbbf24", bg: "rgba(251,191,36,0.1)",  border: "rgba(251,191,36,0.3)"  },
  medium:   { color: "#a78bfa", bg: "rgba(167,139,250,0.1)", border: "rgba(167,139,250,0.3)" },
  low:      { color: "#86efac", bg: "rgba(134,239,172,0.1)", border: "rgba(134,239,172,0.3)" },
};

const deliveryCost = [
  { month: "Sep", actual: 12400, optimized: 10200 },
  { month: "Oct", actual: 13100, optimized: 10800 },
  { month: "Nov", actual: 15600, optimized: 12100 },
  { month: "Dec", actual: 18200, optimized: 13900 },
  { month: "Jan", actual: 16800, optimized: 12600 },
  { month: "Feb", actual: 14200, optimized: 10900 },
];

const CT = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: "rgba(10,15,30,0.98)", border: "1px solid rgba(110,231,247,0.2)", borderRadius: 10, padding: "10px 14px", fontSize: 12 }}>
      <p style={{ color: "#6ee7f7", fontWeight: 700, marginBottom: 6 }}>{label}</p>
      {payload.map((p, i) => (
        <p key={i} style={{ color: p.color, marginBottom: 2 }}>{p.name}: <strong>₹{Number(p.value).toLocaleString()}</strong></p>
      ))}
    </div>
  );
};

const CATEGORIES = ["Dairy", "Vegetables", "Fruits", "Bakery", "Poultry", "Grains", "Beverages", "Snacks"];
const BUYER_TYPES = ["General Store", "Kirana", "Supermarket", "Wholesale", "Restaurant"];

export default function Logistics() {
  const [tab,       setTab]       = useState("overview");
  const [buyers,    setBuyers]    = useState([]);
  const [products,  setProducts]  = useState([]);
  const [atRisk,    setAtRisk]    = useState([]);
  const [approved,  setApproved]  = useState([]);
  const [showAdd,   setShowAdd]   = useState(false);
  const [loading,   setLoading]   = useState(true);

  const [form, setForm] = useState({
    name: "", type: "General Store", phone: "", distance: "",
    address: "", categories: [], whatsapp: true,
  });

  const load = async () => {
    try {
      const [b, p, a] = await Promise.all([getBuyers(), getProducts(), getAtRisk(15)]);
      setBuyers(b.data);
      setProducts(p.data);
      setAtRisk(a.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const handleAddBuyer = async () => {
    if (!form.name || !form.phone || !form.distance) return alert("Fill all required fields");
    try {
      await createBuyer({ ...form, distance: parseFloat(form.distance) });
      setShowAdd(false);
      setForm({ name: "", type: "General Store", phone: "", distance: "", address: "", categories: [], whatsapp: true });
      load();
    } catch (e) { alert("Failed to add buyer"); }
  };

  const handleDeleteBuyer = async (id) => {
    if (!confirm("Remove this buyer?")) return;
    await deleteBuyer(id);
    load();
  };

  const toggleCat = (cat) => {
    setForm(f => ({
      ...f,
      categories: f.categories.includes(cat)
        ? f.categories.filter(c => c !== cat)
        : [...f.categories, cat]
    }));
  };

  const totalSaving = deliveryCost.reduce((a, b) => a + (b.actual - b.optimized), 0);

  // Build reorder queue from low/out stock products
  const reorderQueue = products
    .filter(p => p.quantity <= p.reorder_level)
    .map(p => ({
      ...p,
      urgency: p.quantity === 0 ? "critical" : p.quantity <= p.reorder_level / 2 ? "high" : "medium",
    }))
    .sort((a, b) => {
      const order = { critical: 0, high: 1, medium: 2, low: 3 };
      return order[a.urgency] - order[b.urgency];
    });

  const inp = {
    background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)",
    color: "#fff", borderRadius: 10, padding: "9px 13px", fontSize: 13, outline: "none", width: "100%"
  };

  if (loading) return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: 256, color: "rgba(255,255,255,0.4)" }}>
      Loading logistics...
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

      {/* Sub-tabs */}
      <div style={{ display: "flex", gap: 5, padding: 4, borderRadius: 12, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)", width: "fit-content" }}>
        {["overview", "reorder", "suppliers"].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "8px 20px", borderRadius: 9, border: "none", cursor: "pointer",
            fontSize: 12, fontWeight: 600, textTransform: "capitalize", transition: "all 0.2s",
            background: tab === t ? "rgba(110,231,247,0.12)" : "transparent",
            color: tab === t ? "#6ee7f7" : "rgba(255,255,255,0.4)",
            boxShadow: tab === t ? "0 0 0 1px rgba(110,231,247,0.2)" : "none",
          }}>{t}</button>
        ))}
      </div>

      {/* ── OVERVIEW ─────────────────────────────────────────── */}
      {tab === "overview" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Stat Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14 }}>
            {[
              { icon: "💰", label: "Cost Saved",       val: `₹${(totalSaving/1000).toFixed(1)}K`, sub: "vs unoptimized", color: "#6ee7f7", tag: "↓ 22% avg" },
              { icon: "🏭", label: "Nearby Buyers",    val: buyers.length,    sub: "registered stores",  color: "#86efac" },
              { icon: "📦", label: "Pending Reorders", val: reorderQueue.filter(r => !approved.includes(r.id)).length, sub: "items low/out", color: "#fbbf24", tag: `${reorderQueue.filter(r=>r.urgency==="critical"&&!approved.includes(r.id)).length} critical` },
              { icon: "⚠️", label: "Expiry At-Risk",   val: atRisk.length,    sub: "products ≤15 days",  color: "#f87171" },
            ].map(c => (
              <div key={c.label} style={{ borderRadius: 16, padding: "20px 22px", background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)", position: "relative", overflow: "hidden" }}>
                <div style={{ position: "absolute", top: 0, left: 0, right: 0, height: 3, background: c.color }} />
                <div style={{ fontSize: 24, marginBottom: 8 }}>{c.icon}</div>
                <div style={{ fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: 1.5, color: "rgba(255,255,255,0.4)", marginBottom: 5 }}>{c.label}</div>
                <div style={{ fontSize: 26, fontWeight: 800 }}>{c.val}</div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.35)", marginTop: 3 }}>{c.sub}</div>
                {c.tag && <div style={{ marginTop: 8, display: "inline-block", fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20, background: `${c.color}18`, color: c.color }}>{c.tag}</div>}
              </div>
            ))}
          </div>

          {/* Cost Chart */}
          <div style={{ borderRadius: 16, padding: 24, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>Delivery Cost — Actual vs Optimized</div>
            <div style={{ fontSize: 11, color: "rgba(255,255,255,0.4)", marginBottom: 20 }}>Monthly savings from smart order consolidation</div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={deliveryCost} barSize={22} barGap={4}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
                <Tooltip content={<CT />} />
                <Bar dataKey="actual"    fill="rgba(248,113,113,0.5)" radius={[4,4,0,0]} name="Actual Cost" />
                <Bar dataKey="optimized" fill="#6ee7f7"               radius={[4,4,0,0]} name="Optimized Cost" />
              </BarChart>
            </ResponsiveContainer>
            <div style={{ display: "flex", gap: 20, marginTop: 14 }}>
              {[{ color: "rgba(248,113,113,0.7)", label: "Actual Cost" }, { color: "#6ee7f7", label: "Optimized Cost" }].map(l => (
                <div key={l.label} style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11, color: "rgba(255,255,255,0.5)" }}>
                  <div style={{ width: 12, height: 12, borderRadius: 3, background: l.color }} />
                  {l.label}
                </div>
              ))}
            </div>
          </div>

          {/* ML Insight */}
          <div style={{ padding: "14px 18px", borderRadius: 12, background: "rgba(110,231,247,0.05)", border: "1px solid rgba(110,231,247,0.15)", display: "flex", alignItems: "center", gap: 14 }}>
            <span style={{ fontSize: 28 }}>🤖</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontWeight: 700, fontSize: 13, color: "#6ee7f7", marginBottom: 4 }}>ML Optimization Insight</div>
              <div style={{ fontSize: 12, color: "rgba(255,255,255,0.5)", lineHeight: 1.7 }}>
                {reorderQueue.filter(r => r.urgency === "critical").length > 0
                  ? `${reorderQueue.filter(r => r.urgency === "critical").length} product(s) are out of stock — place reorders immediately to avoid lost sales.`
                  : "All critical stock levels are healthy. Consider consolidating upcoming reorders to reduce delivery costs."}
                {atRisk.length > 0 && ` ${atRisk.length} product(s) expiring soon — visit Expiry Deals to prevent loss.`}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── REORDER QUEUE ─────────────────────────────────────── */}
      {tab === "reorder" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ fontSize: 13, color: "rgba(255,255,255,0.45)" }}>
              {reorderQueue.filter(r => !approved.includes(r.id)).length} orders pending
            </div>
            <button
              onClick={() => setApproved(reorderQueue.map(r => r.id))}
              style={{ padding: "8px 18px", borderRadius: 10, border: "1px solid rgba(134,239,172,0.3)", background: "rgba(134,239,172,0.1)", color: "#86efac", fontSize: 12, fontWeight: 700, cursor: "pointer" }}
            >✓ Approve All</button>
          </div>

          {reorderQueue.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 0", fontSize: 13, color: "rgba(255,255,255,0.3)", borderRadius: 14, border: "1px solid rgba(255,255,255,0.06)" }}>
              ✅ All products are above reorder level — no reorders needed!
            </div>
          ) : reorderQueue.map(r => {
            const u = URGENCY[r.urgency] || URGENCY.medium;
            const done = approved.includes(r.id);
            return (
              <div key={r.id} style={{ borderRadius: 13, padding: "14px 18px", display: "flex", alignItems: "center", gap: 14, background: done ? "rgba(134,239,172,0.04)" : u.bg, border: `1px solid ${done ? "rgba(134,239,172,0.2)" : u.border}`, opacity: done ? 0.6 : 1, transition: "all 0.3s" }}>
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: done ? "#86efac" : u.color, flexShrink: 0, boxShadow: `0 0 7px ${u.color}` }} />
                <div style={{ flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                    <span style={{ fontWeight: 700, fontSize: 13 }}>{r.product_name}</span>
                    <span style={{ fontSize: 9, fontFamily: "monospace", color: "rgba(255,255,255,0.3)" }}>{r.sku}</span>
                    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 20, background: done ? "rgba(134,239,172,0.12)" : u.bg, color: done ? "#86efac" : u.color }}>
                      {done ? "✓ Approved" : r.urgency}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", display: "flex", gap: 16 }}>
                    <span>Current: <strong style={{ color: "#f87171" }}>{r.quantity} {r.unit}</strong></span>
                    <span>Reorder at: <strong style={{ color: "#fff" }}>{r.reorder_level}</strong></span>
                    <span>Need: <strong style={{ color: "#fbbf24" }}>{r.reorder_level * 2} {r.unit}</strong></span>
                    <span>Cost est: <strong style={{ color: "#fff" }}>₹{(r.reorder_level * 2 * r.cost_price).toLocaleString()}</strong></span>
                  </div>
                </div>
                {!done && (
                  <button onClick={() => setApproved(p => [...p, r.id])}
                    style={{ padding: "7px 16px", borderRadius: 9, border: "none", background: "#10b981", color: "#fff", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
                    Approve
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ── SUPPLIERS / BUYERS ────────────────────────────────── */}
      {tab === "suppliers" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button onClick={() => setShowAdd(v => !v)}
              style={{ padding: "8px 18px", borderRadius: 10, border: "1px solid rgba(110,231,247,0.3)", background: "rgba(110,231,247,0.08)", color: "#6ee7f7", fontSize: 12, fontWeight: 700, cursor: "pointer" }}>
              {showAdd ? "✕ Cancel" : "+ Add Buyer"}
            </button>
          </div>

          {/* Add Buyer Form */}
          {showAdd && (
            <div style={{ borderRadius: 16, padding: 24, background: "rgba(255,255,255,0.03)", border: "1px solid rgba(110,231,247,0.2)" }}>
              <div style={{ fontWeight: 700, fontSize: 14, color: "#6ee7f7", marginBottom: 16 }}>Add Nearby Buyer</div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
                {[
                  { label: "Store Name *", key: "name",     type: "text",   placeholder: "Raja General Store" },
                  { label: "Phone *",      key: "phone",    type: "text",   placeholder: "9876543210"         },
                  { label: "Distance (km)*",key:"distance", type: "number", placeholder: "1.2"                },
                  { label: "Address",      key: "address",  type: "text",   placeholder: "MG Road, Hyderabad" },
                ].map(f => (
                  <div key={f.key}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.45)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>{f.label}</div>
                    <input style={inp} type={f.type} placeholder={f.placeholder} value={form[f.key]}
                      onChange={e => setForm(p => ({ ...p, [f.key]: e.target.value }))} />
                  </div>
                ))}

                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.45)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>Store Type</div>
                  <select style={{ ...inp, cursor: "pointer" }} value={form.type} onChange={e => setForm(p => ({ ...p, type: e.target.value }))}>
                    {BUYER_TYPES.map(t => <option key={t} value={t} style={{ background: "#0f172a" }}>{t}</option>)}
                  </select>
                </div>

                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.45)", marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>WhatsApp Available</div>
                  <div style={{ display: "flex", gap: 10 }}>
                    {[true, false].map(v => (
                      <button key={String(v)} onClick={() => setForm(p => ({ ...p, whatsapp: v }))}
                        style={{ flex: 1, padding: "9px", borderRadius: 10, border: `1px solid ${form.whatsapp === v ? "rgba(110,231,247,0.4)" : "rgba(255,255,255,0.1)"}`, background: form.whatsapp === v ? "rgba(110,231,247,0.1)" : "transparent", color: form.whatsapp === v ? "#6ee7f7" : "rgba(255,255,255,0.4)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                        {v ? "✓ Yes" : "✕ No"}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Categories */}
              <div style={{ marginTop: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: "rgba(255,255,255,0.45)", marginBottom: 8, textTransform: "uppercase", letterSpacing: 0.5 }}>Preferred Categories</div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                  {CATEGORIES.map(c => {
                    const sel = form.categories.includes(c);
                    return (
                      <button key={c} onClick={() => toggleCat(c)}
                        style={{ padding: "5px 14px", borderRadius: 20, border: `1px solid ${sel ? "rgba(110,231,247,0.4)" : "rgba(255,255,255,0.1)"}`, background: sel ? "rgba(110,231,247,0.1)" : "transparent", color: sel ? "#6ee7f7" : "rgba(255,255,255,0.4)", fontSize: 12, fontWeight: 600, cursor: "pointer" }}>
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: "flex", gap: 12, marginTop: 18 }}>
                <button onClick={handleAddBuyer}
                  style={{ flex: 1, padding: "10px", borderRadius: 10, border: "none", background: "#10b981", color: "#fff", fontSize: 13, fontWeight: 700, cursor: "pointer" }}>
                  + Add Buyer
                </button>
                <button onClick={() => setShowAdd(false)}
                  style={{ padding: "10px 24px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.1)", background: "transparent", color: "rgba(255,255,255,0.5)", fontSize: 13, fontWeight: 600, cursor: "pointer" }}>
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Buyer List */}
          {buyers.length === 0 ? (
            <div style={{ textAlign: "center", padding: "48px 0", fontSize: 13, color: "rgba(255,255,255,0.3)", borderRadius: 14, border: "1px solid rgba(255,255,255,0.06)" }}>
              No buyers yet — add nearby stores to send expiry deals
            </div>
          ) : buyers.map(b => (
            <div key={b.id} style={{ borderRadius: 13, padding: "15px 18px", background: "rgba(255,255,255,0.02)", border: "1px solid rgba(255,255,255,0.07)", display: "flex", alignItems: "center", gap: 14 }}>
              <div style={{ width: 40, height: 40, borderRadius: 11, background: "rgba(110,231,247,0.08)", border: "1px solid rgba(110,231,247,0.15)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>🏪</div>
              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                  <span style={{ fontWeight: 700, fontSize: 13 }}>{b.name}</span>
                  <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 20, background: "rgba(129,140,248,0.12)", color: "#818cf8" }}>{b.type}</span>
                  {b.whatsapp && <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 20, background: "rgba(37,211,102,0.1)", color: "#25d366" }}>WhatsApp</span>}
                </div>
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.45)", display: "flex", gap: 16 }}>
                  <span>📞 {b.phone}</span>
                  <span>📍 {b.distance} km away</span>
                  {b.address && <span>🏠 {b.address}</span>}
                </div>
                {b.categories?.length > 0 && (
                  <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
                    {b.categories.map(c => (
                      <span key={c} style={{ fontSize: 10, padding: "2px 8px", borderRadius: 20, background: "rgba(110,231,247,0.08)", color: "#6ee7f7", border: "1px solid rgba(110,231,247,0.15)" }}>{c}</span>
                    ))}
                  </div>
                )}
              </div>
              <button onClick={() => handleDeleteBuyer(b.id)}
                style={{ background: "none", border: "none", color: "rgba(255,255,255,0.25)", cursor: "pointer", fontSize: 18 }}>✕</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
