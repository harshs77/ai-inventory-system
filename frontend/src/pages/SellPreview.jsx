import { useState } from "react";

const initialBatches = [
  { id:"b1", batch_number:"BATCH-001", quantity:50, selling_price:260, cost_price:180, expiry:"2026-02-28" },
  { id:"b2", batch_number:"BATCH-002", quantity:30, selling_price:280, cost_price:195, expiry:"2026-03-04" },
];

const product = { name:"Cheddar Cheese", unit:"kg", sku:"CHZ-DA-005" };

function formatDate(d) {
  return new Date(d).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" });
}

function daysLeft(d) {
  return Math.ceil((new Date(d) - new Date("2026-02-21")) / (1000*60*60*24));
}

function zoneColor(days) {
  if (days <= 2)  return "#f87171";
  if (days <= 5)  return "#fb923c";
  if (days <= 10) return "#fbbf24";
  return "#86efac";
}

// Compute FEFO breakdown given batches and qty
function computeFefo(batches, qty) {
  let rem = qty;
  const rows = [];
  let totalRev = 0, totalCost = 0;
  const sorted = [...batches].filter(b => b.quantity > 0).sort((a,b) => new Date(a.expiry)-new Date(b.expiry));
  for (const b of sorted) {
    if (rem <= 0) break;
    const deduct  = Math.min(b.quantity, rem);
    const rev     = +(deduct * b.selling_price).toFixed(2);
    const cst     = +(deduct * b.cost_price).toFixed(2);
    totalRev     += rev;
    totalCost    += cst;
    rows.push({ ...b, deduct, rev, cst, profit: +(rev-cst).toFixed(2) });
    rem -= deduct;
  }
  return { rows, totalRev:+totalRev.toFixed(2), totalCost:+totalCost.toFixed(2), totalProfit:+(totalRev-totalCost).toFixed(2) };
}

