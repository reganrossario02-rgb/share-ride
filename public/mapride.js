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
  const point = h => {
    const a = h.address || {};
    return { lat: +h.lat, lon: +h.lon, name: h.display_name.split(',').slice(0, 3).join(','),
      city: (a.city || a.town || a.village || a.county || a.state_district || h.display_name.split(',')[0]).trim() };
  };
  const reverse = (lat, lon) => ask(`${OSM}reverse?format=jsonv2&addressdetails=1&zoom=17&lat=${lat}&lon=${lon}`).then(point);
  const search = q => ask(`${OSM}search?format=jsonv2&addressdetails=1&limit=5&countrycodes=in&q=${encodeURIComponent(q)}`).then(a => a.map(point));
  const saved = () => { try { return JSON.parse(localStorage.getItem('places')) || {}; } catch { return {}; } };

  where = async () => {
    sheet(`<div class="mr">
      <div class="side">
        <header><button class="back" aria-label="Back">&larr;</button><h2>Plan your ride</h2></header>
        <div class="fields"></div>
        <div class="tools"><button class="addstop">+ Add stop</button><button class="swap">&#8645; Swap</button><button class="gps">&#9678; My location</button></div>
        <div class="results"></div>
        <div class="panel"></div>
      </div>
      <div class="mapwrap"><div class="map"></div><div class="pin" hidden></div></div>
      <span class="plan" hidden><input type="date"></span><input type="hidden" id="f"><input type="hidden" id="t">
    </div>`);
    const root = document.querySelector('#sb .mr'), q = s => root.querySelector(s);
    let pts = [null, null], active = 0, draft = null, map, layer, turn = 0, date = '';
    const label = i => i === 0 ? 'Pickup' : i === pts.length - 1 ? 'Drop' : 'Stop';
    q('.back').onclick = () => shut();

    function fields() {
      const box = q('.fields'); box.innerHTML = '';
      pts.forEach((p, i) => {
        const row = document.createElement('div');
        row.className = 'row2 ' + label(i).toLowerCase() + (i === active ? ' on' : '');
        row.innerHTML = `<i></i><input enterkeyhint="search" placeholder="${label(i)} location"><button class="go" aria-label="Search">&#128269;</button>${label(i) === 'Stop' ? '<button class="del" aria-label="Remove stop">&times;</button>' : ''}`;
        const input = row.querySelector('input');
        input.value = p ? p.name : '';
        const find = async () => {
          if (!input.value.trim()) return input.focus();
          active = i; say('Searching...');
          try { results(await search(input.value.trim())); } catch { say('Search failed. Try again.'); }
        };
        input.onfocus = () => { active = i; box.querySelectorAll('.row2').forEach((r, n) => r.classList.toggle('on', n === i)); };
        input.oninput = () => { pts[i] = null; turn++; layer?.clearLayers(); };
        input.onkeydown = e => { if (e.key === 'Enter') find(); };
        row.querySelector('.go').onclick = find;
        if (row.querySelector('.del')) row.querySelector('.del').onclick = () => { pts.splice(i, 1); active = null; fields(); route(); };
        box.append(row);
      });
    }
    function say(text) { q('.panel').textContent = text; }
    function results(list_) {
      const box = q('.results'); box.innerHTML = '';
      say(list_.length ? 'Choose a place' : 'No place found. Add the district or town name.');
      list_.forEach(p => {
        const b = document.createElement('button');
        b.textContent = p.name;
        b.onclick = () => { box.innerHTML = ''; adjust(p, 16); };
        box.append(b);
      });
    }
    // show a place under the centre pin so it can be moved and confirmed
    function adjust(p, zoom) {
      if (!map) { pts[active] = p; fields(); return say('Map is still loading.'); }
      draft = p; q('.pin').hidden = false;
      map.setView([p.lat, p.lon], zoom);
      confirmPanel();
    }
    function confirmPanel() {
      q('.panel').innerHTML = `<small>Move the map to set the exact ${label(active).toLowerCase()} point</small><b></b>
        <button class="main ok">Confirm ${label(active).toLowerCase()}</button>
        <div class="tools"><button data-s="Home">Save as Home</button><button data-s="Work">Save as Work</button></div>`;
      q('.panel b').textContent = draft.name;
      q('.ok').onclick = () => {
        pts[active] = draft; draft = null; q('.pin').hidden = true;
        const next = pts.findIndex(x => !x);
        active = next < 0 ? null : next;
        fields(); route();
      };
      q('.panel').querySelectorAll('[data-s]').forEach(b => b.onclick = () => {
        const all = saved(); all[b.dataset.s] = draft;
        try { localStorage.setItem('places', JSON.stringify(all)); b.textContent = 'Saved'; } catch {}
        shortcuts();
      });
    }
    function shortcuts() {
      let bar = q('.short');
      if (!bar) { q('.fields').insertAdjacentHTML('afterend', '<div class="tools short"></div>'); bar = q('.short'); }
      bar.innerHTML = '';
      Object.entries(saved()).forEach(([name, p]) => {
        const b = document.createElement('button');
        b.textContent = (name === 'Home' ? '\u2302 ' : '\u2692 ') + name;
        b.onclick = () => { if (active === null) active = pts.length - 1; adjust(p, 16); };
        bar.append(b);
      });
    }
    function locate() {
      if (!navigator.geolocation) return say('Location is not available. Type your pickup.');
      const target = active ?? 0;
      say('Finding your location...');
      navigator.geolocation.getCurrentPosition(async pos => {
        try {
          const p = await reverse(pos.coords.latitude, pos.coords.longitude);
          if (!root.isConnected) return;
          active = Math.min(target, pts.length - 1); adjust(p, 17);
        } catch { say('Could not read the address. Type it instead.'); }
      }, () => say('Location is off. Allow it in the browser, or type your pickup.'), { enableHighAccuracy: true, timeout: 10000 });
    }
    async function route() {
      const mine = ++turn;
      layer?.clearLayers();
      pts.filter(Boolean).forEach(p => L.circleMarker([p.lat, p.lon], { radius: 9, color: '#000', fillColor: '#ffc21a', fillOpacity: 1 }).addTo(layer));
      if (pts.some(p => !p)) return say(`Now set the ${label(pts.findIndex(p => !p)).toLowerCase()} location.`);
      say('Drawing your route...');
      let way;
      try {
        const d = await (await fetch('https://router.project-osrm.org/route/v1/driving/' + pts.map(p => p.lon + ',' + p.lat).join(';') + '?overview=full&geometries=geojson')).json();
        way = d.routes[0];
      } catch {}
      if (mine !== turn) return;
      if (way) {
        const line = L.geoJSON(way.geometry, { style: { color: '#ffb300', weight: 6 } }).addTo(layer);
        map.fitBounds(line.getBounds(), { padding: [40, 40] });
      }
      const km = way ? way.distance / 1000 : 0, mins = way ? Math.round(way.duration / 60) : 0;
      const fare = Math.max(10, Math.round(km * (k === 'bike' ? 1.5 : 2) / 10) * 10);
      q('.panel').innerHTML = `${way ? `<div class="stats"><span><b>${Math.round(km)} km</b><small>Distance</small></span><span><b>${Math.floor(mins / 60)}h ${mins % 60}m</b><small>Drive time</small></span><span><b>&#8377;${fare}</b><small>Rough seat share</small></span></div>` : '<small>Route preview is not available.</small>'}
        <label>Travel date <input type="date" class="date"></label><button class="main find">Find rides</button><small class="cities"></small>`;
      const from = pts[0].city, to = pts[pts.length - 1].city;
      q('.cities').textContent = `Searching rides from ${from} to ${to}`;
      q('.date').value = date;
      q('.date').onchange = e => { date = e.target.value; };
      q('.find').onclick = () => { q('#f').value = from; q('#t').value = to; q('.plan input').value = date; list(to); };
    }

    q('.addstop').onclick = () => {
      if (pts.length >= 5) return;
      pts.splice(pts.length - 1, 0, null); active = pts.length - 2; turn++; fields();
      q('.fields').children[active].querySelector('input').focus();
    };
    q('.swap').onclick = () => { pts.reverse(); active = null; fields(); route(); };
    q('.gps').onclick = () => { active = active ?? 0; locate(); };
    fields(); shortcuts(); say('Loading map...');
    try { await load(); } catch { return say('Map could not load. Check your internet and reopen.'); }
    if (!root.isConnected) return;
    map = L.map(q('.map'), { zoomControl: false }).setView([10.8, 78.5], 7);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
    layer = L.layerGroup().addTo(map);
    let moved = 0;
    map.on('dragend', async () => {
      if (!draft) return;
      const mine = ++moved, c = map.getCenter();
      q('.panel b').textContent = 'Reading address...';
      q('.ok').disabled = true;
      try {
        const p = await reverse(c.lat, c.lng);
        if (mine !== moved || !draft) return;
        draft = { ...p, lat: c.lat, lon: c.lng };
        confirmPanel();
      } catch { q('.panel b').textContent = 'Address not found here. Move the map again.'; }
    });
    setTimeout(() => map.invalidateSize(), 300);
    locate();
  };
})();
