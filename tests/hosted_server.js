/* Runs the public demo on this computer: the page plus api/chat.js.

     node tests/hosted_server.js --mock              stand-in for Gemini, no key needed
     node --env-file=.env.local tests/hosted_server.js       real Gemini, key read from .env.local (never in git)

   Then open http://localhost:3000/?hosted=1 */
const http = require("http"), fs = require("fs"), path = require("path"), root = path.join(__dirname, ".."), port = +(process.env.PORT || 3000);
const seen = [];
if (process.argv.includes("--mock")) {
  process.env.GEMINI_API_KEY = "mock-key"; process.env.SARVAM_API_KEY = "mock-sarvam";
  const call = (name, args) => ({ functionCall: { name, args } });
  global.fetch = async (url, o) => {
    if (/sarvam/.test(url)) { const b = JSON.parse(o.body); seen.push({ url, key: o.headers["api-subscription-key"], body: b }); const t = /swap/.test(b.input) ? "தவறு 99" : "தமிழில்: " + b.input.replace(/[A-Za-z]+/g, "சொல்"); return { ok: true, status: 200, json: async () => ({ translated_text: t }) }; }
    if (!o.body) return { ok: true, status: 200, json: async () => ({}) };
    const b = JSON.parse(o.body), q = b.contents.at(-1).parts.map(p => p.text).join("\n"); if (/slowly/.test(q)) await new Promise((_, no) => o.signal.addEventListener("abort", () => no(o.signal.reason))); seen.push({ url, key: o.headers["x-goog-api-key"], body: b });
    const part = /broken/.test(q) ? null : /\[Tool result/.test(q) && /pets inside/.test(q) ? { text: "No, pets are not allowed inside Metro premises or trains." } : /my cat/.test(q) ? call("search_cmrl_website", { query: "pets animals live animals birds" }) : /\[Tool result/.test(q) ? { text: "Each passenger's baggage must be within **25 kg**." } : /luggage/.test(q) ? call("search_cmrl_website", { query: "baggage weight limit" })
      : /Vadapalani/.test(q) ? call("plan_trip", { from_station: "Vadapalani", to_station: "Airport" }) : /gate/.test(q) ? call("start_complaint", { what_happened: q }) : /invent/.test(q) ? { text: "The nearest metro station is T. Nagar on the Blue Line." } : { text: "Hello! How can I help?" };
    return part ? { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: "hidden reasoning", thought: true }, part] } }] }) } : { ok: false, status: 500, json: async () => ({ error: { status: "INTERNAL", message: "private project 12345" } }) };
  };
}
const chat = require("../api/chat.js"), translate = require("../api/translate.js"), types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };
http.createServer((req, res) => {
  const p = new URL(req.url, "http://x").pathname;
  if (p === "/api/chat" || p === "/api/translate") { let s = ""; req.on("data", d => s += d); req.on("end", () => { req.body = s; (p === "/api/chat" ? chat : translate)(req, res); }); return; }
  if (p === "/_seen" && process.argv.includes("--mock")) return res.end(JSON.stringify(seen));
  const f = path.join(root, p === "/" ? "index.html" : decodeURIComponent(p));
  if (!/^(index\.html|css|js)/.test(path.relative(root, f)) || f.endsWith("config.local.js") || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.statusCode = 404; return res.end(); }
  res.setHeader("Content-Type", types[path.extname(f)] || "application/octet-stream"); fs.createReadStream(f).pipe(res);
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}/?hosted=1`));
