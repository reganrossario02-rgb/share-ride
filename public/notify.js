/* Notification bell at the top left, with an unread count */
(() => {
  const css = document.createElement('style');
  css.textContent = `#nbell{position:fixed;top:calc(12px + env(safe-area-inset-top,0px));left:14px;z-index:2;width:42px;height:42px;border-radius:50%;background:var(--s);border:1px solid var(--l);display:grid;place-items:center}
  #nbell[hidden]{display:none}#nbell svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:1.8}
  #nbell b{position:absolute;top:-4px;right:-4px;min-width:20px;padding:0 5px;border-radius:99px;background:#d92d20;color:#fff;font-size:12px;line-height:20px;text-align:center}
  button[aria-label="Notifications"]:not(#nbell){display:none!important}
  @media(max-width:899px){body:not(.guest) main{padding-top:64px}body:not(.guest) .uhome{padding-top:0}}
  @media(min-width:900px){body:not(.guest) #app>nav{padding-top:68px}}`;
  document.head.append(css);
  const b = document.createElement('button');
  b.id = 'nbell';
  b.hidden = true;
  b.setAttribute('aria-label', 'Notifications');
  b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 17V11a6 6 0 0112 0v6l2 2H4zM10 21h4"/></svg><b hidden></b>';
  document.getElementById('app').append(b);
  let items = [];

  async function load() {
    try {
      items = await api('/api/notifications');
      b.hidden = false;
      const n = items.filter(x => !x.seen).length, badge = b.querySelector('b');
      badge.hidden = !n;
      badge.textContent = n;
    } catch { b.hidden = true; }
  }

  async function open() {
    await load();
    sheet(`<h2 style="margin-top:0">Notifications</h2><div style="max-height:60vh;overflow:auto">` +
      (items.length ? items.map(x => `<button class="row" onclick="shut();go('trips')"><div><b style="font-weight:${x.seen ? 400 : 700}">${esc(x.text)}</b><small>${esc(x.time)}</small></div></button>`).join('') : '<small>Nothing new yet.</small>') +
      `</div><button class="main" onclick="shut()">Close</button>`);
    if (items.some(x => !x.seen)) {
      await api('/api/notifications/read', { upTo: items[0].id }).catch(() => {});
      load();
    }
  }

  b.onclick = open;
  bell = open;
  const previous = go;
  go = async t => { await previous(t); load(); };
  setInterval(() => { if (!document.hidden) load(); }, 30000);
  load();
})();