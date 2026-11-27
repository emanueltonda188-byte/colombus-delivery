/* Colombus Delivery — customer app logic.
   Data lives in localStorage (same-browser demo, like the original).
   Real M-Pesa (Daraja STK push) plugs in at PAYMENT_CONFIG below. */
const DELIVERY_FEE = 20;
const LS_PRODUCTS = "colombus_products";
const LS_ORDERS = "colombus_orders";
const LS_SAVED = "colombus_saved";

/* Payment: 'demo' simulates the M-Pesa prompt and confirms it.
   To go live, set mode to 'daraja' and set apiBase to your deployed API URL
   (the Vercel deployment of the /api folder in this repo), then add the
   Daraja + Supabase env vars in Vercel — see README.md. Never put API
   secrets in this file. */
const PAYMENT_CONFIG = {
  mode: "demo",
  apiBase: "https://colombus-delivery-api.vercel.app",
};

const DEFAULT_PRODUCTS = [
  { id: "maize",     name: "Maize",      price: 45,  unit: "kg",   emoji: "🌽" },
  { id: "potatoes",  name: "Potatoes",   price: 45,  unit: "kg",   emoji: "🥔" },
  { id: "rice",      name: "Rice",       price: 180, unit: "kg",   emoji: "🍚" },
  { id: "sugar",     name: "Sugar",      price: 165, unit: "kg",   emoji: "🧂" },
  { id: "oil",       name: "Cooking Oil", price: 380, unit: "L",   emoji: "🫗" },
  { id: "eggs",      name: "Eggs",       price: 20,  unit: "pc",   emoji: "🥚" },
  { id: "bread",     name: "Bread",      price: 70,  unit: "pc",   emoji: "🍞" },
  { id: "milk",      name: "Milk",       price: 60,  unit: "500ml", emoji: "🥛" },
];

const STATUSES = ["Placed", "Paid", "Preparing", "On the way", "Delivered"];
const KES = n => "KES " + Number(n).toLocaleString("en-KE");

function load(key, fallback) {
  try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; }
  catch { return fallback; }
}
function save(key, val) { localStorage.setItem(key, JSON.stringify(val)); }

function getProducts() {
  let p = load(LS_PRODUCTS, null);
  if (!p || !p.length) { p = DEFAULT_PRODUCTS; save(LS_PRODUCTS, p); }
  return p;
}
function getOrders() { return load(LS_ORDERS, []); }
function saveOrders(o) { save(LS_ORDERS, o); }
function getSaved() { return load(LS_SAVED, []); }
function saveSaved(s) { save(LS_SAVED, s); }

function makeOrderId() {
  return Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0");
}
function findProduct(id) { return getProducts().find(p => p.id === id); }

/* ---------- Products grid ---------- */
function renderProducts() {
  const grid = document.getElementById("product-grid");
  if (!grid) return;
  const saved = getSaved();
  grid.innerHTML = getProducts().map(p => `
    <div class="card">
      <div class="emoji">${p.emoji}</div>
      <h3>${p.name}</h3>
      <div class="price">${KES(p.price)}/${p.unit}</div>
      <div class="row">
        <button class="btn btn-green" onclick="openOrder('${p.id}')">Buy</button>
        <button class="icon-btn ${saved.includes(p.id) ? "saved" : ""}"
          title="Save item" onclick="toggleSave('${p.id}')">⭐</button>
      </div>
    </div>`).join("");
}
function toggleSave(id) {
  let s = getSaved();
  s = s.includes(id) ? s.filter(x => x !== id) : [...s, id];
  saveSaved(s);
  renderProducts();
  renderSaved();
}

