// Booking fee: the rider pays after the driver accepts, then both phone numbers open.
// Off until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are set.
const crypto = require("crypto");

module.exports = (app, db) => {
  const ID = process.env.RAZORPAY_KEY_ID, SECRET = process.env.RAZORPAY_KEY_SECRET;
  const FEE = Math.max(1, parseInt(process.env.BOOKING_FEE, 10) || 49);
  const on = !!(ID && SECRET);
  let made;
  const ready = () => made || (made = db.query("CREATE TABLE IF NOT EXISTS payments (booking_id INTEGER PRIMARY KEY REFERENCES bookings(id), order_id TEXT NOT NULL, payment_id TEXT, amount INTEGER NOT NULL, status TEXT NOT NULL DEFAULT 'created')")
    .then(() => db.query("ALTER TABLE payments ENABLE ROW LEVEL SECURITY")).catch((e) => { made = null; throw e; }));
  const razor = async (path, body) => {
    const r = await fetch("https://api.razorpay.com/v1" + path, {
      method: body ? "POST" : "GET",
      headers: { Authorization: "Basic " + Buffer.from(ID + ":" + SECRET).toString("base64"), "Content-Type": "application/json" },
      body: body && JSON.stringify(body) });
    if (!r.ok) throw new Error("Razorpay " + r.status);
    return r.json();
  };
  const row = async (id) => (await db.query("SELECT * FROM payments WHERE booking_id = $1", [id])).rows[0];
  const set = (id, status, pid) => db.query("UPDATE payments SET status = $2, payment_id = COALESCE($3, payment_id) WHERE booking_id = $1", [id, status, pid || null]);
  const refund = async (p) => {
    try { await razor(`/payments/${p.payment_id}/refund`, {}); await set(p.booking_id, "refunded"); }
    catch (e) { console.log("Refund waiting:", e.message); } // tried again when the booking is opened
  };

  const load = async (req, res) => {
    const me = req.session.user;
    if (!me) return void res.status(401).json({ error: "Please log in" });
    await ready();
    const b = (await db.query(
      "SELECT b.id, b.status, b.passenger_id, r.driver_id FROM bookings b JOIN rides r ON r.id = b.ride_id WHERE b.id = $1",
      [Number(req.params.id) || 0])).rows[0];
    if (!b || ![b.passenger_id, b.driver_id].includes(me.id)) return void res.status(403).json({ error: "Not your booking" });
    return { ...b, me, rider: me.id === b.passenger_id };
  };
  const safe = (fn) => async (req, res) => {
    try { const b = await load(req, res); if (b) await fn(b, req, res); }
    catch (e) { console.log("Payment error:", e.message); res.status(500).json({ error: "Payment service error. Try again." }); }
  };

  app.get("/api/bookings/:id/pay", safe(async (b, req, res) => {
    let p = await row(b.id);
    // the rider paid but closed the page before we heard back
    if (on && p && p.status === "created") {
      const got = (await razor(`/orders/${p.order_id}/payments`)).items.find((x) => x.status === "captured");
      if (got) { await set(b.id, b.status === "accepted" ? "paid" : "refund_due", got.id); p = await row(b.id); }
    }
    if (on && p && p.status === "refund_due") { await refund(p); p = await row(b.id); }
    const paid = p?.status === "paid" && b.status === "accepted";
    const other = paid && (await db.query("SELECT name, phone FROM users WHERE id = $1", [b.rider ? b.driver_id : b.passenger_id])).rows[0];
    res.json({ on, fee: FEE, rider: b.rider, paid, status: p?.status || "", name: other?.name, phone: other?.phone });
  }));

  app.post("/api/bookings/:id/order", safe(async (b, req, res) => {
    const p = await row(b.id);
    if (!on || !b.rider || b.status !== "accepted" || (p && p.status !== "created")) return res.status(400).json({ error: "Payment is not needed now" });
    let order = p?.order_id;
    if (!order) {
      order = (await razor("/orders", { amount: FEE * 100, currency: "INR", receipt: "booking-" + b.id, payment: { capture: "automatic" } })).id;
      await db.query("INSERT INTO payments (booking_id, order_id, amount) VALUES ($1,$2,$3) ON CONFLICT (booking_id) DO NOTHING", [b.id, order, FEE]);
      order = (await row(b.id)).order_id;
    }
    res.json({ key: ID, order });
  }));

  app.post("/api/bookings/:id/verify", safe(async (b, req, res) => {
    const p = await row(b.id), { razorpay_payment_id: pid, razorpay_signature: sig } = req.body || {};
    const want = on && p && crypto.createHmac("sha256", SECRET).update(p.order_id + "|" + pid).digest("hex");
    if (!want || !b.rider || p.status !== "created" || String(sig) !== want) return res.status(400).json({ error: "Payment could not be confirmed" });
    await set(b.id, b.status === "accepted" ? "paid" : "refund_due", pid);
    await db.query("INSERT INTO notifications (user_id, text) VALUES ($1,$2)", [b.driver_id, `${b.me.name} paid the booking fee. The seat is confirmed.`]);
    res.json({ ok: true });
  }));

  // Refunds: driver cancels = full refund. Rider cancels more than 6 hours before = full refund.
  const after = (path, where) => app.post(path, async (req, res, next) => {
    const me = req.session.user, id = Number(req.params.id) || 0;
    if (!on || !me) return next();
    try { await ready(); } catch { return next(); }
    const send = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode >= 400) return send(body);
      db.query(`UPDATE payments p SET status = 'refund_due' FROM bookings b JOIN rides r ON r.id = b.ride_id
        WHERE p.booking_id = b.id AND p.status = 'paid' AND b.status = 'cancelled' AND ${where}
        AND (r.driver_id = $2 OR r.ride_time > (NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '6 hours') RETURNING p.*`, [id, me.id])
        .then((q) => Promise.all(q.rows.map(refund)))
        .catch((e) => console.log("Refund error:", e.message))
        .finally(() => send(body));
      return res;
    };
    next();
  });
  after("/api/bookings/:id/cancel", "b.id = $1 AND $2 IN (b.passenger_id, r.driver_id)");
  after("/api/rides/:id/cancel", "r.id = $1 AND r.driver_id = $2");
};
