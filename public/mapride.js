/* Map-first ride planner */
(() => {
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/', OSM = 'https://nominatim.openstreetmap.org/';
  let ready, queue = Promise.resolve();
  const load = () => ready || (ready = new Promise((ok, no) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = CDN + 'leaflet.min.css';
    const s = document.createElement('script'); s.src = CDN + 'leaflet.min.js';
    s.onload = ok; s.onerror = () => { ready = null; no(); };
    document.head.append(c, s);
  }));
  // one request per second, as the free map service requires
  const ask = url => {
    const run = queue.then(async () => { const r = await fetch(url); if (!r.ok) throw new Error('map service'); return r.json(); });
    queue = run.catch(() => {}).then(() => new Promise(r => setTimeout(r, 1100)));
    return run;
  };
  const KEY = 'CARTO_KEY'; // free key from carto.com/basemaps/apikey
  const point = h => {
    const a = h.address || {};
    const area = a.neighbourhood || a.suburb || a.quarter || a.hamlet || a.village || '';
    const city = (a.city || a.town || a.village || a.county || a.state_district || h.display_name.split(',')[0]).trim();
    const title = [a.house_number, a.road].filter(Boolean).join(', ') || h.name || area || city;
    const sub = [...new Set([area, city, a.state, a.postcode].filter(x => x && x !== title))].join(', ');
    return { lat: +h.lat, lon: +h.lon, city, title, sub, name: [title, sub].filter(Boolean).join(', ') };
  };
  // Ola Maps first; the free services are the backup
  const ola = async path => { const r = await fetch('/api/maps/' + path); if (!r.ok) throw new Error('ola'); return r.json(); };
  const reverse = (lat, lon) => ola(`reverse?lat=${lat}&lon=${lon}`).catch(() => osmReverse(lat, lon));
  const osmReverse = (lat, lon) => ask(`${OSM}reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=en&lat=${lat}&lon=${lon}`).then(point);
  const photon = async q => {
    const r = await fetch('https://photon.komoot.io/api/?limit=8&lang=en&lat=10.8&lon=78.5&q=' + encodeURIComponent(q));
    if (!r.ok) throw new Error('search service');
    const j = await r.json();
    return (j.features || []).filter(f => (f.properties.countrycode || '') === 'IN').map(f => {
      const p = f.properties, c = f.geometry.coordinates;
      const city = String(p.city || p.town || p.village || p.county || p.district || p.name || '').trim();
      const title = [p.housenumber, p.street].filter(Boolean).join(', ') || p.name || city;
      const sub = [...new Set([p.district, p.city, p.county, p.state, p.postcode].filter(x => x && x !== title))].join(', ');
      return { lat: c[1], lon: c[0], city: city || title, title, sub, name: [title, sub].filter(Boolean).join(', ') };
    });
  };
  const search = q => ola('search?q=' + encodeURIComponent(q)).catch(() => [])
    .then(r => r.length ? r : photon(q).catch(() => []).then(x => x.length ? x : search0(q)));
  const search0 = q => ask(`${OSM}search?format=jsonv2&addressdetails=1&limit=6&countrycodes=in&accept-language=en&q=${encodeURIComponent(q)}`).then(a => a.map(point));
  const saved = () => { try { return JSON.parse(localStorage.getItem('places')) || {}; } catch { return {}; } };
  // listen to the GPS for a few seconds and keep the most accurate reading
  const gpsPrecise = () => new Promise((ok, no) => {
    if (!navigator.geolocation) return no();
    let best, done = false;
    const end = () => { if (done) return; done = true; navigator.geolocation.clearWatch(id); clearTimeout(timer); best ? ok(best) : no(); };
    const id = navigator.geolocation.watchPosition(p => { if (!best || p.coords.accuracy < best.accuracy) best = p.coords; if (best.accuracy <= 25) end(); },
      e => { if (e.code === 1) end(); }, { enableHighAccuracy: true, maximumAge: 0 });
    const timer = setTimeout(end, 6000);
  });

  let refineHook = null;
  const lastFix = () => { try { return JSON.parse(localStorage.getItem('lastfix')); } catch { return null; } };
  // quick first reading (about 1 second), then the GPS refines it in the background
  const gps = () => new Promise((ok, no) => {
    if (!navigator.geolocation) return no();
    let sent = false;
    const give = c => { if (sent) return false; sent = true; try { localStorage.setItem('lastfix', JSON.stringify({ latitude: c.latitude, longitude: c.longitude, accuracy: c.accuracy })); } catch {} ok(c); return true; };
    navigator.geolocation.getCurrentPosition(p => give(p.coords),
      e => { if (e.code === 1) { if (!sent) { sent = true; no(); } } else { const l = lastFix(); if (l) give(l); } },
      { enableHighAccuracy: false, maximumAge: 600000, timeout: 2500 });
    gpsPrecise().then(c => { if (!give(c) && refineHook) refineHook(c); }).catch(() => { if (!sent) { sent = true; no(); } });
  });
  window.pickOnMap = async (o = {}) => {
    sheet(`<div class="mr"><div class="map"></div><div class="pin" hidden></div>
      <button class="round back" aria-label="Back">&larr;</button><button class="round gps" aria-label="My location">&#9678;</button>
      <div class="panel">Loading map...</div>
      <span class="plan" hidden><input type="date"></span><input type="hidden" id="f"><input type="hidden" id="t"></div>`);
    const root = document.querySelector('#sb .mr'), q = s => root.querySelector(s), panel = q('.panel');
    let pts = o.pts || [null, null], active = o.active || 0, draft = null, map, layer, turn = 0, date = '';
    const label = i => i === 0 ? 'pickup' : i === pts.length - 1 ? 'drop' : 'stop';
    const pin = on => { q('.pin').hidden = !on; if (on) requestAnimationFrame(place); };
    const place = () => {
      if (!map) return;
      map.invalidateSize();
      const m = q('.map'), dot = q('.pin');
      dot.style.left = m.offsetLeft + m.offsetWidth / 2 + 'px';
      dot.style.top = m.offsetTop + m.offsetHeight / 2 + 'px';
    };

    function choose(p, zoom = 17) {
      draft = p; layer.clearLayers(); pin(true);
      select();
      place();
      map.setView([p.lat, p.lon], zoom, { animate: false });
    }
    function select() {
      panel.innerHTML = `<div class="top"><h3>Select your ${label(active)}</h3><button class="chip change">Change</button></div>
        <div class="card"><i class="${label(active)}"></i><div><b></b><small></small></div></div>
        <input class="note" placeholder="Landmark, e.g. near bus stand (optional)">
        <small>Save location as</small><div class="chips"><button class="chip" data-s="Home">&#8962; Home</button><button class="chip" data-s="Work">&#9874; Work</button><button class="chip" data-s="">+ Add new</button></div>
        <button class="main ok"></button>`;
      const show = () => { panel.querySelector('.card b').textContent = draft.title; panel.querySelector('.card small').textContent = draft.sub; };
      show();
      const next = pts.findIndex((x, i) => !x && i !== active);
      panel.querySelector('.ok').textContent = (next < 0 || o.onPick) ? 'Confirm ' + label(active) : 'Select ' + label(next);
      panel.querySelector('.change').onclick = change;
      panel.querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
        const name = b.dataset.s || (prompt('Name this place') || '').trim();
        if (!name) return;
        try { localStorage.setItem('places', JSON.stringify({ ...saved(), [name]: draft })); b.textContent = 'Saved'; } catch {}
      });
      panel.querySelector('.ok').onclick = () => {
        const note = panel.querySelector('.note').value.trim();
        pts[active] = note ? { ...draft, title: note + ', ' + draft.title } : draft;
        draft = null; pin(false);
        if (o.onPick) return o.onPick(pts[active]); const todo = pts.findIndex(x => !x);
        if (todo < 0) return summary();
        active = todo; change();
      };
    }
    function change() {
      draft = null; pin(false); turn++;
      panel.innerHTML = `<h3>Where is your ${label(active)}?</h3>
        <div class="find-row"><input class="query" enterkeyhint="search" placeholder="Area, street or town"><button class="chip">Search</button></div>
        <div class="chips"></div><div class="results"></div>`;
      const input = panel.querySelector('.query'), box = panel.querySelector('.results');
      const find = async () => {
        const text = input.value.trim();
        if (!text) return input.focus();
        box.textContent = 'Searching...';
        try {
          const found = await search(text);
          if (!box.isConnected) return;
          box.textContent = found.length ? '' : 'Not found. Check the spelling, or add the district name.';
          found.forEach(p => {
            const b = document.createElement('button');
            b.innerHTML = '<b></b><small></small>';
            b.querySelector('b').textContent = p.title;
            b.querySelector('small').textContent = p.sub;
            b.onclick = () => choose(p, 16);
            box.append(b);
          });
        } catch { box.textContent = 'Search failed. Try again.'; }
      };
      input.onkeydown = e => { if (e.key === 'Enter') find(); };
      panel.querySelector('.find-row button').onclick = find;
      Object.entries(saved()).forEach(([name, p]) => {
        const b = document.createElement('button');
        b.className = 'chip'; b.textContent = name; b.onclick = () => choose(p);
        panel.querySelector('.chips').append(b);
      });
    }
    async function locate() {
      if (!map) return;
      if (active === null) active = 0;
      const target = active, mine = ++turn;
      panel.textContent = 'Finding your exact location...';
      try {
        const c = await gps(); fix = c; const p = await quick(c, mine);
        if (mine !== turn || !root.isConnected) return;
        active = target;
        choose({ ...p, lat: c.latitude, lon: c.longitude }, c.accuracy > 500 ? 15 : 18);
        L.circle([c.latitude, c.longitude], { radius: c.accuracy, color: '#2f7cf6', weight: 1, fillOpacity: .12 }).addTo(layer);
        if (c.accuracy > 100) panel.querySelector('.top').insertAdjacentHTML('afterend', `<small>Only accurate to about ${Math.round(c.accuracy)} m. Please move the map to your spot.</small>`);
      } catch {
        if (mine !== turn) return;
        change();
        panel.querySelector('.results').textContent = 'Location is off or unavailable. Allow it in the browser, or search.';
      }
    }
    async function summary() {
      const mine = ++turn;
      active = null; draft = null; pin(false); layer.clearLayers();
      pts.forEach(p => L.circleMarker([p.lat, p.lon], { radius: 9, color: '#fff', weight: 3, fillColor: '#d93a2b', fillOpacity: 1 }).addTo(layer));
      panel.textContent = 'Drawing your route...';
      let way;
      try {
        way = (await (await fetch('https://router.project-osrm.org/route/v1/driving/' + pts.map(p => p.lon + ',' + p.lat).join(';') + '?overview=full&geometries=geojson')).json()).routes[0];
      } catch {}
      if (mine !== turn) return;
      if (way) map.fitBounds(L.geoJSON(way.geometry, { style: { color: '#1a1a1a', weight: 5 } }).addTo(layer).getBounds(), { paddingTopLeft: [40, 60], paddingBottomRight: [40, 40] });
      const mins = way ? Math.round(way.duration / 60) : 0;
      panel.innerHTML = `<div class="points"></div><div class="chips"><button class="chip add">+ Add stop</button><button class="chip swap">Swap</button></div>
        ${way ? `<h3>${Math.round(way.distance / 1000)} km &middot; ${Math.floor(mins / 60)} h ${mins % 60} min</h3>` : '<small>Route preview not available.</small>'}
        <label>Travel date <input type="date" class="date"></label><small class="cities"></small><button class="main">Find rides</button>`;
      pts.forEach((p, i) => {
        const b = document.createElement('button');
        b.className = 'card';
        b.innerHTML = `<i class="${label(i)}"></i><div><b></b><small></small></div>`;
        b.querySelector('b').textContent = p.title;
        b.querySelector('small').textContent = p.sub;
        b.onclick = () => { active = i; choose(p); };
        panel.querySelector('.points').append(b);
      });
      const from = pts[0].city, to = pts[pts.length - 1].city;
      panel.querySelector('.cities').textContent = `Searching rides from ${from} to ${to}`;
      panel.querySelector('.date').value = date;
      panel.querySelector('.date').onchange = e => { date = e.target.value; };
      panel.querySelector('.add').onclick = () => { if (pts.length < 5) { pts.splice(pts.length - 1, 0, null); active = pts.length - 2; change(); } };
      panel.querySelector('.swap').onclick = () => { pts.reverse(); summary(); };
      panel.querySelector('.main').onclick = () => { q('#f').value = from; q('#t').value = to; q('.plan input').value = date; list(to); };
    }
    q('.back').onclick = () => (o.onBack ? o.onBack() : shut());
    let fix = null;
    const recenter = async () => {
      if (!map) return;
      if (active === null) active = 0;
      const mine = ++turn;
      const note = t => { const o = panel.querySelector('.gs'); if (o) o.remove(); if (t) { const s = document.createElement('small'); s.className = 'gs'; s.textContent = t; panel.prepend(s); } };
      if (fix) map.setView([fix.latitude, fix.longitude], 18, { animate: true });
      note('Finding your exact location...');
      try {
        const c = await gps();
        fix = c;
        const p = await quick(c, mine);
        if (mine !== turn || !root.isConnected) return;
        choose({ ...p, lat: c.latitude, lon: c.longitude }, c.accuracy > 500 ? 15 : 18);
        L.circle([c.latitude, c.longitude], { radius: c.accuracy, color: '#2f7cf6', weight: 1, fillOpacity: .12 }).addTo(layer);
      } catch {
        if (mine !== turn || !root.isConnected) return;
        note('Could not get your location. Turn on location in your phone and allow it for this site.');
      }
    };
    const quick = async (c, mine) => {
      if (mine === turn && root.isConnected) {
        choose({ lat: c.latitude, lon: c.longitude, city: 'Current location', title: 'Finding your address...', sub: '', name: '' }, c.accuracy > 500 ? 15 : 18);
        const b = panel.querySelector('.ok'); if (b) b.disabled = true;
        L.circle([c.latitude, c.longitude], { radius: c.accuracy, color: '#2f7cf6', weight: 1, fillOpacity: .12 }).addTo(layer);
      }
      return reverse(c.latitude, c.longitude).catch(() => ({ city: 'Current location', title: 'Current location', sub: '', name: 'Current location' }));
    };
    refineHook = async c => {
      if (!root.isConnected || !map || !draft || !fix || !(c.accuracy < fix.accuracy * 0.8)) return;
      if (Math.abs(draft.lat - fix.latitude) > 1e-7 || Math.abs(draft.lon - fix.longitude) > 1e-7) return;
      const nt = panel.querySelector('.note'); if (nt && nt.value) return;
      const before = draft; fix = c;
      const p = await reverse(c.latitude, c.longitude).catch(() => null);
      if (!root.isConnected || draft !== before) return;
      choose({ ...(p || before), lat: c.latitude, lon: c.longitude }, c.accuracy > 500 ? 15 : 18);
      L.circle([c.latitude, c.longitude], { radius: c.accuracy, color: '#2f7cf6', weight: 1, fillOpacity: .12 }).addTo(layer);
    };
    q('.gps').onclick = recenter;
    try { await load(); } catch { panel.textContent = 'Map could not load. Check your internet and reopen.'; return; }
    if (!root.isConnected) return;
    map = L.map(q('.map'), { zoomControl: false }).setView([10.8, 78.5], 7);
    const carto = KEY.length > 12;
    L.tileLayer(carto ? `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png?key=${KEY}` : 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      { maxZoom: 20, maxNativeZoom: carto ? 20 : 19, detectRetina: !carto, attribution: '&copy; OpenStreetMap' + (carto ? ' &copy; CARTO' : ' contributors') }).addTo(map);
    layer = L.layerGroup().addTo(map);
    let moved = 0;
    map.on('dragstart', () => { turn++; });
    map.on('dragend', async () => {
      if (!draft) return;
      const mine = ++moved, c = map.getCenter(), ok = panel.querySelector('.ok');
      ok.disabled = true; panel.querySelector('.card b').textContent = 'Reading address...';
      try {
        const p = await reverse(c.lat, c.lng);
        if (mine !== moved || !draft || !ok.isConnected) return;
        draft = { ...p, lat: c.lat, lon: c.lng };
      } catch { if (mine !== moved || !draft) return; draft = { ...draft, lat: c.lat, lon: c.lng, title: 'Pinned location' }; }
      panel.querySelector('.card b').textContent = draft.title;
      panel.querySelector('.card small').textContent = draft.sub;
      ok.disabled = false;
    });
    setTimeout(() => map.invalidateSize(), 300); if (o.start === 'edit') return choose(o.point, 17); if (o.start === 'search') return change();
    locate();
  };
})();
