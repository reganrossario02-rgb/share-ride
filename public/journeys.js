/* Two rides with one transfer, shown under the search results */
(() => {
  const NAMES = { nosmoke: 'No smoking', onebag: 'Only 1 bag per person', nopets: 'No pets', nofood: 'No food in the vehicle', ac: 'AC on' };
  const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  let timer = 0;

  function open(o, q) {
    const rules = o.legs.map(l => l.rules.map(x => NAMES[x]).filter(Boolean).concat(l.note ? [l.note] : []));
    const any = rules.some(r => r.length);
    sheet(`<h2 style="margin-top:0">Connecting ride</h2>` + o.legs.map((l, i) => `<p><b>${i + 1}. ${safe(l.from)} \u2192 ${safe(l.to)}</b><br><small>${safe(l.name)} \u00b7 about ${l.time} \u00b7 \u20b9${l.price}${rules[i].length ? '<br>Rules: ' + rules[i].map(safe).join(', ') : ''}</small></p>`).join('') +
      `<small>Change at ${safe(o.via)}, about ${o.wait} min wait. Your seat is confirmed only when both drivers accept.</small><small id="jnErr" role="alert"></small>
      <button class="main" id="jnSend">${any ? 'Agree to rules and request both' : 'Request both rides'}</button><button class="main" onclick="shut()">Cancel</button>`);
    const send = document.getElementById('jnSend');
    send.onclick = async () => {
      send.disabled = true;
      try {
        await api('/api/journeys', { ...q, agreed: any, legs: o.legs.map(({ rideId, on, off }) => ({ rideId, on, off })) });
        msg('Requests sent', 'Both drivers have been asked. Check Activity.');
      } catch (e) { document.getElementById('jnErr').textContent = e.message; send.disabled = false; }
    };
  }

  async function run() {
    const m = document.getElementById('m');
    if (!m || typeof tab === 'undefined' || tab !== 'home') return;
    const x = (m.querySelector('h1')?.textContent.trim() || '').match(/^(.+?)\s*\u2192\s*(.+)$/);
    if (!x) return;
    const date = typeof lastSearch !== 'undefined' && lastSearch?.date || '';
    const q = { from: x[1].trim(), to: x[2].trim(), type: k, date };
    const key = Object.values(q).join('|');
    let box = m.querySelector('.jnbox');
    if (box?.dataset.k === key) return;
    box?.remove();
    box = document.createElement('section');
    box.className = 'jnbox';
    box.dataset.k = key;
    // above "Other ways to get there"
    const cards = m.querySelector('.cards');
    cards ? cards.after(box) : m.append(box);
    let list;
    try { list = await api('/api/connections?' + new URLSearchParams(q)); } catch { return; }
    if (!box.isConnected || !list.length) return;
    box.innerHTML = '<h2>Connecting rides (1 change)</h2>' + list.map((o, i) =>
      `<button class="ride" data-jn="${i}"><div><b>${safe(o.legs[0].from)} \u2192 ${safe(o.via)} \u2192 ${safe(o.legs[1].to)}</b><small>${o.day} \u00b7 starts about ${o.legs[0].time} \u00b7 ${o.wait} min wait</small></div><span class="price">\u20b9${o.price}</span></button>`).join('');
    box.querySelectorAll('[data-jn]').forEach(b => { b.onclick = () => open(list[b.dataset.jn], q); });
  }

  new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(run, 250); }).observe(document.getElementById('m'), { childList: true, subtree: true });
})();
