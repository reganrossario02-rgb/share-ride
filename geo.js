// Saves pickup and drop coordinates for every ride (needed for route planning)
module.exports = (app, db) => {
  let made;
  const ready = () => globalThis.CF_DB ? Promise.resolve() : made || (made = db.query(
    `ALTER TABLE rides ADD COLUMN IF NOT EXISTS from_lat DOUBLE PRECISION, ADD COLUMN IF NOT EXISTS from_lon DOUBLE PRECISION,
       ADD COLUMN IF NOT EXISTS to_lat DOUBLE PRECISION, ADD COLUMN IF NOT EXISTS to_lon DOUBLE PRECISION;
     CREATE TABLE IF NOT EXISTS place_spots (place TEXT PRIMARY KEY, lat DOUBLE PRECISION NOT NULL, lon DOUBLE PRECISION NOT NULL);
     ALTER TABLE place_spots ENABLE ROW LEVEL SECURITY`)
    .catch((e) => { made = null; throw e; }));

  const key = (s) => String(s).trim().toLowerCase();
  const spot = async (req, text) => {
    const k = key(text);
    const hit = (await db.query("SELECT lat, lon FROM place_spots WHERE place = $1", [k])).rows[0];
    if (hit) return hit;
    const at = await app.locals.geocode(req, text);
    if (at) await db.query("INSERT INTO place_spots VALUES ($1,$2,$3) ON CONFLICT (place) DO NOTHING", [k, at.lat, at.lon]);
    return at;
  };

  app.locals.spotOf = async (req, text) => { await ready(); return spot(req, text); };

  let busy = false;
  app.locals.fillRideCoords = async (req, limit = 10) => {
    if (busy) return;
    busy = true;
    try {
      await ready();
      const rows = (await db.query(
        "SELECT id, from_place, to_place FROM rides WHERE from_lat IS NULL OR to_lat IS NULL ORDER BY id DESC LIMIT $1", [limit])).rows;
      for (const r of rows) {
        const a = await spot(req, r.from_place), b = await spot(req, r.to_place);
        if (a && b) await db.query("UPDATE rides SET from_lat=$2, from_lon=$3, to_lat=$4, to_lon=$5 WHERE id=$1", [r.id, a.lat, a.lon, b.lat, b.lon]);
      }
    } catch (e) { console.log("Coordinates:", e.message); }
    finally { busy = false; }
  };

  // after a ride is posted successfully, fill in its coordinates
  app.post("/api/rides", (req, res, next) => {
    const send = res.json.bind(res);
    res.json = (body) => {
      if (res.statusCode < 400) setTimeout(() => app.locals.fillRideCoords(req), 0);
      return send(body);
    };
    next();
  });
};
