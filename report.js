// Problem reports from the Safety screen. Read them in the reports table.
module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = db.query(
    "CREATE TABLE IF NOT EXISTS reports (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), text TEXT NOT NULL, created TIMESTAMPTZ NOT NULL DEFAULT NOW())")
    .then(() => db.query("ALTER TABLE reports ENABLE ROW LEVEL SECURITY"))
    .catch((e) => { made = null; throw e; }));

  app.post("/api/report", async (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: "Please log in" });
    const text = String(req.body?.detail || "").trim().slice(0, 500);
    if (!text) return res.status(400).json({ error: "Write what happened first" });
    await ready();
    await db.query("INSERT INTO reports (user_id, text) VALUES ($1,$2)", [req.session.user.id, text]);
    res.json({ ok: true });
  });
};
