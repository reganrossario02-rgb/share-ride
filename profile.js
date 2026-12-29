// Driver profile and vehicle details
module.exports = (app, db) => {
  if (!globalThis.CF_DB) db.query(`
    CREATE TABLE IF NOT EXISTS profiles (user_id INTEGER PRIMARY KEY REFERENCES users(id), about TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS vehicles (
      user_id INTEGER REFERENCES users(id), type TEXT NOT NULL, model TEXT NOT NULL,
      color TEXT NOT NULL, reg_number TEXT NOT NULL, PRIMARY KEY (user_id, type));
  `).catch((e) => console.log("Profile tables error:", e.message));

  const auth = (req, res, next) => req.session.user ? next() : res.status(401).json({ error: "Please log in" });
  const clean = (v) => String(v || "").trim().slice(0, 100);

  // Phone number of the other person, only after the booking is accepted
  app.get("/api/bookings/:id/contact", auth, async (req, res) => {
    const r = await db.query(
      `SELECT u.name, u.phone FROM bookings b JOIN rides r ON r.id = b.ride_id
       JOIN users u ON u.id = CASE WHEN b.passenger_id = $2 THEN r.driver_id ELSE b.passenger_id END
       WHERE b.id = $1 AND b.status = 'accepted' AND (b.passenger_id = $2 OR r.driver_id = $2)`,
      [Number(req.params.id) || 0, req.session.user.id]);
    if (!r.rows[0]) return res.status(404).json({ error: "Not available" });
    res.json(r.rows[0]);
  });

  app.get("/api/profile", auth, async (req, res) => {
    const id = req.session.user.id;
    const p = await db.query("SELECT about FROM profiles WHERE user_id = $1", [id]);
    const v = await db.query("SELECT type, model, color, reg_number FROM vehicles WHERE user_id = $1", [id]);
    res.json({ about: p.rows[0]?.about || "", vehicles: v.rows });
  });

  app.post("/api/profile", auth, async (req, res) => {
    const id = req.session.user.id, b = req.body || {};
    const type = b.type === "bike" ? "bike" : "car";
    const model = clean(b.model), color = clean(b.color);
    const reg = clean(b.reg).toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!model || !color || !/^[A-Z0-9]{6,11}$/.test(reg))
      return res.status(400).json({ error: "Enter vehicle model, colour and a valid number" });
    await db.query(
      "INSERT INTO profiles VALUES ($1,$2) ON CONFLICT (user_id) DO UPDATE SET about = $2", [id, clean(b.about)]);
    await db.query(
      `INSERT INTO vehicles VALUES ($1,$2,$3,$4,$5)
       ON CONFLICT (user_id, type) DO UPDATE SET model = $3, color = $4, reg_number = $5`,
      [id, type, model, color, reg]);
    res.json({ ok: true });
  });

  // a driver must add a vehicle before posting a ride
  app.post("/api/rides", auth, async (req, res, next) => {
    const v = await db.query("SELECT 1 FROM vehicles WHERE user_id = $1 AND type = $2", [req.session.user.id, req.body?.type]);
    v.rowCount ? next() : res.status(400).json({ error: "Add this vehicle first: Account, then My profile and vehicle" });
  });

  app.get("/api/rides/:id/driver", auth, async (req, res) => {
    const r = await db.query(
      `SELECT p.about, v.model, v.color FROM rides r
       LEFT JOIN profiles p ON p.user_id = r.driver_id
       LEFT JOIN vehicles v ON v.user_id = r.driver_id AND v.type = r.vehicle_type WHERE r.id = $1`,
      [Number(req.params.id)]);
    res.json(r.rows[0] || {});
  });

  // vehicle number is shown only after the booking is accepted
  app.get("/api/bookings/:id/vehicle", auth, async (req, res) => {
    const r = await db.query(
      `SELECT v.model, v.color, v.reg_number FROM bookings b JOIN rides r ON r.id = b.ride_id
       JOIN vehicles v ON v.user_id = r.driver_id AND v.type = r.vehicle_type
       WHERE b.id = $1 AND b.status = 'accepted' AND $2 IN (b.passenger_id, r.driver_id)`,
      [Number(req.params.id), req.session.user.id]);
    r.rows[0] ? res.json(r.rows[0]) : res.status(404).json({ error: "Not available" });
  });
};
