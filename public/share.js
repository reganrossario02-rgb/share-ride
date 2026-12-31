/* Opens a shared ride link (?ride=ID) and adds a share helper */
(() => {
  window.shareRide = (id, from, to) => {
    const url = location.origin + "/index.html?ride=" + id;
    const text = "Join my ride " + from + " to " + to + ": " + url;
    if (navigator.share) navigator.share({ text }).catch(() => {});
    else window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank");
  };

  const id = new URLSearchParams(location.search).get("ride");
  if (!id) return;
  let tries = 0;
  const wait = setInterval(async () => {
    if (typeof pick !== "function" || typeof data === "undefined" || !document.getElementById("m")) {
      if (++tries > 40) clearInterval(wait);
      return;
    }
    clearInterval(wait);
    try {
      const res = await fetch("/api/share/" + encodeURIComponent(id));
      const r = await res.json();
      if (!res.ok) return alert(r.error || "Ride not found");
      k = r.type;
      from = r.from;
      to = esc(r.to);
      data[k] = [[esc(r.name), "", r.time, r.price, r.seats + " seat(s)", r.id]];
      pick(0);
    } catch (e) { alert("Could not open this ride link"); }
  }, 250);
})();
