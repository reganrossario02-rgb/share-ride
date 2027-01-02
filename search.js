// Ride search: any two points along a route (in order), partial place names and an optional date range
const parts = require("./parts");
module.exports = (app, db) => {
  // "Velachery, Chennai, Tamil Nadu" is searched as "velachery", so a ride saved as "Velachery" is found
  const head = (s) => String(s || "").split(",")[0].trim().toLowerCase();
  const like = (s) => "%" + head(s).replace(/[\\%_]/g, "\\$&") + "%";
  const day = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || "")) ? s : null;

  app.get("/api/rides", async (req, res) => {
    try {
      const q = req.query;
      const type = q.type === "bike" ? "bike" : "car";
      const found = (await db.query(
        `SELECT r.id, r.price, r.seats, r.total_seats, r.from_place, r.to_place, r.stops, u.name,
                to_char(r.ride_time, 'DD Mon, HH12:MI AM') AS time
         FROM rides r JOIN users u ON u.id = r.driver_id
         WHERE r.vehicle_type = $1 AND NOT r.cancelled
           AND (r.from_place ILIKE $2 OR r.stops::text ILIKE $2) AND (r.to_place ILIKE $3 OR r.stops::text ILIKE $3)
           AND r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') AND r.driver_id <> $4
           AND ($5::date IS NULL OR r.ride_time::date >= $5::date)
           AND ($6::date IS NULL OR r.ride_time::date <= $6::date)
         AND r.category = $7
         ORDER BY r.ride_time LIMIT 200`,
        [type, like(q.from), like(q.to), req.session.user?.id || 0, day(q.date), day(q.dateTo), q.category || ""])).rows;
      const taken = found.length ? (await db.query("SELECT ride_id, from_seq, to_seq FROM bookings WHERE status = 'accepted' AND ride_id = ANY($1)", [found.map((r) => r.id)])).rows : [];

      const out = [];
      for (const r of found) {
        const pts = parts.points(r), names = pts.map((p) => p.toLowerCase()), last = pts.length - 1;
        // the get-in point must come before the get-out point
        const on = names.findIndex((p) => p.includes(head(q.from)));
        const off = on < 0 ? -1 : names.findIndex((p, i) => i > on && p.includes(head(q.to)));
        if (off < 0) continue;
        const list = taken.filter((b) => b.ride_id === r.id);
        const free = parts.freeFor(r.total_seats ?? r.seats + list.length, parts.loads(pts.length, list), on, off);
        if (free < 1) continue;
        const part = on > 0 || off < last;
        out.push({
          id: r.id, name: r.name, time: r.time, stops: r.stops, seats: free, on, off,
          price: part ? await app.locals.partFare(req, r, on, off) : r.price,
          from_place: pts[on], to_place: pts[off],
          whole: part ? `${r.from_place} \u2192 ${r.to_place}` : "",
        });
        if (out.length === 50) break;
      }
      res.json(out);
    } catch (e) {
      console.log("Search error:", e.message);
      res.status(500).json({ error: "Search failed. Please try again." });
    }
  });
};
