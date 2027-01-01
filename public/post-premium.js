(() => {
  const NAMES = { nosmoke: 'No smoking', onebag: 'Only 1 bag per person', nopets: 'No pets', nofood: 'No food in the vehicle', ac: 'AC on' };
  const make = (tag, html, cls) => { const e = document.createElement(tag); e.innerHTML = html || ''; if (cls) e.className = cls; return e; };
  const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  let passed = false;

  function chips(before, list, current, pick) {
    const row = make('div', '', 'pp-chips');
    list.forEach(([text, value]) => {
      const b = make('button', text); b.type = 'button'; b.dataset.v = value;
      b.onclick = () => pick(value);
      row.append(b);
    });
    const mark = () => row.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === current()));
    before.before(row); mark();
    return mark;
  }

  function dress() {
    const w = document.querySelector('#m .pp-wrap');
    if (!w || w.dataset.rich) return;
    const day = w.querySelector('input[type=date]'), seats = w.querySelector('select');
    if (!day || !seats) return;
    w.dataset.rich = 1;
    const [from, to] = w.querySelector('.pp-card').querySelectorAll('input');
    const clock = w.querySelector('input[type=time]'), price = w.querySelector('input[type=number]') || w.querySelectorAll('.pp-card input')[4];
    const view = make('div', '', 'pp-view');
    w.querySelector('.pp-card').before(view);
    const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const set = (el, v) => { el.value = v; el.dispatchEvent(new Event('change', { bubbles: true })); };
    const m1 = chips(day.closest('.pp-two'), [['Today', iso(0)], ['Tomorrow', iso(1)]], () => day.value, v => set(day, v));
    const m2 = chips(seats.closest('.pp-two'), [...seats.options].map(o => [safe(o.text), o.value]), () => seats.value, v => set(seats, v));
    seats.closest('label').style.display = 'none';
    const draw = () => {
      view.innerHTML = `<b>${safe(from.value || 'Pickup')} &rarr; ${safe(to.value || 'Drop')}</b><span>${safe([day.value.split('-').reverse().join('/') || 'Date', clock.value || 'Time', safe(seats.selectedOptions[0]?.text || ''), price?.value ? '\u20B9' + price.value + ' a seat' : 'Price'].join('  \u00B7  '))}</span>`;
      m1(); m2();
    };
    w.addEventListener('input', draw); w.addEventListener('change', draw);
    /* the map and place suggestions fill fields without an event */
    const timer = setInterval(() => { if (!w.isConnected) return clearInterval(timer); const key = from.value + '|' + to.value; if (key !== view.dataset.k) { view.dataset.k = key; draw(); } }, 500);
    draw();
  }

  async function ask(post) {
    let mine;
    try { mine = await api('/api/my-rules'); } catch (e) { return msg('Sorry', safe(e.message)); }
    const go2 = () => { passed = true; shut(); post.click(); passed = false; };
    const list = mine.rules.map(k => NAMES[k]).filter(Boolean).concat(mine.note ? [safe(mine.note)] : []);
    sheet(`<h2 style="margin-top:0">Your ride rules</h2><p>${list.length ? list.join('<br>') : 'You have no rules yet.'}</p>
      <button class="main" id="keep">Keep these and post</button><button class="main later" id="edit">Change rules</button>`);
    document.getElementById('keep').onclick = go2;
    document.getElementById('edit').onclick = () => {
      sheet(`<h2 style="margin-top:0">Change rules</h2>` +
        Object.entries(NAMES).map(([k, t]) => `<label style="display:flex;gap:10px;align-items:center;min-height:44px"><input type="checkbox" value="${k}" style="width:auto" ${mine.rules.includes(k) ? 'checked' : ''}>${t}</label>`).join('') +
        `<input id="note" maxlength="100" placeholder="Other rule (optional)" value="${safe(mine.note)}"><small id="err" role="alert"></small><button class="main" id="save">Save and post</button>`);
      document.getElementById('save').onclick = async () => {
        const rules = [...document.querySelectorAll('#sb input[type=checkbox]:checked')].map(x => x.value);
        try { await api('/api/my-rules', { rules, note: document.getElementById('note').value }); go2(); }
        catch (e) { document.getElementById('err').textContent = e.message; }
      };
    };
  }

  /* ask about rules first, but only when the form is filled in */
  document.addEventListener('click', e => {
    const post = e.target.closest('#m .pp-wrap .main');
    if (!post || passed) return;
    if ([...post.closest('.pp-wrap').querySelectorAll('input,select')].some(f => !String(f.value).trim())) return;
    e.preventDefault(); e.stopImmediatePropagation();
    ask(post);
  }, true);

  new MutationObserver(dress).observe(document.getElementById('m'), { childList: true, subtree: true });
  dress();
})();
