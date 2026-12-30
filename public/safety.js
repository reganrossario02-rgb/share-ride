/* Safety: real 112 call, a saved emergency contact, trip sharing and problem reports */
(() => {
  const KEY = 'sosContact';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } };
  const link = (href, text) => `<a class="main" style="display:block;text-align:center;text-decoration:none;box-sizing:border-box" href="${href}">${text}</a>`;

  window.safety = safety = () => {
    const c = load();
    sheet(`<h2 style="margin-top:0">Safety</h2>` +
      link('tel:112', 'SOS: call 112') +
      (c ? link(`tel:+91${c.phone}`, `Call ${esc(c.name)}`) + link(`https://wa.me/91${c.phone}?text=${encodeURIComponent('I need help. Please call me.')}`, `WhatsApp ${esc(c.name)}`) : '') +
      `<h3>Emergency contact</h3>
      <input id="ecName" placeholder="Name" maxlength="40" value="${c ? esc(c.name) : ''}">
      <input id="ecPhone" inputmode="numeric" placeholder="10-digit mobile number" maxlength="10" value="${c ? esc(c.phone) : ''}">
      <small id="ecMsg" role="status">Saved only on this device.</small>
      <button class="main" id="ecSave">Save contact</button>
      <button class="main" id="ecShare">Share my location</button>
      <h3>Report a problem</h3>
      <textarea id="rpText" maxlength="500" rows="3" placeholder="What happened?" style="width:100%;box-sizing:border-box"></textarea>
      <small id="rpMsg" role="status"></small>
      <button class="main" id="rpSend">Send report</button>
      <button class="main" onclick="shut()">Close</button>`);

    $('ecSave').onclick = () => {
      const name = $('ecName').value.trim(), phone = $('ecPhone').value.trim();
      if (!name || !/^\d{10}$/.test(phone)) { $('ecMsg').textContent = 'Enter a name and a 10-digit number.'; return; }
      try { localStorage.setItem(KEY, JSON.stringify({ name, phone })); } catch { $('ecMsg').textContent = 'This browser could not save it.'; return; }
      safety();
    };

    $('ecShare').onclick = () => {
      const say = t => { const e = $('ecMsg'); if (e) e.textContent = t; };
      if (!navigator.geolocation) return say('Location is not available on this device.');
      say('Finding your location...');
      navigator.geolocation.getCurrentPosition(p => {
        const text = `My location: https://maps.google.com/?q=${p.coords.latitude},${p.coords.longitude}`;
        const to = load();
        // A link the person taps: browsers block windows opened after a delay
        const e = $('ecMsg');
        if (e) e.innerHTML = `<a href="https://wa.me/${to ? '91' + to.phone : ''}?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">Send it on WhatsApp</a>`;
      }, () => say('Turn on location and allow it for this site.'), { timeout: 10000 });
    };

    $('rpSend').onclick = async () => {
      try {
        await api('/api/report', { detail: $('rpText').value });
        $('rpText').value = '';
        $('rpMsg').textContent = 'Report sent.';
      } catch (e) { $('rpMsg').textContent = e.message; }
    };
  };
})();
