// Driver documents: licence, vehicle RC, insurance (saved per user, never shown to others)
module.exports = (app, db) => {
  if (!globalThis.CF_DB) db.query(`
    CREATE TABLE IF NOT EXISTS documents (
      user_id INTEGER REFERENCES users(id), kind TEXT NOT NULL, image TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', uploaded_at TIMESTAMP NOT NULL DEFAULT NOW(),
      PRIMARY KEY (user_id, kind));
    ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
  `).catch((e) => console.log("Documents table error:", e.message));

  const auth = (req, res, next) => req.session.user ? next() : res.status(401).json({ error: "Please log in" });
  const KINDS = ["licence", "rc", "insurance"];

  // status of each document, the image itself is never sent back here
  app.get("/api/documents", auth, async (req, res) => {
    const r = await db.query("SELECT kind, status FROM documents WHERE user_id = $1", [req.session.user.id]);
    res.json(r.rows);
  });

  app.post("/api/documents", auth, async (req, res) => {
    const b = req.body || {};
    if (!KINDS.includes(b.kind)) return res.status(400).json({ error: "Unknown document type" });
    const img = String(b.image || "");
    if (img.length > 3000000) return res.status(400).json({ error: "Photo is too large. Try a smaller one." });
    if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img))
      return res.status(400).json({ error: "Please upload a JPG, PNG or WEBP photo" });
    await db.query(
      `INSERT INTO documents (user_id, kind, image) VALUES ($1,$2,$3)
       ON CONFLICT (user_id, kind) DO UPDATE SET image = $3, status = 'pending', uploaded_at = NOW()`,
      [req.session.user.id, b.kind, img]);
    res.json({ ok: true, status: "pending" });
  });
};