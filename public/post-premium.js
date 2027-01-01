(() => {
  const NAMES = { nosmoke: 'No smoking', onebag: 'Only 1 bag per person', nopets: 'No pets', nofood: 'No food in the vehicle', ac: 'AC on' };
  const make = (tag, html, cls) => { const e = document.createElement(tag); e.innerHTML = html || ''; if (cls) e.className = cls; return e; };
  const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  let passed = false;

  function row(html, cls) { return make('div', html, 'pp-row' + (cls ? ' ' + cls : '')); }
  function button(text, click) { const b = make('button', text); b.type = 'button'; b.onclick = click; return b; }

  function dress() {
    const w = document.querySelector('#m .pp-wrap');
    if (!w || w.dataset.rich) return;
    const day = w.querySelector('input[type=date]'), seats = w.querySelector('select');
    if (!day || !seats) return;
    w.dataset.rich = 1;
    const [from, to] = w.querySelector('.pp-card').querySelectorAll('input');
    const fill = (input, value) => { input.value = value; input.dispatchEvent(new Event('input', { bubbles: true })); };

    /* place options appear only after tapping a box */
    const menus = [from, to].map(input => {
      const menu = row('');
      const open = start => pickOnMap({ pts: [null, null], active: input === from ? 0 : 1, start, onBack: () => shut(),
        onPick: p => { fill(input, [...new Set([p.title, p.city])].filter(x => x && x !== 'Current location').join(', ')); shut(); } });
      menu.append(button('Current location', () => open('locate')), button('Choose from map', () => open('search')));
      menu.hidden = true;
      input.closest('label').after(menu);
      input.addEventListener('focus', () => menus.forEach(x => { x.hidden = x !== menu; }));
      return menu;
    });
    const swap = row('');
    swap.append(button('&#8645; Swap pickup and drop', () => { const a = from.value; fill(from, to.value); fill(to, a); }));
    w.querySelector('.pp-card').append(swap);

    const iso = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
    const days = row('');
    const markDay = () => [...days.children].forEach((b, i) => b.setAttribute('aria-pressed', day.value === iso(i)));
    ['Today', 'Tomorrow'].forEach((t, i) => days.append(button(t, () => { day.value = iso(i); markDay(); })));
    day.closest('.pp-two').before(days);
    day.addEventListener('change', markDay);

    /* cars offer up to 9 seats, bikes 1 */
    const most = typeof k !== 'undefined' && k === 'bike' ? 1 : 9;
    seats.innerHTML = Array.from({ length: most }, (_, i) => `<option value="${i + 1} seat${i ? 's' : ''}">${i + 1} seat${i ? 's' : ''}</option>`).join('');
    const nums = row('', 'pp-seats');
    const choose = n => { seats.selectedIndex = n; [...nums.children].forEach((b, i) => b.setAttribute('aria-pressed', i === n)); seats.dispatchEvent(new Event('change', { bubbles: true })); };
    for (let n = 0; n < most; n++) nums.append(button(String(n + 1), () => choose(n)));
    seats.closest('label').after(nums);
    seats.style.display = 'none';
    choose(0);
    markDay();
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

/* pickup-style */
(() => {
  const tidy = () => {
    const route = document.querySelector('#m .pp-wrap[data-rich] .pp-card');
    if (!route || route.classList.contains('pp-route')) return;
    route.classList.add('pp-route');
    const rows = [...route.querySelectorAll('.pp-row')], swap = rows.pop();
    rows.forEach(menu => {
      menu.classList.add('pp-drop');
      const hold = document.createElement('div');
      hold.className = 'pp-hold';
      menu.before(hold);
      hold.append(menu);
      [...menu.children].forEach((b, i) => b.insertAdjacentHTML('afterbegin', i ? '&#128506;&#65038; ' : '&#9678; '));
    });
    swap.className = 'pp-swap';
    swap.firstChild.innerHTML = '&#8645;';
    swap.firstChild.setAttribute('aria-label', 'Swap pickup and drop');
    route.querySelectorAll('label')[1].before(swap);
    document.addEventListener('pointerdown', e => { if (!route.contains(e.target)) rows.forEach(r => { r.hidden = true; }); });
  };
  new MutationObserver(tidy).observe(document.getElementById('m'), { childList: true, subtree: true });
  tidy();
})();
/* seat-stepper */
(() => {
  const tidy = () => {
    const nums = document.querySelector('#m .pp-seats');
    if (!nums || nums.dataset.step) return;
    nums.dataset.step = 1;
    const all = [...nums.children], box = document.createElement('div');
    box.className = 'pp-step';
    box.innerHTML = '<span>Seats</span><button type="button" aria-label="Fewer seats">&minus;</button><b aria-live="polite"></b><button type="button" aria-label="More seats">+</button>';
    const [less, more] = box.querySelectorAll('button');
    const at = () => Math.max(0, all.findIndex(b => b.getAttribute('aria-pressed') === 'true'));
    const show = () => { box.querySelector('b').textContent = at() + 1; less.disabled = at() === 0; more.disabled = at() === all.length - 1; };
    less.onclick = () => { all[at() - 1].click(); show(); };
    more.onclick = () => { all[at() + 1].click(); show(); };
    nums.previousElementSibling.style.display = 'none';
    nums.style.display = 'none';
    nums.after(box);
    show();
  };
  new MutationObserver(tidy).observe(document.getElementById('m'), { childList: true, subtree: true });
  tidy();
})();
/* type-date-time */
(() => {
  const two = n => String(n).padStart(2, '0');
  const readDate = text => {
    const p = text.trim().match(/^(\d{1,2})[\/\-. ](\d{1,2})(?:[\/\-. ](\d{4}))?$/);
    if (!p) return '';
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let d = new Date(+(p[3] || now.getFullYear()), p[2] - 1, +p[1]);
    if (!p[3] && d < today) d.setFullYear(d.getFullYear() + 1);
    if (d.getMonth() !== p[2] - 1 || d < today) return '';
    return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate());
  };
  const readTime = text => {
    const p = text.trim().toLowerCase().replace(/\./g, '').match(/^(\d{1,2})(?:[: ]?(\d{2}))?\s*(am|pm)?$/);
    if (!p) return '';
    let h = +p[1];
    const m = +(p[2] || 0);
    if (m > 59 || (p[3] ? h < 1 || h > 12 : h > 23)) return '';
    if (p[3]) h = h % 12 + (p[3] === 'pm' ? 12 : 0);
    return two(h) + ':' + two(m);
  };
  const showDate = v => v.split('-').reverse().join('/');
  const showTime = v => { if (!v) return ''; const [h, m] = v.split(':'); return (h % 12 || 12) + ':' + m + (h < 12 ? ' AM' : ' PM'); };

  function typed(native, hint, read, show) {
    const box = document.createElement('div'), text = document.createElement('input'), icon = document.createElement('span'), err = document.createElement('small');
    box.className = 'pp-type';
    icon.className = 'pp-pick';
    text.className = 'pp-split'; text.type = 'text'; text.placeholder = hint; text.autocomplete = 'off';
    text.setAttribute('aria-label', hint);
    icon.innerHTML = native.type === 'date' ? '&#128197;&#65038;' : '&#128339;&#65038;';
    err.setAttribute('role', 'alert');
    native.before(box);
    icon.append(native);
    box.append(text, icon, err);
    const sync = () => { if (native.value) { text.value = show(native.value); err.textContent = ''; } };
    const apply = () => { native.value = read(text.value); err.textContent = !text.value || native.value ? '' : 'Please type it like ' + hint; };
    text.addEventListener('input', apply);
    text.addEventListener('blur', sync);
    native.addEventListener('change', sync);
    native.addEventListener('click', () => { try { native.showPicker(); } catch {} });
    return sync;
  }

  const tidy = () => {
    const w = document.querySelector('#m .pp-wrap[data-rich]');
    if (!w || w.dataset.typed) return;
    w.dataset.typed = 1;
    const day = w.querySelector('input[type=date]'), clock = w.querySelector('input[type=time]');
    const syncDay = typed(day, 'DD/MM/YYYY', readDate, showDate);
    typed(clock, '6:30 PM', readTime, showTime);
    day.closest('.pp-card').addEventListener('click', e => { if (e.target.closest('.pp-row button')) syncDay(); });
  };
  new MutationObserver(tidy).observe(document.getElementById('m'), { childList: true, subtree: true });
  tidy();
})();
/* green-header */
(() => {
  const tidy = () => {
    const w = document.querySelector('#m .pp-wrap[data-rich]');
    if (!w || w.querySelector('.pp-head')) return;
    const title = w.querySelector('h1'), sub = w.querySelector('.pp-sub');
    if (!title || !sub) return;
    const head = document.createElement('header'), back = document.createElement('button');
    head.className = 'pp-head';
    back.type = 'button';
    back.innerHTML = '&larr;';
    back.setAttribute('aria-label', 'Back to Home');
    back.onclick = () => go('home');
    title.textContent = 'Driving somewhere?';
    sub.textContent = 'Offer your empty seats and share the fuel cost.';
    head.append(back, title, sub);
    const sheet = document.createElement('div');
    sheet.className = 'pp-sheet';
    sheet.append(...w.childNodes);
    w.append(head, sheet);
  };
  new MutationObserver(tidy).observe(document.getElementById('m'), { childList: true, subtree: true });
  tidy();
})();