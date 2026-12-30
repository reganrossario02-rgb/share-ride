// Adds the rider's demands to bookings
module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = db.query("ALTER TABLE bookings ADD COLUMN IF NOT EXISTS demands TEXT NOT NULL DEFAULT ''")
    .catch((e) => { made = null; throw e; }));
  app.use("/api/bookings", async (req, res, next) => { await ready(); next(); });
};
