// Separate ride sections. A ride posted in one section shows only there.
module.exports = (app, db) => {
  const CATS = ["women", "tourist", "temple", "airport"];
  let made;
  const ready = () => made || (made = db.query("ALTER TABLE rides ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT ''")
    .catch((e) => { made = null; throw e; }));
  const female = async (id) => !!id && (await db.query("SELECT gender FROM user_details WHERE user_id = $1", [id])).rows[0]?.gender === "Female";

  app.use(["/api/rides", "/api/bookings", "/api/nearby"], async (req, res, next) => {
    try {
      await ready();
      const clean = (c) => (CATS.includes(c) ? c : "");
      let cat = clean(req.body?.category || req.query.category);
      if (req.body) req.body.category = cat;
      // a booking takes its section from the ride itself, never from the browser
      if (req.method === "POST" && req.baseUrl === "/api/bookings" && req.path === "/")
        cat = (await db.query("SELECT category FROM rides WHERE id = $1", [Number(req.body?.rideId) || 0])).rows[0]?.category;
      if (cat === "women" && !(await female(req.session.user?.id)))
        return res.status(403).json({ error: "Women only: log in and set your gender in your details." });
      next();
    } catch (e) {
      console.log("Category error:", e.message);
      res.status(500).json({ error: "Something went wrong. Try again." });
    }
  });
};
