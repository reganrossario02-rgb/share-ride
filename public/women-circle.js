// "Women's Circle" page. Applies only where a heading reads "Women only".
(() => {
  const css = `
.wc-page{background:linear-gradient(180deg,#fbe4ec,#fff7fa)!important;color:#3d1126!important;border-radius:0;overflow:hidden;padding:18px 20px 30px!important;position:relative;box-sizing:border-box}
.wc-top{display:flex;justify-content:space-between;align-items:center;position:relative;margin-bottom:26px}
.wc-circle{width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.9);color:#8e2a5a;display:grid;place-items:center;font-size:20px;border:0;box-shadow:0 2px 6px rgba(0,0,0,.08)}
.wc-pill{display:inline-flex;align-items:center;height:36px;padding:0 16px;border:0;border-radius:999px;background:rgba(255,255,255,.9);color:#8e2a5a;font:600 13px/1 inherit;cursor:pointer;white-space:nowrap;box-shadow:0 2px 6px rgba(0,0,0,.08)}
.wc-center{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);margin:0}
.wc-body{text-align:left}
.wc-title{font-size:34px!important;font-weight:800!important;color:#6e1b44!important;margin:0 0 8px!important;letter-spacing:-.01em}
.wc-tag{color:#a6597e;font-size:16px;margin:0 0 10px;font-weight:500}
.wc-rule{width:48px;height:4px;border-radius:4px;background:#c65d8a;margin:0 0 26px}
.wc-actions{width:100%;display:flex;flex-direction:column;gap:14px;box-sizing:border-box;float:none!important;position:static!important}
.wc-page .wc-btn{display:flex!important;align-items:center;justify-content:flex-start!important;gap:14px;width:100%!important;max-width:none!important;min-width:0!important;float:none!important;position:static!important;left:auto!important;right:auto!important;height:58px;margin:0!important;padding:0 20px!important;border-radius:999px!important;font-size:17px!important;font-weight:700!important;box-sizing:border-box;background:linear-gradient(135deg,#8e2a5a,#c65d8a)!important;color:#fff!important;border:0!important;box-shadow:0 8px 20px rgba(142,42,90,.3)!important}
.wc-page .wc-btn:active{transform:scale(.98)}
.wc-page .wc-btn:focus-visible{outline:2px solid #8e2a5a;outline-offset:3px}
.wc-ic{width:20px;height:20px;flex:none}
.wc-div{width:1px;height:22px;background:rgba(255,255,255,.5);flex:none}
.wc-btn-text{flex:1;text-align:left}
.wc-arrow{width:18px;height:18px;flex:none}
.wc-note{color:#a6597e;font-size:12px;margin-top:10px;font-weight:500;text-align:center}
.wc-hero-row{display:flex;align-items:flex-end;gap:10px;margin-bottom:0}
.wc-text{flex:1;min-width:0}
.wc-illus-wrap{width:108px;flex:none;position:relative;margin-bottom:4px}
.wc-illus-wrap svg{width:100%;height:auto;display:block}
body:has(.wc-page) .uhome .ua{display:none !important}
body:has(.wc-page) #nbell{display:flex!important;position:fixed!important;top:20px!important;right:24px!important;left:auto!important;z-index:3!important;background:rgba(255,255,255,.9)!important;color:#8e2a5a!important;border:0!important;box-shadow:0 2px 6px rgba(0,0,0,.08)!important}
`
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const CAR = '<svg class="wc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M5 17a2 2 0 104 0M15 17a2 2 0 104 0M5 17l1.5-5.5A2 2 0 018.4 10h7.2a2 2 0 011.9 1.5L19 17M7 10V7a1 1 0 011-1h8a1 1 0 011 1v3"/></svg>';
  const EDIT = '<svg class="wc-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
  const ARROW = '<svg class="wc-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';

  const hidden = new Set();
  let origBack = null;
  const headings = t => [...document.querySelectorAll('h1,h2,h3')].filter(el => el.textContent.trim() === t);
  const outerSame = el => { let e = el; while (e.parentElement && e.parentElement.textContent.trim() === el.textContent.trim() && e.parentElement.tagName !== 'BODY') e = e.parentElement; return e; };

  const leaveTheirs = () => {
    document.querySelectorAll('body *').forEach(el => {
      if (el.closest('.wc-top, .wc-page') || el.childElementCount > 3) return;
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

  const forcePink = b => {
    b.style.setProperty('background', 'linear-gradient(135deg,#8e2a5a,#c65d8a)', 'important');
    b.style.setProperty('color', '#fff', 'important');
    b.style.setProperty('border', '0', 'important');
    b.style.setProperty('box-shadow', '0 8px 20px rgba(142,42,90,.3)', 'important');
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
      box.prepend(top);

      const body = document.createElement('div');
      body.className = 'wc-body';
      head.textContent = 'Women only';
      head.classList.add('wc-title');
      const heroRow = document.createElement('div');
      heroRow.className = 'wc-hero-row';
      const textCol = document.createElement('div');
      textCol.className = 'wc-text';
      textCol.append(head);
      const tag = [...box.querySelectorAll('p,div,span')].find(el => el.childElementCount === 0 && /^Rides by women/.test(el.textContent.trim()));
      if (tag) { tag.classList.add('wc-tag'); textCol.append(tag); }
      heroRow.append(textCol);
      const illusWrap = document.createElement('div');
      illusWrap.className = 'wc-illus-wrap';
      illusWrap.innerHTML = '<svg viewBox="0 0 160 210" xmlns="http://www.w3.org/2000/svg"><ellipse cx="80" cy="198" rx="62" ry="9" fill="#f6cdd9" opacity=".6"/><path d="M52 150c5-16 15-26 28-26s23 10 28 26l7 40H45z" fill="#8e2a5a"/><circle cx="78" cy="58" r="26" fill="#e8b48f"/><path d="M58 52c0-17 9-30 20-30s20 13 20 30c0 5-1 9-3 13-2-12-9-20-17-20s-15 8-17 20c-2-4-3-8-3-13z" fill="#3d1126"/><path d="M96 46c11 5 17 17 17 32 0 22-6 55-8 78h-10c2-26 7-56 5-74-1-14-4-26-4-36z" fill="#3d1126"/><path d="M26 16c6 2 10 7 11 13M140 30c-5 3-8 8-8 14" stroke="#c65d8a" stroke-width="3" stroke-linecap="round" fill="none"/><path d="M132 54c4 4 4 10 0 14-4-4-4-10 0-14z" fill="#c65d8a"/></svg>';
      heroRow.append(illusWrap);
      body.append(heroRow);
      const rule = document.createElement('div');
      rule.className = 'wc-rule';
      body.append(rule);
      const actions = document.createElement('div');
      actions.className = 'wc-actions';
      body.append(actions);
      const buttons = [...box.querySelectorAll('button,a')];
      buttons.forEach(b => {
        const t = b.textContent.trim();
        if (/^Book a ride/.test(t)) { b.classList.add('wc-btn'); b.innerHTML = CAR + '<span class="wc-div"></span><span class="wc-btn-text">Book a ride</span>' + ARROW; forcePink(b); actions.append(b); }
        if (/^Post a ride/.test(t)) { b.classList.add('wc-btn'); b.innerHTML = EDIT + '<span class="wc-div"></span><span class="wc-btn-text">Post a ride</span>' + ARROW; forcePink(b); actions.append(b); }
      });
      const note = document.createElement('p');
      note.className = 'wc-note';
      note.textContent = 'Rides from women riders and drivers, shared with care.';
      body.append(note);
      top.after(body);
    }
  };
  new MutationObserver(paint).observe(document.body, { childList: true, subtree: true });
  paint();
})();
