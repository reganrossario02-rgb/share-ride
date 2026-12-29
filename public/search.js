// Working Home search, plus the Home cards and chips
let lastSearch = { from: '', to: '', date: '' };
const isoDay = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

where = (pre) => {
  const p = Object.assign({ from: '', to: '', date: '' }, pre || lastSearch);
  sheet(`<h1>Plan your ride</h1>
    <input id="f" placeholder="From, e.g. Chennai (optional)" value="${esc(p.from)}">
    <input id="t" placeholder="To, e.g. Coimbatore (optional)" value="${esc(p.to)}">
    <input id="dt" type="date" min="${isoDay(new Date())}" aria-label="Date" value="${esc(p.date)}">
    <button class="main" onclick="runSearch()">Search rides</button>`);
};

function runSearch() {
  const f = $('f').value.trim(), t = $('t').value.trim(), d = $('dt').value;
  lastSearch = { from: f, to: t, date: d };
  doList({ from: f, to: t, date: d, dateTo: d });
}

list = (d) => {
  lastSearch = { from: '', to: String(d || ''), date: '' };
  return doList({ from: '', to: String(d || '') });
};

async function doList(o) {
  sheet(`<div class="road">${v(k)}</div><h2>Finding rides...</h2>`);
  try {
    const qs = new URLSearchParams({ type: k, from: o.from || '', to: o.to || '', date: o.date || '', dateTo: o.dateTo || o.date || '' });
    const rides = await api('/api/rides?' + qs);
    data[k] = rides.map((r) => [esc(r.name), '', r.time, r.price, r.seats + ' seat(s)', r.id, r.from_place, r.to_place]);
    shut();
    const title = o.title || ((o.from ? esc(o.from) : 'Any place') + ' to ' + (o.to ? esc(o.to) : 'anywhere'));
    $('m').innerHTML = `<button class="pill" onclick="go('home')">&lsaquo; Back</button> <button class="pill" onclick="where()">Change search</button>
      <h1 style="margin-top:14px">${title}</h1><small>${rides.length} ride(s) found</small>` +
      (data[k].map((r, i) => `<button class="ride" onclick="pick(${i})">${v(k)}<div><b>${r[2]}</b><small>${esc(r[6])} to ${r[7]}</small><small>${r[0]} | ${r[4]}</small></div><span class="price">&#8377;${r[3]}</span></button>`).join('')
        || '<small>No rides found. Try a different place or date.</small>');
  } catch (e) { msg('Sorry', esc(e.message)); }
}

// the ride sheet shows the real route of the ride you tapped
const sPick = pick;
pick = (i) => {
  const r = data[k][i];
  if (r) { from = r[6]; to = esc(r[7]); }
  return sPick(i);
};

function quick(o) {
  k = o.kind || k;
  lastSearch = { from: '', to: '', date: '' };
  doList({ from: '', to: '', date: o.date || '', dateTo: o.dateTo || '', title: o.title });
}

function hookHome() {
  const m = $('m'), big = m.querySelectorAll('button.big'), chips = m.querySelectorAll('.chips .chip');
  const now = new Date();
  let yr = now.getFullYear();
  if (now > new Date(yr, 0, 18, 23, 59)) yr += 1;
  const set = (el, f) => { if (el) el.onclick = f; };
  set(big[0], () => quick({ kind: 'car', title: 'Outstation rides' }));
  set(big[1], () => quick({ kind: 'bike', title: 'College rides (bike pool)' }));
  set(big[2], () => quick({ kind: 'car', title: 'Pongal home trips', date: yr + '-01-10', dateTo: yr + '-01-18' }));
  set(chips[0], () => quick({ kind: k, title: 'Rides today', date: isoDay(new Date()), dateTo: isoDay(new Date()) }));
  set(chips[1], () => quick({ kind: 'car', title: 'Long trips' }));
  set(chips[2], () => quick({ kind: 'bike', title: 'Bike pool preview' }));
  set(chips[3], () => where());
}

const sGo = go;
go = async (t) => { await sGo(t); if (tab === 'home') hookHome(); };
if (tab === 'home') hookHome();