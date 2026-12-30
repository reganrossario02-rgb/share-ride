// Upcoming rides that start near the rider. The rider's location is not saved.
module.exports = (app, db) => {
  const KM = 25;
  let made;
  const ready = () => globalThis.CF_DB ? Promise.resolve() : made || (made = db.query(
    "CREATE TABLE IF NOT EXISTS place_spots (place TEXT PRIMARY KEY, lat DOUBLE PRECISION NOT NULL, lon DOUBLE PRECISION NOT NULL)")
    .then(() => db.query("ALTER TABLE place_spots ENABLE ROW LEVEL SECURITY"))
    .catch((e) => { made = null; throw e; }));

  const far = (a, b) => {
    const rad = (d) => d * Math.PI / 180;
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  };

  app.post("/api/nearby", async (req, res) => {
    const me = { lat: Number(req.body?.lat), lon: Number(req.body?.lon) };
    if (!(Math.abs(me.lat) <= 90 && Math.abs(me.lon) <= 180)) return res.status(400).json({ error: "Bad location" });
    try {
      await ready();
      const rides = (await db.query(
        `SELECT r.id, r.vehicle_type AS type, r.from_place AS "from", r.to_place AS "to", r.price, r.seats, u.name,
                to_char(r.ride_time, 'DD Mon, HH12:MI AM') AS time
         FROM rides r JOIN users u ON u.id = r.driver_id
         WHERE r.seats > 0 AND r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') AND r.driver_id <> $1 AND r.category = $2
         ORDER BY r.ride_time LIMIT 200`, [req.session.user?.id || 0, req.body.category || ""])).rows;
      const key = (r) => r.from.trim().toLowerCase();
      const spots = new Map((await db.query("SELECT place, lat, lon FROM place_spots WHERE place = ANY($1)", [rides.map(key)])).rows.map((s) => [s.place, s]));
      // look up new pickup places once, a few per request to protect the map quota
      for (const place of [...new Set(rides.map(key))].filter((p) => !spots.has(p)).slice(0, 10)) {
        const at = await app.locals.geocode(req, place);
        if (!at) continue;
        spots.set(place, at);
        await db.query("INSERT INTO place_spots VALUES ($1,$2,$3) ON CONFLICT (place) DO NOTHING", [place, at.lat, at.lon]);
      }
      res.json(rides.filter((r) => spots.has(key(r)))
        .map((r) => ({ ...r, km: far(me, spots.get(key(r))) }))
        .filter((r) => r.km <= KM).sort((a, b) => a.km - b.km).slice(0, 30));
    } catch (e) {
      console.log("Nearby error:", e.message);
      res.status(500).json({ error: "Could not load nearby rides. Try again." });
    }
  });
};