/* ---------- Saved + History views ---------- */
function renderSaved() {
  const el = document.getElementById("saved-list");
  if (!el) return;
  const items = getSaved().map(findProduct).filter(Boolean);
  el.innerHTML = items.length ? items.map(p => `
    <div class="card" style="margin-bottom:10px">
      <div class="emoji">${p.emoji}</div>
      <h3>${p.name}</h3>
      <div class="price">${KES(p.price)}/${p.unit}</div>
      <button class="btn btn-green" onclick="openOrder('${p.id}')">Buy</button>
    </div>`).join("")
    : `<div class="empty">No saved items yet. Tap ⭐ on any product to save it here.</div>`;
}
function renderHistory() {
  const el = document.getElementById("history-list");
  if (!el) return;
  const orders = getOrders().slice().reverse();
  el.innerHTML = orders.length ? orders.map(orderCardHtml).join("")
    : `<div class="empty">No orders yet. Your orders will show up here.</div>`;
}
function statusBadge(status) {
  const cls = "badge-" + status.toLowerCase().replace(/ /g, "-");
  return `<span class="badge ${cls}">${status}</span>`;
}
function orderCardHtml(o) {
  const idx = STATUSES.indexOf(o.status);
  const steps = STATUSES.map((s, i) => {
    const cls = i < idx ? "done" : (i === idx ? "current" : "");
    return `<li class="${cls}">${s}</li>`;
  }).join("");
  return `
  <div class="order-card">
    <h3>Order #${o.id} ${statusBadge(o.status)}</h3>
    <div class="line">📦 ${o.item} (x${o.qty}) — ${o.shop}</div>
    <div class="line">📍 ${o.hostel}, Room ${o.room}</div>
    <div class="line">🛒 Goods Total: ${KES(o.goodsTotal)} ${o.paidInFull ? "(paid)" : "(Pay on delivery)"}</div>
    <div class="paid-line">🚚 Delivery Fee: ${KES(DELIVERY_FEE)}
      ${o.feePaid ? `<span class="ok">✅ Paid</span>` : `<span class="no">❌ Not paid</span>`}</div>
    <div class="line muted">${new Date(o.createdAt).toLocaleString("en-KE")}</div>
    <ul class="timeline">${steps}</ul>
  </div>`;
}

/* ---------- Order modal ---------- */
let currentProduct = null;
function openOrder(productId) {
  currentProduct = productId ? findProduct(productId) : null;
  const m = document.getElementById("order-modal");
  const itemInput = document.getElementById("f-item");
  const priceInput = document.getElementById("f-price");
  const qtyInput = document.getElementById("f-qty");
  if (currentProduct) {
    itemInput.value = `${currentProduct.name} ${currentProduct.price}/${currentProduct.unit}`;
    priceInput.value = currentProduct.price;
  } else {
    itemInput.value = "General Order";
    priceInput.value = 0;
  }
  qtyInput.value = 1;
  hideMsg();
  updateTotals();
  m.classList.add("open");
}
function closeOrder() {
  document.getElementById("order-modal").classList.remove("open");
}
function updateTotals() {
  const price = Number(document.getElementById("f-price").value) || 0;
  const qty = Number(document.getElementById("f-qty").value) || 1;
  const goods = price * qty;
  const full = document.querySelector('input[name="pay"]:checked').value === "full";
  const payNow = full ? goods + DELIVERY_FEE : DELIVERY_FEE;
  document.getElementById("t-goods").textContent = KES(goods);
  document.getElementById("t-fee").textContent = KES(DELIVERY_FEE);
  document.getElementById("t-total").textContent = KES(goods + DELIVERY_FEE);
  document.getElementById("pay-btn").textContent =
    `Pay ${KES(payNow)} & Place Order`;
}
function showError(msg) {
  const e = document.getElementById("order-error");
  e.textContent = msg; e.classList.add("show");
}
function showSuccess(msg) {
  const s = document.getElementById("order-success");
  s.textContent = msg; s.classList.add("show");
}
function hideMsg() {
  document.getElementById("order-error").classList.remove("show");
  document.getElementById("order-success").classList.remove("show");
}
function useMyLocation() {
  const out = document.getElementById("loc-msg");
  if (!navigator.geolocation) { out.textContent = "❌ Geolocation is not supported on this device."; return; }
  out.textContent = "📍 Getting your location…";
  navigator.geolocation.getCurrentPosition(
    pos => {
      out.textContent = `📍 Pinned: ${pos.coords.latitude.toFixed(5)}, ${pos.coords.longitude.toFixed(5)}`;
      document.getElementById("f-hostel").value =
        document.getElementById("f-hostel").value || "Pinned location";
    },
    () => { out.textContent = "❌ Location permission denied. Allow Location for this app in phone Settings, then tap again."; }
  );
}

/* Sends the M-Pesa prompt and waits for the result.
   Demo mode: waits ~2.5s and confirms (no real charge, no real prompt).
   Daraja mode: POSTs to the backend, which sends a real STK push, then
   polls the payment status until Safaricom's callback lands (up to ~90s). */
async function sendMpesaPrompt(phone, amount, orderId) {
  if (PAYMENT_CONFIG.mode !== "daraja") {
    await new Promise(r => setTimeout(r, 2500));
    return { ok: true };
  }
  const base = PAYMENT_CONFIG.apiBase.replace(/\/$/, "");
  const r = await fetch(`${base}/api/stk-push`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ phone, amount, orderId }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.checkoutRequestId) {
    return { ok: false, error: data.error || "Could not send M-Pesa prompt." };
  }
  for (let i = 0; i < 30; i++) {
    await new Promise(r2 => setTimeout(r2, 3000));
    const s = await fetch(
      `${base}/api/payment-status?checkoutRequestId=${encodeURIComponent(data.checkoutRequestId)}`
    ).then(x => x.json()).catch(() => ({}));
    if (s.status === "success") return { ok: true };
    if (s.status === "failed") return { ok: false, error: s.resultDesc || "Payment was not completed." };
  }
  return { ok: false, error: "No answer from M-Pesa yet. Check Track to see if it went through." };
}

