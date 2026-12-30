// Ola Maps search and address lookup. The key stays on the server.
module.exports = (app) => {
  const BASE = "https://api.olamaps.io";
  // works with any variable name containing OLA, e.g. OLA_MAPS_API_KEY
  const env = (...words) => {
    const name = Object.keys(process.env).find((k) => /OLA/i.test(k) && words.every((w) => new RegExp(w, "i").test(k)));
    return name ? process.env[name].trim() : "";
  };
  let token, expires = 0;
  async function call(req, path, params) {
    const url = new URL(BASE + path), headers = {};
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    const key = env("API", "KEY");
    if (key) url.searchParams.set("api_key", key);
    else {
      const id = env("CLIENT", "ID"), secret = env("SECRET");
      if (!id || !secret) throw new Error("Ola variables not found");
      if (Date.now() > expires) {
        const r = await fetch(BASE + "/auth/v1/token", { method: "POST", body: new URLSearchParams({
          grant_type: "client_credentials", scope: "openid", client_id: id, client_secret: secret }) });
        const j = await r.json();
        if (!j.access_token) throw new Error("Ola login failed: " + r.status);
        token = j.access_token;
        expires = Date.now() + ((j.expires_in || 600) - 60) * 1000;
      }
      headers.Authorization = "Bearer " + token;
    }
    // lets a domain-restricted key accept the request
    headers.Referer = headers.Origin = `${req.protocol}://${req.get("host")}`;
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error("Ola replied " + r.status);
    return r.json();
  }

  const place = (p, at) => {
    const parts = p.address_components || [];
    const part = (type) => parts.find((c) => c.types?.includes(type))?.long_name;
    const full = p.formatted_address || p.description || p.name || "";
    const words = full.split(",").map((x) => x.trim()).filter((x) => x && x !== "India" && !/^\d{6}$/.test(x));
    const title = p.structured_formatting?.main_text || p.name || words[0] || "Pinned location";
    const city = part("locality") || part("administrative_area_level_3") || part("administrative_area_level_2") || words[words.length - 2] || words[0] || title;
    const sub = p.structured_formatting?.secondary_text || words.filter((x) => x !== title).join(", ");
    return { ...at, city, title, sub, name: [title, sub].filter(Boolean).join(", ") };
  };

  const hits = new Map(); // 60 lookups a minute per visitor, to protect your quota
  const route = (url, fn) => app.get(url, async (req, res) => {
    const now = Date.now(), list = (hits.get(req.ip) || []).filter((t) => now - t < 60000);
    if (list.length >= 60) return res.status(429).json({ error: "Too many searches" });
    hits.set(req.ip, [...list, now]);
    try { res.json(await fn(req)); }
    catch (e) { console.log("Maps:", e.message); res.status(503).json({ error: e.message }); }
  });

  // used by nearby.js to find where a ride's pickup text is
  app.locals.geocode = async (req, text) => {
    const j = await call(req, "/places/v1/autocomplete", { input: text });
    const g = (j.predictions || []).find((p) => p.geometry?.location)?.geometry.location;
    return g ? { lat: g.lat, lon: g.lng } : null;
  };

  route("/api/maps/search", async (req) => {
    const q = String(req.query.q || "").slice(0, 100).trim();
    if (!q) return [];
    const j = await call(req, "/places/v1/autocomplete", { input: q });
    return (j.predictions || []).filter((p) => p.geometry?.location)
      .map((p) => place(p, { lat: p.geometry.location.lat, lon: p.geometry.location.lng }));
  });

  route("/api/maps/reverse", async (req) => {
    const lat = Number(req.query.lat), lon = Number(req.query.lon);
    if (!(Math.abs(lat) <= 90 && Math.abs(lon) <= 180)) throw new Error("Bad location");
    const j = await call(req, "/places/v1/reverse-geocode", { latlng: `${lat},${lon}` });
    if (!j.results?.[0]) throw new Error("No address found");
    return place(j.results[0], { lat, lon });
  });
};
