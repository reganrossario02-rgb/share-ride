// "Women's Circle" look for the Women only page. Only changes the page whose heading reads "Women only".
(() => {
  const css = `
.wc-page{background:#fbf1f4!important;color:#3d1126!important;border-radius:24px;padding:0 0 28px!important;overflow:hidden;position:relative}
.wc-hero{position:relative;height:170px;background:linear-gradient(160deg,#c24a7d,#e58aa8);margin:-1px -1px 0;overflow:hidden}
.wc-hero svg.wave{position:absolute;left:0;bottom:-1px;width:100%;height:90px}
.wc-badge{position:absolute;top:18px;right:18px;display:inline-flex;align-items:center;gap:6px;padding:7px 14px;border-radius:999px;background:rgba(255,255,255,.92);color:#8e2a5a;font-size:12px;font-weight:600}
.wc-shield{position:absolute;left:50%;top:34px;transform:translateX(-50%);width:76px;height:88px}
.wc-title{font-size:28px!important;font-weight:700!important;text-align:center;color:#3d1126!important;margin:18px 0 4px!important;letter-spacing:-.01em}
.wc-tag{text-align:center;color:#8a5a6e;font-size:15px;margin:0 0 22px}
.wc-page .wc-btn{display:flex!important;align-items:center;justify-content:center;gap:10px;width:calc(100% - 40px)!important;margin:0 20px 12px!important;height:52px;border-radius:999px!important;font-size:16px!important;font-weight:600!important;box-shadow:none!important;text-align:center}
.wc-page .wc-solid{background:#b03d6c!important;color:#fff!important;border:0!important}
.wc-page .wc-line{background:transparent!important;color:#b03d6c!important;border:1.5px solid #d99ab3!important}
.wc-page .wc-btn:focus-visible{outline:2px solid #b03d6c;outline-offset:3px}
`;
  const style = document.createElement('style');
  style.textContent = css;
  document.head.append(style);

  const SHIELD = `<svg class="wc-shield" viewBox="0 0 76 88" aria-hidden="true">
    <path d="M38 4l30 11v25c0 22-13 36-30 44C21 76 8 62 8 40V15z" fill="#fff" fill-opacity=".95"/>
    <circle cx="38" cy="38" r="13" fill="none" stroke="#b03d6c" stroke-width="4"/>
    <path d="M38 51v16M30 60h16" stroke="#b03d6c" stroke-width="4" stroke-linecap="round"/></svg>`;
  const WAVE = `<svg class="wave" viewBox="0 0 400 120" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 60C80 20 160 20 220 52s120 40 180 6V120H0z" fill="#fbf1f4"/></svg>`;

  const find = (text) => [...document.querySelectorAll('h1,h2,h3')]
    .filter(el => el.childElementCount === 0 && el.textContent.trim() === text);

  const paint = () => {
    for (const head of find('Women only')) {
      if (head.dataset.wc) continue;
      head.dataset.wc = '1';
      let box = head.parentElement;
      for (let i = 0; i < 5 && box && ![...box.querySelectorAll('button,a')].some(b => /^Book a ride/.test(b.textContent.trim())); i++) box = box.parentElement;
      if (!box) continue;
      box.classList.add('wc-page');

      head.textContent = "Women\u2019s Circle";
      head.classList.add('wc-title');

      const hero = document.createElement('div');
      hero.className = 'wc-hero';
      hero.innerHTML = WAVE + SHIELD + '<span class="wc-badge">Women-only community</span>';
      box.prepend(hero);

      const tag = [...box.querySelectorAll('p,div,span')].find(el => el.childElementCount === 0 && /^Rides by women/.test(el.textContent.trim()));
      if (tag) tag.classList.add('wc-tag');

      for (const b of box.querySelectorAll('button,a')) {
        const t = b.textContent.trim();
        if (/^Book a ride/.test(t)) b.classList.add('wc-btn', 'wc-solid');
        if (/^Post a ride/.test(t)) b.classList.add('wc-btn', 'wc-line');
      }
    }
  };
  new MutationObserver(paint).observe(document.body, { childList: true, subtree: true });
  paint();
})();
