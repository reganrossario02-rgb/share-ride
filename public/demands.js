/* Rider adds demands and a price offer before the request is sent */
(() => {
  const CHOICES = ['1 bag', 'Extra luggage', 'Window seat', 'No smoking please', 'Pick me up on the way'];
  book = id => {
    sheet(`<h2 style="margin-top:0">Your request</h2><small>The driver sees this before accepting.</small>` +
      CHOICES.map(c => `<label style="display:block;margin:10px 0"><input type="checkbox" class="dm" value="${c}" style="width:auto"> ${c}</label>`).join('') +
      `<input id="dmNote" maxlength="120" placeholder="Anything else? (optional)">
      <input id="dmOffer" type="number" min="1" inputmode="numeric" placeholder="Your price offer in ₹ (optional)">
      <small id="dmErr" role="alert"></small>
      <button class="main" id="dmSend">Send request</button><button class="main" onclick="shut()">Cancel</button>`);
    const send = document.getElementById('dmSend');
    send.onclick = async () => {
      send.disabled = true;
      const message = [...document.querySelectorAll('.dm:checked')].map(x => x.value).concat($('dmNote').value.trim() || []).join(', ');
      try {
        await api('/api/bookings', { rideId: id, message, offer: Number($('dmOffer').value) || null, agreed: !!window.rulesAgreed });
        msg('Request sent', 'You will be notified when the driver replies.');
      } catch (e) { $('dmErr').textContent = e.message; send.disabled = false; }
    };
  };
})();
