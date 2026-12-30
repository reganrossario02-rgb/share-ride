// Passenger and driver verification: status, submission and admin review
module.exports = (app, db) => {
  let made;
  const ready = () => globalThis.CF_DB ? Promise.resolve() : made || (made = db.query(
    "CREATE TABLE IF NOT EXISTS verifications (user_id INTEGER REFERENCES users(id), role TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', reason TEXT NOT NULL DEFAULT '', legal_name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL, licence_expiry DATE, updated_at TIMESTAMP NOT NULL DEFAULT NOW(), PRIMARY KEY (user_id, role))")
    .then(() => db.query("ALTER TABLE verifications ENABLE ROW LEVEL SECURITY"))
    .catch((e) => { made = null; throw e; }));

  const auth = (req, res, next) => req.session.user ? next() : res.status(401).json({ error: "Please log in" });
  const admins = String(process.env.ADMIN_IDS || "").split(",").map((x) => Number(x.trim())).filter(Boolean);
  const admin = (req, res, next) => admins.includes(req.session.user?.id) ? next() : res.status(403).json({ error: "Not allowed" });
  const safe = (fn) => async (req, res) => {
    try { await ready(); await fn(req, res); } catch (e) {
      console.log("Verify error:", e.message);
      res.status(500).json({ error: "Verification is unavailable. Try again." });
    }
  };
  const NEED = { passenger: ["photo", "idproof"], driver: ["photo", "idproof", "licence", "rc"] };
  const bad = (res, error) => res.status(400).json({ error });

  app.get("/api/verify", auth, safe(async (req, res) => {
    const id = req.session.user.id;
    const v = (await db.query("SELECT role, status, reason, licence_expiry < CURRENT_DATE AS old FROM verifications WHERE user_id = $1", [id])).rows;
    const docs = (await db.query("SELECT kind FROM documents WHERE user_id = $1", [id])).rows.map((x) => x.kind);
    const out = { docs };
    for (const role of ["passenger", "driver"]) {
      const x = v.find((r) => r.role === role);
      out[role] = { status: !x ? "none" : x.status === "verified" && x.old ? "expired" : x.status, reason: x?.reason || "", missing: NEED[role].filter((k) => !docs.includes(k)) };
    }
    res.json(out);
  }));

  app.post("/api/verify/photo", auth, safe(async (req, res) => {
    const { kind, image } = req.body || {};
    const img = String(image || "");
    if (!["photo", "idproof"].includes(kind)) return bad(res, "Unknown document type");
    if (img.length > 3000000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)) return bad(res, "Upload a smaller JPG, PNG or WEBP photo");
    await db.query("INSERT INTO documents (user_id, kind, image) VALUES ($1,$2,$3) ON CONFLICT (user_id, kind) DO UPDATE SET image = $3, status = 'pending', uploaded_at = NOW()", [req.session.user.id, kind, img]);
    res.json({ ok: true });
  }));

  app.post("/api/verify/submit", auth, safe(async (req, res) => {
    const b = req.body || {}, id = req.session.user.id;
    if (!NEED[b.role]) return bad(res, "Choose passenger or driver");
    const name = String(b.legalName || "").trim().slice(0, 80), email = String(b.email || "").trim().slice(0, 120), phone = String(b.phone || "").trim();
    if (!name) return bad(res, "Enter your full name");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return bad(res, "Enter a valid email address");
    if (!/^\d{10}$/.test(phone)) return bad(res, "Enter a 10-digit mobile number");
    let expiry = null;
    if (b.role === "driver") {
      expiry = String(b.licenceExpiry || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry) || !(new Date(expiry) > new Date())) return bad(res, "Enter a licence expiry date in the future");
      const car = await db.query("SELECT 1 FROM vehicles WHERE user_id = $1", [id]);
      if (!car.rows.length) return bad(res, "Add your vehicle first");
    }
    const have = (await db.query("SELECT kind FROM documents WHERE user_id = $1", [id])).rows.map((x) => x.kind);
    const missing = NEED[b.role].filter((k) => !have.includes(k));
    if (missing.length) return bad(res, "Still needed: " + missing.join(", "));
    await db.query("INSERT INTO verifications (user_id, role, legal_name, email, phone, licence_expiry) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (user_id, role) DO UPDATE SET status = 'pending', reason = '', legal_name = $3, email = $4, phone = $5, licence_expiry = $6, updated_at = NOW()", [id, b.role, name, email, phone, expiry]);
    res.json({ ok: true, status: "pending" });
  }));

  app.get("/api/admin/verifications", auth, admin, safe(async (req, res) => {
    const r = await db.query("SELECT user_id, role, legal_name, email, phone, licence_expiry FROM verifications WHERE status = 'pending' ORDER BY updated_at");
    res.json(r.rows);
  }));

  app.get("/api/admin/doc/:user/:kind", auth, admin, safe(async (req, res) => {
    const r = await db.query("SELECT image FROM documents WHERE user_id = $1 AND kind = $2", [Number(req.params.user) || 0, req.params.kind]);
    res.json(r.rows[0] || {});
  }));

  app.post("/api/admin/review", auth, admin, safe(async (req, res) => {
    const b = req.body || {};
    if (!["verified", "rejected"].includes(b.status) || !NEED[b.role]) return bad(res, "Bad request");
    await db.query("UPDATE verifications SET status = $1, reason = $2, updated_at = NOW() WHERE user_id = $3 AND role = $4", [b.status, String(b.reason || "").slice(0, 200), Number(b.userId) || 0, b.role]);
    res.json({ ok: true });
  }));
};