async function submitOrder(ev) {
  ev.preventDefault();
  hideMsg();
  const hostel = document.getElementById("f-hostel").value.trim();
  const room = document.getElementById("f-room").value.trim();
  const name = document.getElementById("f-name").value.trim();
  const shop = document.getElementById("f-shop").value.trim() || "Any Shop";
  const phone = document.getElementById("f-phone").value.trim();
  const item = document.getElementById("f-item").value.trim();
  const price = Number(document.getElementById("f-price").value) || 0;
  const qty = Number(document.getElementById("f-qty").value) || 1;
  const payMode = document.querySelector('input[name="pay"]:checked').value;

  if (!hostel || !room || !name || !phone || !item || price <= 0 || qty < 1) {
    showError("Please fill in every field — and the goods cost must be more than 0.");
    return;
  }
  if (!/^0[17]\d{8}$/.test(phone)) {
    showError("Please enter a valid Kenyan phone number, like 07XXXXXXXX.");
    return;
  }
  const goodsTotal = price * qty;
  const payNow = payMode === "full" ? goodsTotal + DELIVERY_FEE : DELIVERY_FEE;

  const orderId = makeOrderId();
  const btn = document.getElementById("pay-btn");
  btn.disabled = true;
  btn.textContent = "⏳ Processing...";
  document.getElementById("order-error").classList.remove("show");
  const status = document.getElementById("pay-status");
  status.textContent = `Sending M-Pesa prompt to ${phone}... Please approve it on your phone.`;

  const res = await sendMpesaPrompt(phone, payNow, orderId);
  btn.disabled = false;
  updateTotals();
  status.textContent = "";

  if (!res.ok) {
    showError(res.error || "You failed to pay. There will be no delivery. Please try again.");
    return;
  }
  const order = {
    id: orderId,
    phone, name, hostel, room, shop, item,
    qty, goodsTotal,
    payMode,
    feePaid: true,
    paidInFull: payMode === "full",
    status: "Paid",
    createdAt: new Date().toISOString(),
  };
  const orders = getOrders();
  orders.push(order);
  saveOrders(orders);
  renderHistory();
  showSuccess(`✅ Payment Confirmed! You paid ${KES(payNow)}. Your order is placed. Order #${order.id} — track it from the Track tab.` +
    (PAYMENT_CONFIG.mode === "demo" ? " (Demo payment — no real charge was made.)" : ""));
}

/* ---------- Track page ---------- */
function trackOrders(ev) {
  if (ev) ev.preventDefault();
  const phone = document.getElementById("t-phone").value.trim();
  const out = document.getElementById("track-results");
  const orders = getOrders().filter(o => o.phone === phone).reverse();
  out.innerHTML = orders.length
    ? orders.map(orderCardHtml).join("")
    : `<div class="empty">No orders found for ${phone || "that number"}.</div>`;
}

/* ---------- Nav / views ---------- */
function showView(view) {
  ["home", "saved", "history"].forEach(v => {
    const el = document.getElementById("view-" + v);
    if (el) el.classList.toggle("hidden", v !== view);
  });
  document.querySelectorAll(".bottom-nav [data-view]").forEach(b =>
    b.classList.toggle("active", b.dataset.view === view));
  if (view === "saved") renderSaved();
  if (view === "history") renderHistory();
  window.scrollTo(0, 0);
}

document.addEventListener("DOMContentLoaded", () => {
  renderProducts();
  renderSaved();
  renderHistory();
  if (PAYMENT_CONFIG.mode === "daraja") {
    document.querySelectorAll(".demo-note").forEach(n => n.remove());
  }
  const view = sessionStorage.getItem("colombus_view");
  if (view) { sessionStorage.removeItem("colombus_view"); showView(view); }
  const form = document.getElementById("order-form");
  if (form) {
    form.addEventListener("submit", submitOrder);
    ["f-price", "f-qty"].forEach(id =>
      document.getElementById(id).addEventListener("input", updateTotals));
    document.querySelectorAll('input[name="pay"]').forEach(r =>
      r.addEventListener("change", updateTotals));
  }
  const trackForm = document.getElementById("track-form");
  if (trackForm) trackForm.addEventListener("submit", trackOrders);
});
