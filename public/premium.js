/* Whole search bar clickable, popular routes, and ride results with sort and filters */
(() => {
  document.addEventListener('click', e => {
    if (e.target.closest('.search') && !e.target.closest('button')) where();
  });

  const open = where;
  where = () => {
    open();
    const plan = document.querySelector('#sb .plan');
    plan.querySelector('.route').insertAdjacentHTML('afterend', '<div class="popular"></div>');
    [['Chennai', 'Coimbatore'], ['Chennai', 'Trichy'], ['Madurai', 'Chennai'], ['Coimbatore', 'Kochi']].forEach(([a, b]) => {
      const chip = document.createElement('button');
      chip.textContent = `${a} \u2192 ${b}`;
      chip.onclick = () => {
        plan.querySelector('#f').value = a;
        const t = plan.querySelector('#t');
        t.value = b;
        t.dispatchEvent(new Event('change', { bubbles: true }));
      };
      plan.querySelector('.popular').append(chip);
    });
  };

  const hour = text => {
    const m = String(text).match(/(\d+):(\d+)\s*([AP]M)/i);
    return m ? (+m[1] % 12) + (m[3].toUpperCase() === 'PM' ? 12 : 0) : -1;
  };
  const slots = { any: () => true, morning: h => h >= 4 && h < 12, afternoon: h => h >= 12 && h < 17, night: h => h >= 17 || (h >= 0 && h < 4) };

  list = async dest => {
    from = document.getElementById('f')?.value.trim() || 'Chennai';
    const target = String(dest || 'Coimbatore').trim();
    const picked = document.querySelector('#sb .plan input[type=date]')?.value;
    const day = picked ? new Date(picked + 'T00:00').toLocaleDateString('en-US', { day: '2-digit' }) + ' ' + new Date(picked + 'T00:00').toLocaleDateString('en-US', { month: 'short' }) : '';
    to = esc(target);
    let rides;
    try {
      rides = await api('/api/rides?' + new URLSearchParams({ type: k, from, to: target }));
    } catch (e) { return msg(esc(e.message)); }
    data[k] = rides.map(r => [esc(r.name), '', r.time, r.price, r.seats + ' seat(s)', r.id]);
    shut();
    const main = document.getElementById('m');
    main.innerHTML = `<div class="res">
      <button class="pill back">Back</button>
      <h1>${esc(from)} <em>&rarr;</em> ${to}</h1>
      <div class="bar sort"><button data-v="early" class="on">Earliest</button><button data-v="late">Latest</button><button data-v="low">Price: low to high</button><button data-v="high">Price: high to low</button></div>
      <div class="bar slot"><button data-v="any" class="on">Any time</button><button data-v="morning">Morning</button><button data-v="afternoon">Afternoon</button><button data-v="night">Evening / Night</button></div>
      <p class="count"></p><div class="cards"></div></div>`;
    main.scrollTop = 0;
    const q = s => main.querySelector(s);
    let sort = 'early', slot = 'any', onlyDay = !!day;
    if (day) {
      q('.slot').insertAdjacentHTML('beforeend', `<button class="day on">Only ${day}</button>`);
      q('.day').onclick = e => { onlyDay = !onlyDay; e.target.classList.toggle('on', onlyDay); show(); };
    }
    function show() {
      const rows = rides.map((r, i) => ({ r, i }))
        .filter(x => slots[slot](hour(x.r.time)) && (!onlyDay || x.r.time.startsWith(day)));
      if (sort === 'late') rows.reverse();
      if (sort === 'low') rows.sort((a, b) => a.r.price - b.r.price);
      if (sort === 'high') rows.sort((a, b) => b.r.price - a.r.price);
      const cheapest = Math.min(...rows.map(x => x.r.price));
      q('.count').textContent = rows.length ? `${rows.length} ride(s) found` : 'No rides match. Try another time or date.';
      q('.cards').innerHTML = rows.map(({ r, i }) => {
        const [date, time] = String(r.time).split(', ');
        return `<button class="card" data-i="${i}">
          <span class="time"><b>${esc(time || r.time)}</b><small>${esc(date)}</small></span>
          <span class="who"><i>${esc(String(r.name).charAt(0).toUpperCase())}</i><span><b>${esc(r.name)}</b><small>${r.seats} seat(s) left</small></span></span>
          <span class="cost"><b>&#8377;${r.price}</b><small>per seat</small>${r.price === cheapest && rows.length > 1 ? '<u>Lowest</u>' : ''}</span></button>`;
      }).join('');
      main.querySelectorAll('.card').forEach(c => { c.onclick = () => pick(+c.dataset.i); });
    }
    const group = (cls, set) => q(cls).querySelectorAll('[data-v]').forEach(b => {
      b.onclick = () => {
        q(cls).querySelectorAll('[data-v]').forEach(o => o.classList.toggle('on', o === b));
        set(b.dataset.v); show();
      };
    });
    group('.sort', v => { sort = v; });
    group('.slot', v => { slot = v; });
    q('.back').onclick = () => go('home');
    show();
  };
})();
