/* Where to? = Pickup and Drop (+ adds stops). Asks to turn on location, then opens the map picker. */
(() => {
  if (typeof pickOnMap !== 'function') return;
  const base = where;
  let quiet = false;
  const asked = () => { try { return sessionStorage.getItem('geo') || ''; } catch { return ''; } };
  const keep = v => { try { sessionStorage.setItem('geo', v); } catch {} };
  const root = () => document.querySelector('#sb .plan');
  const rows = r => [...r.querySelectorAll('.line input')];
  const full = p => [p.title, p.sub].filter(Boolean).join(', ');

  function mark(input) {
    const row = input.closest('.line'), old = row.nextElementSibling;
    if (old && old.classList.contains('addr')) old.remove();
    if (input.dataset.t) {
      const s = document.createElement('small');
      s.className = 'addr'; s.textContent = input.dataset.t;
      row.after(s);
    }
  }

  function snap() {
    const r = root();
    if (!r) return null;
    return { date: r.querySelector('input[type=date]').value, rows: rows(r).map(i => ({ v: i.value, d: { ...i.dataset } })) };
  }

  function restore(s) {
    quiet = true;
    where();
    const r = root();
    if (r && s) {
      for (let i = 2; i < s.rows.length; i++) r.querySelector('.plus').click();
      rows(r).forEach((input, i) => {
        const x = s.rows[i];
        if (!x) return;
        input.value = x.v;
        Object.keys(x.d).forEach(k => { input.dataset[k] = x.d[k]; });
        mark(input);
      });
      r.querySelector('input[type=date]').value = s.date;
    }
    if (document.activeElement) document.activeElement.blur();
    quiet = false;
  }

  function card(done) {
    if (document.querySelector('.geo')) return;
    const d = document.createElement('div');
    d.className = 'geo';
    d.innerHTML = '<div class="geobox" role="dialog" aria-modal="true"><h3>Turn on location?</h3>' +
      '<p>sharemyride uses your location to set your pickup point and show rides near you. Your browser will ask you to allow it.</p>' +
      '<div class="acts"><button class="no">No, thanks</button><button class="yes">Turn on</button></div></div>';
    document.body.append(d);
    d.querySelector('.no').onclick = () => { d.remove(); done(false); };
    d.querySelector('.yes').onclick = () => { d.remove(); done(true); };
  }

  function openMap(idx, gps) {
    const s = snap();
    if (!s) return;
    const pts = s.rows.map(x => x.d.lat ? { lat: +x.d.lat, lon: +x.d.lon, city: x.v, title: x.d.t || x.v, sub: '' } : null);
    const start = pts[idx] ? 'edit' : (gps && idx === 0 ? 'locate' : 'search');
    if (gps && idx !== 0 && navigator.geolocation) navigator.geolocation.getCurrentPosition(() => {}, () => {});
    pickOnMap({
      pts, active: idx, start, point: pts[idx],
      onBack: () => restore(s),
      onPick: p => {
        s.rows[idx] = { v: p.city, d: { lat: p.lat, lon: p.lon, t: full(p) } };
        restore(s);
      }
    });
  }

  where = () => {
    base();
    const r = root();
    if (!r || !r.querySelector('.route')) return;
    let cur = 0;
    const pickup = r.querySelector('#f');
    r.addEventListener('focusin', e => {
      if (!e.target.matches('.line input')) return;
      cur = rows(r).indexOf(e.target);
      if (quiet || e.target !== pickup || asked()) return;
      pickup.blur();
      card(yes => {
        keep(yes ? 'yes' : 'no');
        if (yes) openMap(0, true);
        else { quiet = true; pickup.focus(); quiet = false; }
      });
    });
    r.addEventListener('input', e => {
      const t = e.target;
      if (t.matches('.line input') && t.dataset.t) {
        delete t.dataset.t; delete t.dataset.lat; delete t.dataset.lon;
        mark(t);
      }
    });
    r.querySelector('.mapbtn').onclick = () => {
      const f = rows(r);
      const i = !f[0].value.trim() ? 0 : !f[f.length - 1].value.trim() ? f.length - 1 : cur;
      if (asked()) openMap(i, asked() === 'yes');
      else card(yes => { keep(yes ? 'yes' : 'no'); openMap(i, yes); });
    };
  };
})();