/* Rider adds demands and a price offer before the request is sent */
(() => {
  const CHOICES = ['1 bag', 'Extra luggage', 'Window seat', 'No smoking please', 'Pick me up on the way'];
  book = id => {
    sheet(`<h2 style="margin-top:0">Your request</h2><small>The driver sees this before accepting.</small>` +
      CHOICES.map(c => `<label style="display:block;margin:10px 0"><input type="checkbox" class="dm" value="${c}" style="width:auto"> ${c}</label>`).join('') +
      `<div id="dmPart"></div><input id="dmNote" maxlength="120" placeholder="Anything else? (optional)">
      <input id="dmOffer" type="number" min="1" inputmode="numeric" placeholder="Your price offer in ₹ (optional)">
      <small id="dmErr" role="alert"></small>
      <button class="main" id="dmSend">Send request</button><button class="main" onclick="shut()">Cancel</button>`);
    const send = document.getElementById('dmSend');
    /* a ride with stops: choose where to get in and out, and see the fare for that part */
    let part = null;
    const safe = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
    api(`/api/rides/${id}/parts`).then(p => {
      const box = document.getElementById('dmPart');
      if (!box || p.points.length < 3) return;
      const opts = (from, to, pick) => p.points.map((n, i) => i < from || i > to ? '' : `<option value="${i}" ${i === pick ? 'selected' : ''}>${safe(n)}</option>`).join('');
      const last = p.points.length - 1;
      // start with the part the rider searched for
      const [inAt = 0, outAt = last] = window.partPick?.[id] || [];
      box.innerHTML = `<label>Get in at<select id="dmOn">${opts(0, last - 1, inAt)}</select></label><label>Get out at<select id="dmOff">${opts(1, last, outAt)}</select></label><small id="dmFare"></small>`;
      const show = async () => {
        const on = +$('dmOn').value, off = +$('dmOff').value;
        part = { on, off };
        if (off <= on) { $('dmFare').textContent = 'Get out must be after get in.'; return; }
        try {
          const q = await api(`/api/rides/${id}/parts?on=${on}&off=${off}`);
          if (part.on === on && part.off === off) $('dmFare').textContent = q.free > 0 ? `\u20B9${q.price} for this part \u00b7 ${q.free} seat(s) free` : 'No seat left for this part.';
        } catch (e) { $('dmFare').textContent = e.message; }
      };
      $('dmOn').onchange = $('dmOff').onchange = show;
      show();
    }).catch(() => {});
    send.onclick = async () => {
      send.disabled = true;
      const message = [...document.querySelectorAll('.dm:checked')].map(x => x.value).concat($('dmNote').value.trim() || []).join(', ');
      try {
        await api('/api/bookings', { rideId: id, message, offer: Number($('dmOffer').value) || null, agreed: !!window.rulesAgreed, ...part });
        msg('Request sent', 'You will be notified when the driver replies.');
      } catch (e) { $('dmErr').textContent = e.message; send.disabled = false; }
    };
  };
})();
