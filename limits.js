// Stops password guessing, and requires agreement to the driver's ride rules
module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = db.query("CREATE TABLE IF NOT EXISTS login_tries (phone TEXT NOT NULL, at TIMESTAMPTZ NOT NULL DEFAULT NOW())")
    .then(() => db.query("ALTER TABLE login_tries ENABLE ROW LEVEL SECURITY")).catch((e) => { made = null; throw e; }));

  app.post("/api/login", async (req, res, next) => {
    const phone = String(req.body?.phone || "").slice(0, 15);
    try {
      await ready();
      // count this try first, so many tries sent at once are also counted
      await db.query("INSERT INTO login_tries (phone) VALUES ($1)", [phone]);
      const n = (await db.query("SELECT COUNT(*)::int AS n FROM login_tries WHERE phone = $1 AND at > NOW() - INTERVAL '15 minutes'", [phone])).rows[0].n;
      if (n > 5) return res.status(429).json({ error: "Too many tries. Wait 15 minutes." });
    } catch (e) { console.log("Login limit error:", e.message); return next(); }
    const send = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 400) return send(body);
      db.query("DELETE FROM login_tries WHERE phone = $1", [phone]).finally(() => send(body));
      return res;
    };
    next();
  });

  app.post("/api/bookings", async (req, res, next) => {
    if (req.body?.agreed === true) return next();
    try {
      const x = (await db.query("SELECT x.rules, x.note FROM rides r JOIN ride_rules x ON x.user_id = r.driver_id WHERE r.id = $1", [Number(req.body?.rideId) || 0])).rows[0];
      if (x && (x.rules !== "[]" || x.note)) return res.status(400).json({ error: "Please agree to the driver's ride rules first" });
    } catch (e) { if (e.code !== "42P01") return res.status(500).json({ error: "Could not check the ride rules. Try again." }); }
    next();
  });
};
