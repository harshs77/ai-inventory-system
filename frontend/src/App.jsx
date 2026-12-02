import { Routes, Route, Navigate } from "react-router-dom";
import Sidebar     from "./components/Sidebar";
import Topbar      from "./components/Topbar";
import Dashboard   from "./pages/Dashboard";
import Inventory   from "./pages/Inventory";
import AddProduct  from "./pages/AddProduct";
import Alerts      from "./pages/Alerts";
import Predictions from "./pages/Predictions";
import Logistics   from "./pages/Logistics";
import ExpiryDeals   from "./pages/ExpiryDeals";
import LossTracker  from "./pages/LossTracker";

export default function App() {
  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#080d1a" }}>
      <Sidebar />
      <div style={{ display: "flex", flexDirection: "column", flex: 1, marginLeft: 220 }}>
        <Topbar />
        <main style={{ flex: 1, padding: 28 }}>
          <Routes>
            <Route path="/"            element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard"   element={<Dashboard />} />
            <Route path="/inventory"   element={<Inventory />} />
            <Route path="/add-product" element={<AddProduct />} />
            <Route path="/alerts"      element={<Alerts />} />
            <Route path="/predictions" element={<Predictions />} />
            <Route path="/logistics"   element={<Logistics />} />
            <Route path="/expiry"      element={<ExpiryDeals />} />
            <Route path="/loss-tracker" element={<LossTracker />} />
          </Routes>
        </main>
      </div>
    </div>
  );
}
