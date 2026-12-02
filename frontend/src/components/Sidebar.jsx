import { NavLink } from "react-router-dom";
import { useEffect, useState } from "react";
import { getAlertSummary, getAtRisk } from "../service/api";

const navItems = [
  { path: "/dashboard",   label: "Dashboard",    icon: "⊞" },
  { path: "/inventory",   label: "Inventory",    icon: "◧" },
  { path: "/add-product", label: "Add Product",  icon: "⊕" },
  { path: "/alerts",      label: "Alerts",       icon: "⚡", badge: "alert"  },
  { path: "/predictions", label: "Predictions",  icon: "◈" },
  { path: "/logistics",   label: "Logistics",    icon: "🚚" },
  { path: "/expiry",      label: "Expiry Deals", icon: "🏷️", badge: "expiry" },
  { path: "/loss-tracker",label: "Loss Tracker", icon: "📉" },
];

export default function Sidebar() {
  const [alertCount,  setAlertCount]  = useState(0);
  const [expiryCount, setExpiryCount] = useState(0);

  useEffect(() => {
    const fetchCounts = async () => {
      try {
        const [a, e] = await Promise.all([getAlertSummary(), getAtRisk(10)]);
        setAlertCount(a.data.critical + a.data.warning);
        setExpiryCount(e.data.length);
      } catch {}
    };
    fetchCounts();
    const interval = setInterval(fetchCounts, 30000);
    return () => clearInterval(interval);
  }, []);

  const getBadge = (type) => {
    if (type === "alert")  return alertCount;
    if (type === "expiry") return expiryCount;
    return 0;
  };

  return (
    <aside style={{
      position: "fixed", left: 0, top: 0, bottom: 0, width: 220,
      display: "flex", flexDirection: "column", zIndex: 100,
      background: "linear-gradient(180deg, #0a0f1e 0%, #080d1a 100%)",
      borderRight: "1px solid rgba(110,231,247,0.08)",
      boxShadow: "4px 0 24px rgba(0,0,0,0.4)",
      overflowY: "auto",
    }}>

      {/* Logo */}
      <div style={{ padding: "24px 20px 18px", borderBottom: "1px solid rgba(255,255,255,0.05)", background: "rgba(110,231,247,0.02)" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10, flexShrink: 0,
            background: "linear-gradient(135deg, #6ee7f7 0%, #818cf8 100%)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 18, fontWeight: 900, color: "#080d1a",
            boxShadow: "0 0 20px rgba(110,231,247,0.35)",
            animation: "pulse-glow 3s ease-in-out infinite"
          }}>⬡</div>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, letterSpacing: -0.5, color: "#fff" }}>NexusFlow</div>
            <div style={{ fontSize: 9, letterSpacing: 2, textTransform: "uppercase", color: "rgba(110,231,247,0.5)", marginTop: 1 }}>Intelligence</div>
          </div>
        </div>
      </div>

      {/* Section label */}
      <div style={{ padding: "16px 20px 6px" }}>
        <span style={{ fontSize: 9, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", color: "rgba(255,255,255,0.2)" }}>Main Menu</span>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: "0 10px", display: "flex", flexDirection: "column", gap: 3 }}>
        {navItems.map(item => {
          const badgeCount = item.badge ? getBadge(item.badge) : 0;
          return (
            <NavLink key={item.path} to={item.path}
              style={({ isActive }) => ({
                display: "flex", alignItems: "center", gap: 10,
                padding: "10px 12px", borderRadius: 10,
                textDecoration: "none", fontSize: 13, fontWeight: 600,
                transition: "all 0.2s ease", position: "relative",
                color: isActive ? "#fff" : "rgba(255,255,255,0.45)",
                background: isActive ? "linear-gradient(135deg, rgba(110,231,247,0.15), rgba(129,140,248,0.1))" : "transparent",
                border: isActive ? "1px solid rgba(110,231,247,0.25)" : "1px solid transparent",
                boxShadow: isActive ? "0 4px 15px rgba(110,231,247,0.08)" : "none",
              })}
            >
              {({ isActive }) => (
                <>
                  {isActive && (
                    <div style={{ position: "absolute", left: 0, top: "20%", bottom: "20%", width: 3, borderRadius: "0 3px 3px 0", background: "linear-gradient(180deg, #6ee7f7, #818cf8)" }} />
                  )}
                  <div style={{
                    width: 30, height: 30, borderRadius: 8, flexShrink: 0,
                    display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14,
                    background: isActive ? "linear-gradient(135deg, rgba(110,231,247,0.2), rgba(129,140,248,0.15))" : "rgba(255,255,255,0.04)",
                    border: isActive ? "1px solid rgba(110,231,247,0.3)" : "1px solid rgba(255,255,255,0.06)",
                    color: isActive ? "#6ee7f7" : "rgba(255,255,255,0.4)",
                    transition: "all 0.2s"
                  }}>{item.icon}</div>
                  <span style={{ flex: 1, letterSpacing: 0.1 }}>{item.label}</span>
                  {badgeCount > 0 && (
                    <span style={{
                      background: "linear-gradient(135deg, #f87171, #ef4444)",
                      color: "#fff", fontSize: 9, fontWeight: 800,
                      padding: "2px 6px", borderRadius: 20,
                      boxShadow: "0 0 8px rgba(248,113,113,0.5)",
                      animation: "pulse-dot 2s ease-in-out infinite"
                    }}>{badgeCount}</span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Divider */}
      <div style={{ margin: "0 16px", height: 1, background: "rgba(255,255,255,0.05)" }} />

      {/* ML Card */}
      <div style={{ padding: "14px 14px 20px" }}>
        <div style={{
          padding: "14px", borderRadius: 12,
          background: "linear-gradient(135deg, rgba(110,231,247,0.06), rgba(129,140,248,0.04))",
          border: "1px solid rgba(110,231,247,0.15)", position: "relative", overflow: "hidden"
        }}>
          <div style={{ position: "absolute", top: -20, right: -20, width: 60, height: 60, borderRadius: "50%", background: "rgba(110,231,247,0.08)", filter: "blur(15px)" }} />
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <span style={{ fontSize: 14 }}>🤖</span>
            <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: 1.5, textTransform: "uppercase", color: "#6ee7f7" }}>ML Engine</span>
          </div>
          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", lineHeight: 1.7 }}>
            Linear Regression<br />Expiry Optimizer
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6 }}>
            <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#86efac", boxShadow: "0 0 6px #86efac", animation: "pulse-dot 2s infinite" }} />
            <span style={{ fontSize: 11, color: "#86efac", fontWeight: 600 }}>Active</span>
            <span style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", marginLeft: 2 }}>· scikit-learn</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
