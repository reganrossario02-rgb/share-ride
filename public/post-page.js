/* Post ride page: labelled sections. Field order stays the same, so posting works as before. */
(() => {
  const css = document.createElement('style');
  css.textContent = `#m .pp-wrap{max-width:640px;margin:0 auto}
  #m .pp-wrap h1{margin:0 0 4px}#m .pp-sub{color:var(--d);margin:0 0 16px;font-size:14px}
  #m .pp-wrap .top{display:flex;width:100%;max-width:none;margin:0 0 14px}#m .pp-wrap .top button{flex:1;justify-content:center}
  #m .pp-card{background:var(--s);border:1px solid var(--l);border-radius:14px;padding:16px;margin-bottom:12px}
  #m .pp-card h2{font-size:15px;margin:0 0 12px}
  #m .pp-card label{display:block;font-size:13px;font-weight:600;margin-bottom:10px}
  #m .pp-card input,#m .pp-card select{display:block;width:100%;margin:6px 0 0;background:var(--bg);border:1px solid var(--l);font-weight:400}
  #m .pp-card small{font-weight:400;margin-top:4px}
  #m .pp-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
  #m .pp-total{font-size:14px;font-weight:600;margin:0}
  #m .pp-wrap .main{display:block;width:100%;max-width:none;margin:4px 0 24px;text-align:center}
  @media(max-width:520px){#m .pp-two{grid-template-columns:1fr;gap:0}}`;
  document.head.append(css);

  function build() {
    const m = document.getElementById('m');
    if (!m || typeof tab === 'undefined' || tab !== 'post' || m.querySelector('.pp-wrap')) return;
    const fields = [...m.querySelectorAll('input,select')], btn = m.querySelector('.main'), h1 = m.querySelector('h1');
    if (fields.length !== 5 || !btn || !h1) return;
    const [from, to, time, seats, price] = fields;
    const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
    const field = (title, input, hint) => {
      const l = el('label', '', title);
      l.append(input);
      if (hint) l.append(el('small', '', hint));
      return l;
    };
    const card = (title, ...items) => { const c = el('section', 'pp-card'); c.append(el('h2', '', title), ...items); return c; };
    const wrap = el('div', 'pp-wrap'), two = el('div', 'pp-two'), total = el('p', 'pp-total'), top = m.querySelector('.top');
    total.setAttribute('aria-live', 'polite');
    from.placeholder = 'Example: Madurai bus stand';
    to.placeholder = 'Example: Coimbatore';
    price.placeholder = 'Example: 200';
    price.min = 0;
    const now = new Date();
    time.min = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const day = el('input', 'pp-split'), clock = el('input', 'pp-split');
    day.type = 'date';
    clock.type = 'time';
    day.min = time.min.slice(0, 10);
    const when = el('div', 'pp-two');
    when.append(field('Date', day), field('Time', clock));
    time.style.display = 'none';
    Object.defineProperty(time, 'value', {
      get: () => day.value && clock.value ? day.value + 'T' + clock.value : '',
      set: v => { const [a, b] = String(v).split('T'); day.value = a || ''; clock.value = b || ''; }
    });
    two.append(field('Seats you can offer', seats), field('Price per seat (\u20B9)', price));
    wrap.append(h1, el('p', 'pp-sub', 'Add your route, time and price. Riders will send you a request.'));
    if (top) wrap.append(top);
    wrap.append(
      card('1. Route', field('Pickup', from, 'Use a town or landmark, not a house address.'), field('Drop', to)),
      card('2. Departure', when, time),
      card('3. Seats and price', two, total),
      btn);
    m.append(wrap);
    const sum = () => {
      const n = parseInt(seats.value) || 0, p = Number(price.value) || 0;
      total.textContent = p > 0 ? `If all seats fill, you collect \u20B9${n * p}.` : 'Enter a price to see your total.';
    };
    seats.addEventListener('change', sum);
    price.addEventListener('input', sum);
    sum();
  }

  new MutationObserver(build).observe(document.getElementById('m'), { childList: true });
  build();
})();