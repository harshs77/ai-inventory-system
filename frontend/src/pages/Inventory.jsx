import { useEffect, useState } from "react";
import { getProducts, restockProduct, sellProduct, updateProduct, deleteProduct, writeOffBatch } from "../service/api";
import axios from "axios";

function StatusBadge({ quantity, reorderLevel, expiryDate }) {
  const today = new Date();
  const expired = expiryDate && new Date(expiryDate) < today;
  if (quantity === 0)                    return <span style={{ padding:"4px 12px", borderRadius:20, fontSize:11, fontWeight:700, background:"rgba(255,255,255,0.06)", color:"rgba(255,255,255,0.4)" }}>Out of Stock</span>;
  if (expired)                           return <span style={{ padding:"4px 12px", borderRadius:20, fontSize:11, fontWeight:700, background:"rgba(248,113,113,0.15)", color:"#f87171", border:"1px solid rgba(248,113,113,0.3)" }}>⚠ Expired</span>;
  if (quantity <= reorderLevel)          return <span style={{ padding:"4px 12px", borderRadius:20, fontSize:11, fontWeight:700, background:"rgba(251,191,36,0.12)", color:"#fbbf24" }}>Low Stock</span>;
  return                                        <span style={{ padding:"4px 12px", borderRadius:20, fontSize:11, fontWeight:700, background:"rgba(134,239,172,0.1)", color:"#86efac" }}>In Stock</span>;
}

