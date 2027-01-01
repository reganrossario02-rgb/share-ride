// "Women's Circle" page. Applies only where a heading reads "Women only".
(() => {
  const css = `
.wc-page{background:#fbf1f4!important;color:#3d1126!important;border-radius:24px;overflow:hidden;padding:0 0 26px!important;position:relative;box-sizing:border-box}
.wc-hero{position:relative;height:200px;background:linear-gradient(160deg,#b8457a 0%,#d77a9b 70%,#e7a0b8 100%);overflow:hidden}
.wc-wave{position:absolute;left:0;bottom:-1px;width:100%;height:96px;display:block}
.wc-top{position:absolute;top:16px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;z-index:2}
.wc-pill{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border:0;border-radius:999px;background:rgba(255,255,255,.92);color:#8e2a5a;font:600 13px/1 inherit;font-size:13px;cursor:pointer;white-space:nowrap}
.wc-pill:focus-visible{outline:2px solid #fff;outline-offset:2px}
.wc-shield{position:absolute;left:50%;top:50px;transform:translateX(-50%);width:70px;height:82px;z-index:1}
.wc-body{padding:0 22px;text-align:center}
.wc-title{font-size:26px!important;font-weight:700!important;color:#3d1126!important;margin:14px 0 6px!important;letter-spacing:-.01em;text-align:center}
.wc-tag{color:#8a5a6e;font-size:15px;margin:0 0 14px}
.wc-rule{width:36px;height:3px;border-radius:3px;background:#d77a9b;margin:0 auto 22px}
.wc-actions{width:100%;max-width:420px;margin:0 auto 12px;display:flex;flex-direction:column;gap:12px;box-sizing:border-box;float:none!important;position:static!important}
.wc-page .wc-btn{display:flex!important;align-items:center;justify-content:center;width:100%!important;max-width:none!important;min-width:0!important;float:none!important;position:static!important;left:auto!important;right:auto!important;height:52px;margin:0!important;border-radius:999px!important;font-size:16px!important;font-weight:600!important;box-shadow:none!important;box-sizing:border-box}
.wc-page .wc-solid{background:#b03d6c!important;color:#fff!important;border:0!important}
.wc-page .wc-line{background:transparent!important;color:#b03d6c!important;border:1.5px solid #d99ab3!important}
.wc-page .wc-btn:focus-visible{outline:2px solid #b03d6c;outline-offset:3px}
.wc-note{color:#8a5a6e;font-size:12px;margin-top:6px}
body:has(.wc-page) .uhome .ua{display:none !important}
body:has(.wc-page) #nbell{display:none !important}
`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const SHIELD = `<svg class="wc-shield" viewBox="0 0 70 82" aria-hidden="true">
    <path d="M35 3l30 11v25c0 21-13 34-30 41C18 73 5 60 5 39V14z" fill="#fff" fill-opacity=".96"/>
    <circle cx="35" cy="35" r="12" fill="none" stroke="#b03d6c" stroke-width="4"/>
    <path d="M35 47v15M28 55h14" stroke="#b03d6c" stroke-width="4" stroke-linecap="round"/></svg>`;
  const WAVE = `<svg class="wc-wave" viewBox="0 0 400 96" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 52C90 14 170 14 230 46s110 38 170 8V96H0z" fill="#fbf1f4"/></svg>`;

  const hidden = new Set();
  let origBack = null;
  const headings = t => [...document.querySelectorAll('h1,h2,h3')].filter(el => el.textContent.trim() === t);
  const outerSame = el => { let e = el; while (e.parentElement && e.parentElement.textContent.trim() === el.textContent.trim() && e.parentElement.tagName !== 'BODY') e = e.parentElement; return e; };

  // the app's own back button and the green "Women only" filter chip are replaced by ours
  const leaveTheirs = () => {
    document.querySelectorAll('body *').forEach(el => {
      if (el.closest('.wc-hero, .wc-page') || el.childElementCount > 3) return;
      const t = el.textContent.trim();
      if (/^[^A-Za-z]*Back$/.test(t)) {
        if (el.tagName === 'BUTTON' || el.tagName === 'A') origBack = origBack || el;
        hide(el.closest('button,a') || el);
      }
      if (/^Women only\s*[\u00d7\u2715xX]?$/.test(t)) hide(outerSame(el));
    });
  };
  const hide = el => { if (el && el.style.display !== 'none') { el.dataset.wcHid = el.style.display || ''; el.style.display = 'none'; hidden.add(el); } };
  const restore = () => { hidden.forEach(el => { el.style.display = el.dataset.wcHid || ''; }); hidden.clear(); origBack = null; };

  const goBack = () => {
    if (origBack && origBack.isConnected) return origBack.click();
    const chip = [...document.querySelectorAll('button,span,div')].find(el => el.childElementCount <= 2 && /^Women only\s*[×✕xX]?$/.test(el.textContent.trim()));
    if (chip) return chip.click();
    history.back();
  };

  const paint = () => {
    const heads = headings('Women only');
    if (!heads.length && !document.querySelector('.wc-page')) { if (hidden.size) restore(); return; }
    if (!heads.length) { if (document.querySelector('.wc-page')) leaveTheirs(); return; }
    leaveTheirs();
    for (const head of heads) {
      if (head.dataset.wc) continue;
      let box = head.parentElement;
      for (let i = 0; i < 5 && box && ![...box.querySelectorAll('button,a')].some(b => /^Book a ride/.test(b.textContent.trim())); i++) box = box.parentElement;
      if (!box) continue;
      head.dataset.wc = '1';
      box.classList.add('wc-page');

      const top = document.createElement('div');
      top.className = 'wc-top';
      top.innerHTML = '<button type="button" class="wc-pill wc-back" aria-label="Back">&#8249; Back</button><span class="wc-pill">Women-only community</span>';
      top.querySelector('.wc-back').onclick = goBack;

      const hero = document.createElement('div');
      hero.className = 'wc-hero';
      hero.innerHTML = WAVE + SHIELD;
      hero.prepend(top);
      box.prepend(hero);

      const body = document.createElement('div');
      body.className = 'wc-body';
      head.textContent = 'Women\u2019s Circle';
      head.classList.add('wc-title');
      body.append(head);
      const tag = [...box.querySelectorAll('p,div,span')].find(el => el.childElementCount === 0 && /^Rides by women/.test(el.textContent.trim()));
      if (tag) { tag.classList.add('wc-tag'); body.append(tag); }
      const rule = document.createElement('div');
      rule.className = 'wc-rule';
      body.append(rule);
      const actions = document.createElement('div');
      actions.className = 'wc-actions';
      body.append(actions);
      const buttons = [...box.querySelectorAll('button,a')];
      buttons.forEach(b => {
        const t = b.textContent.trim();
        if (/^Book a ride/.test(t)) { b.classList.add('wc-btn', 'wc-solid'); actions.append(b); }
        if (/^Post a ride/.test(t)) { b.classList.add('wc-btn', 'wc-line'); actions.append(b); }
      });
      const note = document.createElement('p');
      note.className = 'wc-note';
      note.textContent = 'Rides from women riders and drivers, shared with care.';
      body.append(note);
      hero.after(body);
    }
  };
  new MutationObserver(paint).observe(document.body, { childList: true, subtree: true });
  paint();
})();
