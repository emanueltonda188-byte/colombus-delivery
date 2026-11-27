// Colombus Delivery — payment status endpoint (Vercel serverless function).
// GET /api/payment-status?checkoutRequestId=... -> { status: pending|success|failed }
// The shop frontend polls this after the STK prompt is sent.
export default async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const id = req.query.checkoutRequestId;
  if (!id) return res.status(400).json({ error: "Missing checkoutRequestId" });

  const url = `${process.env.SUPABASE_URL}/rest/v1/mpesa_payments` +
    `?checkout_request_id=eq.${encodeURIComponent(id)}&select=status,result_desc`;
  const r = await fetch(url, {
    headers: {
      apikey: process.env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_KEY}`,
    },
  });
  if (!r.ok) return res.status(500).json({ error: "Supabase read failed" });
  const rows = await r.json();
  if (!rows.length) return res.status(404).json({ error: "Not found" });
  return res.status(200).json({ status: rows[0].status, resultDesc: rows[0].result_desc || "" });
}
