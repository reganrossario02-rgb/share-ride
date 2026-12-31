(() => {
  const NAME = { licence: 'Driving licence', rc: 'Vehicle RC', insurance: 'Insurance' };
  const info = document.getElementById('info'), list = document.getElementById('list');

  async function call(url, body) {
    const r = await fetch(url, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : undefined);
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(r.status === 403 ? 'Not allowed. Log in to Share Ride with your admin account, then open this page again.' : d.error || 'Something went wrong');
    return d;
  }

  // textContent only: names come from users
  const el = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text || ''; if (cls) e.className = cls; return e; };
  const count = () => { info.textContent = list.children.length ? list.children.length + ' waiting' : 'Nothing is waiting for approval.'; };

  function card(d) {
    const box = el('section'), view = el('button', 'View photo'), yes = el('button', 'Approve', 'ok'), no = el('button', 'Reject'), note = el('small');
    box.append(el('b', d.name + ' · ' + NAME[d.kind]), el('small', (d.contact || 'No contact') + ' · user ' + d.user_id), view, yes, no, note);
    yes.disabled = no.disabled = true; // look at the photo before deciding

    view.onclick = async () => {
      try {
        const x = await call('/api/admin/doc/' + d.user_id + '/' + d.kind);
        if (!x.image) throw new Error('Photo not found');
        const img = el('img'); img.alt = NAME[d.kind]; img.src = x.image;
        view.replaceWith(img);
        yes.disabled = no.disabled = false;
      } catch (e) { note.textContent = e.message; }
    };

    const decide = async status => {
      yes.disabled = no.disabled = true;
      try {
        await call('/api/admin/documents', { userId: d.user_id, kind: d.kind, status, uploadedAt: d.uploaded_at });
        box.remove(); count();
      } catch (e) { note.textContent = e.message; yes.disabled = no.disabled = false; }
    };
    yes.onclick = () => decide('verified');
    no.onclick = () => decide('rejected');
    return box;
  }

  call('/api/admin/documents').then(rows => { list.append(...rows.map(card)); count(); })
    .catch(e => { info.textContent = e.message; });
})();
