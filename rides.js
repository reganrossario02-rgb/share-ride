module.exports = (app, db) => {
  const auth = (req, res, next) => req.session.user ? next() : res.status(401).json({ error: "Please log in" });
  const fmt = "to_char(r.ride_time, 'DD Mon, HH12:MI AM') AS time";

  app.post("/api/rides", auth, async (req, res) => {
    const { type, from, to, time, seats, price } = req.body || {};
    const count = Number(seats), cost = Number(price);
    if (!["car", "bike"].includes(type) || !from?.trim() || !to?.trim() || !(new Date(time + "+05:30") > new Date()) ||
        !Number.isInteger(count) || count < 1 || count > (type === "bike" ? 1 : 9) ||
        !Number.isInteger(cost) || cost < 1 || cost > 5000)
      return res.status(400).json({ error: "Fill all fields with a future date and time" });
    if (from.trim().toLowerCase() === to.trim().toLowerCase())
      return res.status(400).json({ error: "Pickup and drop cannot be the same place" });
    await db.query(
      `INSERT INTO rides (driver_id, vehicle_type, from_place, to_place, ride_time, seats, price, original_price, category, stops)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,$9)`,
      [req.session.user.id, type, from.trim(), to.trim(), time, count, cost, req.body.category || "", JSON.stringify(req.body.stops || [])]);
    res.json({ ok: true });
  });

  app.get("/api/rides", async (req, res) => {
    const q = req.query;
    const r = await db.query(
      `SELECT r.id, r.price, r.seats, u.name, ${fmt} FROM rides r JOIN users u ON u.id = r.driver_id
       WHERE r.vehicle_type = $1 AND lower(r.from_place) = lower($2) AND lower(r.to_place) = lower($3)
       AND r.seats > 0 AND r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') AND r.driver_id <> $4 ORDER BY r.ride_time`,
      [q.type, String(q.from || "").trim(), String(q.to || "").trim(), req.session.user?.id || 0]);
    res.json(r.rows);
  });

  app.get("/api/myrides", auth, async (req, res) => {
    const r = await db.query(
      `SELECT id, from_place AS "from", to_place AS "to", price, original_price AS original, seats, cancelled, stops, to_char(ride_time, 'DD Mon, HH12:MI AM') AS time, ride_time < (NOW() AT TIME ZONE 'Asia/Kolkata') AS past
       FROM rides WHERE driver_id = $1 ORDER BY ride_time`, [req.session.user.id]);
    res.json(r.rows);
  });

  app.post("/api/rides/:id/price", auth, async (req, res) => {
    const r = await db.query(
      "UPDATE rides SET price = $1 WHERE id = $2 AND driver_id = $3 AND $1 <= original_price AND $1 > 0",
      [Math.floor(Number(req.body.price)), Number(req.params.id), req.session.user.id]);
    r.rowCount ? res.json({ ok: true }) : res.status(400).json({ error: "Price not allowed" });
  });

  app.post("/api/bookings", auth, async (req, res) => {
    const me = req.session.user.id, ride = Number(req.body.rideId);
    const r = await db.query(
      `INSERT INTO bookings (ride_id, passenger_id, agreed_price, demands)
       SELECT id, $2, LEAST(price, COALESCE($3::int, price)), $4 FROM rides WHERE id = $1 AND seats > 0 AND driver_id <> $2 AND ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata')
       AND NOT EXISTS (SELECT 1 FROM bookings WHERE ride_id = $1 AND passenger_id = $2 AND status <> 'cancelled')`,
      [ride, me, Number.isInteger(req.body.offer) && req.body.offer > 0 ? req.body.offer : null, String(req.body.message || "").trim().slice(0, 250)]);
    r.rowCount ? res.json({ ok: true }) : res.status(400).json({ error: "Already requested or ride not available" });
  });

  app.get("/api/bookings", auth, async (req, res) => {
    const r = await db.query(
      `SELECT b.id, b.status, b.agreed_price AS price, b.demands, r.from_place, r.to_place, ${fmt},
       p.name AS passenger, d.name AS driver, r.driver_id = $1 AS mine, r.ride_time < (NOW() AT TIME ZONE 'Asia/Kolkata') AS past
       FROM bookings b JOIN rides r ON r.id = b.ride_id
       JOIN users p ON p.id = b.passenger_id JOIN users d ON d.id = r.driver_id
       WHERE b.passenger_id = $1 OR r.driver_id = $1 ORDER BY b.id DESC`, [req.session.user.id]);
    res.json(r.rows);
  });

  app.post("/api/bookings/:id/:action", auth, async (req, res) => {
    const c = await db.connect();
    try {
      await c.query("BEGIN");
      const b = (await c.query(
        `SELECT b.*, r.driver_id FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1 FOR UPDATE`,
        [Number(req.params.id)])).rows[0];
      const me = req.session.user.id, a = req.params.action;
      let ok = false, why = "";
      if (b && a === "accept" && b.driver_id === me && b.status === "waiting") {
        ok = (await c.query("UPDATE rides SET seats = seats - 1 WHERE id = $1 AND seats > 0", [b.ride_id])).rowCount > 0;
        if (ok) await c.query("UPDATE bookings SET status = 'accepted' WHERE id = $1", [b.id]);
      } else if (b && a === "cancel" && b.started_at) {
        why = "This ride has already started, so it can no longer be cancelled.";
      } else if (b && a === "cancel" && [b.driver_id, b.passenger_id].includes(me) && b.status !== "cancelled") {
        if (b.status === "accepted") await c.query("UPDATE rides SET seats = seats + 1 WHERE id = $1", [b.ride_id]);
        await c.query("UPDATE bookings SET status = 'cancelled' WHERE id = $1", [b.id]);
        ok = true;
      }
      await c.query(ok ? "COMMIT" : "ROLLBACK");
      ok ? res.json({ ok }) : res.status(400).json({ error: why || "Not allowed or ride is full" });
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally {
      c.release();
    }
  });
};
