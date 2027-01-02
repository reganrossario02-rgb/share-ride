/* Contact button: after a request is accepted, each person chooses whether to share their own number */
async function contactSheet(id) {
  try {
    const c = await api(`/api/bookings/${id}/phone`);
    let body;
    if (!c.accepted) body = '<p>You can share your number once the request is accepted.</p>';
    else {
      const theirs = c.theyShared
        ? `<p><b>${esc(c.name)}</b> shared their number: ${c.phone ? `<a href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : 'no phone saved. Use Chat.'}</p>`
        : `<p>${esc(c.name)} has not shared a number yet. You can use Chat.</p>`;
      const mine = c.iShared
        ? `<p>You shared your number with ${esc(c.name)}.</p><button class="main" id="ctStop">Stop sharing my number</button>`
        : `<p>If you are interested, you can share your number. ${esc(c.name)} will be able to see it.</p><button class="main" id="ctShare">Share my number</button>`;
      body = theirs + mine;
    }
    sheet(`<h2 style="margin-top:0">Contact</h2>${body}<small id="ctErr" role="alert"></small><button class="main" onclick="shut()">Close</button>`);
    const run = (btn, path) => btn && (btn.onclick = async () => {
      btn.disabled = true;
      try { await api(`/api/bookings/${id}/phone/${path}`, {}); contactSheet(id); }
      catch (e) { btn.disabled = false; document.getElementById('ctErr').textContent = e.message; }
    });
    run(document.getElementById('ctShare'), 'share');
    run(document.getElementById('ctStop'), 'stop');
  } catch (e) { msg('Sorry', esc(e.message)); }
}
