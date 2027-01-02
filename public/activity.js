/* Activity page: upcoming trips, posted rides and history */
(() => {
  const css = document.createElement('style');
  css.textContent = `#m #mine{display:none}
  #m .ac{max-width:640px;margin:0 auto}#m .ac h1{margin:0 0 12px}
  #m .ac-tabs{display:flex;gap:4px;background:var(--s);border:1px solid var(--l);border-radius:99px;padding:4px;margin-bottom:14px}
  #m .ac-tabs button{flex:1 1 0;width:auto;min-width:0;margin:0;padding:10px 4px;border:0;border-radius:99px;background:none;font-weight:600;font-size:14px;color:var(--d)}
  #m .ac-tabs button[aria-pressed="true"]{background:var(--g);color:#fff}
  #m .ac-card{display:block;width:100%;box-sizing:border-box;text-align:left;background:var(--s);border:1px solid var(--l);border-radius:14px;padding:14px;margin-bottom:10px}
  #m .ac-card b{display:block;font-size:16px;margin-bottom:4px}#m .ac-card small{display:block;color:var(--d)}
  #m .ac-tag{display:inline-block;margin-top:8px;padding:3px 10px;border-radius:99px;background:var(--bg);border:1px solid var(--l);font-size:12px;font-weight:600}
  #m .ac-acts{display:flex;gap:8px;margin:-4px 0 14px}#m .ac-acts button{flex:1 1 0;width:auto;min-width:0;margin:0;padding:10px 4px;border:1px solid var(--l);border-radius:10px;background:var(--s);font-weight:600;font-size:13px;text-align:center;justify-content:center}
  #m .ac-empty{text-align:center;color:var(--d);padding:32px 8px}
  @media(max-width:899px){
    #m .ac{padding-top:68px}
    #m .ac h1{position:fixed;top:env(safe-area-inset-top,0px);left:16px;height:60px;line-height:60px;margin:0;font-size:22px;z-index:5}
    #m .ac-tabs{position:sticky;top:calc(68px + env(safe-area-inset-top,0px));z-index:3}}
  /* Flat design: no boxes, underlined tabs */
  #m .ac{max-width:680px}
  #m .ac>small.ac-empty{display:none!important}
  #m .ac .ac-tabs{background:var(--bg);border:0;border-bottom:1px solid var(--l);border-radius:0;padding:0;gap:0}
  #m .ac .ac-tabs button{border-radius:0;background:transparent;color:var(--d);border-bottom:3px solid transparent;text-align:center;justify-content:center}
  #m .ac .ac-tabs button[aria-pressed="true"]{background:transparent;color:var(--ga);border-bottom-color:var(--g)}
  #m .ac .ac-card{background:transparent;border:0;border-radius:0;padding:14px 0 10px;margin:0}
  #m .ac .ac-acts{flex-wrap:wrap;border-bottom:1px solid var(--l);padding-bottom:16px;margin:0 0 6px}
  #m .ac .ac-acts button{flex:none;background:var(--gs);border:0;border-radius:99px;padding:9px 18px;color:var(--ga)}`;
  document.head.append(css);

  const NAMES = { up: 'Upcoming', posted: 'Posted', old: 'History' };
  const STATUS = { waiting: 'Waiting for approval', accepted: 'Accepted', cancelled: 'Cancelled' };
  let view = 'up', books = [], mine = [];

  const booking = (x, i) => `<button class="ac-card" onclick="trip(${i})"><b>${esc(x.from_place)} to ${esc(x.to_place)}</b>
    <small>${esc(x.time)} · ₹${x.price}</small><small>${x.mine ? 'Rider: ' + esc(x.passenger) : 'Driver: ' + esc(x.driver)}</small>
    ${!x.mine && x.delay_min && !x.past && x.status !== 'cancelled' ? `<small>Driver is running ${x.delay_min} min late</small>` : ''}
    ${x.demands ? `<small>Needs: ${esc(x.demands)}</small>` : ''}${x.linked ? `<small>Connecting ride${x.status === 'waiting' && x.driver_ok ? ': one driver accepted, waiting for the other' : ': needs both drivers'}</small>` : ''}
    <span class="ac-tag">${x.mine && x.status === 'waiting' ? 'New request' : STATUS[x.status] || esc(x.status)}</span></button>`;
  const acts = list => `<div class="ac-acts">${list.map(([act, id, text]) => `<button data-a="${act}" data-id="${id}">${text}</button>`).join('')}</div>`;
  const tripCard = (x, i) => booking(x, i) + acts(x.past || x.status === 'cancelled'
    ? [...(x.past && x.status === 'accepted' ? [['rate', i, 'Rate']] : []), ['again', i, x.mine ? 'Post again' : 'Book again']]
    : [...(x.status === 'accepted' ? [['contact', i, 'Contact'], ['pickup', i, x.mine ? 'Start ride' : 'Pickup code']] : []), ...(x.status === 'accepted' || x.status === 'waiting' ? [['chat', i, 'Chat']] : []), ['route', i, 'Route'], ['share', i, 'Share trip']]);
  const ride = r => {
    const over = r.past || r.cancelled;
    return `<div class="ac-card"><b>${esc(r.from)} to ${esc(r.to)}</b>
      <small>${esc(r.time || '')} · ₹${r.price} per seat</small>${r.stops?.length ? `<small>Via ${esc(r.stops.join(' \u2192 '))}</small>` : ''}${over ? '' : (r.sections || []).map(s => `<small>${esc(s.from)} \u2192 ${esc(s.to)}: ${s.free} free</small>`).join('')}${over ? '' : `<small>${r.seats} seat(s) left</small>`}
      ${!over && r.delay_min ? `<small>Running ${r.delay_min} min late</small>` : ''}
      <span class="ac-tag">${r.cancelled ? 'Cancelled' : r.past ? 'Ride over' : 'Live'}</span></div>` +
      acts(over ? [['repost', r.id, 'Post again']] : [['late', r.id, 'Running late'], ['price', r.id, 'Edit price'], ['shareride', r.id, 'Share'], ['drop', r.id, 'Cancel ride']]);
  };

  async function share(text) {
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); msg('Copied', 'Paste it in any chat to share.'); }
    } catch (e) { if (e.name !== 'AbortError') msg('Sorry', 'Could not share on this device.'); }
  }

  async function postAgain(from, to) {
    await go('post');
    setTimeout(() => {
      const f = document.querySelectorAll('#m .pp-card input');
      if (f[1]) { f[0].value = from; f[1].value = to; }
    }, 100);
  }

  function chatWith(x) {
    sheet(`<h2 style="margin-top:0">${esc(x.mine ? x.passenger : x.driver)}</h2><div id="chDeal" class="ac-card"></div><div id="chLog" style="max-height:30vh;overflow:auto"></div>
      <div class="ac-acts">${['Where is the pickup?', 'What time exactly?', 'I have one bag'].map(q => `<button data-q="${q}">${q}</button>`).join('')}</div>
      <small>Keep talks and payment in sharemyride. Numbers are blocked.</small>
      <input id="chText" maxlength="300" placeholder="Message"><small id="chErr" role="alert"></small>
      <button class="main" id="chSend">Send</button><button class="main" onclick="shut()">Close</button>`);
    const log = document.getElementById('chLog'), input = document.getElementById('chText');
    let seen = '', card = '';
    const fail = e => { document.getElementById('chErr').textContent = e.message; };
    const deal = async () => {
      const d = await api(`/api/bookings/${x.id}/deal`), now = JSON.stringify(d);
      if (now === card) return; // keeps a half-typed counter price
      card = now;
      const box = document.getElementById('chDeal'), open = d.status === 'waiting';
      box.innerHTML = `<small>Listed ₹${d.listed}</small><b>${open ? 'Offer' : 'Agreed'} ₹${d.offer}</b>`
        + (open && d.counter ? `<small>Driver's counter: ₹${d.counter}</small>` : '')
        + (!open ? '' : `<input id="chPrice" type="number" min="1" max="${d.listed}" placeholder="Your price">
          <div class="ac-acts">${d.driver ? `<button data-d="accept">Accept ₹${d.offer}</button>` : d.counter ? '<button data-d="agree">Agree to counter</button>' : ''}
          <button data-d="counter">${d.driver ? 'Counter' : 'New offer'}</button><button data-d="cancel">${d.driver ? 'Decline' : 'Withdraw'}</button></div>`);
      box.querySelectorAll('[data-d]').forEach(b => { b.onclick = async () => {
        const a = b.dataset.d;
        try {
          if (a === 'accept' || a === 'cancel') await api(`/api/bookings/${x.id}/${a}`, {});
          else await api(`/api/bookings/${x.id}/price`, { price: a === 'agree' ? d.counter : Number(document.getElementById('chPrice').value) });
          document.getElementById('chErr').textContent = '';
          if (a === 'cancel') { shut(); go('trips'); } else deal();
        } catch (e) { fail(e); }
      }; });
    };
    const load = async () => {
      try {
        await deal();
        const list = await api(`/api/bookings/${x.id}/chat`), now = JSON.stringify(list);
        if (now === seen) return;
        seen = now;
        log.innerHTML = list.map(m => `<p style="text-align:${m.mine ? 'right' : 'left'};margin:8px 0"><span style="display:inline-block;padding:8px 12px;border-radius:12px;border:1px solid var(--l)">${esc(m.text)}</span></p>`).join('') || '<small>No messages yet.</small>';
        log.scrollTop = log.scrollHeight;
      } catch (e) { document.getElementById('chErr').textContent = e.message; }
    };
    document.getElementById('chSend').onclick = async () => {
      const message = input.value.trim();
      if (!message) return;
      try { await api(`/api/bookings/${x.id}/chat`, { message }); input.value = ''; document.getElementById('chErr').textContent = ''; load(); }
      catch (e) { document.getElementById('chErr').textContent = e.message; }
    };
    document.querySelectorAll('[data-q]').forEach(b => { b.onclick = () => { input.value = b.dataset.q; document.getElementById('chSend').click(); }; });
    load();
    // Stops by itself once the chat is closed
    const timer = setInterval(() => { if (!log.isConnected || !log.offsetParent) clearInterval(timer); else load(); }, 5000);
  }

  async function run(act, id) {
    if (act === 'price') { const r = mine.find(v => v.id === id); return editPrice(r.id, r.price, r.original || r.price); }
    if (act === 'shareride' || act === 'repost' || act === 'drop') {
      const r = mine.find(v => v.id === id);
      if (act === 'shareride') return share(`I am driving ${r.from} to ${r.to} on ${r.time}, ₹${r.price} per seat. Book on sharemyride: ${location.origin}/index.html?ride=${r.id}`);
      if (act === 'repost') return postAgain(r.from, r.to);
      return sheet(`<h2 style="margin-top:0">Cancel this ride?</h2><small>Riders who requested it will be told.</small>
        <button class="main" id="acYes">Yes, cancel ride</button><button class="main" onclick="shut()">Keep ride</button>`),
        void (document.getElementById('acYes').onclick = async () => {
          try { await api(`/api/rides/${r.id}/cancel`, {}); shut(); go('trips'); }
          catch (e) { msg('Not cancelled', esc(e.message)); }
        });
    }
    if (act === 'late') {
      sheet(`<h2 style="margin-top:0">Running late?</h2><small>Your riders will be told.</small>${[[15, '15 min'], [30, '30 min'], [60, '1 hour'], [120, '2 hours'], [0, 'Back on time']].map(([n, t]) => `<button class="main" data-late="${n}">${t}</button>`).join('')}<small id="ltErr" role="alert"></small><button class="main" onclick="shut()">Close</button>`);
      return void document.querySelectorAll('[data-late]').forEach(b => { b.onclick = async () => {
        try { await api(`/api/rides/${id}/delay`, { minutes: Number(b.dataset.late) }); shut(); go('trips'); }
        catch (e) { document.getElementById('ltErr').textContent = e.message; }
      }; });
    }
    const x = books[id];
    if (act === 'pickup') return pickupSheet(x);
    if (act === 'contact') return contactSheet(x.id);
    if (act === 'chat') return chatWith(x);
    if (act === 'rate') {
      sheet(`<h2 style="margin-top:0">Rate ${esc(x.mine ? x.passenger : x.driver)}</h2><div class="ac-acts">${[1, 2, 3, 4, 5].map(n => `<button class="main" data-star="${n}">${n} ★</button>`).join('')}</div><small id="rtErr" role="alert"></small><button class="main" onclick="shut()">Close</button>`);
      document.querySelectorAll('[data-star]').forEach(b => { b.onclick = async () => {
        try { await api(`/api/bookings/${x.id}/rate`, { stars: Number(b.dataset.star) }); msg('Thank you', 'Your rating is saved.'); }
        catch (e) { $('rtErr').textContent = e.message; }
      }; });
      return;
    }
    if (act === 'route') return window.open(`https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(x.from_place)}&destination=${encodeURIComponent(x.to_place)}`, '_blank', 'noopener');
    if (act === 'share') return share(`My sharemyride trip: ${x.from_place} to ${x.to_place}, ${x.time}. Driver: ${x.driver}.`);
    if (x.mine) return postAgain(x.from_place, x.to_place);
    await go('home');
    where();
    const f = document.getElementById('f'), t = document.getElementById('t');
    if (f && t) { f.value = x.from_place; t.value = x.to_place; }
  }

  function draw() {
    const m = document.getElementById('m');
    const all = books.map((x, i) => [x, i]);
    const lists = {
      up: all.filter(([x]) => !x.past && x.status !== 'cancelled').map(a => tripCard(...a)),
      posted: mine.filter(r => !r.past && !r.cancelled).map(ride),
      old: all.filter(([x]) => x.past || x.status === 'cancelled').map(a => tripCard(...a)).concat(mine.filter(r => r.past || r.cancelled).map(ride))
    };
    const empty = {
      up: ['No upcoming trips.', `<button class="main" onclick="go('home');where()">Find a ride</button>`],
      posted: ['You have not posted a ride.', `<button class="main" onclick="go('post')">Post a ride</button>`],
      old: ['Nothing here yet.', '']
    }[view];
    m.innerHTML = `<div class="ac"><h1>Activity</h1><div class="ac-tabs">` +
      Object.entries(NAMES).map(([k, n]) => `<button data-v="${k}" aria-pressed="${k === view}">${n}${k !== 'old' && lists[k].length ? ` (${lists[k].length})` : ''}</button>`).join('') +
      `</div>${!loaded ? '<div class="ac-empty">Loading...</div>' : problem ? `<div class="ac-empty">Could not load: ${esc(problem)}</div>` : lists[view].join('') || `<div class="ac-empty">${empty[0]}</div>${empty[1]}`}<small class="ac-empty" style="display:block;font-size:11px">Activity v3</small></div>`;
    m.querySelectorAll('[data-a]').forEach(b => { b.onclick = () => run(b.dataset.a, Number(b.dataset.id)); });
    m.querySelectorAll('[data-v]').forEach(b => { b.onclick = () => { view = b.dataset.v; draw(); }; });
  }

  let loaded = false, problem = '';
  async function refresh() {
    try {
      [books, mine] = await Promise.all([api('/api/bookings'), api('/api/myrides')]);
      problem = '';
    } catch (e) { problem = e.message || 'Check your connection and try again.'; }
    loaded = true;
    if (tab !== 'trips') return;
    trips = books;
    draw();
  }

  const previous = go;
  go = async t => {
    // An error in older page code must not leave the old Activity screen up
    try { await previous(t); } catch (e) { console.log('Activity:', e.message); }
    if (tab === 'trips') { window.scrollTo(0, 0); await refresh(); }
  };

  // If anything else redraws this tab, put the new page straight back
  const box = document.getElementById('m');
  new MutationObserver(() => {
    if (tab === 'trips' && me && !box.querySelector(':scope > .ac')) draw();
  }).observe(box, { childList: true });
})();

// round buttons inside the chat sheet
document.head.insertAdjacentHTML('beforeend', '<style>#chDeal .ac-acts button,[data-q]{border:1px solid var(--l);border-radius:999px;padding:8px 14px;background:transparent;color:inherit;font:inherit}</style>');
