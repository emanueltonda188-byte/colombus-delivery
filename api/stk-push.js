// Colombus Delivery — Daraja STK push endpoint (Vercel serverless function).
// POST { phone, amount, orderId } -> sends a real M-Pesa prompt to the phone.
// Zero dependencies: uses fetch only (Supabase via its REST API).
// Env vars (set in Vercel, NEVER in this repo):
//   DARAJA_CONSUMER_KEY, DARAJA_CONSUMER_SECRET — from developer.safaricom.co.ke
//   DARAJA_SHORTCODE — your Lipa na M-Pesa Online shortcode (paybill/till)
//   DARAJA_PASSKEY — the passkey for that shortcode
//   DARAJA_ENV — "sandbox" (default) or "production"
//   SUPABASE_URL, SUPABASE_SERVICE_KEY — payment-status store
//   APP_BASE_URL — e.g. https://colombus-delivery-api.vercel.app (for the callback URL)

const BASE = {
  sandbox: "https://sandbox.safaricom.co.ke",
  production: "https://api.safaricom.co.ke",
};

function to254(phone) {
  const p = String(phone).replace(/\s+/g, "");
  if (/^254[17]\d{8}$/.test(p)) return p;
  if (/^0[17]\d{8}$/.test(p)) return "254" + p.slice(1);
  return null;
}
function timestamp() {
  const d = new Date();
  const pad = n => String(n).padStart(2, "0");
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
}
async function darajaToken() {
  const env = process.env.DARAJA_ENV || "sandbox";
  const key = process.env.DARAJA_CONSUMER_KEY;
  const secret = process.env.DARAJA_CONSUMER_SECRET;
  const auth = Buffer.from(`${key}:${secret}`).toString("base64");
  const r = await fetch(`${BASE[env]}/oauth/v1/generate?grant_type=client_credentials`, {
    headers: { Authorization: `Basic ${auth}` },
  });
  const data = await r.json();
  if (!data.access_token) throw new Error("Daraja token failed: " + JSON.stringify(data));
  return data.access_token;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const { phone, amount, orderId } = req.body || {};
    const phone254 = to254(phone);
    if (!phone254) return res.status(400).json({ error: "Invalid phone number" });
    if (!amount || Number(amount) < 1) return res.status(400).json({ error: "Invalid amount" });

    const env = process.env.DARAJA_ENV || "sandbox";
    const shortcode = process.env.DARAJA_SHORTCODE;
    const passkey = process.env.DARAJA_PASSKEY;
    const ts = timestamp();
    const password = Buffer.from(`${shortcode}${passkey}${ts}`).toString("base64");
    const host = process.env.APP_BASE_URL || `https://${req.headers.host}`;
    const token = await darajaToken();

    const r = await fetch(`${BASE[env]}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: shortcode,
        Password: password,
        Timestamp: ts,
        TransactionType: "CustomerPayBillOnline",
        Amount: Math.round(Number(amount)),
        PartyA: phone254,
        PartyB: shortcode,
        PhoneNumber: phone254,
        CallBackURL: `${host}/api/daraja-callback`,
        AccountReference: String(orderId || "COLOMBUS"),
        TransactionDesc: `Colombus order ${orderId || ""}`,
      }),
    });
    const data = await r.json();
    if (data.ResponseCode !== "0") {
      return res.status(400).json({ error: data.ResponseDescription || "STK push failed", detail: data });
    }

    // Record the pending payment in Supabase (REST, service key).
    await fetch(`${process.env.SUPABASE_URL}/rest/v1/mpesa_payments`, {
      method: "POST",
      headers: {
        apikey: process.env.SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        checkout_request_id: data.CheckoutRequestID,
        order_id: String(orderId || ""),
        phone: phone254,
        amount: Math.round(Number(amount)),
        status: "pending",
      }),
    });

    return res.status(200).json({ checkoutRequestId: data.CheckoutRequestID });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
}
