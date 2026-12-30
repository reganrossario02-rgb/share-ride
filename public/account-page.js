/* Organised Account page: profile card, role switch and grouped sections */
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
  .acard>div{flex:1}.acard b{display:block;font-size:20px}.acard small{display:block;color:var(--d)}
  .aseg{display:grid;grid-template-columns:1fr 1fr;gap:6px;padding:6px;border-radius:14px;background:var(--s);border:1px solid var(--l)}
  .aseg button{padding:12px;border-radius:10px;font-weight:700}.aseg button.on{background:var(--g);color:#fff}`;
  document.head.append(css);

  const role = () => { try { return localStorage.getItem('role') || 'ride'; } catch { return 'ride'; } };
  const setRole = v => { try { localStorage.setItem('role', v); } catch {} };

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
    const wrap = document.createElement('div');
    wrap.className = 'ap';
    rows[0].before(wrap);
    const h1 = m.querySelector('h1');
    if (h1) h1.textContent = 'Account';
    const add = html => { wrap.insertAdjacentHTML('beforeend', html); return wrap.lastElementChild; };
    const who = add('<div class="acard">Loading...</div>');
    const seg = add('<div class="aseg"><button data-r="ride">Get rides</button><button data-r="offer">Offer rides</button></div>');
    const title = add('<h3></h3>');
    const driving = add('<div class="ap"></div>');
    groups.drive.forEach(r => driving.append(r));
    const join = add(`<button class="row">${icon('car')}<div><b>Start offering rides</b><small>Add your vehicle and documents</small></div>&rsaquo;</button>`);
    const show = () => {
      const offer = role() === 'offer';
      seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.r === role()));
      title.textContent = offer ? 'Driving' : 'Want to drive?';
      driving.style.display = offer ? '' : 'none';
      join.style.display = offer ? 'none' : '';
    };
    seg.querySelectorAll('button').forEach(b => { b.onclick = () => { setRole(b.dataset.r); show(); }; });
    join.onclick = () => { setRole('offer'); show(); };
    [['safety', 'Safety'], ['more', 'More']].forEach(([g, name]) => {
      if (!groups[g].length) return;
      add(`<h3>${name}</h3>`);
      groups[g].forEach(r => wrap.append(r));
    });
    groups.out.forEach(r => wrap.append(r));
    show();
    card(who);
  }

  const previous = go;
  go = async t => { await previous(t); build(); };
  build();
})();