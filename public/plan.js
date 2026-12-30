/* "Plan your ride" screen: pickup, stops, drop, map and recent searches */
(() => {
  const svg = d => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
  const clock = svg('M3 12a9 9 0 109-9 9 9 0 00-7 3.4M5 3v4h4M12 7v5l3 2');
  const heart = svg('M12 20s-8-4.8-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6.2-8 11-8 11z');
  const pin = svg('M12 21s-7-6-7-11a7 7 0 0114 0c0 5-7 11-7 11zM12 8a2 2 0 100 4 2 2 0 000-4z');
  const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
  const found = {};
  let ready;
  const recent = () => { try { return JSON.parse(localStorage.getItem('recent')) || []; } catch { return []; } };
  const save = a => { try { localStorage.setItem('recent', JSON.stringify(a)); } catch {} };
  const remember = name => {
    const all = recent(), old = all.find(r => r.n.toLowerCase() === name.toLowerCase());
    const next = [{ n: name, fav: !!(old && old.fav) }, ...all.filter(r => r !== old && r.n.toLowerCase() !== name.toLowerCase())];
    save([...next.filter(r => r.fav), ...next.filter(r => !r.fav).slice(0, 8)]);
  };
  const load = () => ready || (ready = new Promise((ok, fail) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = CDN + 'leaflet.min.css';
    const js = document.createElement('script'); js.src = CDN + 'leaflet.min.js';
    js.onload = ok; js.onerror = () => { ready = null; fail(); };
    document.head.append(css, js);
  }));
  async function place(name) {
    if (!(name in found)) {
      const ola = await fetch('/api/maps/search?q=' + encodeURIComponent(name)).then(r => r.ok ? r.json() : []).catch(() => []);
      if (ola[0]) return (found[name] = [ola[0].lat, ola[0].lon]);
      await new Promise(r => setTimeout(r, 1100));
      const res = await fetch('https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=' + encodeURIComponent(name));
      if (!res.ok) throw new Error('search failed');
      const hit = (await res.json())[0];
      found[name] = hit ? [+hit.lat, +hit.lon] : null;
    }
    return found[name];
  }

  where = () => {
    sheet(`<div class="plan">
      <header><button class="back" aria-label="Back">${svg('M19 12H5M11 6l-6 6 6 6')}</button><h2>Plan your ride</h2></header>
      <div class="route">
        <div class="line from"><i></i><input id="f" placeholder="Pickup location" autocomplete="off"><button class="plus" aria-label="Add stop">+</button></div>
        <div class="stops"></div>
        <div class="line to"><i>&darr;</i><input id="t" placeholder="Drop location" autocomplete="off"><span></span></div>
        <div class="line date"><i>${clock}</i><input type="date" aria-label="Travel date"><span></span></div>
      </div>
      <button class="mapbtn">${pin} Map</button>
      <div class="mapbox" hidden><div class="map"></div><small></small></div>
      <div class="recent"></div>
      <button class="main find">Find rides</button>
    </div>`);
    const root = document.querySelector('#sb .plan'), q = s => root.querySelector(s);
    const fields = () => [q('#f'), ...root.querySelectorAll('.stop input'), q('#t')];
    let last = q('#t'), map, layer, turn = 0;
    root.addEventListener('focusin', e => { if (e.target.matches('.line input')) last = e.target; });

    q('.back').onclick = () => shut();
    q('.plus').onclick = () => {
      const box = q('.stops');
      if (box.children.length >= 3) return;
      box.insertAdjacentHTML('beforeend', '<div class="line stop"><i>+</i><input placeholder="Add stop" autocomplete="off"><button aria-label="Remove stop">&times;</button></div>');
      const row = box.lastElementChild;
      row.querySelector('button').onclick = () => { row.remove(); last = q('#t'); draw(); };
      row.querySelector('input').focus();
    };

    function showRecent() {
      const box = q('.recent'), all = recent();
      box.innerHTML = all.length ? '' : '<p class="none">Your recent searches will appear here.</p>';
      all.forEach(r => {
        const row = document.createElement('div');
        row.className = 'item';
        row.innerHTML = `<button class="pick">${clock}<span></span></button><button class="fav${r.fav ? ' on' : ''}" aria-label="Favourite">${heart}</button>`;
        row.querySelector('span').textContent = r.n;
        row.querySelector('.pick').onclick = () => {
          const target = !q('#f').value.trim() ? q('#f') : last.isConnected ? last : q('#t');
          target.value = r.n; draw();
        };
        row.querySelector('.fav').onclick = () => {
          const list2 = recent(), item = list2.find(x => x.n === r.n);
          if (item) { item.fav = !item.fav; save(list2); showRecent(); }
        };
        box.append(row);
      });
    }

    async function draw() {
      if (q('.mapbox').hidden) return;
      const mine = ++turn, msg = q('.mapbox small');
      try {
        await load();
        if (!root.isConnected) return;
        if (!map) {
          map = L.map(q('.map')).setView([10.8, 78.5], 6);
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
          layer = L.layerGroup().addTo(map);
        }
        map.invalidateSize(); layer.clearLayers();
        const names = fields().map(i => i.value.trim()).filter(Boolean);
        if (!names.length) { msg.textContent = 'Type pickup and drop to see the route.'; return; }
        msg.textContent = 'Finding places...';
        const points = [];
        for (const n of names) {
          const p = await place(n);
          if (mine !== turn) return;
          if (!p) { msg.textContent = 'Could not find: ' + n; return; }
          points.push(p);
        }
        points.forEach(p => L.circleMarker(p, { radius: 8, color: '#000', fillColor: '#ffc21a', fillOpacity: 1 }).addTo(layer));
        if (points.length < 2) { map.setView(points[0], 12); msg.textContent = 'Now type the other place.'; return; }
        const res = await fetch('https://router.project-osrm.org/route/v1/driving/' + points.map(p => p[1] + ',' + p[0]).join(';') + '?overview=full&geometries=geojson');
        const way = (await res.json()).routes[0];
        if (mine !== turn) return;
        const line = L.geoJSON(way.geometry, { style: { color: '#e0a100', weight: 5 } }).addTo(layer);
        map.fitBounds(line.getBounds(), { padding: [24, 24] });
        const mins = Math.round(way.duration / 60);
        msg.textContent = `${Math.round(way.distance / 1000)} km, about ${Math.floor(mins / 60)} h ${mins % 60} min`;
      } catch { if (mine === turn) msg.textContent = 'Could not load the map. Try again.'; }
    }

    q('.mapbtn').onclick = () => { q('.mapbox').hidden = !q('.mapbox').hidden; draw(); };
    root.addEventListener('change', e => { if (e.target.matches('.line input')) draw(); });
    q('.find').onclick = () => {
      const from = q('#f'), to = q('#t');
      if (!from.value.trim()) return from.focus();
      if (!to.value.trim()) return to.focus();
      fields().forEach(i => { if (i.value.trim()) remember(i.value.trim()); });
      list(to.value.trim());
    };
    showRecent();
  };
})();
