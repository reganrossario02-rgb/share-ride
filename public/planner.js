/* Smart route search: walk + ride, or two linked rides, shown under the normal results */
(() => {
  const hook = () => {
    if (typeof doList !== "function") return false;
    if (doList.planned) return true;
    const prev = doList;
    doList = async function (o) {
      await prev(o);
      if (o && o.from && o.to) plan(o);
    };
    doList.planned = true;
    return true;
  };
  let tries = 0;
  const wait = setInterval(() => { if (hook() || ++tries > 40) clearInterval(wait); }, 250);

  const km = (n) => (Math.round(n * 10) / 10) + " km";
  const LABEL = { direct: "Direct ride", partial: "Short walk and a ride", linked: "Two rides linked together" };
  const walk = (d, place) => d > 0.1 ? "<small>Walk about " + km(d) + " to " + esc(place) + ", or take an auto or bus.</small>" : "";
  const ride = (l, key) => '<button class="ride" data-pl="' + key + '">' + v(l.type) + "<div><b>" + esc(l.time) + "</b><small>" +
    esc(l.from) + " to " + esc(l.to) + "</small><small>" + esc(l.name) + " | " + l.seats + " seat(s)</small></div>" +
    '<span class="price">&#8377;' + l.price + "</span></button>";

  const card = (o, i, dest) => {
    const first = o.legs[0], second = o.legs[1];
    let h = '<div style="border-top:1px solid var(--l);padding:14px 0"><b>' + LABEL[o.kind] + "</b><small>&#8377;" + o.price +
      " total | " + km(o.walk) + " walking" + (o.waitMin ? " | " + o.waitMin + " min wait" : "") + "</small>";
    h += walk(o.walkStart, first.from) + ride(first, i + "-0");
    if (second) h += walk(o.walkTransfer, second.from) + "<small>Wait about " + o.waitMin + " min at the stop.</small>" + ride(second, i + "-1");
    h += walk(o.walkEnd, dest) + "</div>";
    return h;
  };

  const open = (l) => {
    k = l.type;
    data[k] = [[esc(l.name), "", l.time, l.price, l.seats + " seat(s)", l.id, l.from, l.to]];
    pick(0);
  };

  async function plan(o) {
    const m = $("m");
    if (!m || !m.querySelector(".pill")) return;
    const box = document.createElement("section");
    box.style.marginTop = "22px";
    box.innerHTML = "<h2>Other ways to get there</h2><small>Looking for routes with a short walk or linked rides...</small>";
    m.append(box);
    try {
      const r = await api("/api/plan?" + new URLSearchParams({ from: o.from, to: o.to, date: o.date || "" }));
      if (!box.isConnected) return;
      const seen = new Set((data[k] || []).map((x) => x[5]));
      const list = (r.options || []).filter((x) => !(x.legs.length === 1 && seen.has(x.legs[0].id)));
      if (!list.length) {
        if ((data[k] || []).length) return box.remove();
        box.innerHTML = "<h2>Other ways to get there</h2><small>" + esc(r.note || "No connecting routes found.") + "</small>";
        return;
      }
      box.innerHTML = "<h2>Other ways to get there</h2><small>No exact match? These use a short walk or two linked rides. Each ride is requested separately.</small>" +
        list.map((x, i) => card(x, i, o.to)).join("");
      box.querySelectorAll("[data-pl]").forEach((b) => {
        b.onclick = () => { const p = b.dataset.pl.split("-").map(Number); open(list[p[0]].legs[p[1]]); };
      });
    } catch (e) {
      if (box.isConnected) box.innerHTML = "<h2>Other ways to get there</h2><small>" + esc(e.message) + "</small>";
    }
  }
})();
