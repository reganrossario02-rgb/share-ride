// Driver's ride rules, shown to riders before they request
module.exports = (app, db) => {
  let made;
  const ready = () => globalThis.CF_DB ? Promise.resolve() : made || (made = db.query(
    "CREATE TABLE IF NOT EXISTS ride_rules (user_id INTEGER PRIMARY KEY REFERENCES users(id), rules TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '')")
    .then(() => db.query("ALTER TABLE ride_rules ENABLE ROW LEVEL SECURITY"))
    .catch((e) => { made = null; throw e; }));

  const auth = (req, res, next) => req.session.user ? next() : res.status(401).json({ error: "Please log in" });
  const safe = (fn) => async (req, res) => {
    try { await ready(); await fn(req, res); } catch (e) {
      console.log("Rules error:", e.message);
      const detail = String(e.code).startsWith("42") ? ": " + e.message : "";
      res.status(500).json({ error: "Rules database error " + (e.code || e.name) + detail });
    }
  };
  const KEYS = ["nosmoke", "onebag", "nopets", "nofood", "ac"];
  const shape = (row) => ({ rules: row ? JSON.parse(row.rules) : [], note: row ? row.note : "" });

  app.get("/api/my-rules", auth, safe(async (req, res) => {
    const r = await db.query("SELECT rules, note FROM ride_rules WHERE user_id = $1", [req.session.user.id]);
    res.json(shape(r.rows[0]));
  }));

  app.post("/api/my-rules", auth, safe(async (req, res) => {
    const b = req.body || {};
    const rules = KEYS.filter((k) => Array.isArray(b.rules) && b.rules.includes(k));
    const note = String(b.note || "").trim().slice(0, 100);
    await db.query(
      "INSERT INTO ride_rules (user_id, rules, note) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET rules = $2, note = $3",
      [req.session.user.id, JSON.stringify(rules), note]);
    res.json({ ok: true });
  }));

  app.get("/api/rides/:id/rules", auth, safe(async (req, res) => {
    const r = await db.query(
      "SELECT x.rules, x.note FROM rides r JOIN ride_rules x ON x.user_id = r.driver_id WHERE r.id = $1",
      [Number(req.params.id) || 0]);
    res.json(shape(r.rows[0]));
  }));
};