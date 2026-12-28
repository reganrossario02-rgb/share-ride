module.exports = (app, db) => {
  app.post("/api/rides", async (req, res) => {
    if (!req.session.user) return res.status(401).json({ error: "Please log in" });
    const { type, from, to, time, seats, price } = req.body || {};
    const count = Number(seats), cost = Number(price);
    const maxSeats = type === "bike" ? 1 : 3;
    if (!["car", "bike"].includes(type) || !from?.trim() || !to?.trim() || !(new Date(time) > new Date()) ||
        !Number.isInteger(count) || count < 1 || count > maxSeats ||
        !Number.isInteger(cost) || cost < 1 || cost > 5000) {
      return res.status(400).json({ error: "Check all fields. Car: 1-3 seats. Bike: 1 seat." });
    }
    await db.query(
      `INSERT INTO rides (driver_id, vehicle_type, from_place, to_place, ride_time, seats, price, original_price)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$7)`,
      [req.session.user.id, type, from.trim(), to.trim(), time, count, cost]
    );
    res.json({ ok: true });
  });

  app.get("/api/rides", async (req, res) => {
    const from = String(req.query.from || "").trim();
    const to = String(req.query.to || "").trim();
    const result = await db.query(
      `SELECT r.id, r.vehicle_type, r.from_place, r.to_place, r.seats, r.price, u.name,
              to_char(r.ride_time, 'DD Mon, HH12:MI AM') AS time
       FROM rides r JOIN users u ON u.id = r.driver_id
       WHERE lower(r.from_place) = lower($1) AND lower(r.to_place) = lower($2)
         AND r.seats > 0 AND r.ride_time > LOCALTIMESTAMP
       ORDER BY r.ride_time`,
      [from, to]
    );
    res.json(result.rows);
  });
};
