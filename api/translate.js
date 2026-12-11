/* Vercel function, used only by the public demo: turns an English reply into Tamil with Sarvam (Mayura).
   Environment variable in Vercel: SARVAM_API_KEY. Never put the key in the code. Nothing is stored or logged. */
const LIMIT = { chars: 1000, perMinute: 30, perDay: 400 };   // Mayura takes up to 1,000 characters a call
const hits = new Map();
function tooMany(ip, now = Date.now()) {
  const day = Math.floor(now / 864e5), h = hits.get(ip) || { day, n: 0, recent: [] };
  if (h.day !== day) { h.day = day; h.n = 0; }
  h.recent = h.recent.filter(t => now - t < 60000);
  if (h.recent.length >= LIMIT.perMinute || h.n >= LIMIT.perDay) return true;
  h.recent.push(now); h.n++; hits.set(ip, h); return false;
}

module.exports = async (req, res) => {
  const send = (code, body) => { res.statusCode = code; res.setHeader("Content-Type", "application/json"); res.setHeader("Cache-Control", "no-store"); res.end(JSON.stringify(body)); };
  const key = process.env.SARVAM_API_KEY;
  if (req.method === "GET") return send(200, { ready: !!key });
  if (req.method !== "POST") return send(405, { error: "method not allowed" });
  let from = ""; try { from = new URL(req.headers.origin).host; } catch (e) {}
  if (!from || from !== (req.headers["x-forwarded-host"] || req.headers.host)) return send(403, { error: "not allowed" });
  if (!key) return send(503, { error: "no key set" });
  let body; try { body = typeof req.body === "string" ? JSON.parse(req.body) : req.body; } catch (e) {}
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text || text.length > LIMIT.chars || body.to !== "ta") return send(400, { error: "bad request" });
  if (tooMany(String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "?").split(",")[0].trim())) return send(429, { error: "too many requests" });
  try {
    const r = await fetch("https://api.sarvam.ai/translate", {
      method: "POST", headers: { "Content-Type": "application/json", "api-subscription-key": key }, signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ input: text, source_language_code: "en-IN", target_language_code: "ta-IN", model: "mayura:v1", mode: "modern-colloquial" })
    });
    if (!r.ok) { console.error("Sarvam HTTP", r.status); return send(502, { error: `Sarvam HTTP ${r.status}` }); }
    const out = String((await r.json()).translated_text || "").trim();
    return out ? send(200, { text: out }) : send(502, { error: "Sarvam empty reply" });
  } catch (e) { console.error("Sarvam", e.name); return send(502, { error: "Sarvam did not answer" }); }
};
