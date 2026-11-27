/* Colombus Delivery — admin panel logic. */
const LS_ADMIN_PASS = "colombus_admin_pass";
const ALL_STATUSES = ["Placed", "Paid", "Preparing", "On the way", "Delivered", "Failed", "Cancelled"];

function getPasscode() { return localStorage.getItem(LS_ADMIN_PASS) || "1234"; }
function isUnlocked() { return sessionStorage.getItem("colombus_admin") === "1"; }

function showDash(show) {
  document.getElementById("admin-login").classList.toggle("hidden", show);
  document.getElementById("admin-dash").classList.toggle("hidden", !show);
  if (show) { renderStats(); renderAdminOrders(); renderAdminProducts(); }
}
function lockAdmin() {
  sessionStorage.removeItem("colombus_admin");
  showDash(false);
}

function renderStats() {
  const orders = getOrders();
  const paid = orders.filter(o => o.feePaid);
  document.getElementById("stat-orders").textContent = orders.length;
  document.getElementById("stat-paid").textContent = paid.length;
  document.getElementById("stat-goods").textContent =
    KES(orders.reduce((s, o) => s + o.goodsTotal, 0));
  document.getElementById("stat-fees").textContent =
    KES(paid.length * DELIVERY_FEE);
}

function renderAdminOrders() {
  const filter = document.getElementById("status-filter").value;
  const orders = getOrders().slice().reverse()
    .filter(o => !filter || o.status === filter);
  const body = document.getElementById("admin-orders");
  document.getElementById("no-orders").classList.toggle("hidden", orders.length > 0);
  body.innerHTML = orders.map(o => `
    <tr>
      <td><b>#${o.id}</b><br><span class="muted">${new Date(o.createdAt).toLocaleString("en-KE")}</span></td>
      <td>${o.name}<br>${o.phone}<br><span class="muted">${o.hostel}, Room ${o.room}</span></td>
      <td>${o.item} (x${o.qty})<br><span class="muted">${o.shop}</span></td>
      <td>${KES(o.goodsTotal + DELIVERY_FEE)}<br>
        <span class="muted">Fee: ${o.feePaid ? "✅ Paid" : "❌ Unpaid"}</span></td>
      <td>
        <select onchange="setOrderStatus('${o.id}', this.value)">
          ${ALL_STATUSES.map(s =>
            `<option ${s === o.status ? "selected" : ""}>${s}</option>`).join("")}
        </select>
      </td>
    </tr>`).join("");
}
function setOrderStatus(id, status) {
  const orders = getOrders();
  const o = orders.find(x => x.id === id);
  if (!o) return;
  o.status = status;
  if (status === "Paid") o.feePaid = true;
  if (status === "Failed" || status === "Cancelled") o.feePaid = false;
  saveOrders(orders);
  renderStats();
  renderAdminOrders();
}

function renderAdminProducts() {
  const el = document.getElementById("admin-products");
  el.innerHTML = getProducts().map(p => `
    <div class="order-card" style="margin-bottom:8px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <span>${p.emoji} <b>${p.name}</b> — ${KES(p.price)}/${p.unit}</span>
        <span>
          <button class="btn btn-secondary btn-small" onclick="editProduct('${p.id}')">Edit</button>
          <button class="btn btn-danger btn-small" onclick="deleteProduct('${p.id}')">Delete</button>
        </span>
      </div>
    </div>`).join("");
}
function editProduct(id) {
  const p = findProduct(id);
  if (!p) return;
  const name = prompt("Product name:", p.name);
  if (name === null) return;
  const price = prompt("Price in KES:", String(p.price));
  if (price === null) return;
  const unit = prompt("Unit (kg, L, pc…):", p.unit);
  if (unit === null) return;
  const products = getProducts();
  const target = products.find(x => x.id === id);
  target.name = name.trim() || target.name;
  target.price = Math.max(1, Number(price) || target.price);
  target.unit = (unit || target.unit).trim();
  save(LS_PRODUCTS, products);
  renderAdminProducts();
}
function deleteProduct(id) {
  if (!confirm("Delete this product from the shop?")) return;
  save(LS_PRODUCTS, getProducts().filter(p => p.id !== id));
  renderAdminProducts();
}
function clearOrders() {
  if (!confirm("Delete ALL orders? This cannot be undone.")) return;
  saveOrders([]);
  renderStats();
  renderAdminOrders();
}

document.addEventListener("DOMContentLoaded", () => {
  showDash(isUnlocked());

  document.getElementById("login-form").addEventListener("submit", ev => {
    ev.preventDefault();
    const input = document.getElementById("passcode").value;
    if (input === getPasscode()) {
      sessionStorage.setItem("colombus_admin", "1");
      document.getElementById("login-error").classList.remove("show");
      showDash(true);
    } else {
      const e = document.getElementById("login-error");
      e.textContent = "Wrong passcode. Try again.";
      e.classList.add("show");
    }
  });

  document.getElementById("add-product-form").addEventListener("submit", ev => {
    ev.preventDefault();
    const name = document.getElementById("np-name").value.trim();
    const price = Number(document.getElementById("np-price").value);
    const unit = document.getElementById("np-unit").value.trim() || "pc";
    const emoji = document.getElementById("np-emoji").value.trim() || "🛍️";
    if (!name || !price) return;
    const products = getProducts();
    products.push({
      id: "p" + Date.now().toString(36),
      name, price, unit, emoji,
    });
    save(LS_PRODUCTS, products);
    ev.target.reset();
    document.getElementById("np-emoji").value = "🛍️";
    document.getElementById("np-unit").value = "kg";
    renderAdminProducts();
  });

  document.getElementById("pass-form").addEventListener("submit", ev => {
    ev.preventDefault();
    const v = document.getElementById("new-pass").value.trim();
    if (v.length < 4) { alert("Passcode must be at least 4 characters."); return; }
    localStorage.setItem(LS_ADMIN_PASS, v);
    document.getElementById("new-pass").value = "";
    alert("Passcode changed.");
  });
});
