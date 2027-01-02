// Free launch: no payments. After a request is accepted, each person chooses
// whether to share THEIR OWN number. Nobody's number is shown unless they shared it.
module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = db.query(
    "CREATE TABLE IF NOT EXISTS contact_shares (booking_id INTEGER NOT NULL REFERENCES bookings(id), user_id INTEGER NOT NULL REFERENCES users(id), PRIMARY KEY (booking_id, user_id))")
    .then(() => db.query("ALTER TABLE contact_shares ENABLE ROW LEVEL SECURITY"))
    .catch((e) => { made = null; throw e; }));

  const load = async (req, res) => {
    const me = req.session.user;
    if (!me) return void res.status(401).json({ error: "Please log in" });
    await ready();
    const b = (await db.query(
      "SELECT b.id, b.status, b.passenger_id, r.driver_id FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1",
      [Number(req.params.id) || 0])).rows[0];
    if (!b || ![b.passenger_id, b.driver_id].includes(me.id)) return void res.status(403).json({ error: "Not your booking" });
    return { ...b, me, otherId: me.id === b.passenger_id ? b.driver_id : b.passenger_id };
  };
  const safe = (fn) => async (req, res) => {
    try { const b = await load(req, res); if (b) await fn(b, req, res); }
    catch (e) { console.log("Contact error:", e.message); res.status(500).json({ error: "Something went wrong. Please try again." }); }
  };
  const shared = async (booking, user) =>
    (await db.query("SELECT 1 FROM contact_shares WHERE booking_id = $1 AND user_id = $2", [booking, user])).rows.length > 0;

  // what the Contact button shows: the other person's number only if THEY chose to share it
  app.get("/api/bookings/:id/phone", safe(async (b, req, res) => {
    const other = (await db.query("SELECT name, phone FROM users WHERE id = $1", [b.otherId])).rows[0] || {};
    if (b.status !== "accepted") return res.json({ accepted: false, name: other.name });
    const theyShared = await shared(b.id, b.otherId);
    res.json({ accepted: true, name: other.name, iShared: await shared(b.id, b.me.id), theyShared, phone: theyShared ? other.phone || "" : undefined });
  }));

  app.post("/api/bookings/:id/phone/share", safe(async (b, req, res) => {
    if (b.status !== "accepted") return res.status(400).json({ error: "You can share your number after the request is accepted." });
    const mine = (await db.query("SELECT phone FROM users WHERE id = $1", [b.me.id])).rows[0];
    if (!mine?.phone) return res.status(400).json({ error: "Add your phone number in Account first." });
    const r = await db.query("INSERT INTO contact_shares VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING 1", [b.id, b.me.id]);
    if (r.rows.length) await db.query("INSERT INTO notifications (user_id, text) VALUES ($1,$2)", [b.otherId, `${b.me.name} shared their number with you. Open Activity and tap Contact.`]).catch(() => {});
    res.json({ ok: true });
  }));

  app.post("/api/bookings/:id/phone/stop", safe(async (b, req, res) => {
    await db.query("DELETE FROM contact_shares WHERE booking_id = $1 AND user_id = $2", [b.id, b.me.id]);
    res.json({ ok: true });
  }));
};
