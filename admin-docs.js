// Admin review of driver documents. Only the user ids listed in ADMIN_IDS can use it.
module.exports = (app, db) => {
  const KINDS = ["licence", "rc", "insurance"];
  const admins = String(process.env.ADMIN_IDS || "").split(",").map((x) => Number(x.trim())).filter(Boolean);
  const admin = (req, res, next) => admins.includes(req.session.user?.id) ? next() : res.status(403).json({ error: "Not allowed" });
  const safe = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) {
      console.log("Admin documents error:", e.message);
      res.status(500).json({ error: "Could not load documents. Try again." });
    }
  };

  // waiting documents, oldest first (the photo is fetched separately from /api/admin/doc)
  app.get("/api/admin/documents", admin, safe(async (req, res) => {
    const r = await db.query(
      `SELECT d.user_id, d.kind, d.uploaded_at::text AS uploaded_at, u.name,
              COALESCE(to_jsonb(u)->>'phone', to_jsonb(u)->>'email', '') AS contact
       FROM documents d JOIN users u ON u.id = d.user_id
       WHERE d.status = 'pending' AND d.kind = ANY($1) ORDER BY d.uploaded_at, d.user_id`, [KINDS]);
    res.json(r.rows);
  }));

  app.post("/api/admin/documents", admin, safe(async (req, res) => {
    const b = req.body || {};
    if (!KINDS.includes(b.kind) || !["verified", "rejected"].includes(b.status))
      return res.status(400).json({ error: "Bad request" });
    // uploadedAt must match, so a photo replaced after you looked at it is not approved by mistake
    const r = await db.query(
      "UPDATE documents SET status = $1 WHERE user_id = $2 AND kind = $3 AND uploaded_at::text = $4",
      [b.status, Number(b.userId) || 0, b.kind, String(b.uploadedAt || "")]);
    if (!r.rowCount) return res.status(409).json({ error: "The driver uploaded a new photo. Refresh and check again." });
    res.json({ ok: true });
  }));
};
