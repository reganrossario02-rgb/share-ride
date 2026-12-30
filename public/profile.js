const pGo = go;
go = async (t) => {
  await pGo(t);
  if (tab === 'me') $('m').querySelector('h1').insertAdjacentHTML('afterend',
    '<button class="row" onclick="editProfile()"><div><b>My profile and vehicle</b><small>Needed before posting a ride</small></div>›</button>');
};
async function editProfile() {
  try {
    const p = await api('/api/profile');
    sheet(`<h2 style="margin-top:0">Profile and vehicle</h2><input id="ab" placeholder="About you" maxlength="100">
      <select id="vt"><option value="car">Car</option><option value="bike">Bike</option></select>
      <input id="vm" placeholder="Model, e.g. Maruti Swift"><input id="vc" placeholder="Colour">
      <input id="vr" placeholder="Vehicle number" maxlength="15"><small id="ve" role="alert"></small>
      <button class="main" onclick="saveProfile()">Save</button><button class="main" onclick="shut()">Close</button>`);
    const fill = () => {
      const x = p.vehicles.find((v) => v.type === $('vt').value) || {};
      $('vm').value = x.model || ''; $('vc').value = x.color || ''; $('vr').value = x.reg_number || '';
    };
    $('ab').value = p.about; $('vt').onchange = fill; fill();
  } catch (e) { msg('Sorry', esc(e.message)); }
}
async function saveProfile() {
  try {
    await api('/api/profile', { about: $('ab').value, type: $('vt').value, model: $('vm').value, color: $('vc').value, reg: $('vr').value });
    msg('Saved', 'Your details are saved.');
  } catch (e) { $('ve').textContent = e.message; }
}
const pPick = pick;
pick = async (i) => {
  pPick(i);
  if (!me) return;
  const d = await api(`/api/rides/${data[k][i][5]}/driver`).catch(() => ({}));
  $('sb').querySelector('.main')?.insertAdjacentHTML('beforebegin',
    `<div class="row"><div><b>${esc(d.color || '')} ${esc(d.model || 'Vehicle not added')}</b><small>${esc(d.about || '')}</small><small>Documents not verified</small></div></div>`);
};
const pTrip = trip;
trip = async (i) => {
  pTrip(i);
  if (trips[i].status !== 'accepted') return;
  const v = await api(`/api/bookings/${trips[i].id}/vehicle`).catch(() => null);
  if (v) $('sb').querySelector('.main')?.insertAdjacentHTML('beforebegin',
    `<div class="row"><div><b>${esc(v.reg_number)}</b><small>${esc(v.color)} ${esc(v.model)}</small></div></div>`);
};

// Call button after a booking is accepted
const cTrip = trip;
trip = async (i) => {
  await cTrip(i);
  if (trips[i].status !== 'accepted') return;
  const c = await api(`/api/bookings/${trips[i].id}/contact`).catch(() => null);
  if (!c) return;
  $('sb').querySelector('.main')?.insertAdjacentHTML('beforebegin', c.phone
    ? `<a class="row" href="tel:${esc(c.phone)}"><div><b>Call ${esc(c.name)}</b><small>${esc(c.phone)}</small></div></a>`
    : `<div class="row"><div><b>${esc(c.name)}</b><small>Contact stays private. Chat inside the app.</small></div></div>`);
};
