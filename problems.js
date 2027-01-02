// Late drivers, and connecting requests that nobody answered
const { settle } = require("./journeys");
const NOTE = "INSERT INTO notifications (user_id, text) VALUES ($1,$2)";

// cancel connecting requests still waiting 2 hours after one driver said yes, or 1 hour before a ride leaves
async function expire(db) {
  const old = (await db.query(`SELECT DISTINCT b.journey FROM bookings b JOIN rides r ON r.id = b.ride_id
    WHERE b.journey IS NOT NULL AND b.status = 'waiting'
      AND ((b.driver_ok AND b.ok_at < NOW() - INTERVAL '2 hours') OR r.ride_time < (NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '1 hour')`)).rows;
  for (const { journey } of old) {
    const c = await db.connect();
    try {
      await c.query("BEGIN");
      await c.query("SELECT id FROM rides WHERE id IN (SELECT ride_id FROM bookings WHERE journey = $1) ORDER BY id FOR UPDATE", [journey]);
      // a driver may have accepted while we were waiting for the lock
      const still = await c.query("SELECT 1 FROM bookings WHERE journey = $1 AND status = 'waiting'", [journey]);
      if (still.rows.length) await settle(c, [journey], "because a driver did not answer in time. Please search again");
      await c.query("COMMIT");
    } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
  }
}

module.exports = (app, db) => {
  let last = 0;
  // there is no timer on Vercel, so old requests are cleared when someone next uses the app
  app.use(["/api/rides", "/api/bookings", "/api/myrides", "/api/connections", "/api/journeys", "/api/notifications"], async (req, res, next) => {
    if (Date.now() - last > 60000) {
      last = Date.now();
      try { await expire(db); } catch (e) { console.log("Expiry:", e.message); }
    }
    next();
  });

  app.post("/api/rides/:id/delay", async (req, res) => {
    const me = req.session.user, minutes = Number(req.body?.minutes);
    if (!me) return res.status(401).json({ error: "Please log in" });
    if (![0, 15, 30, 60, 120].includes(minutes)) return res.status(400).json({ error: "Choose how late you are" });
    const ride = (await db.query(
      "UPDATE rides SET delay_min = $3 WHERE id = $1 AND driver_id = $2 AND NOT cancelled AND ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '12 hours' RETURNING id, from_place, to_place",
      [Number(req.params.id) || 0, me.id, minutes])).rows[0];
    if (!ride) return res.status(400).json({ error: "This ride cannot be updated" });
    const riders = (await db.query("SELECT passenger_id, journey, leg, wait_min FROM bookings WHERE ride_id = $1 AND status <> 'cancelled'", [ride.id])).rows;
    const trip = `${ride.from_place} to ${ride.to_place}`;
    for (const b of riders) {
      let text = minutes ? `${me.name} is running about ${minutes} min late: ${trip}` : `${me.name} is back on time: ${trip}`;
      // a late first ride can break the connection
      if (b.journey && b.leg === 1) {
        const second = (await db.query("SELECT r.driver_id, r.delay_min FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.journey = $1 AND b.leg = 2 AND b.status <> 'cancelled'", [b.journey])).rows[0];
        if (second && b.wait_min - minutes + second.delay_min < 10) {
          text += ". You may miss your second ride. Chat with that driver, or cancel and search again";
          await db.query(NOTE, [second.driver_id, `Your connecting rider may be late: their first ride is running ${minutes} min behind`]);
        }
      }
      await db.query(NOTE, [b.passenger_id, text]);
    }
    res.json({ ok: true });
  });
};
module.exports.expire = expire;
