// Pickup code: the rider shows a 4-digit code, the driver types it to start the ride
const crypto = require("crypto");

module.exports = (app, db) => {
  const MAX_TRIES = 5;
  let made;
  const ready = () => made || (made = db.query(
    "ALTER TABLE bookings ADD COLUMN IF NOT EXISTS pickup_code TEXT, ADD COLUMN IF NOT EXISTS pickup_tries INTEGER NOT NULL DEFAULT 0, ADD COLUMN IF NOT EXISTS started_at TIMESTAMP")
    .catch((e) => { made = null; throw e; }));

  const auth = (req, res, next) => req.session.user ? next() : res.status(401).json({ error: "Please log in" });
  const safe = (fn) => async (req, res) => {
    try { await ready(); await fn(req, res); } catch (e) {
      console.log("Pickup error:", e.message);
      res.status(500).json({ error: "Could not load pickup. Try again." });
    }
  };
  const find = async (req) => (await db.query(
    `SELECT b.id, b.status, b.passenger_id, b.pickup_code, b.pickup_tries, b.started_at, r.driver_id,
            r.ride_time <= (NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '3 hours' AS soon
     FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1`, [Number(req.params.id) || 0])).rows[0];

  // Rating only after the ride has started
  app.post("/api/bookings/:id/rate", auth, async (req, res, next) => {
    try {
      await ready();
      const b = await find(req);
      if (b && !b.started_at) return res.status(400).json({ error: "You can rate after the ride has started." });
    } catch (e) { console.log("Rate check error:", e.message); }
    next();
  });

  app.get("/api/bookings/:id/pickup", auth, safe(async (req, res) => {
    const me = req.session.user.id, b = await find(req);
    if (!b || ![b.passenger_id, b.driver_id].includes(me)) return res.status(403).json({ error: "Not your booking" });
    if (b.started_at) return res.json({ started: true });
    if (b.status !== "accepted") return res.status(400).json({ error: "The pickup code opens after the driver accepts." });
    if (me === b.driver_id) return res.json({ started: false });
    const code = (await db.query(
      "UPDATE bookings SET pickup_code = COALESCE(pickup_code, $2) WHERE id = $1 RETURNING pickup_code",
      [b.id, String(crypto.randomInt(1000, 10000))])).rows[0].pickup_code;
    res.json({ started: false, code });
  }));

  app.post("/api/bookings/:id/start", auth, safe(async (req, res) => {
    const b = await find(req);
    if (!b || b.driver_id !== req.session.user.id) return res.status(403).json({ error: "Only the driver can start the ride" });
    if (b.started_at) return res.json({ ok: true });
    if (b.status !== "accepted" || !b.pickup_code) return res.status(400).json({ error: "The rider has not opened the pickup code yet." });
    if (!b.soon) return res.status(400).json({ error: "You can start the ride within 3 hours of departure." });
    if (b.pickup_tries >= MAX_TRIES) return res.status(429).json({ error: "Too many wrong codes. Ask the rider to check the code." });
    if (String(req.body?.code || "").trim() !== b.pickup_code) {
      await db.query("UPDATE bookings SET pickup_tries = pickup_tries + 1 WHERE id = $1", [b.id]);
      return res.status(400).json({ error: "Wrong code. " + (MAX_TRIES - b.pickup_tries - 1) + " tries left." });
    }
    await db.query("UPDATE bookings SET started_at = NOW() AT TIME ZONE 'Asia/Kolkata' WHERE id = $1", [b.id]);
    res.json({ ok: true });
  }));
};
