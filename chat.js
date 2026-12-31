// Chat for accepted bookings, and ratings after the ride
const check = require("./contact-check");

module.exports = (app, db) => {
  let made;
  const ready = () => made || (made = (async () => {
    for (const q of [
      "CREATE TABLE IF NOT EXISTS messages (id SERIAL PRIMARY KEY, booking_id INTEGER NOT NULL REFERENCES bookings(id), sender_id INTEGER NOT NULL REFERENCES users(id), text TEXT NOT NULL, created TIMESTAMPTZ NOT NULL DEFAULT NOW())",
      "CREATE TABLE IF NOT EXISTS ratings (booking_id INTEGER NOT NULL REFERENCES bookings(id), rater_id INTEGER NOT NULL REFERENCES users(id), ratee_id INTEGER NOT NULL REFERENCES users(id), stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5), PRIMARY KEY (booking_id, rater_id))",
      "CREATE TABLE IF NOT EXISTS notifications (id SERIAL PRIMARY KEY, user_id INTEGER REFERENCES users(id), text TEXT NOT NULL, seen BOOLEAN NOT NULL DEFAULT FALSE, created TIMESTAMPTZ NOT NULL DEFAULT NOW())",
      "ALTER TABLE bookings ADD COLUMN IF NOT EXISTS counter_price INTEGER",
      "ALTER TABLE messages ENABLE ROW LEVEL SECURITY",
      "ALTER TABLE ratings ENABLE ROW LEVEL SECURITY",
      "ALTER TABLE notifications ENABLE ROW LEVEL SECURITY"]) await db.query(q);
  })().catch((e) => { made = null; throw e; }));

  // Only the rider and the driver of an accepted booking get through
  const mine = async (req, res, waitingToo) => {
    const me = req.session.user;
    if (!me) return void res.status(401).json({ error: "Please log in" });
    await ready();
    const b = (await db.query(
      "SELECT b.id, b.status, b.passenger_id, r.driver_id, r.ride_time < (NOW() AT TIME ZONE 'Asia/Kolkata') AS past FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1",
      [Number(req.params.id) || 0])).rows[0];
    if (!b || !(b.status === "accepted" || (waitingToo && b.status === "waiting")) || ![b.passenger_id, b.driver_id].includes(me.id))
      return void res.status(403).json({ error: "This chat is not available" });
    return { ...b, me, other: me.id === b.driver_id ? b.passenger_id : b.driver_id };
  };

  app.get("/api/bookings/:id/chat", async (req, res) => {
    const b = await mine(req, res, true);
    if (!b) return;
    const r = await db.query("SELECT text, sender_id = $2 AS mine FROM messages WHERE booking_id = $1 ORDER BY id DESC LIMIT 100", [b.id, b.me.id]);
    res.json(r.rows.reverse());
  });

  app.post("/api/bookings/:id/chat", async (req, res) => {
    const b = await mine(req, res, true);
    if (!b) return;
    const text = String(req.body?.message || "").trim().slice(0, 300);
    if (!text) return res.status(400).json({ error: "Type a message" });
    // a number sent in pieces: join this sender's recent digit-only messages
    const old = (await db.query("SELECT text FROM messages WHERE booking_id = $1 AND sender_id = $2 ORDER BY id DESC LIMIT 6", [b.id, b.me.id])).rows.map((m) => m.text).reverse();
    const bits = [...old, text].filter((m) => /^([\d\s.,\-]|zero|one|two|three|four|five|six|seven|eight|nine|double|triple)+$/i.test(m));
    if (check(text) || (bits.includes(text) && check(bits.join(" "))))
      return res.status(400).json({ error: "Not sent. Phone numbers and contact details stay private in Share Ride." });
    await db.query("INSERT INTO messages (booking_id, sender_id, text) VALUES ($1,$2,$3)", [b.id, b.me.id, text]);
    await db.query("INSERT INTO notifications (user_id, text) VALUES ($1,$2)", [b.other, `New message from ${b.me.name}`]);
    res.json({ ok: true });
  });

  // Price card: listed price, rider's offer, driver's counter
  app.get("/api/bookings/:id/deal", async (req, res) => {
    const b = await mine(req, res, true);
    if (!b) return;
    const d = (await db.query("SELECT r.price AS listed, b.agreed_price AS offer, b.counter_price AS counter FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1", [b.id])).rows[0];
    res.json({ ...d, status: b.status, driver: b.me.id === b.driver_id });
  });

  // Driver sends a counter. Rider sends a new offer, or agrees by sending the counter price.
  app.post("/api/bookings/:id/price", async (req, res) => {
    const b = await mine(req, res, true);
    if (!b) return;
    const price = Number(req.body?.price), driver = b.me.id === b.driver_id;
    const set = driver ? "counter_price = $2" : "agreed_price = $2, counter_price = NULL";
    const r = Number.isInteger(price) && price > 0 && b.status === "waiting" && await db.query(
      `UPDATE bookings SET ${set} WHERE id = $1 AND status = 'waiting' AND $2::int <= (SELECT price FROM rides WHERE rides.id = bookings.ride_id)`, [b.id, price]);
    if (!r || !r.rowCount) return res.status(400).json({ error: "Enter a price up to the listed price" });
    await db.query("INSERT INTO notifications (user_id, text) VALUES ($1,$2)", [b.other, `${b.me.name} ${driver ? "countered with" : "offered"} ₹${price}`]);
    res.json({ ok: true });
  });

  app.post("/api/bookings/:id/rate", async (req, res) => {
    const b = await mine(req, res);
    if (!b) return;
    const stars = Number(req.body?.stars);
    if (!b.past || !Number.isInteger(stars) || stars < 1 || stars > 5)
      return res.status(400).json({ error: "You can rate after the ride" });
    await db.query("INSERT INTO ratings (booking_id, rater_id, ratee_id, stars) VALUES ($1,$2,$3,$4) ON CONFLICT (booking_id, rater_id) DO UPDATE SET stars = $4", [b.id, b.me.id, b.other, stars]);
    res.json({ ok: true });
  });
};
