// A ride can be posted only after the driver has uploaded licence, RC and insurance
module.exports = (app, db) => {
  const NEED = { licence: "Driving licence", rc: "Vehicle RC", insurance: "Insurance" };

  app.post("/api/rides", async (req, res, next) => {
    if (!req.session.user) return res.status(401).json({ error: "Please log in" });
    try {
      const r = await db.query("SELECT kind FROM documents WHERE user_id = $1 AND status <> 'rejected'", [req.session.user.id]);
      const have = r.rows.map((x) => x.kind);
      const missing = Object.keys(NEED).filter((k) => !have.includes(k)).map((k) => NEED[k]);
      if (missing.length) return res.status(403).json({ error: "Upload these first in Account: " + missing.join(", ") });
      next();
    } catch (e) {
      console.log("Document check error:", e.message);
      res.status(500).json({ error: "Could not check your documents. Try again." });
    }
  });
};
