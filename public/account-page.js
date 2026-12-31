/* Organised Account page: one page with profile card and grouped sections */
(() => {
  const P = {
    car: 'M4 16v-4l2-5h12l2 5v4H4zM7 16v3M17 16v3M4 12h16',
    doc: 'M6 3h9l4 4v14H6zM9 12h7M9 16h7',
    rules: 'M5 6l2 2 3-3M13 7h7M5 14l2 2 3-3M13 15h7',
    safe: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z',
    invite: 'M9 11a4 4 0 100-8 4 4 0 000 8zM2 21c0-4 3-7 7-7s7 3 7 7M19 8v6M16 11h6',
    out: 'M10 4H5v16h5M15 8l4 4-4 4M19 12H9',
    more: 'M5 12h.01M12 12h.01M19 12h.01'
  };
  const icon = k => `<i class="ai"><svg viewBox="0 0 24 24"><path d="${P[k]}"/></svg></i>`;
  const css = document.createElement('style');
  css.textContent = `.ap{display:grid;gap:8px;max-width:760px}.ap h3{margin:16px 0 2px;font-size:13px;color:var(--d);text-transform:uppercase;letter-spacing:.6px}
  .ap .row{display:flex;align-items:center;gap:14px;width:100%;margin:0;text-align:left}.ap .row>div{flex:1}
  .ai{width:40px;height:40px;border-radius:12px;background:var(--gs);color:var(--ga);display:grid;place-items:center;flex:none}
  .ai svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  .acard{display:flex;align-items:center;gap:14px;padding:18px;border-radius:18px;background:var(--s);border:1px solid var(--l)}
  .acard .av{width:56px;height:56px;border-radius:50%;background:var(--g);color:#fff;display:grid;place-items:center;font-size:22px;font-weight:800}
  .acard>div{flex:1}.acard b{display:block;font-size:20px}.acard small{display:block;color:var(--d)}`;
  css.textContent += `
  .dh{display:flex;align-items:center;gap:16px;padding:22px;border-radius:22px;color:#fff;background:linear-gradient(135deg,#14452f,#4a6b45)}
  .dh>div{flex:1;min-width:0}.dh h2{margin:0 0 4px;font-size:22px;color:#fff}.dh p{margin:0;color:#e4efe8;font-size:14px}
  .dh hr{border:0;border-top:1px solid rgba(255,255,255,.25);margin:14px 0 10px}.dh small{color:#e4efe8;font-size:13px}
  .dh .ring{position:relative;width:92px;height:92px;flex:none}.dh svg{width:92px;height:92px;transform:rotate(-90deg)}
  .dh .ring b{position:absolute;inset:0;display:grid;place-items:center;font-size:20px;color:#fff}
  .dc{background:var(--s);border:1px solid var(--l);border-radius:18px;padding:4px 14px}
  .dr{display:flex;align-items:center;gap:12px;padding:12px 0}.dr+.dr{border-top:1px solid var(--l)}
  .dr>div{flex:1;min-width:0}.dr b{display:block}.dr small{display:block;color:var(--d)}
  .dr small.ok{color:#1a7f4b;font-weight:600}.dr small.bad{color:#b42318;font-weight:600}
  .dbtn{flex:none;min-height:44px;padding:0 18px;border-radius:99px;border:1px solid var(--g);background:var(--g);color:#fff;font-weight:700}
  .dbtn.alt{background:transparent;color:var(--g)}.dtick{flex:none;width:44px;height:44px;border-radius:50%;display:grid;place-items:center;background:#e1f1e8;color:#1a7f4b;font-weight:800}`;
  document.head.append(css);

  const role = () => { try { return localStorage.getItem('role') || 'ride'; } catch { return 'ride'; } };
  const setRole = v => { try { localStorage.setItem('role', v); } catch {} };

  const KINDS = [['licence', 'Driving licence', 'doc'], ['rc', 'Vehicle RC', 'car'], ['insurance', 'Insurance', 'safe']];
  const WORD = { missing: 'Not submitted', pending: 'Under review', verified: 'Verified', rejected: 'Rejected. Please upload again' };

  // One documents area: summary card and the list, shown once
  async function docs(box) {
    let list = [];
    try { list = await api('/api/documents'); } catch (e) {}
    if (!box.isConnected) return;
    const st = k => { const d = list.find(x => x.kind === k); return !d ? 'missing' : d.status === 'verified' || d.status === 'rejected' ? d.status : 'pending'; };
    const rows = KINDS.map(([k, name, ic]) => ({ k, name, ic, s: st(k) }));
    const sent = rows.filter(r => r.s !== 'missing' && r.s !== 'rejected').length;
    const ok = rows.filter(r => r.s === 'verified').length, wait = rows.filter(r => r.s === 'pending').length;
    const again = rows.filter(r => r.s === 'rejected').length;
    const pct = Math.round(sent / rows.length * 100), C = 2 * Math.PI * 38;
    box.innerHTML = `<div class="dh"><div><h2>Driver documents</h2><p>${sent} of 3 submitted</p><hr>
      <small>${ok} verified · ${wait} under review${again ? ` · ${again} to upload again` : ''}</small></div>
      <div class="ring"><svg viewBox="0 0 92 92"><circle cx="46" cy="46" r="38" fill="none" stroke="rgba(255,255,255,.25)" stroke-width="8"/>
      <circle cx="46" cy="46" r="38" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct / 100)}"/></svg><b>${pct}%</b></div></div>
      <h3>Driving documents</h3>
      <div class="dc">${rows.map(r => `<div class="dr">${icon(r.ic)}<div><b>${r.name}</b><small class="${r.s === 'verified' ? 'ok' : r.s === 'rejected' ? 'bad' : ''}">${WORD[r.s]}</small></div>` +
        (r.s === 'verified' ? '<span class="dtick" aria-label="Verified">&#10003;</span>'
          : `<button class="dbtn${r.s === 'pending' ? ' alt' : ''}" data-k="${r.k}" aria-label="${r.s === 'pending' ? 'Replace' : 'Upload'} ${r.name}">${r.s === 'pending' ? 'Replace' : r.s === 'rejected' ? 'Upload again' : 'Upload'}</button>`) + '</div>').join('')}</div>`;
    box.querySelectorAll('.dbtn').forEach(b => { b.onclick = () => pickDoc(b.dataset.k); });
  }

  async function card(box) {
    const u = await api('/api/me').catch(() => null);
    const d = await api('/api/my-details').catch(() => null);
    if (!u || !box.isConnected) return;
    const name = (d && d.name) || u.name || 'You';
    const info = d && d.age ? `${d.age} years, ${d.gender}` : '';
    box.innerHTML = `<span class="av">${esc(name.charAt(0).toUpperCase())}</span><div><b>${esc(name)}</b>
      ${info ? `<small>${esc(info)}</small>` : ''}<small>Identity not verified</small></div>`;
  }

  function build() {
    const m = $('m');
    if (tab !== 'me' || !m || m.querySelector('.ap')) return;
    const rows = [...m.querySelectorAll('button.row, a.row')];
    if (!rows.some(r => (r.getAttribute('onclick') || '').includes('docs['))) return;
    const groups = { drive: [], safety: [], more: [], out: [] };
    rows.forEach(r => {
      const a = r.getAttribute('onclick') || '', t = r.textContent;
      let g = 'more', i = 'more';
      if (a.includes('editProfile')) { g = 'drive'; i = 'car'; }
      else if (a.includes('editRules')) { g = 'drive'; i = 'rules'; }
      else if (a.includes('docs[')) { g = 'drive'; i = 'doc'; }
      else if (/safety/i.test(t)) { g = 'safety'; i = 'safe'; }
      else if (/invite/i.test(t)) i = 'invite';
      else if (/log ?out/i.test(t + a)) { g = 'out'; i = 'out'; }
      r.querySelectorAll(':scope > svg, :scope > i').forEach(x => x.remove());
      r.insertAdjacentHTML('afterbegin', icon(i));
      groups[g].push(r);
    });
    const isDoc = r => (r.getAttribute('onclick') || '').includes('docs[');
    groups.drive.filter(isDoc).forEach(r => r.remove());
    groups.drive = groups.drive.filter(r => !isDoc(r)).sort((a, b) => (/editProfile/.test(b.getAttribute('onclick')) ? 1 : 0) - (/editProfile/.test(a.getAttribute('onclick')) ? 1 : 0));
    const wrap = document.createElement('div');
    wrap.className = 'ap';
    rows[0].before(wrap);
    const h1 = m.querySelector('h1');
    if (h1) h1.textContent = 'Account';
    const add = html => { wrap.insertAdjacentHTML('beforeend', html); return wrap.lastElementChild; };
    const who = add('<div class="acard">Loading...</div>');
    const title = add('<h3></h3>');
    const driving = add('<div class="ap"></div>');
    const dz = document.createElement('div');
    dz.className = 'ap';
    driving.append(dz);
    docs(dz);
    groups.drive.forEach(r => driving.append(r));
    const join = add(`<button class="row">${icon('car')}<div><b>Start posting rides</b><small>Add your vehicle and documents</small></div>&rsaquo;</button>`);
    let hasCar = false;
    const show = () => {
      const driver = hasCar || role() === 'offer';
      title.textContent = driver ? '' : 'Want to drive?';
      title.style.display = driver ? 'none' : '';
      driving.style.display = driver ? '' : 'none';
      join.style.display = driver ? 'none' : '';
    };
    join.onclick = () => { setRole('offer'); show(); };
    [['safety', 'Safety'], ['more', 'More']].forEach(([g, name]) => {
      if (!groups[g].length) return;
      add(`<h3>${name}</h3>`);
      groups[g].forEach(r => wrap.append(r));
    });
    groups.out.forEach(r => wrap.append(r));
    show();
    api('/api/profile').then(p => { hasCar = !!(p.vehicles && p.vehicles.length); show(); }).catch(() => {});
    card(who);
  }

  const previous = go;
  go = async t => { await previous(t); build(); };
  build();
})();