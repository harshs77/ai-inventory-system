import axios from "axios";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:8000/api",
  headers: { "Content-Type": "application/json" },
});

// ── Products ──────────────────────────────────────────────────────────────────
export const getProducts    = ()         => API.get("/products/");
export const getProduct     = (id)       => API.get(`/products/${id}`);
export const createProduct  = (data)     => API.post("/products/", data);
export const updateProduct  = (id, data) => API.put(`/products/${id}`, data);
export const deleteProduct   = (id)                    => API.delete(`/products/${id}`);
export const writeOffBatch   = (productId, batchId)   => API.post(`/products/${productId}/batches/${batchId}/write-off`);
export const getWriteOffs    = ()                      => API.get('/products/write-offs');
export const restockProduct = (id, qty, expiry_date, cost_price, selling_price) => {
  // expiry_date from date input is "YYYY-MM-DD" string — send directly, backend handles parsing
  const payload = {
    quantity:      qty,
    cost_price:    cost_price    || null,
    selling_price: selling_price || null,
    expiry_date:   expiry_date   || null,   // "2026-03-04" string
  };
  console.log("Restock payload:", payload);  // debug
  return API.post(`/products/${id}/restock`, payload);
};
export const sellProduct    = (id, qty)  => API.post(`/products/${id}/sell`,    { quantity: qty });

// ── Alerts ────────────────────────────────────────────────────────────────────
export const getAlerts        = ()   => API.get("/alerts/");
export const getAlertSummary  = ()   => API.get("/alerts/summary");
export const dismissAlert     = (id) => API.patch(`/alerts/${id}/dismiss`);
export const dismissAllAlerts = ()   => API.patch("/alerts/dismiss-all");

// ── Sales ─────────────────────────────────────────────────────────────────────
export const getMonthlySales    = () => API.get("/sales/monthly");
export const getSalesByCategory = () => API.get("/sales/by-category");
export const getSalesTotals     = () => API.get("/sales/totals");

// ── Predictions ───────────────────────────────────────────────────────────────
export const getPredictions = () => API.get("/predictions/");

// ── Buyers ────────────────────────────────────────────────────────────────────
export const getBuyers           = ()           => API.get("/buyers/");
export const getBuyersByCategory = (cat)        => API.get(`/buyers/by-category/${cat}`);
export const createBuyer         = (data)       => API.post("/buyers/", data);
export const updateBuyer         = (id, data)   => API.put(`/buyers/${id}`, data);
export const deleteBuyer         = (id)         => API.delete(`/buyers/${id}`);

// ── Expiry ────────────────────────────────────────────────────────────────────
export const getAtRisk           = (days = 10)  => API.get(`/expiry/at-risk?days=${days}`);
export const getRecommendations  = (days = 10)  => API.get(`/expiry/recommendations?days=${days}`);
export const createDeal          = (data)       => API.post("/expiry/deals", data);
export const getDeals            = ()           => API.get("/expiry/deals");
export const updateDealStatus    = (id, status) => API.patch(`/expiry/deals/${id}/status?status=${status}`);

export default API;
