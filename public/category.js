/* Section pages: Women only, Tourist, Temple, Airport and station */
(() => {
  const IMG = { temple: '/temple.png' };
  const INFO = {
    women: ['Women only', 'Rides by women, for women.'],
    tourist: ['Tourist trips', 'Plan a trip and share the cost.'],
    temple: ['Temple trips', 'Travel together to temples.'],
    airport: ['Airport and station', 'Share a ride to catch your flight or train.']
  };
  // soft pink cards, only inside the Women only section
  const style = document.createElement('style');
  style.textContent = `
html body #m button.cat-back{display:grid;place-items:center;width:44px!important;min-width:0;height:44px;margin:0 0 26px!important;padding:0!important;border-radius:50%!important;border:0!important;background:rgba(255,255,255,.9)!important;color:#8e2a5a!important;font-size:20px;box-shadow:0 2px 6px rgba(0,0,0,.08)!important}
body[data-section="temple"] #m{background:linear-gradient(180deg,#faf8ef,#ffffff)!important}
.cat-hero{position:relative;display:flex;align-items:flex-start;justify-content:space-between;gap:16px;margin-bottom:22px}
.cat-hero-text{flex:1;min-width:0}
.cat-hero-text h1{margin:0 0 6px}
.cat-sub{margin:0;color:var(--d)}
.cat-hero-img{width:128px;height:128px;object-fit:contain;flex:none;border-radius:16px;margin-top:4px}
body[data-section="temple"] .cat-hero-text h1{color:#1f4d2b}
body[data-section="temple"] .cat-sub{color:#4b6b4f}
.cat-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
body[data-section="women"] .ride{position:relative;background:#fdf6f8!important;border:1px solid #e8bccb!important;color:#3d1126!important;box-shadow:none!important;padding-top:30px!important}
body[data-section="women"] .ride small{color:#8a5a6e!important}
body[data-section="women"] .ride .price{color:#b03d6c!important}
body[data-section="women"] .ride::after{content:"Women only";position:absolute;top:9px;left:14px;font-size:11px;font-weight:600;color:#b03d6c;background:#fff;border:1px solid #e8bccb;border-radius:99px;padding:2px 9px}`;
  document.head.append(style);

  let cat = '';
  const tag = document.createElement('button');
  tag.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:8px;z-index:999;padding:6px 14px;border-radius:99px;background:var(--g);color:var(--gt);font-weight:700;font-size:13px';
  tag.hidden = true;
  document.body.append(tag);
  const set = c => { cat = c; document.body.dataset.section = c || ''; tag.hidden = true; tag.textContent = ''; };
  tag.onclick = () => { set(''); shut(); go('home'); };

  /* every ride request made inside a section carries that section */
  const send = window.fetch.bind(window);
  window.fetch = (url, opt) => {
    if (cat && typeof url === 'string') {
      if (opt?.method === 'POST' && (url === '/api/rides' || url === '/api/nearby'))
        opt = { ...opt, body: JSON.stringify({ ...JSON.parse(opt.body), category: cat }) };
      else if (url.startsWith('/api/rides?')) url += '&category=' + cat;
    }
    return send(url, opt);
  };
  /* leaving through Home or the menu goes back to normal rides */
  document.addEventListener('click', e => { if (e.target.closest('[data-go], .uhome')) set(''); }, true);

  window.openCat = c => {
    set(c);
    const m = document.getElementById('m');
    m.innerHTML = `<div style="max-width:640px;margin:0 auto;padding:18px 20px 0">
      <button type="button" class="cat-back" aria-label="Back"><span aria-hidden="true">&#8249;</span><span class="cat-sr">Back</span></button>
      <div class="cat-hero">
        <div class="cat-hero-text"><h1>${INFO[c][0]}</h1><p class="cat-sub">${INFO[c][1]}</p></div>
        ${IMG[c] ? `<img class="cat-hero-img" src="${IMG[c]}" alt="">` : ''}
      </div>
      <button class="main">Book a ride</button>
      <button class="main">Post a ride</button></div>`;
    const [back, book, post] = m.querySelectorAll('button');
    back.onclick = () => { set(''); go('home'); };
    book.onclick = () => where();
    post.onclick = () => go('post');
  };
})();
