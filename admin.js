// Super admin: a separate sign-in (ID + password from Vercel settings), counts, user details and verification review.
const bcrypt = require("bcryptjs");
const crypto = require("crypto");

module.exports = (app, db) => {
  db.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login TIMESTAMPTZ")
    .catch((e) => console.log("Admin setup:", e.message));

  // 5 wrong tries from one device, then it waits 15 minutes
  const attempts = new Map();
  const recent = (ip) => (attempts.get(ip) || []).filter((t) => Date.now() - t < 15 * 60000);
  const same = (a, b) => crypto.timingSafeEqual(
    crypto.createHash("sha256").update(a).digest(),
    crypto.createHash("sha256").update(b).digest());
  const isAdmin = (req, res, next) => (req.session.admin ? next() : res.status(401).json({ error: "Admin sign-in needed" }));
  const mask = (p) => (p ? "******" + String(p).slice(-4) : "");
  const safe = (fn) => async (req, res) => {
    try { await fn(req, res); }
    catch (e) { console.log("Admin:", e.message); res.status(500).json({ error: "Something went wrong" }); }
  };

  app.get("/api/admin/me", (req, res) => res.json({ admin: !!req.session.admin }));

  app.post("/api/admin/login", safe(async (req, res) => {
    const ip = req.ip;
    if (!process.env.ADMIN_CODE || !process.env.ADMIN_PASSWORD_HASH)
      return res.status(503).json({ error: "Admin sign-in is not set up in Vercel yet" });
    if (recent(ip).length >= 5) return res.status(429).json({ error: "Too many tries. Wait 15 minutes." });
    const code = String(req.body?.code || "");
    const password = String(req.body?.password || "");
    const codeOk = !!process.env.ADMIN_CODE && same(code, process.env.ADMIN_CODE);
    const pwOk = !!process.env.ADMIN_PASSWORD_HASH && (await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH));
    if (!(codeOk && pwOk)) {
      attempts.set(ip, [...recent(ip), Date.now()]);
      return res.status(401).json({ error: "Wrong admin ID or password" });
    }
    attempts.delete(ip);
    req.session.admin = true;
    res.json({ ok: true });
  }));

  app.post("/api/admin/logout", (req, res) => { req.session.admin = null; res.json({}); });

  app.get("/api/admin/summary", isAdmin, safe(async (req, res) => {
    const r = await db.query(`SELECT
      (SELECT COUNT(*) FROM users)::int AS total,
      (SELECT COUNT(*) FROM users WHERE last_login IS NOT NULL)::int AS logged_in,
      (SELECT COUNT(*) FROM users WHERE last_login >= NOW() - INTERVAL '7 days')::int AS active_7d,
      (SELECT COUNT(*) FROM verifications WHERE status = 'verified')::int AS verified,
      (SELECT COUNT(*) FROM verifications WHERE status = 'pending')::int AS pending,
      (SELECT COUNT(*) FROM verifications WHERE status = 'rejected')::int AS rejected`);
    res.json(r.rows[0]);
  }));

  app.get("/api/admin/users", isAdmin, safe(async (req, res) => {
    const r = await db.query(`SELECT u.id, u.name, u.phone, u.last_login, d.age, d.gender,
      (SELECT status FROM verifications v WHERE v.user_id = u.id AND v.role = 'passenger') AS passenger,
      (SELECT status FROM verifications v WHERE v.user_id = u.id AND v.role = 'driver') AS driver
      FROM users u LEFT JOIN user_details d ON d.user_id = u.id
      ORDER BY u.id DESC LIMIT 500`);
    res.json(r.rows.map((x) => ({ ...x, phone: mask(x.phone) })));
  }));

  app.get("/api/admin/verifications", isAdmin, safe(async (req, res) => {
    const r = await db.query(`SELECT v.user_id, v.role, v.status, v.reason, v.legal_name, v.email, v.phone, v.updated_at, u.name
      FROM verifications v JOIN users u ON u.id = v.user_id
      ORDER BY (v.status = 'pending') DESC, v.updated_at DESC LIMIT 300`);
    res.json(r.rows.map((x) => ({ ...x, phone: mask(x.phone) })));
  }));

  app.post("/api/admin/review", isAdmin, safe(async (req, res) => {
    const { userId, role, status, reason } = req.body || {};
    if (!["passenger", "driver"].includes(role) || !["verified", "rejected"].includes(status))
      return res.status(400).json({ error: "Bad request" });
    await db.query("UPDATE verifications SET status = $1, reason = $2, updated_at = NOW() WHERE user_id = $3 AND role = $4",
      [status, String(reason || "").slice(0, 200), Number(userId), role]);
    res.json({ ok: true });
  }));
};
