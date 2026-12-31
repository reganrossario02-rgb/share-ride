// A ride can be posted only with licence, RC and insurance.
// Once ADMIN_IDS is set, all three must also be approved by an admin.
module.exports = (app, db) => {
  const NEED = { licence: "Driving licence", rc: "Vehicle RC", insurance: "Insurance" };
  const approval = String(process.env.ADMIN_IDS || "").split(",").some((x) => Number(x.trim()));

  // what still stops this driver from posting ("" means nothing)
  const blocked = async (userId) => {
    const r = await db.query("SELECT kind, status FROM documents WHERE user_id = $1", [userId]);
    const status = Object.fromEntries(r.rows.map((x) => [x.kind, x.status]));
    const names = (test) => Object.keys(NEED).filter((k) => test(status[k])).map((k) => NEED[k]).join(", ");
    const missing = names((s) => !s || s === "rejected");
    if (missing) return "Upload these first in Account: " + missing + ".";
    const waiting = approval ? names((s) => s !== "verified") : "";
    return waiting ? "Waiting for approval: " + waiting + ". You can post once they are approved." : "";
  };

  const check = async (req, res, next) => {
    if (!req.session.user) return res.status(401).json({ error: "Please log in" });
    try {
      const why = await blocked(req.session.user.id);
      if (why) return res.status(403).json({ error: why });
      next();
    } catch (e) {
      console.log("Document check error:", e.message);
      res.status(500).json({ error: "Could not check your documents. Try again." });
    }
  };

  app.get("/api/post-check", check, (req, res) => res.json({ ok: true }));
  app.post("/api/rides", check);
};
