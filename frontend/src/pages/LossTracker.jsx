import { useEffect, useState } from "react";
import { getWriteOffs } from "../service/api";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from "recharts";

export default function LossTracker() {
  const [writeOffs, setWriteOffs] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [filter,    setFilter]    = useState("all"); // all | thisMonth | lastMonth

  useEffect(() => {
    getWriteOffs()
      .then(r => setWriteOffs(r.data))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  const formatDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" }) : "—";
  const formatMonth = (d) => d ? new Date(d).toLocaleDateString("en-IN", { month:"short", year:"numeric" }) : "—";

  const now       = new Date();
  const thisMonth = (d) => { const x = new Date(d); return x.getMonth()===now.getMonth() && x.getFullYear()===now.getFullYear(); };
  const lastMonth = (d) => { const x = new Date(d); const lm = new Date(now.getFullYear(), now.getMonth()-1); return x.getMonth()===lm.getMonth() && x.getFullYear()===lm.getFullYear(); };

  const filtered = filter === "thisMonth" ? writeOffs.filter(w => thisMonth(w.written_off_at))
                 : filter === "lastMonth" ? writeOffs.filter(w => lastMonth(w.written_off_at))
                 : writeOffs;

  const totalLoss      = writeOffs.reduce((a, w) => a + (w.total_loss||0), 0);
  const thisMonthLoss  = writeOffs.filter(w => thisMonth(w.written_off_at)).reduce((a,w)=>a+(w.total_loss||0),0);
  const totalBatches   = writeOffs.length;
  const avgLoss        = totalBatches > 0 ? Math.round(totalLoss / totalBatches) : 0;

  // Group by month for chart
  const byMonth = {};
  writeOffs.forEach(w => {
    const key = formatMonth(w.written_off_at);
    byMonth[key] = (byMonth[key] || 0) + (w.total_loss || 0);
  });
  const chartData = Object.entries(byMonth).map(([month, loss]) => ({ month, loss }));

  // Group by product for top losers
  const byProduct = {};
  writeOffs.forEach(w => {
    if (!byProduct[w.product_name]) byProduct[w.product_name] = { name: w.product_name, loss: 0, count: 0 };
    byProduct[w.product_name].loss  += w.total_loss || 0;
    byProduct[w.product_name].count += 1;
  });
  const topLosers = Object.values(byProduct).sort((a,b) => b.loss - a.loss).slice(0, 5);

  if (loading) return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:200, color:"rgba(255,255,255,0.4)", fontFamily:"DM Sans,sans-serif" }}>
      Loading loss data...
    </div>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:20, fontFamily:"'DM Sans','Segoe UI',sans-serif" }}>

      {/* Summary cards */}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4,1fr)", gap:14 }}>
        {[
          { label:"Total Loss (All Time)", val:`₹${totalLoss.toLocaleString()}`,      color:"#f87171", icon:"📉", sub:"from expired stock" },
          { label:"This Month",            val:`₹${thisMonthLoss.toLocaleString()}`,   color:"#fb923c", icon:"📅", sub:formatMonth(now.toISOString()) },
          { label:"Batches Written Off",   val:totalBatches,                           color:"#fbbf24", icon:"📋", sub:"total batches cleared" },
          { label:"Avg Loss Per Write-Off",val:`₹${avgLoss.toLocaleString()}`,         color:"#a78bfa", icon:"📊", sub:"per batch" },
        ].map(s => (
          <div key={s.label} style={{ padding:"18px 20px", borderRadius:14, background:"rgba(255,255,255,0.03)", border:`1px solid ${s.color}22`, position:"relative", overflow:"hidden" }}>
            <div style={{ position:"absolute", top:12, right:14, fontSize:28, opacity:0.15 }}>{s.icon}</div>
            <div style={{ fontSize:11, color:"rgba(255,255,255,0.4)", marginBottom:8, textTransform:"uppercase", letterSpacing:0.5 }}>{s.label}</div>
            <div style={{ fontSize:26, fontWeight:800, color:s.color, marginBottom:4 }}>{s.val}</div>
            <div style={{ fontSize:11, color:"rgba(255,255,255,0.3)" }}>{s.sub}</div>
          </div>
        ))}
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 320px", gap:16 }}>

        {/* Chart */}
        {chartData.length > 0 && (
          <div style={{ padding:"20px", borderRadius:16, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.7)", marginBottom:16 }}>📉 Monthly Loss Trend</div>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={chartData} barSize={48} style={{ background:"transparent" }}>
                <XAxis dataKey="month" tick={{ fill:"#ffffff", fontSize:12, fontWeight:700 }} axisLine={{ stroke:"rgba(255,255,255,0.1)" }} tickLine={false} />
                <YAxis tick={{ fill:"rgba(255,255,255,0.4)", fontSize:11 }} axisLine={false} tickLine={false} tickFormatter={v=>`₹${v}`} width={60} />
                <Tooltip
                  cursor={{ fill:"rgba(255,255,255,0.05)" }}
                  contentStyle={{ background:"#f87171", border:"none", borderRadius:10, fontSize:13, color:"#fff", fontWeight:700 }}
                  formatter={v=>[`₹${v.toLocaleString()}`, ""]}
                  labelStyle={{ color:"#fff", fontWeight:800, fontSize:14 }}
                />
                <Bar dataKey="loss" radius={[8,8,0,0]} label={{ position:"top", fill:"#f87171", fontSize:12, fontWeight:700, formatter:v=>`₹${v}` }}>
                  {chartData.map((_, i) => <Cell key={i} fill="#f87171" fillOpacity={0.85} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}

        {/* Top losers */}
        {topLosers.length > 0 && (
          <div style={{ padding:"20px", borderRadius:16, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.07)" }}>
            <div style={{ fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.7)", marginBottom:16 }}>🏆 Top Loss Products</div>
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {topLosers.map((p, i) => (
                <div key={p.name} style={{ display:"flex", alignItems:"center", gap:12 }}>
                  <span style={{ fontSize:11, fontWeight:700, color:"rgba(255,255,255,0.3)", minWidth:16 }}>#{i+1}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", marginBottom:4 }}>
                      <span style={{ fontSize:12, fontWeight:600, color:"#fff" }}>{p.name}</span>
                      <span style={{ fontSize:12, fontWeight:800, color:"#f87171" }}>₹{p.loss.toLocaleString()}</span>
                    </div>
                    <div style={{ height:4, borderRadius:4, background:"rgba(255,255,255,0.06)" }}>
                      <div style={{ height:"100%", borderRadius:4, background:"#f87171", width:`${Math.min(100,(p.loss/totalLoss)*100)}%`, opacity:0.7 }} />
                    </div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", marginTop:3 }}>{p.count} write-off{p.count>1?"s":""}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Filter + Table */}
      <div style={{ padding:"20px", borderRadius:16, background:"rgba(255,255,255,0.02)", border:"1px solid rgba(255,255,255,0.07)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:16 }}>
          <div style={{ fontSize:13, fontWeight:700, color:"rgba(255,255,255,0.7)" }}>📋 Write-Off History</div>
          <div style={{ display:"flex", gap:6 }}>
            {[
              { id:"all",       label:"All Time"   },
              { id:"thisMonth", label:"This Month"  },
              { id:"lastMonth", label:"Last Month"  },
            ].map(f => (
              <button key={f.id} onClick={() => setFilter(f.id)} style={{ padding:"5px 14px", borderRadius:8, cursor:"pointer", fontSize:11, fontWeight:600, background:filter===f.id?"rgba(248,113,113,0.12)":"rgba(255,255,255,0.04)", color:filter===f.id?"#f87171":"rgba(255,255,255,0.4)", border:`1px solid ${filter===f.id?"rgba(248,113,113,0.3)":"rgba(255,255,255,0.07)"}` }}>{f.label}</button>
            ))}
          </div>
        </div>

        {/* Table header */}
        <div style={{ display:"grid", gridTemplateColumns:"130px 1fr 110px 70px 80px 110px 1fr", gap:12, padding:"10px 14px", marginBottom:6, fontSize:10, fontWeight:700, textTransform:"uppercase", letterSpacing:1.5, color:"rgba(255,255,255,0.25)", borderBottom:"1px solid rgba(255,255,255,0.06)" }}>
          <span>Date</span><span>Product</span><span>Batch</span><span>Qty</span><span>Cost/Unit</span><span>Total Loss</span><span>Reason</span>
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign:"center", padding:"48px 0", fontSize:13, color:"rgba(255,255,255,0.3)" }}>
            {writeOffs.length === 0 ? "🎉 No write-offs yet — great stock management!" : "No write-offs in this period"}
          </div>
        ) : (
          filtered.map((w, i) => (
            <div key={w.id} style={{ display:"grid", gridTemplateColumns:"130px 1fr 110px 70px 80px 110px 1fr", gap:12, padding:"13px 14px", borderRadius:10, marginBottom:4, alignItems:"center", background:i%2===0?"rgba(255,255,255,0.02)":"transparent" }}>
              <span style={{ fontSize:12, color:"rgba(255,255,255,0.45)" }}>{formatDate(w.written_off_at)}</span>
              <div>
                <div style={{ fontSize:13, fontWeight:700 }}>{w.product_name}</div>
                <div style={{ fontSize:10, color:"rgba(255,255,255,0.3)", marginTop:2 }}>{w.quantity} {w.unit}</div>
              </div>
              <span style={{ fontSize:11, fontFamily:"monospace", color:"#6ee7f7" }}>{w.batch_number}</span>
              <span style={{ fontSize:13, fontWeight:600 }}>{w.quantity}</span>
              <span style={{ fontSize:13, color:"rgba(255,255,255,0.5)" }}>₹{w.cost_price}</span>
              <span style={{ fontSize:14, fontWeight:800, color:"#f87171" }}>₹{(w.total_loss||0).toLocaleString()}</span>
              <span style={{ fontSize:11, color:"rgba(255,255,255,0.4)", fontStyle:"italic" }}>{w.reason}</span>
            </div>
          ))
        )}

        {filtered.length > 0 && (
          <div style={{ marginTop:12, padding:"12px 14px", borderRadius:10, background:"rgba(248,113,113,0.05)", border:"1px solid rgba(248,113,113,0.15)", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
            <span style={{ fontSize:12, color:"rgba(255,255,255,0.4)" }}>💡 Use <strong style={{color:"#fbbf24"}}>Expiry Deals</strong> to discount near-expiry stock before it expires — recover money instead of writing off!</span>
            <span style={{ fontSize:15, fontWeight:800, color:"#f87171", flexShrink:0, marginLeft:20 }}>
              {filter==="all"?"Total":"Period"}: ₹{filtered.reduce((a,w)=>a+(w.total_loss||0),0).toLocaleString()}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
