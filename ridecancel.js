// Driver cancels a posted ride: hides it from search, cancels its bookings and tells the riders
module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = db.query("ALTER TABLE rides ADD COLUMN IF NOT EXISTS cancelled BOOLEAN NOT NULL DEFAULT FALSE")
    .then(() => db.query("CREATE TABLE IF NOT EXISTS notifications (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), text TEXT NOT NULL, seen BOOLEAN NOT NULL DEFAULT FALSE, created TIMESTAMPTZ NOT NULL DEFAULT NOW())"))
    .then(() => db.query("ALTER TABLE notifications ENABLE ROW LEVEL SECURITY"))
    .catch((e) => { made = null; throw e; }));

  app.get("/api/myrides", async (req, res, next) => { await ready(); next(); });

  app.post("/api/rides/:id/cancel", async (req, res) => {
    const me = req.session.user;
    if (!me) return res.status(401).json({ error: "Please log in" });
    await ready();
    const c = await db.connect();
    try {
      await c.query("BEGIN");
      const ride = (await c.query(
        "UPDATE rides SET cancelled = TRUE, seats = 0 WHERE id = $1 AND driver_id = $2 AND NOT cancelled AND ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') RETURNING id, from_place, to_place",
        [Number(req.params.id) || 0, me.id])).rows[0];
      if (!ride) { await c.query("ROLLBACK"); return res.status(400).json({ error: "This ride cannot be cancelled" }); }
      const riders = (await c.query("UPDATE bookings SET status = 'cancelled' WHERE ride_id = $1 AND status <> 'cancelled' RETURNING passenger_id, journey", [ride.id])).rows;
      // the other half of a connecting ride is cancelled too
      const linked = riders.map((r) => r.journey).filter(Boolean);
      if (linked.length) await require("./journeys").settle(c, linked);
      for (const r of riders)
        await c.query("INSERT INTO notifications (user_id, text) VALUES ($1,$2)", [r.passenger_id, `${me.name} cancelled the ride: ${ride.from_place} to ${ride.to_place}`]);
      await c.query("COMMIT");
      res.json({ ok: true });
    } catch (e) {
      await c.query("ROLLBACK");
      throw e;
    } finally { c.release(); }
  });
};
