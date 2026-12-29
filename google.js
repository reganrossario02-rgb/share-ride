const { OAuth2Client } = require("google-auth-library");
let client;

module.exports = (app, db) => {
  let ready;
  const prepare = () => (ready ||= db.query(`
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email TEXT;
    ALTER TABLE users ALTER COLUMN phone DROP NOT NULL;
    ALTER TABLE users ALTER COLUMN password_hash DROP NOT NULL;
    CREATE UNIQUE INDEX IF NOT EXISTS users_email_key ON users(email);
  `).catch((e) => { ready = null; throw e; }));

  app.get("/api/config", (req, res) => res.json({ googleClientId: process.env.GOOGLE_CLIENT_ID || "" }));

  app.post("/api/google", async (req, res) => {
    try {
      if (!process.env.GOOGLE_CLIENT_ID) throw new Error("GOOGLE_CLIENT_ID is not set");
      const ticket = await (client ||= new OAuth2Client()).verifyIdToken({ idToken: req.body?.credential, audience: process.env.GOOGLE_CLIENT_ID });
      const p = ticket.getPayload();
      if (!p.email_verified) throw new Error("Email not verified");
      await prepare();
      const r = await db.query(
        `INSERT INTO users (name, email) VALUES ($1,$2)
         ON CONFLICT (email) DO UPDATE SET email = EXCLUDED.email RETURNING id, name`,
        [p.name || p.email.split("@")[0], p.email.toLowerCase()]);
      req.session.user = r.rows[0];
      res.json(r.rows[0]);
    } catch (e) {
      console.log("Google sign-in:", e.message);
      res.status(401).json({ error: "Google sign-in failed" });
    }
  });
};
