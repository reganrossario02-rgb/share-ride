// In-app notifications for booking requests, acceptance, rejection and cancellation
module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = db.query(
    "CREATE TABLE IF NOT EXISTS notifications (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), text TEXT NOT NULL, seen BOOLEAN NOT NULL DEFAULT FALSE, created TIMESTAMPTZ NOT NULL DEFAULT NOW())")
    .then(() => db.query("ALTER TABLE notifications ENABLE ROW LEVEL SECURITY"))
    .catch((e) => { made = null; throw e; }));
  const auth = (req, res, next) => req.session.user ? next() : res.status(401).json({ error: "Please log in" });
  const add = async (user, text) => { await ready(); await db.query("INSERT INTO notifications (user_id, text) VALUES ($1,$2)", [user, text]); };
  const after = (res, job) => {
    const send = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 300) return send(body);
      job().catch((e) => console.log("Notify error:", e.message)).finally(() => send(body));
      return res;
    };
  };

  app.post("/api/bookings", (req, res, next) => {
    const me = req.session.user;
    if (me) after(res, async () => {
      const r = (await db.query("SELECT driver_id, from_place, to_place, price FROM rides WHERE id = $1", [Number(req.body?.rideId) || 0])).rows[0];
      if (r) {
        const wants = String(req.body?.message || "").trim().slice(0, 250), offer = req.body?.offer;
        await add(r.driver_id, `${me.name} requested a seat: ${r.from_place} to ${r.to_place}` +
          (wants ? `. Needs: ${wants}` : "") + (Number.isInteger(offer) && offer > 0 && offer < r.price ? `. Offers Rs ${offer}` : ""));
      }
    });
    next();
  });

  app.post("/api/bookings/:id/:action", async (req, res, next) => {
    const me = req.session.user, a = req.params.action;
    if (!me) return next();
    try {
      const b = (await db.query(
        "SELECT b.status, b.passenger_id, r.driver_id, r.from_place, r.to_place FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1",
        [Number(req.params.id) || 0])).rows[0];
      if (b) after(res, async () => {
        const trip = `${b.from_place} to ${b.to_place}`, driver = b.driver_id === me.id;
        if (a === "accept") {
          const now = (await db.query("SELECT status FROM bookings WHERE id = $1", [Number(req.params.id) || 0])).rows[0];
          await add(b.passenger_id, now?.status === "waiting" ? `${me.name} accepted: ${trip}. Waiting for the other driver.` : `${me.name} accepted your request: ${trip}`);
        }
        if (a === "cancel") {
          const what = driver && b.status === "waiting" ? "rejected your request" : "cancelled the booking";
          await add(driver ? b.passenger_id : b.driver_id, `${me.name} ${what}: ${trip}`);
        }
      });
    } catch (e) { console.log("Notify error:", e.message); }
    next();
  });

  app.get("/api/notifications", auth, async (req, res) => {
    await ready();
    const r = await db.query(
      "SELECT id, text, seen, to_char(created AT TIME ZONE 'Asia/Kolkata', 'DD Mon, HH12:MI AM') AS time FROM notifications WHERE user_id = $1 ORDER BY id DESC LIMIT 30",
      [req.session.user.id]);
    res.json(r.rows);
  });

  app.post("/api/notifications/read", auth, async (req, res) => {
    await ready();
    await db.query("UPDATE notifications SET seen = TRUE WHERE user_id = $1 AND id <= $2", [req.session.user.id, Number(req.body?.upTo) || 0]);
    res.json({ ok: true });
  });
};