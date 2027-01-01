// Super admin: sign-in, overview, users, user details, rides, and verification/document review.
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
  const DOCS = ["licence", "rc", "insurance"];
  const ROLES = ["passenger", "driver"];

  app.get("/api/admin/me", (req, res) => res.json({ admin: !!req.session.admin }));

  app.post("/api/admin/login", safe(async (req, res) => {
    const ip = req.ip;
    if (!process.env.ADMIN_CODE || !process.env.ADMIN_PASSWORD_HASH)
      return res.status(503).json({ error: "Admin sign-in is not set up in Vercel yet" });
    if (recent(ip).length >= 5) return res.status(429).json({ error: "Too many tries. Wait 15 minutes." });
    const code = String(req.body?.code || "");
    const password = String(req.body?.password || "");
    const codeOk = same(code, process.env.ADMIN_CODE);
    const pwOk = await bcrypt.compare(password, process.env.ADMIN_PASSWORD_HASH);
    if (!(codeOk && pwOk)) {
      attempts.set(ip, [...recent(ip), Date.now()]);
      return res.status(401).json({ error: "Wrong admin ID or password" });
    }
    attempts.delete(ip);
    req.session.admin = true;
    res.json({ ok: true });
  }));

  app.post("/api/admin/logout", (req, res) => { req.session.admin = null; res.json({}); });

  // Overview: every number comes with a plain label. Each query is safe on its own.
  app.get("/api/admin/overview", isAdmin, safe(async (req, res) => {
    const q = (sql) => db.query(sql).then((r) => r.rows[0] || {}).catch(() => ({}));
    const people = await q(`SELECT
      (SELECT COUNT(*) FROM users)::int AS total_users,
      (SELECT COUNT(*) FROM users WHERE last_login IS NOT NULL)::int AS logged_in,
      (SELECT COUNT(*) FROM users WHERE last_login >= NOW() - INTERVAL '7 days')::int AS active_7d,
      (SELECT COUNT(*) FROM users WHERE last_login >= NOW() - INTERVAL '1 day')::int AS active_today`);
    const verify = await q(`SELECT
      (SELECT COUNT(*) FROM verifications WHERE role='passenger' AND status='verified')::int AS passengers_verified,
      (SELECT COUNT(*) FROM verifications WHERE role='driver' AND status='verified')::int AS drivers_verified,
      (SELECT COUNT(*) FROM verifications WHERE status='pending')::int AS waiting_review,
      (SELECT COUNT(*) FROM verifications WHERE status='rejected')::int AS rejected`);
    const docs = await q(`SELECT (SELECT COUNT(*) FROM documents WHERE status='pending')::int AS docs_waiting`);
    const rides = await q(`SELECT
      (SELECT COUNT(*) FROM rides)::int AS rides_total,
      (SELECT COUNT(*) FROM rides WHERE ride_time > NOW())::int AS rides_upcoming,
      (SELECT COUNT(*) FROM rides WHERE category = 'women')::int AS women_rides`);
    const bookings = await db.query("SELECT status, COUNT(*)::int AS n FROM bookings GROUP BY status ORDER BY n DESC")
      .then((r) => r.rows).catch(() => []);
    res.json({ people, verify, docs, rides, bookings });
  }));

  // Users with activity counts, for the list
  app.get("/api/admin/users", isAdmin, safe(async (req, res) => {
    const r = await db.query(`SELECT u.id, u.name, u.phone, u.last_login, d.age, d.gender,
      (SELECT status FROM verifications v WHERE v.user_id = u.id AND v.role = 'passenger') AS passenger,
      (SELECT status FROM verifications v WHERE v.user_id = u.id AND v.role = 'driver') AS driver,
      (SELECT COUNT(*) FROM rides rr WHERE rr.driver_id = u.id)::int AS rides_posted,
      (SELECT COUNT(*) FROM bookings bb WHERE bb.passenger_id = u.id)::int AS bookings_made,
      (SELECT COUNT(*) FROM documents dd WHERE dd.user_id = u.id)::int AS docs_uploaded
      FROM users u LEFT JOIN user_details d ON d.user_id = u.id
      ORDER BY u.id DESC LIMIT 500`);
    res.json(r.rows.map((x) => ({ ...x, phone: mask(x.phone) })));
  }));

  // Everything about one user
  app.get("/api/admin/user/:id", isAdmin, safe(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Bad user" });
    const u = await db.query(`SELECT u.id, u.name, u.phone, u.last_login, d.age, d.gender
      FROM users u LEFT JOIN user_details d ON d.user_id = u.id WHERE u.id = $1`, [id]);
    if (!u.rows[0]) return res.status(404).json({ error: "User not found" });
    const [verifs, docs, posted, booked] = await Promise.all([
      db.query("SELECT role, status, reason, legal_name, email, phone, licence_expiry, updated_at FROM verifications WHERE user_id = $1", [id]).then((r) => r.rows).catch(() => []),
      db.query("SELECT kind, status, uploaded_at FROM documents WHERE user_id = $1 ORDER BY kind", [id]).then((r) => r.rows).catch(() => []),
      db.query(`SELECT id, from_place, to_place, ride_time, seats, price, category FROM rides
        WHERE driver_id = $1 ORDER BY ride_time DESC LIMIT 20`, [id]).then((r) => r.rows).catch(() => []),
      db.query(`SELECT b.id, b.status, b.agreed_price, r.from_place, r.to_place, r.ride_time
        FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.passenger_id = $1 ORDER BY b.id DESC LIMIT 20`, [id])
        .then((r) => r.rows).catch(() => []),
    ]);
    res.json({
      user: { ...u.rows[0], phone: mask(u.rows[0].phone) },
      verifications: verifs.map((v) => ({ ...v, phone: mask(v.phone) })),
      documents: docs, rides_posted: posted, bookings_made: booked,
    });
  }));

  app.get("/api/admin/rides", isAdmin, safe(async (req, res) => {
    const r = await db.query(`SELECT r.id, r.from_place, r.to_place, r.ride_time, r.seats, r.price, r.category,
      r.vehicle_type, u.name AS driver_name,
      (SELECT COUNT(*) FROM bookings b WHERE b.ride_id = r.id)::int AS bookings
      FROM rides r LEFT JOIN users u ON u.id = r.driver_id
      ORDER BY r.ride_time DESC LIMIT 200`).then((x) => x.rows).catch(() => []);
    res.json(r);
  }));

  // Everything waiting for a decision
  app.get("/api/admin/review", isAdmin, safe(async (req, res) => {
    const [verifs, docs] = await Promise.all([
      db.query(`SELECT v.user_id, v.role, v.status, v.reason, v.legal_name, v.email, v.phone, v.updated_at, u.name
        FROM verifications v JOIN users u ON u.id = v.user_id
        ORDER BY (v.status = 'pending') DESC, v.updated_at DESC LIMIT 300`).then((r) => r.rows).catch(() => []),
      db.query(`SELECT d.user_id, d.kind, d.status, d.uploaded_at, u.name
        FROM documents d JOIN users u ON u.id = d.user_id
        ORDER BY (d.status = 'pending') DESC, d.uploaded_at DESC LIMIT 300`).then((r) => r.rows).catch(() => []),
    ]);
    res.json({ verifications: verifs.map((x) => ({ ...x, phone: mask(x.phone) })), documents: docs });
  }));

  app.post("/api/admin/review", isAdmin, safe(async (req, res) => {
    const { userId, role, status, reason } = req.body || {};
    if (!ROLES.includes(role) || !["verified", "rejected"].includes(status))
      return res.status(400).json({ error: "Bad request" });
    await db.query("UPDATE verifications SET status = $1, reason = $2, updated_at = NOW() WHERE user_id = $3 AND role = $4",
      [status, String(reason || "").slice(0, 200), Number(userId), role]);
    res.json({ ok: true });
  }));

  app.post("/api/admin/doc-review", isAdmin, safe(async (req, res) => {
    const { userId, kind, status } = req.body || {};
    if (!DOCS.includes(kind) || !["verified", "rejected"].includes(status))
      return res.status(400).json({ error: "Bad request" });
    await db.query("UPDATE documents SET status = $1 WHERE user_id = $2 AND kind = $3",
      [status, Number(userId), kind]);
    res.json({ ok: true });
  }));

};
