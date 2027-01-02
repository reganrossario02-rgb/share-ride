// Connects the premium screens to your login and database
const esc = s => String(s).replace(/[&<>"'`]/g, c => '&#' + c.charCodeAt(0) + ';');
const send = async (url, body) => {
  const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const j = await r.json();
  if (!r.ok) throw new Error(j.error);
  return j;
};
// speed-cache: reuse account data for a minute; any save clears it
const FAST = /^\/api\/(me|my-details|profile|my-rules|documents|config)$/, memo = new Map();
const api = async (url, body) => {
  if (body) { memo.clear(); try { return await send(url, body); } finally { memo.clear(); } }
  // activity: show the last list at once, then redraw only if the server's copy changed
  if (url === '/api/bookings' || url === '/api/myrides') {
    const old = memo.get(url);
    const fresh = send(url).then(d => {
      const now = JSON.stringify(d), changed = old && old.text !== now;
      if (!old || memo.get(url) === old) memo.set(url, { text: now });
      if (changed && tab === 'trips' && !$('sh').classList.contains('on')) setTimeout(() => go('trips'));
      return d;
    });
    if (!old) return fresh;
    fresh.catch(() => {});
    return JSON.parse(old.text);
  }
  if (!FAST.test(url)) return send(url);
  let hit = memo.get(url);
  if (!hit || Date.now() - hit.at > 60000) {
    const p = send(url);
    memo.set(url, hit = { at: Date.now(), p });
    p.catch(() => memo.delete(url));
  }
  return structuredClone(await hit.p);
};
setTimeout(() => api('/api/me').then(u => u && ['/api/my-details', '/api/documents', '/api/bookings', '/api/myrides'].forEach(x => api(x).catch(() => {}))).catch(() => {}), 300);
let me = null, from = 'Chennai';

login = (signup = false) => {
  full(`<div class="road">${v('car')}</div><h1 style="font-size:32px;margin-top:18px">Share the road.<br>Split the cost.</h1>
  ${signup ? '<input id="nm" placeholder="Name">' : ''}<input id="ph" inputmode="numeric" maxlength="10" placeholder="10-digit phone">
  <input id="pw" type="password" placeholder="Password (8+ characters)">
  ${signup ? '<label><input type="checkbox" id="a" style="width:auto"> I am 18 or older</label>' : ''}
  <button class="main" onclick="auth(${signup})">${signup ? 'Create account' : 'Log in'}</button>
  <button class="main" style="background:none;color:#fff" onclick="login(${!signup})">${signup ? 'I already have an account' : 'Create a new account'}</button>`);
};
async function auth(signup) {
  if (signup && !$('a').checked) return $('er').textContent = 'Confirm that you are 18 or older.';
  try {
    me = await api('/api/' + (signup ? 'signup' : 'login'), { name: signup ? $('nm').value : '', phone: $('ph').value, password: $('pw').value });
    enter();
  } catch (e) { $('er').textContent = e.message; }
}
api('/api/me').then(u => { if (u) { me = u; login = () => {}; logged = true; shut(); } });


list = async d => {
  from = $('f')?.value || 'Chennai';
  const dest = d || 'Coimbatore';
  to = esc(dest);
  try {
    const rides = await api('/api/rides?' + new URLSearchParams({ type: k, from, to: dest }));
    window.partPick = Object.fromEntries(rides.map(r => [r.id, [r.on, r.off]]));
    data[k] = rides.map(r => [esc(r.name), '', r.time, r.price, r.seats + ' seat(s)', r.id]);
    shut();
    $('m').innerHTML = `<button class="pill" onclick="go('home')">‹ Back</button><h1 style="margin-top:14px">${esc(from)} to ${to}</h1>` +
      (data[k].map((r, i) => `<button class="ride" onclick="pick(${i})">${v(k)}<div><b>${r[2]}</b><small>${r[0]}</small><small>${r[4]}</small></div><span class="price">₹${r[3]}</span></button>`).join('') || '<small>No rides found.</small>');
  } catch (e) { msg('Sorry', esc(e.message)); }
};
pick = i => {
  const r = data[k][i];
  sheet(`<h2 style="margin-top:0">${r[0]}</h2>${map()}<div class="row"><div><b>${esc(from)} to ${to}</b><small>${r[2]}, ${r[4]}</small></div><b>₹${r[3]}</b></div>` + btn('Request seat', `book(${r[5]})`));
};
book = async id => {
  try { await api('/api/bookings', { rideId: id, agreed: !!window.rulesAgreed }); msg('Request sent', 'Check Activity for approval.'); }
  catch (e) { msg('Not booked', esc(e.message)); }
};

getMine = async () => (await api('/api/myrides')).map(r => ({ ...r, from: esc(r.from), to: esc(r.to) }));
savePrice = (id, price) => api(`/api/rides/${id}/price`, { price });

const act = async (id, a) => {
  try { await api(`/api/bookings/${id}/${a}`, {}); go('trips'); }
  catch (e) { msg('Sorry', esc(e.message)); }
};
trip = i => {
  const x = trips[i];
  sheet(`<h2 style="margin-top:0">${esc(x.from_place)} to ${esc(x.to_place)}</h2><small>${x.time} | ₹${x.price} | ${x.status}</small>` + (x.demands ? `<small style="display:block">Rider needs: ${esc(x.demands)}</small>` : '') +
    (x.mine && x.status === 'waiting' ? btn('Accept request', `act(${x.id},'accept')`) : '') +
    (x.status !== 'cancelled' ? btn(x.mine && x.status === 'waiting' ? 'Reject request' : 'Cancel booking', `act(${x.id},'cancel')`) : '') + btn('Close', 'shut()'));
};

const baseGo = go;
go = async t => {
  baseGo(t);
  if (tab === 'post') $('m').querySelector('.main').onclick = async () => {
    const [f, dest, time, seats, price] = [...$('m').querySelectorAll('input:not(.pp-split),select')].map(e => e.value);
    try {
      await api('/api/rides', { type: k, from: f, to: dest, time, seats: parseInt(seats), price });
      msg('Ride posted', 'Riders can now find it.');
    } catch (e) { msg('Not posted', esc(e.message)); }
  };
  if (tab === 'trips') {
    const all = await api('/api/bookings').catch(() => []);
    if (tab !== 'trips') return;
    trips = all;
    baseGo();
    $('m').querySelectorAll('.row').forEach((el, i) => {
      const x = trips[i];
      if (x && !el.closest('#mine')) el.querySelector('div').innerHTML =
        `<b>${esc(x.from_place)} to ${esc(x.to_place)}</b><small>${x.mine ? 'Request from ' + esc(x.passenger) : 'Driver: ' + esc(x.driver)}, ${x.status}</small>`;
    });
  }
  if (tab === 'me') {
    $('m').querySelector('.promo')?.remove();
    $('m').querySelector('h1').textContent = me ? me.name : 'Account';
    const out = [...$('m').querySelectorAll('.row')].find(e => e.getAttribute('onclick').includes('logged=false'));
    if (out) out.onclick = async () => { await api('/api/logout', {}); location.reload(); };
  }
};
bell = () => msg('Notifications', 'Nothing new yet.');
