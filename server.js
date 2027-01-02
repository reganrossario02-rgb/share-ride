const express = require("express");
const session = require("cookie-session");
const bcrypt = require("bcryptjs");
const db = require("./db");
const app = express();

app.set("trust proxy", 1);
if (globalThis.CF_DB) app.use((req, res, next) => { req.headers["x-forwarded-proto"] = "https"; next(); });
app.use(express.json({ limit: "4mb" }));
app.use(session({
  name: "shareride",
  keys: [process.env.SESSION_SECRET],
  httpOnly: true,
  sameSite: "lax",
  secure: !!(process.env.VERCEL || globalThis.CF_DB),
  maxAge: 7 * 24 * 60 * 60 * 1000,
}));
app.use(express.static("public"));
require("./limits")(app, db); // stops password guessing; must come before the login route
app.get("/", (req, res) => res.redirect("/index.html"));

app.post("/api/signup", async (req, res) => {
  const { name, phone, password } = req.body || {};
  if (!name?.trim() || !/^\d{10}$/.test(phone) || !password || password.length < 8)
    return res.status(400).json({ error: "Enter name, 10-digit phone and 8+ character password" });
  const hash = await bcrypt.hash(password, 10);
  const r = await db.query(
    "INSERT INTO users (name, phone, password_hash) VALUES ($1,$2,$3) ON CONFLICT (phone) DO NOTHING RETURNING id, name",
    [name.trim(), phone, hash]);
  if (!r.rows[0]) return res.status(400).json({ error: "Phone already registered" });
  req.session.user = r.rows[0];
  db.query("UPDATE users SET last_login = NOW() WHERE id = $1", [r.rows[0].id]).catch(() => {});
  res.json(req.session.user);
});

app.post("/api/login", async (req, res) => {
  const { phone, password } = req.body || {};
  const user = (await db.query("SELECT * FROM users WHERE phone = $1", [phone])).rows[0];
  if (!user?.password_hash || !(await bcrypt.compare(String(password), user.password_hash)))
    return res.status(401).json({ error: "Wrong phone or password" });
  req.session.user = { id: user.id, name: user.name };
  db.query("UPDATE users SET last_login = NOW() WHERE id = $1", [user.id]).catch(() => {});
  res.json(req.session.user);
});

app.get("/api/me", (req, res) => res.json(req.session.user || null));
app.post("/api/logout", (req, res) => { req.session = null; res.json({}); });

require("./maps")(app);
require("./privacy")(app);
require("./google")(app, db);
require("./category")(app, db);
require("./doc-gate")(app, db);
require("./nearby")(app, db);
require("./profile")(app, db);
require("./stops")(app, db); // must come before search and rides
require("./parts")(app, db); // seats per section; must come before rides
require("./search")(app, db);
require("./journeys")(app, db); // two rides with one transfer
require("./problems")(app, db); // late drivers and unanswered requests
require("./notify")(app, db);
// all of these must come before rides.js, whose /api/bookings/:id/:action route would otherwise catch theirs
for (const m of ["geo", "demands", "ridecancel", "safety-plus", "pickup", "chat", "contact", "share", "report", "planner"])
  require("./" + m)(app, db);
require("./rides")(app, db);
require("./verify")(app, db);
require("./rules")(app, db);
require("./account")(app, db);
require("./documents")(app, db);
require("./admin")(app, db);

// any error: a short message instead of a raw error page
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || err.statusCode || 500;
  console.log("Server error:", err.message);
  res.status(status).json({ error: status === 413 ? "That file is too large. Try a smaller photo." : status < 500 ? "Bad request" : "Something went wrong. Please try again." });
});

// Vercel imports the app; your PC or an Oracle server starts it here
if (!process.env.VERCEL && !globalThis.CF_DB) {
  app.listen(process.env.PORT || 3000, process.env.HOST || "127.0.0.1", () =>
    console.log("Share Ride running at http://localhost:3000"));
}
module.exports = app;
