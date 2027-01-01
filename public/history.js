/* Phone Back button: go to the previous screen inside the app instead of leaving it */
(() => {
  let guard = false, skip = 0, timer;
  const sheetOpen = () => { const s = document.getElementById('sh'); return !!s && s.classList.contains('on'); };
  const camera = () => document.querySelector('[data-a="back"]');
  const backPill = () => [...document.querySelectorAll('#m button')].find(b => /^\s*[\u2039<\u2190]?\s*back\s*$/i.test(b.textContent));
  const atHome = () => tab === 'home' && !sheetOpen() && !camera() && !backPill();

  // One extra history entry exists only while the person is away from Home
  const sync = () => {
    if (!atHome() && !guard) { history.pushState({ g: 1 }, ''); guard = true; }
    else if (atHome() && guard) { guard = false; skip++; history.back(); }
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(sync, 80); };

  function back() {
    const c = camera();
    if (c) return c.click();
    if (sheetOpen()) {
      const b = document.querySelector('#sb .back, #sb [aria-label="Back"]');
      return b ? b.click() : shut();
    }
    const p = backPill();
    if (p) return p.click();
    if (tab !== 'home') go('home');
  }

  addEventListener('popstate', () => {
    if (skip) { skip--; return; }
    if (!guard) return;
    guard = false;
    back();
    setTimeout(sync, 150);
  });
  new MutationObserver(later).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  later();
})();
