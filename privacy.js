// Blocks phone numbers, addresses, links and payment IDs in anything people type and send
const check = require("./contact-check");
// Values that are not free text
const SKIP = /^(password|image|credential|code|time|type|kind|category|phone|lat|lon|razorpay_\w+|rideId|seats|price|offer|stars|accept|upTo|rules)$/;

function problem(v, depth) {
  if (typeof v === "string") return v.startsWith("data:") ? "" : check(v.slice(0, 2000));
  if (depth > 3 || !v || typeof v !== "object") return "";
  for (const [k, x] of Object.entries(v)) {
    if (SKIP.test(k)) continue;
    const why = problem(x, depth + 1);
    if (why) return why;
  }
  return "";
}

module.exports = (app) => {
  app.use((req, res, next) => {
    if (req.method !== "POST" || !req.path.startsWith("/api/")) return next();
    if (/^\/api\/(login|google|logout|documents)/.test(req.path)) return next();
    const body = req.body;
    if (!body || typeof body !== "object") return next();
    // Sign up: only the name is free text
    const why = /^\/api\/signup/.test(req.path) ? check(body.name) : problem(body, 0);
    if (why) return res.status(400).json({ error: why + " Share Ride keeps contact details private, so please remove it." });
    next();
  });
};
