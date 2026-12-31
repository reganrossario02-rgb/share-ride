// Ride rules: driver sets them, rider agrees before requesting
const RULES = { nosmoke: 'No smoking', onebag: 'Only 1 bag per person', nopets: 'No pets', nofood: 'No food in the vehicle', ac: 'AC on' };

const rGo = go;
go = async (t) => {
  await rGo(t);
  if (tab === 'me') $('m').querySelector('h1').insertAdjacentHTML('afterend',
    '<button class="row" onclick="editRules()"><div><b>My ride rules</b><small>Riders must agree to these</small></div>&rsaquo;</button>');
};

async function editRules() {
  try {
    const p = await api('/api/my-rules');
    sheet(`<h2 style="margin-top:0">My ride rules</h2>` +
      Object.entries(RULES).map(([key, text]) => `<label style="display:block;margin:10px 0"><input type="checkbox" class="rl" value="${key}" style="width:auto" ${p.rules.includes(key) ? 'checked' : ''}> ${text}</label>`).join('') +
      `<input id="rn" placeholder="Other rule (optional)" maxlength="100" value="${esc(p.note)}"><small id="re" role="alert"></small>
      <button class="main" onclick="saveRules()">Save</button><button class="main" onclick="shut()">Close</button>`);
  } catch (e) { msg('Sorry', esc(e.message)); }
}

async function saveRules() {
  try {
    const rules = [...document.querySelectorAll('.rl:checked')].map((x) => x.value);
    await api('/api/my-rules', { rules, note: $('rn').value });
    msg('Saved', 'Your rules are saved.');
  } catch (e) { $('re').textContent = e.message; }
}

const rPick = pick;
pick = async (i) => {
  await rPick(i);
  if (!me) return;
  const ride = data[k][i], btn = $('sb').querySelector('.main');
  if (!ride || !btn) return;
  btn.disabled = true;
  window.rulesAgreed = false;
  const r = await api(`/api/rides/${ride[5]}/rules`).catch(() => null);
  if (!btn.isConnected) return;
  if (!r) return btn.insertAdjacentHTML('beforebegin', '<small>Could not load the ride rules. Close and try again.</small>');
  const items = r.rules.map((x) => RULES[x]).filter(Boolean).concat(r.note ? [esc(r.note)] : []);
  if (!items.length) { btn.disabled = false; return; }
  btn.insertAdjacentHTML('beforebegin', `<div class="row"><div><b>Ride rules</b>${items.map((x) => `<small style="display:block">${x}</small>`).join('')}</div></div>
    <label style="display:block;margin:10px 0"><input type="checkbox" class="agree" style="width:auto"> I agree to these rules</label>`);
  btn.style.opacity = '.5';
  $('sb').querySelector('.agree').onchange = (e) => {
    btn.disabled = !e.target.checked;
    window.rulesAgreed = e.target.checked;
    btn.style.opacity = e.target.checked ? '' : '.5';
  };
};