function Modal({ title, children, onClose }) {
  return (
    <div style={{ position:"fixed", inset:0, zIndex:50, display:"flex", alignItems:"center", justifyContent:"center", background:"rgba(0,0,0,0.6)" }} onClick={onClose}>
      <div style={{ borderRadius:16, padding:28, width:"100%", maxWidth:460, background:"#0f172a", border:"1px solid rgba(255,255,255,0.1)", boxShadow:"0 20px 60px rgba(0,0,0,0.5)" }} onClick={e=>e.stopPropagation()}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
          <h3 style={{ fontSize:17, fontWeight:700, color:"#fff" }}>{title}</h3>
          <button onClick={onClose} style={{ background:"none", border:"none", color:"rgba(255,255,255,0.4)", fontSize:22, cursor:"pointer" }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

const inp = { background:"rgba(255,255,255,0.06)", border:"1px solid rgba(255,255,255,0.1)", color:"#fff", borderRadius:10, padding:"10px 14px", fontSize:13, outline:"none", width:"100%" };

export default function Inventory() {
  const [products,   setProducts]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [modal,      setModal]      = useState(null);
  const [qty,          setQty]          = useState("");
  const [newExpiry,    setNewExpiry]    = useState("");
  const [newCost,      setNewCost]      = useState("");
  const [newSellPrice, setNewSellPrice] = useState("");
  const [editPrice,    setEditPrice]    = useState("");
  const [search,       setSearch]       = useState("");
  const [activeMenu,   setActiveMenu]   = useState(null);
  const [batches,      setBatches]      = useState([]);

  const load = async () => {
    try {
      const res = await getProducts();
      setProducts(res.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  };

  useEffect(() => { load(); }, []);

  const openModal = async (type, product) => {
    setModal({ type, product });
    setQty("");
    setNewExpiry("");
    setNewCost(String(product.cost_price));
    setNewSellPrice(String(product.selling_price));
    setEditPrice(String(product.selling_price));
    setActiveMenu(null);

    // Load batches when viewing restock, batches or sell modal
    if (type === "restock" || type === "batches" || type === "sell") {
      try {
        const res = await axios.get(`http://localhost:8000/api/products/${product.id}/batches`);
        setBatches(res.data);
      } catch { setBatches([]); }
    }
  };

  const closeModal = () => { setModal(null); setBatches([]); load(); };

  const handleRestock = async () => {
    const qtyNum   = Number(qty);
    const costNum  = Number(newCost);
    const priceNum = Number(newSellPrice);
    if (!qty   || qtyNum   <= 0) return alert("Enter a valid quantity");
    if (!newExpiry)               return alert("Enter expiry date for the new batch");
    if (!newCost  || costNum  <= 0) return alert("Enter a valid cost price");
    if (!newSellPrice || priceNum <= 0) return alert("Enter a valid selling price");
    if (costNum > priceNum) return alert("Selling price must be greater than cost price!");
    try {
      await restockProduct(modal.product.id, qtyNum, newExpiry, costNum, priceNum);
      const margin = Math.round(((priceNum - costNum) / priceNum) * 100);
      alert(`✅ Restocked! New batch created.\nMargin: ${margin}%`);
      closeModal();
    } catch (e) {
      const msg = e?.response?.data?.detail || e.message || "Unknown error";
      alert(`❌ Restock failed: ${msg}`);
    }
  };

  const handleSell = async () => {
    if (!qty || qty <= 0)                      return alert("Enter a valid quantity");
    if (Number(qty) > modal.product.quantity)  return alert("Not enough stock!");
    const res = await sellProduct(modal.product.id, Number(qty));
    const { total_revenue, total_profit, batch_breakdown } = res.data;
    const breakdown = batch_breakdown.map(b =>
      `  ${b.batch_number}: ${b.qty_deducted} units @ ₹${b.sell_price} = ₹${b.revenue}`
    ).join("\n");
    alert(
      `✅ Sale recorded! FEFO applied automatically.\n\n` +
      `Batch Breakdown:\n${breakdown}\n\n` +
      `Total Revenue: ₹${total_revenue}\n` +
      `Total Profit:  ₹${total_profit}`
    );
    closeModal();
  };

  const handleUpdate = async () => {
    await updateProduct(modal.product.id, { selling_price: Number(editPrice) });
    alert("✅ Updated!");
    closeModal();
  };

  const handleDelete = async (id, name, qty) => {
    if (qty > 0) {
      if (!confirm(`⚠️ "${name}" still has ${qty} units in stock!\n\nDeleting will also remove:\n• All batches\n• All alerts\n• All active deals\n\nSales history will be kept for reports.\n\nAre you sure?`)) return;
    } else {
      if (!confirm(`Delete "${name}"? This will also remove related alerts and deals.`)) return;
    }
    await deleteProduct(id);
    load();
  };

  const filtered = products.filter(p =>
    p.product_name.toLowerCase().includes(search.toLowerCase()) ||
    p.sku.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase())
  );

  const formatDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" }) : "—";

  const getDaysLeft = (expiry) => {
    if (!expiry) return null;
    const diff = Math.ceil((new Date(expiry) - new Date()) / (1000*60*60*24));
    return diff;
  };

  if (loading) return <div style={{ display:"flex", alignItems:"center", justifyContent:"center", height:256, color:"rgba(255,255,255,0.4)" }}>Loading...</div>;

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:16 }} onClick={() => setActiveMenu(null)}>

      {/* Search */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
        <input type="text" placeholder="🔍 Search by name, SKU or category..." value={search}
          onChange={e => setSearch(e.target.value)}
          style={{ ...inp, width:288 }} />
        <span style={{ fontSize:12, color:"rgba(255,255,255,0.4)" }}>{filtered.length} product{filtered.length !== 1 ? "s" : ""}</span>
      </div>

      {/* Table */}
      <div style={{ borderRadius:16, overflow:"visible", background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.07)" }}>
        {/* Header */}
        <div style={{ display:"grid", gridTemplateColumns:"1.2fr 1.1fr 1.4fr 1fr 0.8fr 0.8fr 1.2fr 1fr 60px", padding:"11px 18px", gap:12, background:"linear-gradient(135deg,#1e3a8a,#1e40af)", fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:0.5, color:"rgba(255,255,255,0.8)" }}>
          <div>SKU</div><div>Category</div><div>Product</div><div>Qty</div>
          <div>Cost</div><div>Price</div><div>Expiry</div><div>Status</div><div></div>
        </div>

        {filtered.length === 0 ? (
          <div style={{ textAlign:"center", padding:"64px 0", fontSize:13, color:"rgba(255,255,255,0.3)" }}>No products found</div>
        ) : filtered.map((p, i) => {
          const daysLeft = getDaysLeft(p.expiry_date);
          const expiring = daysLeft !== null && daysLeft <= 5;
          return (
            <div key={p.id} style={{ display:"grid", gridTemplateColumns:"1.2fr 1.1fr 1.4fr 1fr 0.8fr 0.8fr 1.2fr 1fr 60px", padding:"13px 18px", gap:12, alignItems:"center", fontSize:13, borderBottom: i < filtered.length-1 ? "1px solid rgba(255,255,255,0.05)" : "none", transition:"background 0.15s" }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(255,255,255,0.025)"}
              onMouseLeave={e => e.currentTarget.style.background = "transparent"}>
              <div style={{ fontFamily:"monospace", fontSize:11, color:"#6ee7f7" }}>{p.sku}</div>
              <div><span style={{ padding:"3px 10px", borderRadius:20, fontSize:10, fontWeight:600, background:"rgba(129,140,248,0.15)", color:"#818cf8" }}>{p.category}</span></div>
              <div style={{ fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.product_name}</div>
              <div style={{ color:"rgba(255,255,255,0.7)" }}>{p.quantity} {p.unit}</div>
              <div style={{ color:"rgba(255,255,255,0.6)" }}>₹{p.cost_price}</div>
              <div style={{ color:"rgba(255,255,255,0.6)" }}>₹{p.selling_price}</div>
              <div style={{ fontSize:11 }}>
                <span style={{ color: expiring ? "#f87171" : "rgba(255,255,255,0.45)" }}>{formatDate(p.expiry_date)}</span>
                {expiring && daysLeft > 0 && <span style={{ fontSize:9, marginLeft:4, color:"#f87171", fontWeight:700 }}>({daysLeft}d)</span>}
                {daysLeft !== null && daysLeft <= 0 && <span style={{ fontSize:9, marginLeft:4, color:"#f87171", fontWeight:700 }}>(EXPIRED)</span>}
              </div>
              <div><StatusBadge quantity={p.quantity} reorderLevel={p.reorder_level} expiryDate={p.expiry_date} /></div>

              {/* Action Menu */}
              <div style={{ position:"relative", display:"flex", justifyContent:"center" }} onClick={e => e.stopPropagation()}>
                <button style={{ background:"rgba(100,116,139,0.8)", border:"none", color:"#fff", padding:"4px 10px", borderRadius:8, cursor:"pointer", fontSize:18, fontWeight:700 }}
                  onClick={() => setActiveMenu(activeMenu === p.id ? null : p.id)}>⋮</button>

                {activeMenu === p.id && (
                  <div style={{ position:"absolute", right:0, bottom:"110%", marginBottom:4, borderRadius:12, overflow:"hidden", zIndex:9999, background:"#0f172a", border:"1px solid rgba(255,255,255,0.15)", minWidth:160, boxShadow:"0 -4px 40px rgba(0,0,0,0.8)" }}>
                    <button onClick={() => openModal("edit",    p)} style={{ width:"100%", padding:"10px 16px", textAlign:"left", fontSize:13, fontWeight:600, color:"#60a5fa", background:"none", border:"none", cursor:"pointer" }}>✎ Edit Price</button>
                    <button onClick={() => openModal("batches", p)} style={{ width:"100%", padding:"10px 16px", textAlign:"left", fontSize:13, fontWeight:600, color:"#a78bfa", background:"none", border:"1px solid rgba(255,255,255,0.05)", borderLeft:"none", borderRight:"none", cursor:"pointer" }}>📦 View Batches</button>
                    <button onClick={() => openModal("restock", p)} style={{ width:"100%", padding:"10px 16px", textAlign:"left", fontSize:13, fontWeight:600, color:"#34d399", background:"none", border:"none", borderBottom:"1px solid rgba(255,255,255,0.05)", cursor:"pointer" }}>↑ Restock</button>
                    {(!p.expiry_date || new Date(p.expiry_date) >= new Date()) ? (
                      <button onClick={() => openModal("sell", p)} style={{ width:"100%", padding:"10px 16px", textAlign:"left", fontSize:13, fontWeight:600, color:"#fbbf24", background:"none", border:"none", borderBottom:"1px solid rgba(255,255,255,0.05)", cursor:"pointer" }}>✓ Sell</button>
                    ) : (
                      <div style={{ width:"100%", padding:"10px 16px", fontSize:13, fontWeight:600, color:"rgba(255,255,255,0.2)", borderBottom:"1px solid rgba(255,255,255,0.05)", cursor:"not-allowed" }}>✓ Sell (blocked — expired)</div>
                    )}
                    <button onClick={() => handleDelete(p.id, p.product_name, p.quantity)} style={{ width:"100%", padding:"10px 16px", textAlign:"left", fontSize:13, fontWeight:600, color:"#f87171", background:"none", border:"none", cursor:"pointer" }}>✕ Delete</button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Modals ── */}

      {modal?.type === "edit" && (
        <Modal title={`Edit: ${modal.product.product_name}`} onClose={closeModal}>
          <label style={{ fontSize:11, fontWeight:600, color:"rgba(255,255,255,0.5)", display:"block", marginBottom:6 }}>Selling Price (₹)</label>
          <input type="number" value={editPrice} onChange={e => setEditPrice(e.target.value)} style={{ ...inp, marginBottom:20 }} />
          <div style={{ display:"flex", gap:12 }}>
            <button onClick={handleUpdate} style={{ flex:1, padding:"10px", borderRadius:10, border:"none", background:"#10b981", color:"#fff", fontWeight:700, cursor:"pointer" }}>Update</button>
            <button onClick={closeModal}   style={{ flex:1, padding:"10px", borderRadius:10, border:"1px solid rgba(255,255,255,0.1)", background:"transparent", color:"rgba(255,255,255,0.5)", fontWeight:700, cursor:"pointer" }}>Cancel</button>
          </div>
        </Modal>
      )}

      {modal?.type === "batches" && (
        <Modal title={`Batches: ${modal.product.product_name}`} onClose={closeModal}>
          {batches.length === 0 ? (
            <p style={{ color:"rgba(255,255,255,0.4)", fontSize:13, textAlign:"center", padding:"20px 0" }}>No batch data — add stock via Restock to create batches</p>
          ) : (
            <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
              {batches.map((b, i) => {
                const dl      = b.expiry_date ? Math.ceil((new Date(b.expiry_date) - new Date()) / (1000*60*60*24)) : null;
                const isExp   = dl !== null && dl < 0;
                const color   = isExp ? "#f87171" : dl !== null ? (dl <= 2 ? "#fb923c" : dl <= 5 ? "#fbbf24" : "#86efac") : "#6ee7f7";
                const loss    = b.quantity * (b.cost_price || modal.product.cost_price);
                return (
                  <div key={b.id} style={{ padding:"14px 16px", borderRadius:12, background: isExp ? "rgba(248,113,113,0.06)" : "rgba(255,255,255,0.03)", border:`1px solid ${isExp ? "rgba(248,113,113,0.3)" : color+"33"}` }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:8 }}>
                      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                        <span style={{ fontWeight:700, fontSize:13, color }}>{b.batch_number}</span>
                        {isExp
                          ? <span style={{ fontSize:9, fontWeight:800, padding:"2px 8px", borderRadius:20, background:"rgba(248,113,113,0.15)", color:"#f87171", border:"1px solid rgba(248,113,113,0.3)" }}>☠ EXPIRED</span>
                          : i === 0
                            ? <span style={{ fontSize:9, fontWeight:700, padding:"2px 8px", borderRadius:20, background:"rgba(110,231,247,0.1)", color:"#6ee7f7" }}>SELL FIRST (FEFO)</span>
                            : null
                        }
                      </div>
                      {isExp && (
                        <button onClick={async () => {
                          if (!confirm(`Write off ${b.batch_number}?

${b.quantity} ${modal.product.unit} × ₹${b.cost_price || modal.product.cost_price} = ₹${loss} loss

This batch will be permanently removed.`)) return;
                          try {
                            await writeOffBatch(modal.product.id, b.id);
                            alert(`✅ ${b.batch_number} written off!
Loss recorded: ₹${loss}`);
                            closeModal();
                          } catch(e) {
                            alert("❌ Write off failed: " + (e?.response?.data?.detail || e.message));
                          }
                        }} style={{ padding:"5px 12px", borderRadius:8, border:"1px solid rgba(248,113,113,0.4)", background:"rgba(248,113,113,0.1)", color:"#f87171", fontSize:11, fontWeight:800, cursor:"pointer" }}>
                          ✕ Write Off
                        </button>
                      )}
                    </div>
                    <div style={{ display:"flex", gap:14, fontSize:12, color:"rgba(255,255,255,0.5)", flexWrap:"wrap" }}>
                      <span>Qty: <strong style={{ color: isExp?"rgba(255,255,255,0.4)":"#fff" }}>{b.quantity} {modal.product.unit}</strong></span>
                      <span>Expiry: <strong style={{ color }}>{formatDate(b.expiry_date)} {dl !== null ? `(${isExp ? Math.abs(dl)+"d ago ☠" : dl+"d left"})` : "—"}</strong></span>
                      <span>Cost: <strong style={{ color:"#fff" }}>₹{b.cost_price}</strong></span>
                      <span>Sell: <strong style={{ color:"#6ee7f7" }}>₹{b.selling_price || modal.product.selling_price}</strong></span>
                      {isExp && <span style={{ color:"#f87171", fontWeight:700 }}>Loss if written off: ₹{loss}</span>}
                    </div>
                  </div>
                );
              })}
              <div style={{ fontSize:11, color:"rgba(255,255,255,0.3)", marginTop:4, fontStyle:"italic" }}>
                🤖 FEFO: Sells from earliest expiry first. Expired batches are skipped automatically.
              </div>
            </div>
          )}
        </Modal>
      )}

      {modal?.type === "restock" && (
        <Modal title={`Restock: ${modal.product.product_name}`} onClose={closeModal}>

          {/* Current stock info */}
          <div style={{ display:"flex", gap:16, marginBottom:14, padding:"10px 14px", borderRadius:10, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.08)" }}>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:18, fontWeight:800, color:"#6ee7f7" }}>{modal.product.quantity}</div>
              <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>{modal.product.unit} current</div>
            </div>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:18, fontWeight:800, color:"rgba(255,255,255,0.7)" }}>₹{modal.product.cost_price}</div>
              <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>current cost</div>
            </div>
            <div style={{ textAlign:"center" }}>
              <div style={{ fontSize:18, fontWeight:800, color:"rgba(255,255,255,0.7)" }}>₹{modal.product.selling_price}</div>
              <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>current price</div>
            </div>
          </div>

          {/* Existing batches */}
          {batches.length > 0 && (
            <div style={{ marginBottom:14, padding:"10px 14px", borderRadius:10, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.08)" }}>
              <div style={{ fontSize:11, fontWeight:700, color:"rgba(255,255,255,0.4)", marginBottom:8, textTransform:"uppercase", letterSpacing:0.5 }}>Existing Batches</div>
              {batches.map(b => (
                <div key={b.id} style={{ fontSize:11, color:"rgba(255,255,255,0.5)", marginBottom:4, display:"flex", gap:12 }}>
                  <span style={{ color:"#6ee7f7", minWidth:90 }}>{b.batch_number}</span>
                  <span>{b.quantity} {modal.product.unit}</span>
                  <span>Exp: {formatDate(b.expiry_date)}</span>
                  <span>₹{b.cost_price} cost</span>
                </div>
              ))}
            </div>
          )}

          {/* New batch fields — 2x2 grid */}
          <div style={{ fontSize:12, fontWeight:700, color:"#6ee7f7", marginBottom:10 }}>New Batch Details</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:12, marginBottom:12 }}>

            <div>
              <label style={{ fontSize:11, fontWeight:600, color:"rgba(255,255,255,0.45)", display:"block", marginBottom:5 }}>Quantity *</label>
              <input type="number" min="1" value={qty} onChange={e => setQty(e.target.value)} placeholder={`e.g. 50 ${modal.product.unit}`} style={inp} />
            </div>

            <div>
              <label style={{ fontSize:11, fontWeight:600, color:"rgba(255,255,255,0.45)", display:"block", marginBottom:5 }}>
                Expiry Date * <span style={{ color:"#fbbf24", fontSize:10 }}>(this batch only)</span>
              </label>
              <input type="date" value={newExpiry} onChange={e => setNewExpiry(e.target.value)} style={{ ...inp, colorScheme:"dark" }} />
            </div>

            <div>
              <label style={{ fontSize:11, fontWeight:600, color:"rgba(255,255,255,0.45)", display:"block", marginBottom:5 }}>
                Cost Price (₹) <span style={{ color:"rgba(255,255,255,0.3)", fontSize:10 }}>change if supplier raised</span>
              </label>
              <input type="number" min="0" step="0.01" value={newCost} onChange={e => setNewCost(e.target.value)} placeholder={`₹${modal.product.cost_price}`} style={inp} />
            </div>

            <div>
              <label style={{ fontSize:11, fontWeight:600, color:"rgba(255,255,255,0.45)", display:"block", marginBottom:5 }}>
                Selling Price (₹) <span style={{ color:"rgba(255,255,255,0.3)", fontSize:10 }}>change if MRP changed</span>
              </label>
              <input type="number" min="0" step="0.01" value={newSellPrice} onChange={e => setNewSellPrice(e.target.value)} placeholder={`₹${modal.product.selling_price}`} style={inp} />
            </div>
          </div>

          {/* Live margin preview */}
          {newCost && newSellPrice && Number(newSellPrice) > 0 && (
            <div style={{ marginBottom:14, padding:"10px 14px", borderRadius:10, display:"flex", gap:20, background: Number(newSellPrice) >= Number(newCost) ? "rgba(134,239,172,0.06)" : "rgba(248,113,113,0.06)", border: Number(newSellPrice) >= Number(newCost) ? "1px solid rgba(134,239,172,0.2)" : "1px solid rgba(248,113,113,0.2)" }}>
              <div style={{ textAlign:"center" }}>
                <div style={{ fontSize:16, fontWeight:800, color: Number(newSellPrice) >= Number(newCost) ? "#86efac" : "#f87171" }}>
                  {Number(newSellPrice) > 0 ? Math.round(((newSellPrice - newCost) / newSellPrice) * 100) : 0}%
                </div>
                <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>margin</div>
              </div>
              <div style={{ textAlign:"center" }}>
                <div style={{ fontSize:16, fontWeight:800, color:"#6ee7f7" }}>₹{(newSellPrice - newCost).toFixed(2)}</div>
                <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>profit/unit</div>
              </div>
              {(Number(newCost) !== modal.product.cost_price || Number(newSellPrice) !== modal.product.selling_price) && (
                <div style={{ fontSize:11, color:"#fbbf24", display:"flex", alignItems:"center" }}>
                  ⚠️ Price changed from previous batch — product price will be updated
                </div>
              )}
            </div>
          )}

          <div style={{ padding:"9px 14px", borderRadius:10, background:"rgba(110,231,247,0.04)", border:"1px solid rgba(110,231,247,0.12)", fontSize:11, color:"rgba(255,255,255,0.45)", marginBottom:16, lineHeight:1.6 }}>
            🤖 A new batch is created with these details. Selling always deducts earliest expiry first (FEFO).
          </div>

          <div style={{ display:"flex", gap:12 }}>
            <button onClick={handleRestock} style={{ flex:1, padding:"10px", borderRadius:10, border:"none", background:"#10b981", color:"#fff", fontWeight:700, cursor:"pointer" }}>+ Add Stock</button>
            <button onClick={closeModal}    style={{ flex:1, padding:"10px", borderRadius:10, border:"1px solid rgba(255,255,255,0.1)", background:"transparent", color:"rgba(255,255,255,0.5)", fontWeight:700, cursor:"pointer" }}>Cancel</button>
          </div>
        </Modal>
      )}

      {modal?.type === "sell" && (
        <Modal title={`Sell: ${modal.product.product_name}`} onClose={closeModal}>

          {/* Stock summary */}
          <div style={{ display:"flex", gap:12, marginBottom:14 }}>
            <div style={{ flex:1, padding:"10px 14px", borderRadius:10, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.08)", textAlign:"center" }}>
              <div style={{ fontSize:20, fontWeight:800, color:"#6ee7f7" }}>{modal.product.quantity}</div>
              <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)", marginTop:2 }}>{modal.product.unit} available</div>
            </div>
            <div style={{ flex:1, padding:"10px 14px", borderRadius:10, background:"rgba(255,255,255,0.03)", border:"1px solid rgba(255,255,255,0.08)", textAlign:"center" }}>
              <div style={{ fontSize:20, fontWeight:800, color:"rgba(255,255,255,0.6)" }}>{batches.length}</div>
              <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)", marginTop:2 }}>batches</div>
            </div>
          </div>

          {/* Qty input */}
          <label style={{ fontSize:11, fontWeight:600, color:"rgba(255,255,255,0.45)", display:"block", marginBottom:6, textTransform:"uppercase", letterSpacing:0.5 }}>Quantity to Sell</label>
          <input type="number" min="1" max={modal.product.quantity} value={qty}
            onChange={e => setQty(e.target.value)}
            placeholder={`Max ${modal.product.quantity} ${modal.product.unit}`}
            style={{ ...inp, marginBottom:14 }} />

          {/* Live FEFO breakdown preview */}
          {qty > 0 && batches.length > 0 && (() => {
            let rem = Number(qty);
            const rows = [];
            let totalRev = 0, totalCost = 0;
            for (const b of batches) {
              if (rem <= 0) break;
              const deduct   = Math.min(b.quantity, rem);
              const sellP    = b.selling_price || modal.product.selling_price;
              const costP    = b.cost_price    || modal.product.cost_price;
              const rev      = +(deduct * sellP).toFixed(2);
              const cst      = +(deduct * costP).toFixed(2);
              totalRev      += rev;
              totalCost     += cst;
              rows.push({ ...b, deduct, sellP, costP, rev, cst, profit: +(rev - cst).toFixed(2) });
              rem -= deduct;
            }
            const totalProfit = +(totalRev - totalCost).toFixed(2);
            return (
              <div style={{ marginBottom:14 }}>
                <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:1, color:"rgba(255,255,255,0.35)", marginBottom:8 }}>
                  🤖 FEFO Auto-Breakdown Preview
                </div>
                <div style={{ display:"flex", flexDirection:"column", gap:6, marginBottom:10 }}>
                  {rows.map((r, i) => (
                    <div key={r.id} style={{ padding:"10px 14px", borderRadius:10, background:"rgba(248,113,113,0.07)", border:"1px solid rgba(248,113,113,0.2)" }}>
                      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:4 }}>
                        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                          <span style={{ fontWeight:700, fontSize:12, color:"#6ee7f7" }}>{r.batch_number}</span>
                          {i === 0 && <span style={{ fontSize:9, fontWeight:700, padding:"1px 6px", borderRadius:20, background:"rgba(110,231,247,0.12)", color:"#6ee7f7" }}>FIRST</span>}
                        </div>
                        <span style={{ fontSize:11, fontWeight:700, color:"#f87171" }}>−{r.deduct} {modal.product.unit}</span>
                      </div>
                      <div style={{ display:"flex", gap:14, fontSize:11, color:"rgba(255,255,255,0.45)" }}>
                        <span>@ ₹{r.sellP}/unit</span>
                        <span>Revenue: <strong style={{ color:"#86efac" }}>₹{r.rev}</strong></span>
                        <span>Cost: <strong style={{ color:"rgba(255,255,255,0.6)" }}>₹{r.cst}</strong></span>
                        <span>Profit: <strong style={{ color:"#6ee7f7" }}>₹{r.profit}</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
                {/* Totals */}
                <div style={{ padding:"10px 14px", borderRadius:10, background:"rgba(134,239,172,0.06)", border:"1px solid rgba(134,239,172,0.2)", display:"flex", gap:20 }}>
                  <div style={{ textAlign:"center" }}>
                    <div style={{ fontSize:16, fontWeight:800, color:"#86efac" }}>₹{totalRev.toFixed(2)}</div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>Total Revenue</div>
                  </div>
                  <div style={{ textAlign:"center" }}>
                    <div style={{ fontSize:16, fontWeight:800, color:"rgba(255,255,255,0.6)" }}>₹{totalCost.toFixed(2)}</div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>Total Cost</div>
                  </div>
                  <div style={{ textAlign:"center" }}>
                    <div style={{ fontSize:16, fontWeight:800, color:"#6ee7f7" }}>₹{totalProfit.toFixed(2)}</div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>Total Profit</div>
                  </div>
                  <div style={{ textAlign:"center" }}>
                    <div style={{ fontSize:16, fontWeight:800, color:"#fbbf24" }}>
                      {totalRev > 0 ? Math.round((totalProfit / totalRev) * 100) : 0}%
                    </div>
                    <div style={{ fontSize:10, color:"rgba(255,255,255,0.35)" }}>Margin</div>
                  </div>
                </div>
              </div>
            );
          })()}

          <div style={{ display:"flex", gap:12 }}>
            <button onClick={handleSell} style={{ flex:1, padding:"10px", borderRadius:10, border:"none", background:"#f59e0b", color:"#fff", fontWeight:800, cursor:"pointer" }}>
              ✓ Confirm Sale
            </button>
            <button onClick={closeModal} style={{ flex:1, padding:"10px", borderRadius:10, border:"1px solid rgba(255,255,255,0.1)", background:"transparent", color:"rgba(255,255,255,0.5)", fontWeight:700, cursor:"pointer" }}>
              Cancel
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
