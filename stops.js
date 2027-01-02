// Stops on a driver's route (pickup -> stops -> drop), saved in order with the ride
module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = db.query("ALTER TABLE rides ADD COLUMN IF NOT EXISTS stops JSONB NOT NULL DEFAULT '[]'")
    .catch((e) => { made = null; throw e; }));

  app.use(["/api/rides", "/api/myrides"], async (req, res, next) => {
    try { await ready(); } catch (e) {
      console.log("Stops setup:", e.message);
      return res.status(500).json({ error: "Something went wrong. Please try again." });
    }
    // only a new ride has stops to check
    if (req.method !== "POST" || req.originalUrl.split("?")[0].replace(/\/$/, "") !== "/api/rides") return next();
    const b = req.body || {}, stops = b.stops === undefined ? [] : b.stops;
    const bad = (error) => res.status(400).json({ error });
    if (!Array.isArray(stops) || stops.length > 5 || stops.some((s) => typeof s !== "string")) return bad("Add up to 5 stops");
    const clean = stops.map((s) => s.trim());
    if (clean.some((s) => s.length < 2 || s.length > 100)) return bad("Each stop needs a place name");
    const all = [b.from, ...clean, b.to].map((s) => String(s || "").trim().toLowerCase());
    if (new Set(all).size !== all.length) return bad("Pickup, stops and drop must all be different places");
    b.stops = clean;
    next();
  });
};
