/* Smart route search: local transport + ride, or two linked rides, under any results page */
(() => {
  const cache = new Map();
  let timer = 0;
  const km = (n) => (Math.round(n * 10) / 10) + " km";
  const LABEL = { direct: "Direct ride", partial: "Get to the pickup, then ride", linked: "Two rides linked together" };
  const step = (d, where) => d < 0.1 ? "" : "<small>" +
    (d <= 2 ? "Walk about " : d <= 10 ? "Take an auto or local bus about " : "Take a bus or taxi about ") + km(d) + " " + where + ".</small>";
  const ride = (l, key) => '<button class="ride" data-pl="' + key + '">' + v(l.type) + "<div><b>" + esc(l.time) + "</b><small>" +
    esc(l.from) + " to " + esc(l.to) + "</small><small>" + esc(l.name) + " | " + l.seats + " seat(s)</small></div>" +
    '<span class="price">&#8377;' + l.price + "</span></button>";

  const card = (o, i) => {
    const a = o.legs[0], b = o.legs[1];
    let h = '<div style="border-top:1px solid var(--l);padding:14px 0"><b>' + LABEL[o.kind] + "</b><small>&#8377;" + o.price + " in rides" +
      (o.waitMin ? " | " + o.waitMin + " min wait between rides" : "") + "</small>";
    h += step(o.walkStart, "to " + esc(a.from)) + ride(a, i + "-0");
    if (b) h += step(o.walkTransfer, "to " + esc(b.from)) + ride(b, i + "-1");
    h += step(o.walkEnd, "to your destination") + "</div>";
    return h;
  };

  const open = (l) => {
    k = l.type;
    from = l.from;
    to = esc(l.to);
    data[k] = [[esc(l.name), "", l.time, l.price, l.seats + " seat(s)", l.id, l.from, l.to]];
    pick(0);
  };

  // read the search from the page title, e.g. "Srivilliputhur → Madurai"
  const query = () => {
    const m = document.getElementById("m");
    if (!m || typeof tab === "undefined" || tab !== "home") return null;
    const h = m.querySelector("h1");
    const t = h ? h.textContent.trim() : "";
    const x = t.match(/^(.+?)\s*(?:→|->|\s+to\s+)\s*(.+)$/i);
    if (!x) return null;
    const from = x[1].trim(), to = x[2].trim();
    if (/^any place$/i.test(from) || /^anywhere$/i.test(to)) return null;
    const date = typeof lastSearch !== "undefined" && lastSearch && lastSearch.date ? lastSearch.date : "";
    return { m, from, to, date };
  };

  async function run() {
    const q = query();
    if (!q) return;
    const key = [q.from, q.to, q.date].join("|");
    let box = q.m.querySelector(".planbox");
    if (box && box.dataset.k === key) return;
    if (box) box.remove();
    box = document.createElement("section");
    box.className = "planbox";
    box.dataset.k = key;
    box.style.marginTop = "22px";
    box.innerHTML = "<h2>Other ways to get there</h2><small>Looking for nearby pickups and linked rides...</small>";
    q.m.append(box);
    try {
      let hit = cache.get(key);
      if (!hit || Date.now() - hit.t > 30000) {
        hit = { t: Date.now(), p: api("/api/plan?" + new URLSearchParams({ from: q.from, to: q.to, date: q.date })) };
        cache.set(key, hit);
      }
      const r = await hit.p;
      if (!box.isConnected) return;
      if (!r.options || !r.options.length) {
        box.innerHTML = "<h2>Other ways to get there</h2><small>" + esc(
          r.hidden ? r.hidden + " matching ride(s) were posted by you. You cannot book your own ride, so riders will see them but you will not. Use another account to test."
          : r.note || "No nearby pickups or linked rides found for this search yet.") + "</small>";
        return;
      }
      box.innerHTML = "<h2>Other ways to get there</h2><small>No exact match? These use a short trip to the pickup, or two linked rides. Each ride is requested separately.</small>" +
        r.options.map(card).join("");
      box.querySelectorAll("[data-pl]").forEach((b) => {
        b.onclick = () => { const p = b.dataset.pl.split("-").map(Number); open(r.options[p[0]].legs[p[1]]); };
      });
    } catch (e) {
      cache.delete(key);
      if (box.isConnected) box.innerHTML = "<h2>Other ways to get there</h2><small>" + esc(e.message) + "</small>";
    }
  }

  const arm = () => {
    const m = document.getElementById("m");
    if (!m) return false;
    new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(run, 200); }).observe(m, { childList: true, subtree: true });
    return true;
  };
  let tries = 0;
  const wait = setInterval(() => { if (arm() || ++tries > 40) clearInterval(wait); }, 250);
})();
