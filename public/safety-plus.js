/* Safety screen with all the free tools */
(() => {
  document.head.insertAdjacentHTML('beforeend', '<style>#sh>div{max-height:85vh;overflow:auto}.sf{border:1px solid var(--l);border-radius:12px;padding:10px;margin:8px 0}.sf a,.sf button{margin:4px 8px 0 0}</style>');
  const store = (k, v) => { try { if (v === undefined) return JSON.parse(localStorage.getItem(k)); localStorage.setItem(k, JSON.stringify(v)); } catch {} return null; };
  const where = () => new Promise(ok => navigator.geolocation ? navigator.geolocation.getCurrentPosition(p => ok(p.coords), () => ok(null), { timeout: 8000 }) : ok(null));
  const wa = (phone, text) => `https://wa.me/${phone ? '91' + phone : ''}?text=${encodeURIComponent(text)}`;

  // live location for a shared trip, sent while the app is open (12 hours at most)
  setInterval(async () => {
    const s = store('liveTrip');
    if (!s || s.until < Date.now() || !me) return;
    const p = await where();
    if (p) api('/api/safety/where', { code: s.token, lat: p.latitude, lon: p.longitude }).catch(() => {});
  }, 30000);

  // "Are you OK?"
  setInterval(() => {
    const at = store('okAt');
    if (!at || at > Date.now()) return;
    store('okAt', 0);
    sheet(`<h2>Are you OK?</h2><button class="main" onclick="shut()">Yes, I'm OK</button><button class="main" style="background:#c62828" onclick="safety()">No, I need help</button>`);
  }, 20000);

  window.safety = safety = async () => {
    let d;
    try { d = await api('/api/safety'); } catch (e) { return sheet(`<h2>Safety</h2><a class="main" href="tel:112">SOS: call 112</a><p>${esc(e.message)}</p><button class="main" onclick="shut()">Close</button>`); }
    sheet(`<h2 style="margin-top:0">Safety</h2>
      <a class="main" style="display:block;text-align:center;background:#c62828;text-decoration:none" href="tel:112">SOS: call 112</a>
      <button class="main" id="sfAlert">Alert my contacts</button><div id="sfLinks"></div>
      <h3>My trips</h3>${d.trips.map(t => `<div class="sf"><b>${esc(t.from_place)} to ${esc(t.to_place)}</b>
        <small style="display:block">${t.time} · ${esc(t.isRider ? t.driver : t.rider)} · ${esc([t.color, t.model, t.reg_number].filter(Boolean).join(' '))}</small>
        <small style="display:block">${t.started ? 'Ride started' : t.isRider ? 'Start code: <b>' + t.startCode + '</b>. Tell the driver at pickup.' : 'Ask the rider for the start code.'}</small>
        <button data-share="${t.id}">Share my trip</button>${!t.isRider && !t.started ? `<button data-start="${t.id}">Enter code</button>` : ''}<button data-report="${t.id}">Report or block</button></div>`).join('') || '<small>No accepted trips yet.</small>'}
      <div id="sfBox"></div>
      <h3>Emergency contacts (up to 3)</h3>${d.contacts.map(c => `<div class="sf">${esc(c.name)} <a href="tel:+91${c.phone}">Call</a><button data-del="${c.phone}">Remove</button></div>`).join('')}
      <input id="sfName" placeholder="Name" maxlength="40"><input id="sfPhone" inputmode="numeric" maxlength="10" placeholder="10-digit mobile number"><button class="main" id="sfSave">Save contact</button>
      <h3>Check on me</h3><select id="sfOk"><option value="0">Off</option><option value="1">After 1 hour</option><option value="3">After 3 hours</option><option value="6">After 6 hours</option></select>
      <small style="display:block">Works only while the app is open.</small>
      <small id="sfMsg" role="status"></small><button class="main" onclick="shut()">Close</button>`);

    const say = t => { const e = $('sfMsg'); if (e) { e.textContent = t; e.scrollIntoView({ block: 'nearest' }); } };
    const run = fn => async () => { try { await fn(); } catch (e) { say(e.message); } };
    const on = (sel, fn) => document.querySelectorAll(sel).forEach(b => { b.onclick = run(() => fn(b)); });

    $('sfSave').onclick = run(async () => { await api('/api/safety/contacts', { name: $('sfName').value, phone: $('sfPhone').value }); safety(); });
    on('[data-del]', async b => { await api('/api/safety/contacts', { remove: true, phone: b.dataset.del }); safety(); });
    $('sfOk').onchange = e => { const h = Number(e.target.value); store('okAt', h ? Date.now() + h * 3600000 : 0); say(h ? 'We will ask if you are OK.' : 'Turned off.'); };
    $('sfAlert').onclick = run(async () => {
      if (!d.contacts.length) return say('Save an emergency contact first.');
      say('Finding your location...');
      const p = await where();
      const text = 'I need help. Please call me.' + (p ? ` My location: https://maps.google.com/?q=${p.latitude},${p.longitude}` : '');
      $('sfLinks').innerHTML = d.contacts.map(c => `<div class="sf">${esc(c.name)} <a target="_blank" rel="noopener" href="${wa(c.phone, text)}">WhatsApp</a><a href="sms:+91${c.phone}?body=${encodeURIComponent(text)}">SMS</a></div>`).join('');
      say('Tap WhatsApp or SMS, then Send.');
    });
    on('[data-share]', async b => {
      const t = d.trips.find(x => x.id == b.dataset.share);
      const { token } = await api('/api/safety/share', { booking: t.id });
      store('liveTrip', { token, until: Date.now() + 43200000 });
      const p = await where();
      if (p) await api('/api/safety/where', { code: token, lat: p.latitude, lon: p.longitude });
      const text = `My Share Ride trip: ${t.from_place} to ${t.to_place}. Follow it here: ${location.origin}/trip.html?t=${token}`;
      $('sfBox').innerHTML = `<div class="sf"><a target="_blank" rel="noopener" href="${wa('', text)}">Send on WhatsApp</a></div>`;
    });
    on('[data-start]', b => {
      $('sfBox').innerHTML = '<input id="sfCode" inputmode="numeric" maxlength="4" placeholder="4-digit start code"><button class="main" id="sfGo">Start ride</button>';
      $('sfGo').onclick = run(async () => { await api('/api/safety/start', { booking: Number(b.dataset.start), code: $('sfCode').value }); safety(); });
    });
    on('[data-report]', b => {
      $('sfBox').innerHTML = `<select id="sfWhy"><option>Unsafe driving</option><option>Rude behaviour</option><option>Asked for contact details</option><option>Other</option></select>
        <input id="sfDetail" maxlength="400" placeholder="What happened?"><label><input type="checkbox" id="sfBlock" style="width:auto"> Block this person</label><button class="main" id="sfSend">Send report</button>`;
      $('sfSend').onclick = run(async () => { await api('/api/safety/report', { booking: Number(b.dataset.report), reason: $('sfWhy').value, detail: $('sfDetail').value, block: $('sfBlock').checked }); $('sfBox').innerHTML = ''; say('Report sent.'); });
    });
  };
})();
