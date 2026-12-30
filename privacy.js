// Blocks phone numbers, addresses, links and payment IDs in text that people post
const check = require("./contact-check");
const FIELDS = ["from", "to", "note", "notes", "message", "text", "about", "model", "color"];

module.exports = (app) => {
  app.use((req, res, next) => {
    if (req.method !== "POST" || !req.path.startsWith("/api/")) return next();
    if (/^\/api\/(login|signup|google|logout|documents)/.test(req.path)) return next();
    const body = req.body;
    if (!body || typeof body !== "object") return next();
    for (const f of FIELDS) {
      const why = check(body[f]);
      if (why) return res.status(400).json({ error: why + " Share Ride keeps contact details private, so please remove it." });
    }
    next();
  });
};