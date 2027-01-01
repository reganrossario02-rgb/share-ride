// "Women's Circle" page. Applies only where a heading reads "Women only".
(() => {
  const css = `
.wc-page{background:#fff5f8!important;color:#3d1126!important;border-radius:28px;overflow:hidden;padding:0 0 30px!important;position:relative;box-sizing:border-box;box-shadow:0 12px 40px rgba(176,61,108,.12)}
.wc-hero{position:relative;height:210px;background:linear-gradient(135deg,#6e1b44 0%,#b8457a 45%,#e88ab0 85%,#ffd3e0 100%);overflow:hidden}
.wc-hero::before{content:'';position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.35) 1.5px,transparent 1.5px);background-size:22px 22px;opacity:.5}
.wc-wave{position:absolute;left:0;bottom:-1px;width:100%;height:96px;display:block}
.wc-top{position:absolute;top:16px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;z-index:2}
.wc-pill{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border:0;border-radius:999px;background:rgba(255,255,255,.95);color:#8e2a5a;font:600 13px/1 inherit;font-size:13px;cursor:pointer;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.15)}
.wc-pill:focus-visible{outline:2px solid #fff;outline-offset:2px}
.wc-shield{position:absolute;left:50%;top:48px;transform:translateX(-50%);width:76px;height:88px;z-index:1;filter:drop-shadow(0 6px 14px rgba(0,0,0,.25))}
.wc-body{padding:0 22px;text-align:center}
.wc-title{font-size:28px!important;font-weight:800!important;color:#6e1b44!important;margin:16px 0 6px!important;letter-spacing:-.01em;text-align:center}
.wc-tag{color:#a6597e;font-size:15px;margin:0 0 14px;font-weight:500}
.wc-rule{width:44px;height:4px;border-radius:4px;background:linear-gradient(90deg,#b8457a,#ffb6c9);margin:0 auto 22px}
.wc-actions{width:100%;max-width:420px;margin:0 auto 12px;display:flex;flex-direction:column;gap:12px;box-sizing:border-box;float:none!important;position:static!important}
.wc-page .wc-btn{display:flex!important;align-items:center;justify-content:center;width:100%!important;max-width:none!important;min-width:0!important;float:none!important;position:static!important;left:auto!important;right:auto!important;height:54px;margin:0!important;border-radius:999px!important;font-size:16px!important;font-weight:700!important;box-sizing:border-box;transition:transform .15s}
.wc-page .wc-btn:active{transform:scale(.97)}
.wc-page .wc-solid{background:linear-gradient(135deg,#8e2a5a,#c65d8a)!important;color:#fff!important;border:0!important;box-shadow:0 8px 20px rgba(142,42,90,.35)!important}
.wc-page .wc-line{background:#fff!important;color:#8e2a5a!important;border:2px solid #e8a9c2!important;box-shadow:none!important}
.wc-page .wc-btn:focus-visible{outline:2px solid #8e2a5a;outline-offset:3px}
.wc-note{color:#a6597e;font-size:12px;margin-top:8px;font-weight:500}
body:has(.wc-page) .uhome .ua{display:none !important}
body:has(.wc-page) #nbell{display:flex!important;position:fixed!important;top:16px!important;right:16px!important;left:auto!important;z-index:3!important;background:rgba(255,255,255,.95)!important;color:#8e2a5a!important;border:0!important;box-shadow:0 2px 8px rgba(0,0,0,.15)!important}
.wc-top{position:absolute;top:16px;left:16px;right:16px;display:flex;justify-content:space-between;align-items:center;z-index:2}
.wc-circle{width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.95);color:#8e2a5a;display:grid;place-items:center;font-size:20px;border:0;box-shadow:0 2px 8px rgba(0,0,0,.15)}
.wc-center{position:absolute;left:50%;transform:translateX(-50%);margin:0}
.wc-page .wc-solid{background:linear-gradient(135deg,#8e2a5a,#c65d8a)!important;color:#fff!important}
.wc-page .wc-line{background:#fff!important;color:#8e2a5a!important;border:2px solid #e8a9c2!important}
`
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
      top.innerHTML = '<button type="button" class="wc-circle wc-back" aria-label="Back">&#8249;</button><span class="wc-pill wc-center">Women-only community</span>';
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
