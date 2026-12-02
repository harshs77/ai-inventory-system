import { useEffect, useState } from "react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  RadarChart, Radar, PolarGrid, PolarAngleAxis,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from "recharts";
import { getMonthlySales, getSalesByCategory, getSalesTotals, getProducts } from "../service/api";

const COLORS = ["#6ee7f7", "#86efac", "#fcd34d", "#f9a8d4", "#a78bfa", "#fb923c"];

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

function StatCard({ icon, label, value, sub, color, trend }) {
  return (
    <div className="card-hover rounded-2xl p-6 relative overflow-hidden"
      style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
      <div className="absolute top-0 left-0 right-0 h-[3px] rounded-t-2xl" style={{ background: color }} />
      <div className="flex items-start justify-between">
        <div>
          <div className="text-3xl mb-2">{icon}</div>
          <p className="text-[11px] font-semibold uppercase tracking-widest mb-1" style={{ color: "rgba(255,255,255,0.4)" }}>{label}</p>
          <p className="text-3xl font-extrabold tracking-tight text-white">{value}</p>
          {sub && <p className="text-[11px] mt-1" style={{ color: "rgba(255,255,255,0.35)" }}>{sub}</p>}
        </div>
        {trend != null && (
          <span className="text-xs font-bold px-2.5 py-1 rounded-full"
            style={{ background: trend >= 0 ? "rgba(110,231,247,0.1)" : "rgba(248,113,113,0.1)", color: trend >= 0 ? "#6ee7f7" : "#f87171" }}>
            {trend >= 0 ? "↑" : "↓"} {Math.abs(trend)}%
          </span>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const [monthly, setMonthly]   = useState([]);
  const [category, setCategory] = useState([]);
  const [totals, setTotals]     = useState({ revenue: 0, profit: 0, units: 0 });
  const [products, setProducts] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const [m, c, t, p] = await Promise.all([
          getMonthlySales(), getSalesByCategory(), getSalesTotals(), getProducts()
        ]);
        setMonthly(m.data);
        setCategory(c.data);
        setTotals(t.data);
        setProducts(p.data);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <p style={{ color: "rgba(255,255,255,0.4)" }}>Loading dashboard...</p>
    </div>
  );

  const inStock  = products.filter(p => p.quantity > p.reorder_level).length;
  const lowStock = products.filter(p => p.quantity > 0 && p.quantity <= p.reorder_level).length;
  const outStock = products.filter(p => p.quantity === 0).length;

  const stockHealth = products.map(p => ({
    subject: p.product_name,
    value:   p.reorder_level > 0 ? Math.min(100, Math.round((p.quantity / p.reorder_level) * 100)) : 100
  }));

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Stat Cards */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard icon="💰" label="Total Revenue" value={`₹${(totals.revenue/1000).toFixed(1)}K`} sub="All time" color="#6ee7f7" trend={8} />
        <StatCard icon="📈" label="Net Profit"    value={`₹${(totals.profit/1000).toFixed(1)}K`}  sub={totals.revenue ? `Margin ${((totals.profit/totals.revenue)*100).toFixed(0)}%` : "-"} color="#86efac" trend={12} />
        <StatCard icon="📦" label="Total SKUs"    value={products.length} sub={`${inStock} in · ${lowStock} low · ${outStock} out`} color="#fcd34d" />
        <StatCard icon="📊" label="Units Sold"    value={totals.units?.toLocaleString() || 0} sub="Total units" color="#a78bfa" trend={5} />
      </div>

      {/* Revenue Chart + Pie */}
      <div className="grid gap-4" style={{ gridTemplateColumns: "2fr 1fr" }}>
        <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <h3 className="font-bold text-[15px] text-white mb-1">Revenue & Profit</h3>
          <p className="text-[11px] mb-5" style={{ color: "rgba(255,255,255,0.4)" }}>Monthly breakdown</p>
          {monthly.length === 0 ? (
            <div className="flex items-center justify-center h-48 text-sm" style={{ color: "rgba(255,255,255,0.3)" }}>
              No sales data yet — record a sale to see charts
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={monthly}>
                <defs>
                  <linearGradient id="gRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#6ee7f7" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#6ee7f7" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gProfit" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor="#86efac" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#86efac" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                <XAxis dataKey="month" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }} axisLine={false} tickLine={false} tickFormatter={v => `₹${(v/1000).toFixed(0)}K`} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="revenue" stroke="#6ee7f7" strokeWidth={2.5} fill="url(#gRev)"    name="Revenue" dot={{ fill: "#6ee7f7", r: 3 }} />
                <Area type="monotone" dataKey="profit"  stroke="#86efac" strokeWidth={2}   fill="url(#gProfit)" name="Profit"  dot={{ fill: "#86efac", r: 3 }} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Category Pie */}
        <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <h3 className="font-bold text-[15px] text-white mb-1">Sales by Category</h3>
          <p className="text-[11px] mb-4" style={{ color: "rgba(255,255,255,0.4)" }}>Revenue share</p>
          {category.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-sm" style={{ color: "rgba(255,255,255,0.3)" }}>No data yet</div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height={150}>
                <PieChart>
                  <Pie data={category} cx="50%" cy="50%" innerRadius={42} outerRadius={65} paddingAngle={3} dataKey="value">
                    {category.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={v => `${v}%`} contentStyle={{ background: "#0f1428", border: "1px solid rgba(110,231,247,0.2)", borderRadius: 8, fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-col gap-2 mt-2">
                {category.map((c, i) => (
                  <div key={c.name} className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />
                      <span style={{ color: "rgba(255,255,255,0.55)" }}>{c.name}</span>
                    </div>
                    <span className="font-semibold text-white">{c.value}%</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Units Bar + Radar */}
      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <h3 className="font-bold text-[15px] text-white mb-1">Monthly Units Sold</h3>
          <p className="text-[11px] mb-5" style={{ color: "rgba(255,255,255,0.4)" }}>Total units per month</p>
          {monthly.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-sm" style={{ color: "rgba(255,255,255,0.3)" }}>No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={monthly} barSize={28}>
                <defs>
                  <linearGradient id="barG" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%"   stopColor="#818cf8" />
                    <stop offset="100%" stopColor="#6ee7f7" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                <XAxis dataKey="month" tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: "rgba(255,255,255,0.4)", fontSize: 10 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ background: "#0f1428", border: "1px solid rgba(110,231,247,0.2)", borderRadius: 8, fontSize: 11 }} />
                <Bar dataKey="units" fill="url(#barG)" radius={[6, 6, 0, 0]} name="Units Sold" />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Stock Health Radar */}
        <div className="rounded-2xl p-6" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <h3 className="font-bold text-[15px] text-white mb-1">Stock Health Radar</h3>
          <p className="text-[11px] mb-3" style={{ color: "rgba(255,255,255,0.4)" }}>% above reorder level per product</p>
          {stockHealth.length === 0 ? (
            <div className="flex items-center justify-center h-40 text-sm" style={{ color: "rgba(255,255,255,0.3)" }}>No products yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <RadarChart data={stockHealth}>
                <PolarGrid stroke="rgba(255,255,255,0.08)" />
                <PolarAngleAxis dataKey="subject" tick={{ fill: "rgba(255,255,255,0.5)", fontSize: 10 }} />
                <Radar name="Stock %" dataKey="value" stroke="#6ee7f7" fill="#6ee7f7" fillOpacity={0.15} strokeWidth={2} />
              </RadarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </div>
  );
}
