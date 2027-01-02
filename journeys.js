// Two rides with one transfer. Both bookings share a journey id: accepted together, cancelled together.
const parts = require("./parts");
const head = (s) => String(s || "").split(",")[0].trim().toLowerCase();
const MIN_WAIT = 15, MAX_WAIT = 180; // minutes at the transfer point

// when a connecting booking is cancelled, cancel its partner too (unless that ride has started)
async function settle(c, ids, why = "because the other ride was cancelled") {
  const open = (await c.query("SELECT b.id, b.ride_id, b.passenger_id, r.driver_id FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.journey = ANY($1) AND b.status <> 'cancelled' AND b.started_at IS NULL", [ids])).rows;
  for (const b of open) {
    const ride = await parts.load(c, b.ride_id);
    await c.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [b.id]);
    await parts.recount(c, ride);
    for (const user of [b.passenger_id, b.driver_id])
      await c.query("INSERT INTO notifications (user_id, text) VALUES ($1,$2)", [user, `Connecting ride cancelled: ${ride.from_place} to ${ride.to_place}, ${why}`]);
  }
}

module.exports = (app, db) => {
  // every possible pair of rides for this search
  async function find(req, { from, to, type, date }) {
    const me = req.session.user?.id || 0;
    const rides = (await db.query(
      `SELECT r.id, r.driver_id, r.from_place, r.to_place, r.stops, r.seats, r.total_seats, r.price, u.name, EXTRACT(EPOCH FROM r.ride_time)::float AS ts,
              to_char(r.ride_time, 'YYYY-MM-DD') AS day, x.rules, x.note
       FROM rides r JOIN users u ON u.id = r.driver_id LEFT JOIN ride_rules x ON x.user_id = r.driver_id
       WHERE r.vehicle_type = $1 AND NOT r.cancelled AND r.category = '' AND r.driver_id <> $2
         AND r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '1 hour' ORDER BY r.ride_time LIMIT 300`, [type, me])).rows;
    if (!rides.length) return [];
    const held = (await db.query(`SELECT ride_id, from_seq, to_seq FROM bookings WHERE ride_id = ANY($1) AND ${parts.HELD}`, [rides.map((r) => r.id)])).rows;
    for (const r of rides) {
      r.pts = parts.points(r);
      const list = held.filter((b) => b.ride_id === r.id);
      r.load = parts.loads(r.pts.length, list);
      r.total = r.total_seats ?? r.seats + list.length;
    }
    const first = rides.map((r) => ({ r, on: r.pts.findIndex((p) => head(p).includes(head(from))) })).filter((x) => x.on >= 0 && (!date || x.r.day === date));
    const last = rides.map((r) => ({ r, off: r.pts.findIndex((p) => head(p).includes(head(to))) })).filter((x) => x.off > 0);

    // estimated time (seconds) the ride reaches point i, at 40 km/h on the road
    const at = async (r, i) => {
      let t = r.ts, prev = null;
      if (!i) return t;
      for (const p of r.pts.slice(0, i + 1)) {
        const s = await app.locals.spotOf(req, p);
        if (!s) return null; // cannot check the connection, so do not offer it
        if (prev) t += Math.hypot(s.lat - prev.lat, (s.lon - prev.lon) * Math.cos(s.lat * Math.PI / 180)) * 111 * 1.3 / 40 * 3600;
        prev = s;
      }
      return t;
    };
    const clock = (t) => new Date(t * 1000).toISOString().slice(11, 16);
    const leg = async (r, on, off) => ({
      rideId: r.id, on, off, name: r.name, from: r.pts[on], to: r.pts[off], price: await app.locals.partFare(req, r, on, off),
      rules: JSON.parse(r.rules || "[]"), note: r.note || "",
    });

    const found = [];
    for (const a of first) for (const b of last) {
      if (found.length >= 5) return found;
      if (a.r.id === b.r.id || a.r.driver_id === b.r.driver_id) continue;
      // a ride that already reaches the destination is a direct ride, not a connection
      if (a.r.pts.some((p, i) => i > a.on && head(p).includes(head(to)))) continue;
      let pair = null;
      for (let j = a.on + 1; j < a.r.pts.length && !pair; j++) {
        const k = b.r.pts.findIndex((p, i) => i < b.off && head(p) === head(a.r.pts[j]));
        if (k >= 0 && parts.freeFor(a.r.total, a.r.load, a.on, j) > 0 && parts.freeFor(b.r.total, b.r.load, k, b.off) > 0) pair = { j, k };
      }
      if (!pair) continue;
      const arrive = await at(a.r, pair.j), board = await at(b.r, pair.k);
      if (arrive === null || board === null) continue;
      const wait = Math.round((board - arrive) / 60);
      if (wait < MIN_WAIT || wait > MAX_WAIT) continue;
      const legs = [await leg(a.r, a.on, pair.j), await leg(b.r, pair.k, b.off)];
      legs[0].time = clock(await at(a.r, a.on)); legs[1].time = clock(board);
      found.push({ legs, day: a.r.day, via: legs[0].to, reach: clock(arrive), wait, price: legs[0].price + legs[1].price });
    }
    return found;
  }
  const clean = (q) => ({ from: head(q.from), to: head(q.to), type: q.type === "bike" ? "bike" : "car", date: /^\d{4}-\d{2}-\d{2}$/.test(q.date || "") ? q.date : "" });
  const safe = (fn) => async (req, res) => {
    try { await fn(req, res); } catch (e) { console.log("Connections:", e.message); res.status(500).json({ error: "Something went wrong. Please try again." }); }
  };

  app.get("/api/connections", safe(async (req, res) => {
    const q = clean(req.query);
    res.json(q.from && q.to ? await find(req, q) : []);
  }));

  app.post("/api/journeys", safe(async (req, res) => {
    const me = req.session.user, body = req.body || {}, want = Array.isArray(body.legs) ? body.legs : [];
    if (!me) return res.status(401).json({ error: "Please log in" });
    // only a pair the search would offer right now can be booked
    const match = (await find(req, clean(body))).find((o) => o.legs.every((l, i) => ["rideId", "on", "off"].every((key) => want[i]?.[key] === l[key])));
    if (!match) return res.status(400).json({ error: "This connection is no longer available. Search again." });
    if (body.agreed !== true && match.legs.some((l) => l.rules.length || l.note)) return res.status(400).json({ error: "Please agree to the drivers' ride rules first" });
    const journey = require("crypto").randomUUID(), c = await db.connect();
    try {
      await c.query("BEGIN");
      // one request at a time per rider, so a double tap cannot create two journeys
      await c.query("SELECT 1 FROM users WHERE id = $1 FOR UPDATE", [me.id]);
      for (const [n, l] of match.legs.entries()) {
        const out = await c.query(
          `INSERT INTO bookings (ride_id, passenger_id, agreed_price, demands, from_seq, to_seq, journey, leg, wait_min)
           SELECT $1, $2, $3, '', $4, $5, $6, $7, $8 WHERE NOT EXISTS (SELECT 1 FROM bookings WHERE ride_id = $1 AND passenger_id = $2 AND status <> 'cancelled')`,
          [l.rideId, me.id, l.price, l.on, l.off, journey, n + 1, match.wait]);
        if (!out.rowCount) { await c.query("ROLLBACK"); return res.status(400).json({ error: "You already have a request on one of these rides" }); }
        await c.query("INSERT INTO notifications (user_id, text) SELECT driver_id, $2 FROM rides WHERE id = $1",
          [l.rideId, `${me.name} requested a connecting ride: ${l.from} to ${l.to}`]);
      }
      await c.query("COMMIT");
      res.json({ ok: true });
    } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
  }));
};
module.exports.settle = settle;