export default function SellPreview() {
  const [batches,   setBatches]   = useState(initialBatches);
  const [qty,       setQty]       = useState("");
  const [step,      setStep]      = useState("idle");   // idle | preview | done
  const [result,    setResult]    = useState(null);
  const [animIds,   setAnimIds]   = useState([]);

  const totalQty = batches.filter(b=>b.quantity>0).reduce((a,b)=>a+b.quantity,0);
  const fefo     = qty > 0 ? computeFefo(batches, Number(qty)) : null;

  const handleConfirm = () => {
    if (!qty || qty <= 0 || Number(qty) > totalQty) return;
    const { rows, totalRev, totalCost, totalProfit } = computeFefo(batches, Number(qty));

    // Animate affected batches
    setAnimIds(rows.map(r => r.id));
    setTimeout(() => setAnimIds([]), 800);

    // Apply deductions
    const updated = batches.map(b => {
      const row = rows.find(r => r.id === b.id);
      return row ? { ...b, quantity: b.quantity - row.deduct } : b;
    });

    setBatches(updated);
    setResult({ rows, totalRev, totalCost, totalProfit, soldQty: Number(qty) });
    setStep("done");
    setQty("");
  };

  const handleReset = () => {
    setBatches(initialBatches);
    setStep("idle");
    setResult(null);
    setQty("");
  };

  const inp = {
    background:"rgba(255,255,255,0.06)", border:"1px solid rgba(255,255,255,0.12)",
    color:"#fff", borderRadius:10, padding:"10px 14px", fontSize:14,
    outline:"none", width:"100%", fontFamily:"inherit", textAlign:"center",
  };

  return (
    <div style={{ fontFamily:"'DM Sans','Segoe UI',sans-serif", background:"#080d1a", minHeight:"100vh", color:"#fff", padding:24, display:"flex", flexDirection:"column", gap:20 }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;600;700;800&family=DM+Mono:wght@500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        @keyframes fadeIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:translateY(0)}}
        @keyframes flash{0%,100%{background:rgba(255,255,255,0.03)}50%{background:rgba(248,113,113,0.2)}}
        @keyframes slideDown{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes countUp{from{opacity:0;transform:scale(0.8)}to{opacity:1;transform:scale(1)}}
        .fade{animation:fadeIn 0.3s ease}
        .flash{animation:flash 0.7s ease}
        .slide{animation:slideDown 0.3s ease}
        .pop{animation:countUp 0.4s ease}
      `}</style>

      {/* Header */}
      <div style={{ display:"flex", alignItems:"center", gap:14 }}>
        <div style={{ width:44, height:44, borderRadius:12, background:"linear-gradient(135deg,#f59e0b,#d97706)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:22, boxShadow:"0 0 20px rgba(245,158,11,0.3)" }}>✓</div>
        <div>
          <h1 style={{ fontSize:22, fontWeight:800, letterSpacing:-0.5 }}>FEFO Sell — Live Preview</h1>
          <p style={{ fontSize:12, color:"rgba(255,255,255,0.4)", marginTop:2 }}>Enter quantity → see exact breakdown before confirming</p>
        </div>
        <button onClick={handleReset} style={{ marginLeft:"auto", padding:"8px 18px", borderRadius:10, border:"1px solid rgba(255,255,255,0.12)", background:"rgba(255,255,255,0.04)", color:"rgba(255,255,255,0.5)", fontSize:12, fontWeight:600, cursor:"pointer" }}>↺ Reset Demo</button>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>

        {/* LEFT — Batch State */}
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:1.5, color:"rgba(255,255,255,0.35)" }}>
            Current Batches — {product.name}
          </div>

          {batches.map((b, i) => {
            const d     = daysLeft(b.expiry);
            const color = zoneColor(d);
            const isAnim = animIds.includes(b.id);
            const pct    = Math.min(100, (b.quantity / initialBatches.find(x=>x.id===b.id).quantity) * 100);
            return (
              <div key={b.id} className={isAnim ? "flash" : ""} style={{ borderRadius:16, padding:"18px 20px", background:"rgba(255,255,255,0.03)", border:`1px solid ${b.quantity===0?"rgba(255,255,255,0.05)":color+"44"}`, opacity:b.quantity===0?0.45:1, transition:"all 0.5s" }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
                  <div>
                    <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:4 }}>
                      <span style={{ fontWeight:800, fontSize:14, color:b.quantity===0?"rgba(255,255,255,0.3)":color }}>{b.batch_number}</span>
                      {i===0 && b.quantity>0 && <span style={{ fontSize:9, fontWeight:700, padding:"2px 8px", borderRadius:20, background:`${color}20`, color, border:`1px solid ${color}40` }}>SELL FIRST</span>}
                      {b.quantity===0 && <span style={{ fontSize:9, fontWeight:700, padding:"2px 8px", borderRadius:20, background:"rgba(255,255,255,0.06)", color:"rgba(255,255,255,0.3)" }}>EMPTY</span>}
                    </div>
                    <div style={{ fontSize:11, color:"rgba(255,255,255,0.4)" }}>
                      Exp: <span style={{ color }}>{formatDate(b.expiry)}</span>
                      <span style={{ marginLeft:8 }}>({d} days left)</span>
                    </div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:28, fontWeight:800, color:b.quantity===0?"rgba(255,255,255,0.2)":color, transition:"all 0.5s", fontFamily:"monospace" }}>{b.quantity}</div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)" }}>{product.unit}</div>
                  </div>
                </div>

                {/* Qty bar */}
                <div style={{ height:6, borderRadius:4, background:"rgba(255,255,255,0.07)", marginBottom:10, overflow:"hidden" }}>
                  <div style={{ height:"100%", borderRadius:4, background:color, width:`${pct}%`, transition:"width 0.6s ease" }} />
                </div>

                {/* Prices */}
                <div style={{ display:"flex", gap:16, fontSize:12 }}>
                  <div style={{ padding:"6px 12px", borderRadius:8, background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.07)" }}>
                    <span style={{ color:"rgba(255,255,255,0.4)", fontSize:10 }}>Cost </span>
                    <strong style={{ color:"#fff" }}>₹{b.cost_price}</strong>
                  </div>
                  <div style={{ padding:"6px 12px", borderRadius:8, background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.07)" }}>
                    <span style={{ color:"rgba(255,255,255,0.4)", fontSize:10 }}>Price </span>
                    <strong style={{ color:"#6ee7f7" }}>₹{b.selling_price}</strong>
                  </div>
                  <div style={{ padding:"6px 12px", borderRadius:8, background:"rgba(134,239,172,0.06)", border:"1px solid rgba(134,239,172,0.15)" }}>
                    <span style={{ color:"rgba(255,255,255,0.4)", fontSize:10 }}>Margin </span>
                    <strong style={{ color:"#86efac" }}>{Math.round(((b.selling_price-b.cost_price)/b.selling_price)*100)}%</strong>
                  </div>
                </div>
              </div>
            );
          })}

          {/* Total */}
          <div style={{ padding:"14px 18px", borderRadius:14, background:"rgba(110,231,247,0.05)", border:"1px solid rgba(110,231,247,0.15)", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <span style={{ fontSize:13, fontWeight:600, color:"rgba(255,255,255,0.5)" }}>Total Stock</span>
            <span style={{ fontSize:24, fontWeight:800, color:"#6ee7f7" }}>{totalQty} <span style={{ fontSize:13, fontWeight:500, color:"rgba(255,255,255,0.4)" }}>{product.unit}</span></span>
          </div>
        </div>

        {/* RIGHT — Sell Modal */}
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:1.5, color:"rgba(255,255,255,0.35)" }}>
            Sell Modal — What you see in the app
          </div>

          <div style={{ borderRadius:16, padding:22, background:"rgba(15,23,42,0.95)", border:"1px solid rgba(255,255,255,0.1)", boxShadow:"0 20px 60px rgba(0,0,0,0.5)" }}>

            {/* Modal title */}
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:18 }}>
              <h3 style={{ fontSize:16, fontWeight:800 }}>✓ Sell: {product.name}</h3>
              <span style={{ color:"rgba(255,255,255,0.3)", fontSize:22, cursor:"pointer" }}>×</span>
            </div>

            {step === "done" && result ? (
              /* ── SUCCESS STATE ── */
              <div className="fade" style={{ display:"flex", flexDirection:"column", gap:14 }}>
                <div style={{ textAlign:"center", padding:"16px 0" }}>
                  <div style={{ fontSize:42, marginBottom:8 }}>✅</div>
                  <div style={{ fontSize:16, fontWeight:800, color:"#86efac" }}>Sale Recorded!</div>
                  <div style={{ fontSize:12, color:"rgba(255,255,255,0.45)", marginTop:4 }}>FEFO applied automatically</div>
                </div>

                {/* Batch breakdown */}
                <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                  {result.rows.map((r, i) => (
                    <div key={r.id} className="slide" style={{ padding:"10px 14px", borderRadius:10, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.08)", animationDelay:`${i*0.1}s` }}>
                      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                          <span style={{ fontWeight:700, fontSize:12, color:"#6ee7f7" }}>{r.batch_number}</span>
                          <span style={{ fontSize:11, color:"rgba(255,255,255,0.4)" }}>{r.deduct} {product.unit} × ₹{r.selling_price}</span>
                        </div>
                        <span style={{ fontWeight:700, fontSize:12, color:"#f87171" }}>−{r.deduct} {product.unit}</span>
                      </div>
                      <div style={{ display:"flex", gap:12, fontSize:11 }}>
                        <span style={{ color:"rgba(255,255,255,0.4)" }}>Rev: <strong style={{ color:"#86efac" }}>₹{r.rev}</strong></span>
                        <span style={{ color:"rgba(255,255,255,0.4)" }}>Cost: <strong style={{ color:"rgba(255,255,255,0.6)" }}>₹{r.cst}</strong></span>
                        <span style={{ color:"rgba(255,255,255,0.4)" }}>Profit: <strong style={{ color:"#6ee7f7" }}>₹{r.profit}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Totals */}
                <div className="pop" style={{ padding:"14px 16px", borderRadius:12, background:"rgba(134,239,172,0.07)", border:"1px solid rgba(134,239,172,0.25)", display:"grid", gridTemplateColumns:"repeat(4,1fr)", textAlign:"center", gap:10 }}>
                  {[
                    { label:"Qty Sold",    val:`${result.soldQty} ${product.unit}`, color:"#fff"     },
                    { label:"Revenue",     val:`₹${result.totalRev}`,               color:"#86efac"  },
                    { label:"Cost",        val:`₹${result.totalCost}`,              color:"rgba(255,255,255,0.6)" },
                    { label:"Profit",      val:`₹${result.totalProfit}`,            color:"#6ee7f7"  },
                  ].map(s => (
                    <div key={s.label}>
                      <div style={{ fontSize:16, fontWeight:800, color:s.color }}>{s.val}</div>
                      <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)", marginTop:3 }}>{s.label}</div>
                    </div>
                  ))}
                </div>

                <button onClick={() => setStep("idle")} style={{ width:"100%", padding:"10px", borderRadius:10, border:"none", background:"rgba(110,231,247,0.1)", color:"#6ee7f7", fontWeight:700, cursor:"pointer", border:"1px solid rgba(110,231,247,0.2)" }}>
                  ← Sell Again
                </button>
              </div>

            ) : (
              /* ── SELL INPUT STATE ── */
              <>
                {/* Stock summary */}
                <div style={{ display:"flex", gap:10, marginBottom:16 }}>
                  {batches.map(b => (
                    <div key={b.id} style={{ flex:1, padding:"10px", borderRadius:10, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.07)", textAlign:"center" }}>
                      <div style={{ fontSize:18, fontWeight:800, color:b.quantity===0?"rgba(255,255,255,0.2)":zoneColor(daysLeft(b.expiry)) }}>{b.quantity}</div>
                      <div style={{ fontSize:9, color:"rgba(255,255,255,0.3)", marginTop:2 }}>{b.batch_number}</div>
                    </div>
                  ))}
                  <div style={{ flex:1, padding:"10px", borderRadius:10, background:"rgba(110,231,247,0.06)", border:"1px solid rgba(110,231,247,0.2)", textAlign:"center" }}>
                    <div style={{ fontSize:18, fontWeight:800, color:"#6ee7f7" }}>{totalQty}</div>
                    <div style={{ fontSize:9, color:"rgba(110,231,247,0.5)", marginTop:2 }}>Total</div>
                  </div>
                </div>

                {/* Input */}
                <div style={{ marginBottom:14 }}>
                  <div style={{ fontSize:11, fontWeight:600, color:"rgba(255,255,255,0.45)", marginBottom:6, textTransform:"uppercase", letterSpacing:0.5 }}>Quantity to Sell</div>
                  <input type="number" min="1" max={totalQty} value={qty}
                    onChange={e => setQty(e.target.value)}
                    placeholder={`Max ${totalQty} ${product.unit}`}
                    style={inp} autoFocus />
                  {qty > totalQty && <div style={{ fontSize:11, color:"#f87171", marginTop:6 }}>⚠️ Not enough stock!</div>}
                </div>

                {/* FEFO Live Preview */}
                {fefo && Number(qty) <= totalQty && fefo.rows.length > 0 && (
                  <div className="fade" style={{ marginBottom:14 }}>
                    <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:1, color:"rgba(255,255,255,0.35)", marginBottom:8 }}>
                      🤖 FEFO Auto-Breakdown Preview
                    </div>
                    <div style={{ display:"flex", flexDirection:"column", gap:7, marginBottom:10 }}>
                      {fefo.rows.map((r, i) => (
                        <div key={r.id} style={{ padding:"10px 14px", borderRadius:10, background:"rgba(248,113,113,0.07)", border:"1px solid rgba(248,113,113,0.2)" }}>
                          <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5 }}>
                            <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                              <span style={{ fontWeight:700, fontSize:12, color:"#6ee7f7" }}>{r.batch_number}</span>
                              {i===0 && <span style={{ fontSize:9, fontWeight:700, padding:"1px 6px", borderRadius:20, background:"rgba(110,231,247,0.12)", color:"#6ee7f7" }}>FIRST</span>}
                            </div>
                            <span style={{ fontSize:11, fontWeight:700, color:"#f87171" }}>−{r.deduct} {product.unit}</span>
                          </div>
                          <div style={{ display:"flex", gap:12, fontSize:11, color:"rgba(255,255,255,0.45)", flexWrap:"wrap" }}>
                            <span>@ ₹{r.selling_price}/unit</span>
                            <span>Rev: <strong style={{ color:"#86efac" }}>₹{r.rev}</strong></span>
                            <span>Cost: <strong style={{ color:"rgba(255,255,255,0.6)" }}>₹{r.cst}</strong></span>
                            <span>Profit: <strong style={{ color:"#6ee7f7" }}>₹{r.profit}</strong></span>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Totals row */}
                    <div style={{ padding:"10px 14px", borderRadius:10, background:"rgba(134,239,172,0.06)", border:"1px solid rgba(134,239,172,0.2)", display:"flex", gap:16, flexWrap:"wrap" }}>
                      {[
                        { label:"Revenue", val:`₹${fefo.totalRev}`,    color:"#86efac" },
                        { label:"Cost",    val:`₹${fefo.totalCost}`,   color:"rgba(255,255,255,0.6)" },
                        { label:"Profit",  val:`₹${fefo.totalProfit}`, color:"#6ee7f7" },
                        { label:"Margin",  val:`${fefo.totalRev>0?Math.round((fefo.totalProfit/fefo.totalRev)*100):0}%`, color:"#fbbf24" },
                      ].map(s => (
                        <div key={s.label} style={{ textAlign:"center", flex:1 }}>
                          <div style={{ fontSize:15, fontWeight:800, color:s.color }}>{s.val}</div>
                          <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)", marginTop:2 }}>{s.label}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div style={{ display:"flex", gap:10 }}>
                  <button onClick={handleConfirm}
                    disabled={!qty || Number(qty) <= 0 || Number(qty) > totalQty}
                    style={{ flex:1, padding:"11px", borderRadius:10, border:"none", background:(!qty||Number(qty)>totalQty)?"rgba(255,255,255,0.05)":"linear-gradient(135deg,#f59e0b,#d97706)", color:(!qty||Number(qty)>totalQty)?"rgba(255,255,255,0.2)":"#fff", fontWeight:800, fontSize:13, cursor:(!qty||Number(qty)>totalQty)?"not-allowed":"pointer" }}>
                    ✓ Confirm Sale
                  </button>
                  <button style={{ padding:"11px 20px", borderRadius:10, border:"1px solid rgba(255,255,255,0.1)", background:"transparent", color:"rgba(255,255,255,0.4)", fontWeight:700, cursor:"pointer" }}>
                    Cancel
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Instruction */}
          <div style={{ padding:"12px 16px", borderRadius:12, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.06)", fontSize:12, color:"rgba(255,255,255,0.4)", lineHeight:1.7 }}>
            <strong style={{ color:"#6ee7f7" }}>Try it:</strong> Type <strong style={{ color:"#fff" }}>30</strong> → see only BATCH-001 used &nbsp;|&nbsp;
            Type <strong style={{ color:"#fff" }}>60</strong> → see BATCH-001 fully used + BATCH-002 partially &nbsp;|&nbsp;
            Type <strong style={{ color:"#fff" }}>80</strong> → both batches fully cleared
          </div>
        </div>
      </div>
    </div>
  );
}
