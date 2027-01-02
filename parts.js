// Seats per section. A ride's points are pickup (0), its stops, then drop. A booking uses the sections from_seq..to_seq.
const points = (r) => [r.from_place, ...(r.stops || []), r.to_place];
// passengers on each section; a booking without from_seq/to_seq covers the whole route
const loads = (n, taken) => Array.from({ length: n - 1 }, (_, i) =>
  taken.filter((b) => (b.from_seq ?? 0) <= i && i < (b.to_seq ?? n - 1)).length);
const freeFor = (total, load, on, off) => total - Math.max(0, ...load.slice(on, off));

const HELD = "(status = 'accepted' OR (status = 'waiting' AND driver_ok))";
// write the seats free along the whole route (r is the ride as loaded before the change)
const recount = async (c, r) => {
  if (r.cancelled) return;
  const now = await load(c, r.id);
  await c.query("UPDATE rides SET total_seats = $2, seats = $3 WHERE id = $1", [r.id, r.total, freeFor(r.total, now.load, 0, now.pts.length - 1)]);
};

// a ride with its points, passengers per section and total seats (c is the pool or a transaction)
const taken = async (c, id) => (await c.query("SELECT from_seq, to_seq FROM bookings WHERE ride_id = $1 AND " + HELD, [id])).rows;
const load = async (c, id) => {
  const r = (await c.query("SELECT id, driver_id, from_place, to_place, stops, seats, total_seats, price, cancelled, ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') AS future FROM rides WHERE id = $1", [id])).rows[0];
  if (!r) return null;
  const list = await taken(c, id), pts = points(r);
  return { ...r, pts, load: loads(pts.length, list), total: r.total_seats ?? r.seats + list.length };
};

module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = db.query("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS from_seq INTEGER, ADD COLUMN IF NOT EXISTS to_seq INTEGER, ADD COLUMN IF NOT EXISTS journey TEXT, ADD COLUMN IF NOT EXISTS driver_ok BOOLEAN NOT NULL DEFAULT FALSE, ADD COLUMN IF NOT EXISTS started_at TIMESTAMP, ADD COLUMN IF NOT EXISTS ok_at TIMESTAMPTZ, ADD COLUMN IF NOT EXISTS leg INTEGER, ADD COLUMN IF NOT EXISTS wait_min INTEGER")
    .then(() => db.query("ALTER TABLE rides ADD COLUMN IF NOT EXISTS delay_min INTEGER NOT NULL DEFAULT 0"))
    .then(() => db.query("CREATE TABLE IF NOT EXISTS notifications (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), text TEXT NOT NULL, seen BOOLEAN NOT NULL DEFAULT FALSE, created TIMESTAMPTZ NOT NULL DEFAULT NOW())"))
    .then(() => db.query("CREATE TABLE IF NOT EXISTS ride_rules (user_id INTEGER PRIMARY KEY REFERENCES users(id), rules TEXT NOT NULL DEFAULT '[]', note TEXT NOT NULL DEFAULT '')"))
    .then(() => db.query("ALTER TABLE rides ADD COLUMN IF NOT EXISTS total_seats INTEGER, ADD COLUMN IF NOT EXISTS cancelled BOOLEAN NOT NULL DEFAULT FALSE"))
    .catch((e) => { made = null; throw e; }));

  // fare for part of a route: the full price shared out by straight-line distance
  const fare = async (req, r, on, off) => {
    if (on === 0 && off === r.pts.length - 1) return r.price;
    try {
      const at = [];
      for (const p of r.pts) at.push(await app.locals.spotOf(req, p));
      if (at.some((x) => !x)) return r.price;
      const km = (a, b) => Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * Math.PI / 180));
      const sum = (x, y) => at.slice(x + 1, y + 1).reduce((s, p, i) => s + km(at[x + i], p), 0);
      const all = sum(0, at.length - 1);
      return all ? Math.min(r.price, Math.max(1, Math.round(r.price * sum(on, off) / all))) : r.price;
    } catch (e) { console.log("Part fare:", e.message); return r.price; }
  };
  app.locals.partFare = (req, r, on, off) => fare(req, { ...r, pts: points(r) }, on, off);
  const valid = (r, on, off) => Number.isInteger(on) && Number.isInteger(off) && on >= 0 && off > on && off < r.pts.length;

  app.use(["/api/rides", "/api/bookings", "/api/myrides", "/api/connections", "/api/journeys", "/api/notifications"], async (req, res, next) => {
    try { await ready(); next(); } catch (e) {
      console.log("Seats setup:", e.message);
      res.status(500).json({ error: "Something went wrong. Please try again." });
    }
  });

  app.get("/api/rides/:id/parts", async (req, res) => {
    const r = await load(db, Number(req.params.id) || 0);
    if (!r || r.cancelled || !r.future) return res.status(404).json({ error: "Ride not available" });
    const on = Number(req.query.on ?? 0), off = Number(req.query.off ?? r.pts.length - 1);
    if (!valid(r, on, off)) return res.status(400).json({ error: "Choose where you get in and get out" });
    res.json({ points: r.pts, free: freeFor(r.total, r.load, on, off), price: await fare(req, r, on, off) });
  });

  // a request for part of the route; whole-route requests carry on to rides.js
  app.post("/api/bookings", async (req, res, next) => {
    const b = req.body || {};
    if (b.on === undefined && b.off === undefined) return next();
    if (!req.session.user) return res.status(401).json({ error: "Please log in" });
    const me = req.session.user.id, r = await load(db, Number(b.rideId) || 0);
    if (!r || r.cancelled || !r.future || r.driver_id === me) return res.status(400).json({ error: "Ride not available" });
    if (!valid(r, b.on, b.off)) return res.status(400).json({ error: "Choose where you get in and get out" });
    if (b.on === 0 && b.off === r.pts.length - 1) return next();
    if (freeFor(r.total, r.load, b.on, b.off) < 1) return res.status(400).json({ error: "No seat left for that part of the route" });
    const price = await fare(req, r, b.on, b.off);
    const offer = Number.isInteger(b.offer) && b.offer > 0 ? Math.min(b.offer, price) : price;
    const out = await db.query(
      `INSERT INTO bookings (ride_id, passenger_id, agreed_price, demands, from_seq, to_seq)
       SELECT $1, $2, $3, $4, $5, $6 WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE ride_id = $1 AND passenger_id = $2 AND status <> 'cancelled')`,
      [r.id, me, offer, String(b.message || "").trim().slice(0, 250), b.on, b.off]);
    out.rowCount ? res.json({ ok: true }) : res.status(400).json({ error: "Already requested or ride not available" });
  });
};
Object.assign(module.exports, { points, loads, freeFor, load, recount, HELD });
