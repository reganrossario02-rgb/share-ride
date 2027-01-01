/* Contact button: pay the booking fee, then call */
async function contactSheet(id) {
  try {
    const p = await api(`/api/bookings/${id}/pay`);
    let body;
    if (p.paid) body = `<p>${esc(p.name)}: ${p.phone ? `<a href="tel:${esc(p.phone)}">${esc(p.phone)}</a>` : 'no phone saved. Use Chat.'}</p>`;
    else if (!p.on) body = '<p>Booking fee is not set up yet. Use Chat for now.</p>';
    else if (!p.rider) body = '<p>Waiting for the rider to pay the booking fee.</p>';
    else body = `<p>Pay ₹${p.fee} to confirm your seat and see the driver's number. Full refund if the driver cancels, or if you cancel more than 6 hours before the ride.</p><button class="main" id="payNow">Pay ₹${p.fee}</button>`;
    sheet(`<h2 style="margin-top:0">Contact</h2>${body}<small id="payErr" role="alert"></small><button class="main" onclick="shut()">Close</button>`);
    const b = document.getElementById('payNow');
    if (b) b.onclick = () => payFee(id, b);
  } catch (e) { msg('Sorry', esc(e.message)); }
}

async function payFee(id, button) {
  const fail = t => { button.disabled = false; document.getElementById('payErr').textContent = t; };
  button.disabled = true;
  try {
    if (!window.Razorpay) await new Promise((ok, no) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.onload = ok;
      s.onerror = () => { s.remove(); no(new Error('Could not open payment. Check your internet.')); };
      document.head.append(s);
    });
    const o = await api(`/api/bookings/${id}/order`, {});
    new Razorpay({
      key: o.key, order_id: o.order, name: 'sharemyride', description: 'Booking fee',
      handler: async r => { try { await api(`/api/bookings/${id}/verify`, r); contactSheet(id); } catch (e) { fail(e.message); } },
      modal: { ondismiss: () => fail('') }
    }).open();
  } catch (e) { fail(e.message); }
}
