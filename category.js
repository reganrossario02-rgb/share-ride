// Separate ride sections. Women only is locked on the server for every route that touches a ride.
module.exports = (app, db) => {
  const CATS = ["women", "tourist", "temple", "airport"];
  let made;
  const ready = () => made || (made = db.query("ALTER TABLE rides ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT ''")
    .catch((e) => { made = null; throw e; }));

  // a woman joins Women only when her gender is Female AND an admin has verified her ID as a passenger or driver
  const verifiedWoman = async (id) => {
    if (!id) return false;
    const g = (await db.query("SELECT gender FROM user_details WHERE user_id = $1", [id])).rows[0];
    if (g?.gender !== "Female") return false;
    const v = await db.query(
      `SELECT 1 FROM verifications WHERE user_id = $1 AND status = 'verified'
       AND (role = 'passenger' OR licence_expiry IS NULL OR licence_expiry >= CURRENT_DATE) LIMIT 1`, [id]);
    return v.rowCount > 0;
  };

  app.use(["/api/rides", "/api/bookings", "/api/nearby"], async (req, res, next) => {
    try {
      await ready();
      const clean = (c) => (CATS.includes(c) ? c : "");
      let cat = clean(req.body?.category || req.query.category);
      if (req.body) req.body.category = cat;
      const path = req.originalUrl.split("?")[0];
      // anything about an existing ride or booking takes its section from the database, never from the browser
      const m = path.match(/^\/api\/(rides|bookings)\/(\d+)(\/|$)/);
      if (m && m[1] === "rides")
        cat = (await db.query("SELECT category FROM rides WHERE id = $1", [Number(m[2])])).rows[0]?.category;
      else if (m)
        cat = (await db.query("SELECT r.category FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1", [Number(m[2])])).rows[0]?.category;
      if (req.method === "POST" && path === "/api/bookings")
        cat = (await db.query("SELECT category FROM rides WHERE id = $1", [Number(req.body?.rideId) || 0])).rows[0]?.category;
      if (cat === "women" && !(await verifiedWoman(req.session.user?.id)))
        return res.status(403).json({ error: "Women only: this section is for ID-verified women. Set your gender in Account and finish verification." });
      next();
    } catch (e) {
      console.log("Category error:", e.message);
      res.status(500).json({ error: "Something went wrong. Try again." });
    }
  });
};
