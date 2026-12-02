import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { createProduct } from "../service/api";

const CATEGORIES = ["Dairy", "Vegetables", "Fruits", "Bakery", "Poultry", "Beverages", "Snacks", "Grains", "Spices", "Other"];
const UNITS      = ["kg", "liters", "units", "pcs", "grams", "ml", "dozen", "pack"];

function Field({ label, required, children }) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-[12px] font-semibold uppercase tracking-wider" style={{ color: "rgba(255,255,255,0.5)" }}>
        {label} {required && <span style={{ color: "#f87171" }}>*</span>}
      </label>
      {children}
    </div>
  );
}

const inputStyle = {
  background: "rgba(255,255,255,0.05)",
  border: "1px solid rgba(255,255,255,0.1)",
  color: "#fff",
  borderRadius: 10,
  padding: "10px 14px",
  fontSize: 13,
  outline: "none",
  width: "100%",
  transition: "border-color 0.2s"
};

export default function AddProduct() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [errors,  setErrors]  = useState({});

  const [form, setForm] = useState({
    product_name:  "",
    category:      "",
    quantity:      "",
    unit:          "kg",
    cost_price:    "",
    selling_price: "",
    expiry_date:   "",
    reorder_level: "10",
  });

  const set = (key, val) => {
    setForm(f => ({ ...f, [key]: val }));
    setErrors(e => ({ ...e, [key]: "" }));
  };

  const validate = () => {
    const e = {};
    if (!form.product_name.trim()) e.product_name  = "Product name is required";
    if (!form.category)            e.category      = "Category is required";
    if (!form.quantity || form.quantity < 0) e.quantity = "Enter valid quantity";
    if (!form.cost_price    || form.cost_price    <= 0) e.cost_price    = "Enter valid cost price";
    if (!form.selling_price || form.selling_price <= 0) e.selling_price = "Enter valid selling price";
    if (Number(form.selling_price) < Number(form.cost_price)) e.selling_price = "Selling price can't be less than cost";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async () => {
    if (!validate()) return;
    setLoading(true);
    try {
      await createProduct({
        product_name:  form.product_name.trim(),
        category:      form.category,
        quantity:      Number(form.quantity),
        unit:          form.unit,
        cost_price:    Number(form.cost_price),
        selling_price: Number(form.selling_price),
        expiry_date:   form.expiry_date || null,
        reorder_level: Number(form.reorder_level) || 10,
      });
      setSuccess(true);
      setTimeout(() => navigate("/inventory"), 1500);
    } catch (err) {
      alert(err?.response?.data?.detail || "Failed to add product");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setForm({ product_name: "", category: "", quantity: "", unit: "kg", cost_price: "", selling_price: "", expiry_date: "", reorder_level: "10" });
    setErrors({});
  };

  // Auto SKU preview
  const skuPreview = form.product_name && form.category
    ? `${form.product_name.slice(0,3).toUpperCase()}-${form.category.slice(0,2).toUpperCase()}-XXX`
    : "Will be auto-generated";

  if (success) return (
    <div className="flex flex-col items-center justify-center h-64 gap-4 animate-fade-in">
      <div className="text-5xl">✅</div>
      <h2 className="text-xl font-bold text-white">Product Added!</h2>
      <p style={{ color: "rgba(255,255,255,0.4)" }}>Redirecting to Inventory...</p>
    </div>
  );

  return (
    <div className="max-w-2xl animate-fade-in">
      {/* Card */}
      <div className="rounded-2xl p-8" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>

        {/* SKU Preview Banner */}
        <div className="flex items-center gap-3 mb-7 px-4 py-3 rounded-xl"
          style={{ background: "rgba(110,231,247,0.06)", border: "1px solid rgba(110,231,247,0.15)" }}>
          <span className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.4)" }}>SKU Preview</span>
          <span className="font-mono text-sm font-bold" style={{ color: "#6ee7f7" }}>{skuPreview}</span>
        </div>

        <div className="grid grid-cols-2 gap-5">
          {/* Product Name */}
          <div className="col-span-2">
            <Field label="Product Name" required>
              <input style={inputStyle} value={form.product_name} onChange={e => set("product_name", e.target.value)} placeholder="e.g. Full Cream Milk" />
              {errors.product_name && <p className="text-[11px] mt-1" style={{ color: "#f87171" }}>{errors.product_name}</p>}
            </Field>
          </div>

          {/* Category */}
          <Field label="Category" required>
            <select style={{ ...inputStyle, cursor: "pointer" }} value={form.category} onChange={e => set("category", e.target.value)}>
              <option value="" style={{ background: "#0f172a" }}>Select category</option>
              {CATEGORIES.map(c => <option key={c} value={c} style={{ background: "#0f172a" }}>{c}</option>)}
            </select>
            {errors.category && <p className="text-[11px] mt-1" style={{ color: "#f87171" }}>{errors.category}</p>}
          </Field>

          {/* Unit */}
          <Field label="Unit">
            <select style={{ ...inputStyle, cursor: "pointer" }} value={form.unit} onChange={e => set("unit", e.target.value)}>
              {UNITS.map(u => <option key={u} value={u} style={{ background: "#0f172a" }}>{u}</option>)}
            </select>
          </Field>

          {/* Quantity */}
          <Field label="Quantity" required>
            <input style={inputStyle} type="number" min="0" value={form.quantity} onChange={e => set("quantity", e.target.value)} placeholder="0" />
            {errors.quantity && <p className="text-[11px] mt-1" style={{ color: "#f87171" }}>{errors.quantity}</p>}
          </Field>

          {/* Reorder Level */}
          <Field label="Reorder Level">
            <input style={inputStyle} type="number" min="0" value={form.reorder_level} onChange={e => set("reorder_level", e.target.value)} placeholder="10" />
          </Field>

          {/* Cost Price */}
          <Field label="Cost Price (₹)" required>
            <input style={inputStyle} type="number" min="0" value={form.cost_price} onChange={e => set("cost_price", e.target.value)} placeholder="0.00" />
            {errors.cost_price && <p className="text-[11px] mt-1" style={{ color: "#f87171" }}>{errors.cost_price}</p>}
          </Field>

          {/* Selling Price */}
          <Field label="Selling Price (₹)" required>
            <input style={inputStyle} type="number" min="0" value={form.selling_price} onChange={e => set("selling_price", e.target.value)} placeholder="0.00" />
            {errors.selling_price && <p className="text-[11px] mt-1" style={{ color: "#f87171" }}>{errors.selling_price}</p>}
          </Field>

          {/* Margin preview */}
          {form.cost_price && form.selling_price && Number(form.selling_price) > Number(form.cost_price) && (
            <div className="col-span-2 px-4 py-2 rounded-xl text-[12px] font-semibold"
              style={{ background: "rgba(134,239,172,0.08)", border: "1px solid rgba(134,239,172,0.2)", color: "#86efac" }}>
              💰 Margin: ₹{(form.selling_price - form.cost_price).toFixed(2)} ({(((form.selling_price - form.cost_price) / form.selling_price) * 100).toFixed(1)}%)
            </div>
          )}

          {/* Expiry Date */}
          <div className="col-span-2">
            <Field label="Expiry Date (optional)">
              <input style={{ ...inputStyle, colorScheme: "dark" }} type="date" value={form.expiry_date} onChange={e => set("expiry_date", e.target.value)} />
            </Field>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex gap-3 mt-7">
          <button onClick={handleSubmit} disabled={loading}
            className="flex-1 py-3 rounded-xl font-bold text-sm transition-opacity"
            style={{ background: loading ? "rgba(16,185,129,0.5)" : "#10b981", color: "#fff", opacity: loading ? 0.7 : 1 }}>
            {loading ? "Adding..." : "＋ Add Product"}
          </button>
          <button onClick={handleReset}
            className="px-6 py-3 rounded-xl font-bold text-sm"
            style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.5)", border: "1px solid rgba(255,255,255,0.08)" }}>
            Reset
          </button>
        </div>
      </div>
    </div>
  );
}
