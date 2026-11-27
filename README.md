# Colombus Delivery — clone + admin

A rebuild of [Colombus Delivery](https://colombus.onrender.com) — a mobile-first
web app for ordering groceries and goods to a hostel room (flat KES 20 delivery
fee, M-Pesa payment) — **plus an admin panel the original doesn't have**.

Built from a live walkthrough and test orders on the original site on 27 Nov 2026.

## What's inside

| File | What it is |
| --- | --- |
| `index.html` | Customer shop: products, order form, Saved, History |
| `track.html` | Track orders by phone number |
| `admin.html` | Admin panel (passcode protected) |
| `app.js` | Shop logic: products, orders, simulated payment, tracking |
| `admin.js` | Admin logic: stats, order status, product manager |
| `styles.css` | All styling (mobile-first) |

## Bugs from the original — fixed here

- ✅ **Every item has a real name and a KES price.** The original's second
  product was literally called "45/kg" (it was potatoes).
- ✅ **Buy auto-fills the price.** The original left "Total Cost Goods" at 0
  and made the customer type it.
- ✅ **Saved and History actually work** (localStorage). The original's nav
  buttons just said "coming soon".
- ✅ **Track page is not a dead end** — it has a back link and the bottom nav.
- ✅ **Payment wording is clear.** Option 2 now says "Pay full total now
  (goods + KES 20 delivery)" and the button shows the real amount to pay.
- ✅ **"✅ Paid" only shows when payment really happened.** The original
  showed the delivery fee as paid on a *failed* order.
- ✅ **Order number on the confirmation screen.** The original never showed one.
- ✅ **Delivery-stage timeline** on every order: Placed → Paid → Preparing →
  On the way → Delivered.
- ✅ **Desktop layout** is constrained to a centred column instead of
  stretching full-width.
- ✅ **Consistent spelling**: Colombus everywhere.

## Admin panel

Open `admin.html`. Default passcode is **1234** — change it in Settings after
your first sign in.

- Stats: total orders, paid orders, goods value, delivery fees collected
- Orders table: filter by status, change any order's status with a dropdown
  (marking an order Failed/Cancelled also clears its "Paid" flag)
- Products: add, edit (name/price/unit) and delete shop items
- Settings: change passcode, clear all orders

## Payment — demo mode

This build **simulates** the M-Pesa prompt: it waits ~2.5 seconds and confirms
the payment, clearly labelled "Demo payment — no real charge was made."
No real money moves.

To go live with real M-Pesa (Daraja STK push), you need a small backend —
the browser can't hold Daraja credentials safely. The integration point is
`sendMpesaPrompt()` in `app.js` and `PAYMENT_CONFIG` at the top of that file.
Set `mode: "daraja"` and point it at your backend endpoint, which should:
1. take `{ phone, amount }`,
2. call Daraja's STK push with your shortcode/passkey,
3. return `{ ok: true }` only after the callback confirms payment.

## Storage — demo scope

Orders, products and saved items live in the browser's `localStorage`, so the
shop and the admin panel share data **on the same device/browser only**.
That matches how the original behaved in testing. For live shared data
(admin on one phone, customers on theirs), connect a backend — the free route
is Supabase: one `orders` table and one `products` table, with the admin
reading/writing them instead of localStorage.

## Run it

No build step. Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Live demo (GitHub Pages): https://emanueltonda188-byte.github.io/colombus-delivery/
