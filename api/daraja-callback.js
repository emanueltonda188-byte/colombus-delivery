// Colombus Delivery — Daraja callback endpoint (Vercel serverless function).
// Safaricom POSTs the STK result here. It updates the payment row in Supabase
// so the shop frontend (polling payment-status) learns the outcome.
// No secrets in this file — SUPABASE_URL / SUPABASE_SERVICE_KEY come from env.
export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const cb = req.body?.Body?.stkCallback;
    if (!cb?.CheckoutRequestID) return res.status(400).json({ error: "Bad callback" });

    const url = `${process.env.SUPABASE_URL}/rest/v1/mpesa_payments` +
      `?checkout_request_id=eq.${encodeURIComponent(cb.CheckoutRequestID)}`;
    const r = await fetch(url, {
      method: "PATCH",
      headers: {
        apikey: process.env.SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify({
        status: cb.ResultCode === 0 ? "success" : "failed",
        result_code: cb.ResultCode,
        result_desc: cb.ResultDesc || "",
      }),
    });
    if (!r.ok) return res.status(500).json({ error: "Supabase update failed" });
    // Always answer 200 quickly — Safaricom retries callbacks that fail.
    return res.status(200).json({ ok: true });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Server error" });
  }
}
