/* Post ride: set Pickup and Drop on the map, asking before using location */
(() => {
  const m = document.getElementById('m');
  if (!m) return;
  const asked = () => { try { return sessionStorage.getItem('geo') || ''; } catch { return ''; } };
  const keep = v => { try { sessionStorage.setItem('geo', v); } catch {} };

  function ask(done) {
    if (document.querySelector('.geo')) return;
    const d = document.createElement('div');
    d.className = 'geo';
    d.innerHTML = '<div class="geobox" role="dialog" aria-modal="true"><h3>Turn on location?</h3>' +
      '<p>sharemyride uses your location to set your pickup point. Your browser will ask you to allow it.</p>' +
      '<div class="acts"><button class="no">No, thanks</button><button class="yes">Turn on</button></div></div>';
    document.body.append(d);
    d.querySelector('.no').onclick = () => { d.remove(); done(false); };
    d.querySelector('.yes').onclick = () => { d.remove(); done(true); };
  }

  function open(input, idx, gps) {
    pickOnMap({
      pts: [null, null], active: idx, start: gps ? 'locate' : 'search',
      onBack: () => shut(),
      onPick: p => {
        // keep the town in the text, so riders searching by town still find the ride
        input.value = [...new Set([p.title, p.city])].filter(x => x && x !== 'Current location').join(', ');
        input.dispatchEvent(new Event('input', { bubbles: true }));
        shut();
      }
    });
  }

  function add() {
    const card = m.querySelector('.pp-wrap .pp-card');
    if (!card || card.querySelector('.pp-map')) return;
    [...card.querySelectorAll('input')].slice(0, 2).forEach((input, idx) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'chip pp-map';
      b.style.margin = '0 0 14px';
      b.textContent = idx ? 'Choose drop on map' : 'Use my location / map';
      b.onclick = () => {
        if (idx) return open(input, 1, false);
        if (asked() === 'yes') return open(input, 0, true);
        ask(yes => { keep(yes ? 'yes' : 'no'); open(input, 0, yes); });
      };
      input.closest('label').after(b);
    });
  }

  new MutationObserver(add).observe(m, { childList: true, subtree: true });
  add();
})();
