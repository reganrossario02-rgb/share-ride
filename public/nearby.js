/* Home: rides starting near you, listed as soon as location is on */
(() => {
  const css = document.createElement('style');
  css.textContent = '.near{margin:14px 0}.near h2{margin:0 0 6px;font-size:17px}.near .row{display:flex;gap:12px;width:100%;text-align:left}.near .row>div{flex:1;min-width:0}';
  document.head.append(css);

  function open(r) {
    k = r.type;
    from = r.from;
    to = esc(r.to);
    data[k] = [[esc(r.name), '', r.time, r.price, r.seats + ' seat(s)', r.id]];
    pick(0); // the usual request screen
  }

  const locate = () => new Promise((ok, no) =>
    navigator.geolocation.getCurrentPosition(p => ok(p.coords), no, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }));

  async function load(box) {
    const say = (text, button) => {
      box.innerHTML = `<h2>Rides near you</h2><small>${esc(text)}</small>` + (button ? `<button class="main">${button}</button>` : '');
      if (button) box.querySelector('.main').onclick = () => load(box);
    };
    say('Finding rides near you...');
    let at;
    try { at = await locate(); }
    catch (e) { return say(e.code === 1 ? 'Location is blocked. Allow it in your browser settings for this site.' : 'Could not find your location.', 'Try again'); }
    try {
      const rides = await api('/api/nearby', { lat: at.latitude, lon: at.longitude });
      if (!box.isConnected) return;
      if (!rides.length) return say('No upcoming rides start within 25 km of you.', 'Check again');
      box.innerHTML = '<h2>Rides near you</h2>';
      rides.forEach(r => {
        const b = document.createElement('button');
        b.className = 'row';
        b.innerHTML = `<div><b>${esc(r.from)} to ${esc(r.to)}</b><small>${r.time}, ${r.type === 'bike' ? 'Bike' : 'Car'}, ${esc(r.name)}</small><small>${r.km < 1 ? 'Under 1' : Math.round(r.km)} km from you</small></div><b>₹${r.price}</b>`;
        b.onclick = () => open(r);
        box.append(b);
      });
    } catch (e) { say(e.message, 'Try again'); }
  }

  async function show() {
    const after = document.querySelector('#m .uhome .usearch');
    if (tab !== 'home' || !after || !navigator.geolocation || document.querySelector('#m .near')) return;
    const box = document.createElement('section');
    box.className = 'near';
    after.after(box);
    box.innerHTML = '<h2>Rides near you</h2><small>Turn on location to see rides starting close to you.</small><button class="main">Turn on location</button>';
    box.querySelector('.main').onclick = () => load(box);
    try {
      if ((await navigator.permissions.query({ name: 'geolocation' })).state === 'granted') load(box);
    } catch {} // some browsers cannot tell; the button still works
  }

  const previous = go;
  go = async t => { await previous(t); show(); };
  show();
})();
