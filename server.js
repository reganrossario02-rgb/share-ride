const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const db = require("./db");
const app = express();

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: "lax" },
}));
app.use(express.static("public"));

app.post("/api/signup", async (req, res) => {
  const { name, phone, password } = req.body || {};
  if (!name?.trim() || !/^\d{10}$/.test(phone) || !password || password.length < 8) {
    return res.status(400).json({ error: "Enter name, 10-digit phone and 8+ character password" });
  }
  const hash = await bcrypt.hash(password, 10);
  const result = await db.query(
    "INSERT INTO users (name, phone, password_hash) VALUES ($1,$2,$3) ON CONFLICT (phone) DO NOTHING RETURNING id, name",
    [name.trim(), phone, hash]
  );
  if (!result.rows[0]) return res.status(400).json({ error: "Phone already registered" });
  req.session.user = result.rows[0];
  res.json(req.session.user);
});

app.post("/api/login", async (req, res) => {
  const { phone, password } = req.body || {};
  const result = await db.query("SELECT * FROM users WHERE phone = $1", [phone]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(String(password), user.password_hash))) {
    return res.status(401).json({ error: "Wrong phone or password" });
  }
  req.session.user = { id: user.id, name: user.name };
  res.json(req.session.user);
});

app.get("/api/me", (req, res) => res.json(req.session.user || null));
app.post("/api/logout", (req, res) => req.session.destroy(() => res.json({})));

require("./rides")(app, db);
app.listen(3000, "127.0.0.1", () => console.log("Share Ride running at http://localhost:3000"));
