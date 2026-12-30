/* Uber / Rapido style Home screen */
(() => {
  const I = {
    search: 'M11 4a7 7 0 100 14 7 7 0 000-14zM20 20l-4-4',
    clock: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2',
    bell: 'M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4',
    pin: 'M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zM12 8a2 2 0 100 4 2 2 0 000-4z',
    route: 'M5 20L9 4M19 20L15 4M12 6v3M12 12v3M12 18v2',
    work: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16',
    bike: 'M6 18a3 3 0 100-6 3 3 0 000 6zM18 18a3 3 0 100-6 3 3 0 000 6zM6 15l3-6h5l4 6M10 9L8 7H6',
    cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
    user: 'M12 4a4 4 0 100 8 4 4 0 000-8zM4 21c0-4 4-6 8-6s8 2 8 6',
    temple: 'M4 21h16M6 21v-8h12v8M8 13l4-10 4 10M11 21v-4h2v4',
    plane: 'M3 13l18-8-6 16-3-6z',
    arrow: 'M9 6l6 6-6 6'
  };
  const TILES = [['Women only', 'user', 'women'], ['Tourist trips', 'route', 'tourist'], ['Temple trips', 'temple', 'temple'], ['Airport & station', 'plane', 'airport']];
  const S = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
  const read = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const first = u => (u && u.name ? String(u.name).trim().split(/\s+/)[0] : '');

  function greet(u) {
    const n = first(u), h = document.querySelector('.uhome .ug'), p = document.querySelector('.uhome .ugs');
    if (!h || !p) return;
    if (n) { h.textContent = 'Hi, ' + n; p.textContent = 'Where are you going today?'; }
    else { h.textContent = 'Travel together.'; p.textContent = 'Share a car or bike and split the cost.'; }
  }

  function openWith(from, to) {
    where();
    const f = document.getElementById('f'), t = document.getElementById('t');
    if (f && from) f.value = from;
    if (t && to) { t.value = to; t.dispatchEvent(new Event('change', { bubbles: true })); }
  }

  function rowsData() {
    const out = [];
    Object.entries(read('places') || {}).slice(0, 2).forEach(([name, p]) =>
      out.push({ ic: 'pin', t: name, s: [p.title, p.sub].filter(Boolean).join(', '), from: '', to: p.city || p.title || '' }));
    (read('recent') || []).slice(0, 4 - out.length).forEach(r => out.push({ ic: 'clock', t: r.n, s: '', from: '', to: r.n }));
    return out;
  }

  function render() {
    const m = document.getElementById('m');
    if (!m || tab !== 'home') return;
    const rows = rowsData();
    const tiles = TILES.map((t, i) => `<button data-t="${i}"><i>${S(I[t[1]])}</i>${t[0]}</button>`).join('');
    const list = rows.map(r => `<button><i>${S(I[r.ic])}</i><div><b>${esc(r.t)}</b>${r.s ? `<small>${esc(r.s)}</small>` : ''}</div>${S(I.arrow)}</button>`).join('');
    m.innerHTML = `<div class="uhome">
      <div class="uh"><div class="ub"><i>${S(I.pin)}</i><b>Share Ride</b></div>
        <div class="ua"><button class="ulogin" onclick="login()">Log in</button><button aria-label="Notifications" onclick="bell()">${S(I.bell)}</button></div></div>
      <div class="uhero"><video class="uvideo" src="car.mp4" autoplay muted loop playsinline aria-hidden="true"></video><h1 class="ug"></h1><p class="ugs"></p></div>
      ${tabs()}
      <button class="usearch" onclick="where()">${S(I.search)}<b>Where to?</b><span>${S(I.clock)}Any time</span><em>${S('M5 12h14M13 6l6 6-6 6')}</em></button>
      <div class="uq">${tiles}</div>
      ${rows.length ? `<h2 class="uh2">Recent places</h2><div class="ul">${list}</div>` : ''}
      <div class="upromo"><div><b>Driving somewhere?</b><small>Offer your empty seats and share the fuel cost.</small></div><button onclick="go('post')">Post a ride</button></div>
    </div>`;
    m.querySelectorAll('.uq button').forEach(b => { b.onclick = () => openCat(TILES[+b.dataset.t][2]); });
    m.querySelectorAll('.ul button').forEach((b, i) => { b.onclick = () => openWith(rows[i].from, rows[i].to); });
    const v = m.querySelector('.uvideo');
    v.muted = true;
    v.play().catch(() => {});
    if (typeof me !== 'undefined' && me) greet(me);
    else { greet(null); api('/api/me').then(u => { if (u) greet(u); }).catch(() => {}); }
  }

  const g = go;
  go = async t => { await g(t); render(); };
  render();
})();