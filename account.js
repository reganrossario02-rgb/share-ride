// Basic details every user fills in once: name, age, gender
const check = require("./contact-check");
module.exports = (app, db) => {
  let made;
  const ready = () => globalThis.CF_DB ? Promise.resolve() : made || (made = db.query(
    "CREATE TABLE IF NOT EXISTS user_details (user_id INTEGER PRIMARY KEY REFERENCES users(id), age INTEGER NOT NULL, gender TEXT NOT NULL)")
    .then(() => db.query("ALTER TABLE user_details ENABLE ROW LEVEL SECURITY"))
    .catch((e) => { made = null; throw e; }));

  const auth = (req, res, next) => req.session.user ? next() : res.status(401).json({ error: "Please log in" });
  const safe = (fn) => async (req, res) => {
    try { await ready(); await fn(req, res); } catch (e) {
      console.log("Details error:", e.message);
      res.status(500).json({ error: "Could not save or load your details. Try again." });
    }
  };

  app.get("/api/my-details", auth, safe(async (req, res) => {
    const r = await db.query(
      "SELECT u.name, d.age, d.gender FROM users u LEFT JOIN user_details d ON d.user_id = u.id WHERE u.id = $1",
      [req.session.user.id]);
    res.json(r.rows[0] || {});
  }));

  app.post("/api/my-details", auth, safe(async (req, res) => {
    const b = req.body || {};
    const name = String(b.name || "").trim().slice(0, 50), age = Number(b.age), gender = String(b.gender || "");
    if (!name || check(name)) return res.status(400).json({ error: "Enter your name only" });
    if (!Number.isInteger(age) || age < 18 || age > 100) return res.status(400).json({ error: "Age must be 18 to 100" });
    if (!["Male", "Female", "Other", "Prefer not to say"].includes(gender)) return res.status(400).json({ error: "Choose a gender" });
    await db.query("UPDATE users SET name = $1 WHERE id = $2", [name, req.session.user.id]);
    await db.query(
      "INSERT INTO user_details (user_id, age, gender) VALUES ($1,$2,$3) ON CONFLICT (user_id) DO UPDATE SET age = $2, gender = $3",
      [req.session.user.id, age, gender]);
    req.session.user = { id: req.session.user.id, name };
    res.json({ ok: true });
  }));
};