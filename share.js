// Public details of one upcoming ride, used by shared links
module.exports = (app, db) => {
  let made;
  const ready = () => globalThis.CF_DB ? Promise.resolve() : made || (made = db.query(
    "ALTER TABLE rides ADD COLUMN IF NOT EXISTS cancelled BOOLEAN DEFAULT FALSE")
    .catch((e) => { made = null; throw e; }));

  app.get("/api/share/:id", async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: "Bad link" });
    await ready();
    const r = (await db.query(
      `SELECT r.id, r.vehicle_type AS type, r.from_place AS "from", r.to_place AS "to", r.price, r.seats, u.name,
              to_char(r.ride_time, 'DD Mon, HH12:MI AM') AS time
       FROM rides r JOIN users u ON u.id = r.driver_id
       WHERE r.id = $1 AND r.seats > 0 AND r.cancelled IS NOT TRUE
       AND r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata')`, [id])).rows[0];
    r ? res.json(r) : res.status(404).json({ error: "This ride is no longer available" });
  });
};
