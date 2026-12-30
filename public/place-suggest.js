// Shows matching place names while typing in the pickup / drop boxes.
// Online search: Photon (OpenStreetMap data), India and Gulf countries.
// The built-in list below gives instant results and works if the search is down.
(function () {
  // Add more places here, separated by commas.
  var PLACES = ("Madurai,Mattuthavani Bus Stand,Madurai Junction,Madurai Airport,Periyar Bus Stand,Arapalayam,Anna Nagar Madurai,K.K. Nagar Madurai,Goripalayam,Simmakkal,Thirunagar,Thirumangalam,Thirupparankundram,Othakadai,Melur,Usilampatti,Vadipatti,Sholavandan,Alagar Kovil," +
    "Chennai,Chennai Central,Chennai Egmore,Chennai Airport,Koyambedu,Kilambakkam Bus Terminus,Tambaram,Guindy,T. Nagar,Velachery,Adyar,Anna Nagar Chennai,Sholinganallur," +
    "Coimbatore,Gandhipuram,Coimbatore Junction,Coimbatore Airport,Pollachi,Tiruppur,Erode,Salem,Namakkal,Karur,Trichy,Srirangam,Thanjavur,Kumbakonam,Mayiladuthurai,Nagapattinam,Velankanni,Pudukkottai,Karaikudi,Sivaganga,Manamadurai," +
    "Dindigul,Palani,Kodaikanal,Oddanchatram,Theni,Periyakulam,Bodinayakanur,Cumbum,Virudhunagar,Sivakasi,Rajapalayam,Aruppukkottai,Ramanathapuram,Rameswaram,Paramakudi,Thoothukudi,Kovilpatti,Tiruchendur,Tirunelveli,Tenkasi,Courtallam,Nagercoil,Kanyakumari," +
    "Vellore,Tiruvannamalai,Villupuram,Cuddalore,Chidambaram,Puducherry,Kanchipuram,Chengalpattu,Mahabalipuram,Hosur,Krishnagiri,Dharmapuri,Ooty,Bengaluru,Tirupati").split(",");

  var FIELD = /pick|drop|location|from|destination|where|leaving|going|stop/i;
  var API = "https://photon.komoot.io/api/";
  var COUNTRIES = /^(IN|AE|SA|QA|OM|KW|BH)$/;
  var cache = {}, timer = null, request = null;
  var box = document.createElement("div");
  var current = null, matches = [], active = -1, picking = false;
  box.setAttribute("role", "listbox");
  box.style.cssText = "position:fixed;z-index:99999;display:none;max-height:260px;overflow-y:auto;border:1px solid rgba(128,128,128,.35);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.35)";

  function isPlaceField(el) {
    return el && el.tagName === "INPUT" && /^(text|search)$/.test(el.type) && FIELD.test(el.placeholder + " " + el.name + " " + el.id);
  }
  function stopSearch() { clearTimeout(timer); if (request) request.abort(); request = null; }
  function close() { stopSearch(); hide(); }
  function hide() { box.style.display = "none"; matches = []; active = -1; }
  function position() {
    var r = current.getBoundingClientRect();
    box.style.left = r.left + "px";
    box.style.top = (r.bottom + 4) + "px";
    box.style.width = r.width + "px";
  }
  function find(q) {
    var starts = [], has = [];
    PLACES.forEach(function (p) {
      var i = p.toLowerCase().indexOf(q);
      if (i === 0) starts.push(p); else if (i > 0) has.push(p);
    });
    return starts.concat(has).slice(0, 6);
  }
  function choose(name) {
    picking = true;
    current.value = name;
    current.dispatchEvent(new Event("input", { bubbles: true }));
    current.dispatchEvent(new Event("change", { bubbles: true }));
    picking = false;
    close();
  }
  function highlight() {
    Array.prototype.forEach.call(box.children, function (c, i) {
      if (i < matches.length) c.style.background = i === active ? "rgba(128,128,128,.25)" : "transparent";
    });
  }
  function label(p) {
    var parts = [p.name, p.district || p.city, p.county, p.state, p.countrycode === "IN" ? "" : p.country];
    return parts.filter(function (x, i) { return x && parts.indexOf(x) === i; }).join(", ");
  }
  function merge(first, second) {
    var seen = {};
    return first.concat(second).filter(function (n) {
      var k = n.toLowerCase();
      if (seen[k]) return false;
      return (seen[k] = true);
    }).slice(0, 8);
  }
  function search(el, q, local) {
    if (cache[q]) return render(merge(local, cache[q]));
    timer = setTimeout(function () {
      request = new AbortController();
      // bbox covers the Gulf and India; lat/lon favours Tamil Nadu.
      var url = API + "?q=" + encodeURIComponent(q) + "&limit=20&lang=en&bbox=34,6,98,37&lat=10.8&lon=78.7&location_bias_scale=0.4";
      fetch(url, { signal: request.signal })
        .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (data) {
          cache[q] = data.features
            .map(function (f) { return f.properties; })
            .filter(function (p) { return p.name && COUNTRIES.test(p.countrycode); })
            .map(label);
          if (el === current && el.value.trim().toLowerCase() === q) render(merge(local.slice(0, 3), cache[q]));
        })
        .catch(function () {});
    }, 400);
  }
  function show(el) {
    var q = el.value.trim().toLowerCase();
    stopSearch();
    current = el;
    el.setAttribute("autocomplete", "off");
    if (q.length < 2) return hide();
    var local = find(q);
    render(local);
    if (q.length >= 3) search(el, q, local);
  }
  function render(list) {
    matches = list;
    if (!matches.length) return hide();
    var theme = getComputedStyle(document.body);
    var bg = theme.backgroundColor;
    box.style.background = bg === "rgba(0, 0, 0, 0)" ? "#fff" : bg;
    box.style.color = theme.color;
    box.style.fontFamily = theme.fontFamily;
    box.innerHTML = "";
    matches.forEach(function (name) {
      var row = document.createElement("div");
      row.setAttribute("role", "option");
      row.textContent = name;
      row.style.cssText = "padding:12px 16px;cursor:pointer";
      row.addEventListener("pointerdown", function (e) { e.preventDefault(); });
      row.addEventListener("click", function (e) { e.stopPropagation(); choose(name); });
      box.appendChild(row);
    });
    var credit = document.createElement("div");
    credit.textContent = "\u00a9 OpenStreetMap contributors";
    credit.style.cssText = "padding:4px 16px 8px;font-size:11px;opacity:.6;text-align:right";
    box.appendChild(credit);
    active = -1;
    if (!box.parentNode) document.body.appendChild(box);
    box.style.display = "block";
    position();
  }

  document.addEventListener("input", function (e) { if (!picking && isPlaceField(e.target)) show(e.target); }, true);
  document.addEventListener("focusout", function (e) { if (e.target === current) close(); }, true);
  document.addEventListener("keydown", function (e) {
    if (e.target !== current || !matches.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      var step = e.key === "ArrowDown" ? 1 : -1;
      active = active < 0 && step < 0 ? matches.length - 1 : (active + step + matches.length) % matches.length;
      highlight();
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault(); e.stopPropagation(); choose(matches[active]);
    } else if (e.key === "Escape") close();
  }, true);
  window.addEventListener("resize", close);
  window.addEventListener("scroll", function () { if (matches.length) position(); }, true);
})();
