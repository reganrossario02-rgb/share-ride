/* Language and theme live inside Settings for logged-in users */
(() => {
  const css = document.createElement('style');
  css.textContent = 'html body:not(.guest) #mode,html body:not(.guest) #app>select{display:none!important}#sLang{width:100%;padding:12px;border-radius:12px;margin:6px 0 14px}@media(min-width:900px){html body.guest #mode,html body.guest #app>select,html body.guest .uhome .ulogin{display:none!important}}';
  document.head.append(css);
  const lang = () => document.querySelector('#app>select');
  const dark = () => document.documentElement.dataset.mode === 'dark';

  function open() {
    const l = lang(), t = document.getElementById('mode');
    sheet(`<h2 style="margin-top:0">Settings</h2>
      ${l ? '<label for="sLang">Language</label><select id="sLang"></select>' : ''}
      ${t ? '<button class="row" id="sTheme"></button>' : ''}
      <button class="main" id="sDone">Done</button>`);
    if (l) {
      const s = document.getElementById('sLang');
      [...l.options].forEach(o => s.add(new Option(o.text, o.value)));
      s.value = l.value;
      s.onchange = () => { l.value = s.value; l.dispatchEvent(new Event('change')); };
    }
    if (t) {
      const b = document.getElementById('sTheme');
      const label = () => { b.innerHTML = `<div><b>Dark mode</b><small>${dark() ? 'On' : 'Off'}</small></div>`; };
      b.onclick = () => { t.click(); label(); };
      label();
    }
    document.getElementById('sDone').onclick = () => shut();
  }

  window.openSettings = open;

  // guests on phone: a Settings button beside Log in, opening the same sheet
  function gear() {
    const ua = document.querySelector('.uhome .ua');
    if (!ua || !document.body.classList.contains('guest') || ua.querySelector('.sgear')) return;
    const b = document.createElement('button');
    b.className = 'sgear';
    b.setAttribute('aria-label', 'Settings');
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 17h16M9 4v6M15 14v6"/></svg>';
    b.onclick = open;
    ua.prepend(b);
  }

  function place() {
    const page = document.querySelector('#m .ap');
    if (tab !== 'me' || !page || page.querySelector('.aset')) return;
    const row = document.createElement('button');
    row.className = 'row aset';
    row.innerHTML = '<i class="ai"><svg viewBox="0 0 24 24"><path d="M4 7h16M4 17h16M9 4v6M15 14v6"/></svg></i><div><b>Settings</b><small>Language and theme</small></div>&rsaquo;';
    row.onclick = open;
    const out = [...page.children].find(x => /log ?out/i.test(x.textContent) && x.matches('.row'));
    page.insertBefore(row, out || null);
  }

  document.addEventListener('click', e => {
    const side = e.target.closest('#n .foot [data-go="me"]');
    if (!side) return;
    e.preventDefault(); e.stopPropagation(); open();
  }, true);

  const previous = go;
  go = async t => { await previous(t); place(); };
  place();
  new MutationObserver(gear).observe(document.body, { childList: true, subtree: true });
  gear();
})();