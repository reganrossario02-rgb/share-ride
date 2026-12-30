// Shows matching place names while typing in the pickup / drop boxes.
(function () {
  // Add more places here, separated by commas.
  var PLACES = ("Madurai,Mattuthavani Bus Stand,Madurai Junction,Madurai Airport,Periyar Bus Stand,Arapalayam,Anna Nagar Madurai,K.K. Nagar Madurai,Goripalayam,Simmakkal,Thirunagar,Thirumangalam,Thirupparankundram,Othakadai,Melur,Usilampatti,Vadipatti,Sholavandan,Alagar Kovil," +
    "Chennai,Chennai Central,Chennai Egmore,Chennai Airport,Koyambedu,Kilambakkam Bus Terminus,Tambaram,Guindy,T. Nagar,Velachery,Adyar,Anna Nagar Chennai,Sholinganallur," +
    "Coimbatore,Gandhipuram,Coimbatore Junction,Coimbatore Airport,Pollachi,Tiruppur,Erode,Salem,Namakkal,Karur,Trichy,Srirangam,Thanjavur,Kumbakonam,Mayiladuthurai,Nagapattinam,Velankanni,Pudukkottai,Karaikudi,Sivaganga,Manamadurai," +
    "Dindigul,Palani,Kodaikanal,Oddanchatram,Theni,Periyakulam,Bodinayakanur,Cumbum,Virudhunagar,Sivakasi,Rajapalayam,Aruppukkottai,Ramanathapuram,Rameswaram,Paramakudi,Thoothukudi,Kovilpatti,Tiruchendur,Tirunelveli,Tenkasi,Courtallam,Nagercoil,Kanyakumari," +
    "Vellore,Tiruvannamalai,Villupuram,Cuddalore,Chidambaram,Puducherry,Kanchipuram,Chengalpattu,Mahabalipuram,Hosur,Krishnagiri,Dharmapuri,Ooty,Bengaluru,Tirupati").split(",");

  var FIELD = /pick|drop|location|from|destination|where|leaving|going|stop/i;
  var box = document.createElement("div");
  var current = null, matches = [], active = -1, picking = false;
  box.setAttribute("role", "listbox");
  box.style.cssText = "position:fixed;z-index:99999;display:none;max-height:260px;overflow-y:auto;border:1px solid rgba(128,128,128,.35);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.35)";

  function isPlaceField(el) {
    return el && el.tagName === "INPUT" && /^(text|search)$/.test(el.type) && FIELD.test(el.placeholder + " " + el.name + " " + el.id);
  }
  function close() { box.style.display = "none"; matches = []; active = -1; }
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
      c.style.background = i === active ? "rgba(128,128,128,.25)" : "transparent";
    });
  }
  function show(el) {
    var q = el.value.trim().toLowerCase();
    current = el;
    el.setAttribute("autocomplete", "off");
    matches = q.length >= 2 ? find(q) : [];
    if (!matches.length) return close();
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
