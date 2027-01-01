// Free safety tools: saved contacts, trip link with live location, start code, report and block
const crypto = require("crypto");
module.exports = (app, db) => {
  let made;
  const T = ["sos_contacts (user_id INTEGER, name TEXT NOT NULL, phone TEXT NOT NULL, PRIMARY KEY (user_id, phone))",
    "trip_links (token TEXT PRIMARY KEY, booking_id INTEGER, user_id INTEGER, lat DOUBLE PRECISION, lon DOUBLE PRECISION, seen_at TIMESTAMPTZ)",
    "blocks (user_id INTEGER, blocked_id INTEGER, PRIMARY KEY (user_id, blocked_id))",
    "trip_codes (booking_id INTEGER PRIMARY KEY, code TEXT NOT NULL, tries INTEGER NOT NULL DEFAULT 0, used BOOLEAN NOT NULL DEFAULT FALSE)",
    "reports (id SERIAL PRIMARY KEY, user_id INTEGER, text TEXT NOT NULL, created TIMESTAMPTZ NOT NULL DEFAULT NOW())"];
  const ready = () => made || (made = (async () => {
    for (const t of T) { await db.query("CREATE TABLE IF NOT EXISTS " + t); await db.query(`ALTER TABLE ${t.split(" ")[0]} ENABLE ROW LEVEL SECURITY`); }
  })().catch((e) => { made = null; throw e; }));
  const q = async (s, a) => (await db.query(s, a)).rows;
  const safe = (fn, open) => async (req, res, next) => {
    const me = req.session.user;
    if (!me && !open) return res.status(401).json({ error: "Please log in" });
    try { await ready(); await fn(req, res, me, next); }
    catch (e) { console.log("Safety error:", e.message); res.status(500).json({ error: "Something went wrong. Try again." }); }
  };
  const TRIP = `SELECT b.id, b.passenger_id, r.driver_id, r.from_place, r.to_place, to_char(r.ride_time, 'DD Mon, HH12:MI AM') AS time,
      d.name AS driver, p.name AS rider, v.model, v.color, v.reg_number
    FROM bookings b JOIN rides r ON r.id = b.ride_id JOIN users d ON d.id = r.driver_id JOIN users p ON p.id = b.passenger_id
    LEFT JOIN vehicles v ON v.user_id = r.driver_id AND v.type = r.vehicle_type
    WHERE b.status = 'accepted'`;
  const trip = async (id, uid) => (await q(TRIP + " AND b.id = $1 AND $2 IN (b.passenger_id, r.driver_id)", [Number(id) || 0, uid]))[0];

  app.get("/api/safety", safe(async (req, res, me) => {
    const contacts = await q("SELECT name, phone FROM sos_contacts WHERE user_id = $1", [me.id]);
    const trips = await q(TRIP + " AND $1 IN (b.passenger_id, r.driver_id) AND r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '1 day' ORDER BY r.ride_time LIMIT 5", [me.id]);
    for (const t of trips) {
      t.isRider = t.passenger_id === me.id;
      await q("INSERT INTO trip_codes (booking_id, code) VALUES ($1,$2) ON CONFLICT (booking_id) DO NOTHING", [t.id, String(crypto.randomInt(1000, 10000))]);
      const c = (await q("SELECT code, used FROM trip_codes WHERE booking_id = $1", [t.id]))[0];
      t.started = c.used;
      if (t.isRider) t.startCode = c.code;
    }
    res.json({ contacts, trips });
  }));

  app.post("/api/safety/contacts", safe(async (req, res, me) => {
    const { name, phone, remove } = req.body || {};
    if (remove) { await q("DELETE FROM sos_contacts WHERE user_id = $1 AND phone = $2", [me.id, String(phone)]); return res.json({ ok: true }); }
    if (!String(name || "").trim() || !/^\d{10}$/.test(phone)) return res.status(400).json({ error: "Enter a name and a 10-digit number" });
    const n = (await q("SELECT phone FROM sos_contacts WHERE user_id = $1 AND phone <> $2", [me.id, phone])).length;
    if (n >= 3) return res.status(400).json({ error: "You can save 3 contacts. Remove one first." });
    await q("INSERT INTO sos_contacts VALUES ($1,$2,$3) ON CONFLICT (user_id, phone) DO UPDATE SET name = $2", [me.id, String(name).trim().slice(0, 40), phone]);
    res.json({ ok: true });
  }));

  app.post("/api/safety/share", safe(async (req, res, me) => {
    const t = await trip(req.body?.booking, me.id);
    if (!t) return res.status(403).json({ error: "Not your trip" });
    const token = crypto.randomBytes(16).toString("hex");
    await q("INSERT INTO trip_links (token, booking_id, user_id) VALUES ($1,$2,$3)", [token, t.id, me.id]);
    res.json({ token });
  }));

  app.post("/api/safety/where", safe(async (req, res, me) => {
    const { code, lat, lon } = req.body || {};
    if (Number.isFinite(lat) && Number.isFinite(lon)) await q("UPDATE trip_links SET lat = $3, lon = $4, seen_at = NOW() WHERE token = $1 AND user_id = $2", [String(code), me.id, lat, lon]);
    res.json({ ok: true });
  }));

  // what family sees: no login, only with the secret link, and only around the ride day
  app.get("/api/trip/:token", safe(async (req, res) => {
    const l = (await q("SELECT * FROM trip_links WHERE token = $1", [req.params.token]))[0];
    const t = l && (await q(TRIP + " AND b.id = $1 AND r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '1 day'", [l.booking_id]))[0];
    if (!t) return res.status(404).json({ error: "This trip link has ended" });
    const { driver, rider, from_place, to_place, time, model, color, reg_number } = t;
    res.set("Cache-Control", "no-store").json({ driver, rider, from_place, to_place, time, model, color, reg_number, lat: l.lat, lon: l.lon, seen_at: l.seen_at });
  }, true));

  app.post("/api/safety/start", safe(async (req, res, me) => {
    const t = await trip(req.body?.booking, me.id);
    if (!t || t.driver_id !== me.id) return res.status(403).json({ error: "Only the driver can start the ride" });
    const c = (await q("UPDATE trip_codes SET tries = tries + 1 WHERE booking_id = $1 AND tries < 5 RETURNING code", [t.id]))[0];
    if (!c || c.code !== String(req.body.code)) return res.status(400).json({ error: c ? "Wrong code. Ask the rider again." : "Too many wrong tries" });
    await q("UPDATE trip_codes SET used = TRUE WHERE booking_id = $1", [t.id]);
    res.json({ ok: true });
  }));

  app.post("/api/safety/report", safe(async (req, res, me) => {
    const t = await trip(req.body?.booking, me.id);
    if (!t) return res.status(403).json({ error: "Choose one of your trips" });
    const other = t.passenger_id === me.id ? t.driver_id : t.passenger_id;
    const text = `Booking ${t.id}, about user ${other}: ${String(req.body.reason || "").slice(0, 60)}. ${String(req.body.detail || "").slice(0, 400)}`;
    await q("INSERT INTO reports (user_id, text) VALUES ($1,$2)", [me.id, text]);
    if (req.body.block === true) await q("INSERT INTO blocks VALUES ($1,$2) ON CONFLICT DO NOTHING", [me.id, other]);
    res.json({ ok: true });
  }));

  // blocked people cannot request or chat with each other
  const guard = (path, other) => app.post(path, safe(async (req, res, me, next) => {
    const id = await other(req, me);
    const hit = id ? await q("SELECT 1 FROM blocks WHERE (user_id = $1 AND blocked_id = $2) OR (user_id = $2 AND blocked_id = $1)", [me.id, id]) : [];
    if (hit.length) return res.status(403).json({ error: "You can't contact this person" });
    next();
  }));
  guard("/api/bookings", async (req) => (await q("SELECT driver_id FROM rides WHERE id = $1", [Number(req.body?.rideId) || 0]))[0]?.driver_id);
  guard("/api/bookings/:id/chat", async (req, me) => {
    const t = await trip(req.params.id, me.id) || (await q("SELECT b.passenger_id, r.driver_id FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1", [Number(req.params.id) || 0]))[0];
    return t && (t.passenger_id === me.id ? t.driver_id : t.passenger_id);
  });
};
