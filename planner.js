// Route planner: a short walk to the pickup, or two linked rides
module.exports = (app, db) => {
  const WALK = 3, TRANSFER = 1, ROAD = 1.3, SPEED = 40, MIN_WAIT = 15, MAX_WAIT = 180;
  const rad = (d) => d * Math.PI / 180;
  const far = (a, b) => {
    const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h)) * ROAD;
  };
  const round = (n) => Math.round(n * 10) / 10;
  const leg = (r) => ({ id: r.id, type: r.type, from: r.from, to: r.to, time: r.time, price: r.price, seats: r.seats, name: r.name, km: round(r.km) });

  app.get("/api/plan", async (req, res) => {
    const from = String(req.query.from || "").trim().slice(0, 100), to = String(req.query.to || "").trim().slice(0, 100);
    if (!from || !to) return res.status(400).json({ error: "Enter both From and To" });
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(req.query.date || "")) ? req.query.date : null;
    try {
      await app.locals.fillRideCoords(req, 10);
      const A = await app.locals.spotOf(req, from), B = await app.locals.spotOf(req, to);
      if (!A || !B) return res.json({ options: [], note: "Could not find one of these places on the map." });
      const direct = far(A, B);
      if (direct < 1) return res.json({ options: [], note: "These places are close enough to walk." });

      const rides = (await db.query(
        `SELECT r.id, r.vehicle_type AS type, r.from_place AS "from", r.to_place AS "to", r.price, r.seats, u.name,
                to_char(r.ride_time, 'DD Mon, HH12:MI AM') AS time, EXTRACT(EPOCH FROM r.ride_time) AS ts,
                r.from_lat, r.from_lon, r.to_lat, r.to_lon
         FROM rides r JOIN users u ON u.id = r.driver_id
         WHERE r.seats > 0 AND r.cancelled IS NOT TRUE AND r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata')
           AND r.driver_id <> $1 AND r.category = $2 AND r.from_lat IS NOT NULL AND r.to_lat IS NOT NULL
           AND ($3::date IS NULL OR r.ride_time::date = $3::date)
         ORDER BY r.ride_time LIMIT 300`, [req.session.user?.id || 0, req.query.category || "", date])).rows
        .map((r) => {
          const f = { lat: r.from_lat, lon: r.from_lon }, t = { lat: r.to_lat, lon: r.to_lon };
          return { ...r, f, t, ts: Number(r.ts), km: far(f, t), wa: far(A, f), wb: far(t, B) };
        });

      const out = [];
      // one ride, with a walk at either end
      for (const r of rides) {
        if (r.wa <= WALK && r.wb <= WALK && r.wa + r.wb < direct * 0.8)
          out.push({ kind: r.wa <= 0.5 && r.wb <= 0.5 ? "direct" : "partial", legs: [leg(r)], walkStart: round(r.wa), walkEnd: round(r.wb), walkTransfer: 0, waitMin: 0, walk: round(r.wa + r.wb), price: r.price });
      }
      // two rides, linked at a transfer stop
      const first = rides.filter((r) => r.wa <= WALK && far(r.t, B) < direct);
      const second = rides.filter((r) => r.wb <= WALK);
      for (const a of first) for (const b of second) {
        if (a.id === b.id) continue;
        const move = far(a.t, b.f);
        if (move > TRANSFER) continue;
        const wait = (b.ts - (a.ts + a.km / SPEED * 3600)) / 60;
        if (wait < MIN_WAIT || wait > MAX_WAIT) continue;
        out.push({ kind: "linked", legs: [leg(a), leg(b)], walkStart: round(a.wa), walkTransfer: round(move), walkEnd: round(b.wb), waitMin: Math.round(wait), walk: round(a.wa + move + b.wb), price: a.price + b.price });
      }
      // best first: walking time + waiting time + a penalty per extra ride + a little for cost
      const score = (o) => o.walk / 4 * 60 + o.waitMin + 30 * (o.legs.length - 1) + o.price * 0.2;
      res.json({ options: out.sort((x, y) => score(x) - score(y)).slice(0, 20) });
    } catch (e) {
      console.log("Plan error:", e.message);
      res.status(500).json({ error: "Could not plan this journey. Try again." });
    }
  });
};
