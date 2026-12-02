import { useLocation } from "react-router-dom";
import { useState, useEffect } from "react";

const pageTitles = {
  "/dashboard":   { title: "Overview Dashboard",  sub: "Real-time inventory intelligence" },
  "/inventory":   { title: "Inventory",            sub: "Manage your stock" },
  "/add-product": { title: "Add Product",          sub: "Add a new item to inventory" },
  "/alerts":      { title: "Alert Center",         sub: "Stock & expiry notifications" },
  "/predictions": { title: "ML Predictions",       sub: "AI-powered demand forecasting" },
};

export default function Topbar() {
  const { pathname } = useLocation();
  const page = pageTitles[pathname] || { title: "NexusFlow", sub: "" };
  const [synced, setSynced] = useState(true);

  // Simulate live sync toggle
  useEffect(() => {
    const t = setInterval(() => setSynced(s => !s), 4000);
    return () => clearInterval(t);
  }, []);

  const now = new Date().toLocaleDateString("en-IN", {
    weekday: "long", year: "numeric", month: "long", day: "numeric"
  });

  return (
    <header className="sticky top-0 z-40 flex items-center justify-between px-8 py-4"
      style={{
        background: "rgba(8,13,26,0.85)",
        backdropFilter: "blur(20px)",
        borderBottom: "1px solid rgba(255,255,255,0.05)"
      }}>

      {/* Page title */}
      <div>
        <h1 className="text-xl font-extrabold tracking-tight text-white">{page.title}</h1>
        <p className="text-[11px] mt-0.5" style={{ color: "rgba(255,255,255,0.35)" }}>
          {now} · {page.sub}
        </p>
      </div>

      {/* Right side */}
      <div className="flex items-center gap-3">
        {/* Live indicator */}
        <div className="flex items-center gap-2 text-[11px] px-3 py-1.5 rounded-lg"
          style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.4)" }}>
          <span style={{ color: synced ? "#86efac" : "#fbbf24" }}>●</span>
          {synced ? "Synced" : "Syncing..."}
        </div>

        {/* Avatar */}
        <div className="w-9 h-9 rounded-full flex items-center justify-center font-extrabold text-sm"
          style={{ background: "linear-gradient(135deg,#6ee7f7,#818cf8)" }}>A</div>
      </div>
    </header>
  );
}
