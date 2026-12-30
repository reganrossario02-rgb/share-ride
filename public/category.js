/* Section pages: Women only, Tourist, Temple, Airport and station */
(() => {
  const INFO = {
    women: ['Women only', 'Rides by women, for women.'],
    tourist: ['Tourist trips', 'Plan a trip and share the cost.'],
    temple: ['Temple trips', 'Travel together to temples.'],
    airport: ['Airport and station', 'Share a ride to catch your flight or train.']
  };
  // soft pink cards, only inside the Women only section
  const style = document.createElement('style');
  style.textContent = `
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
  const set = c => { cat = c; document.body.dataset.section = c || ''; tag.hidden = !c; tag.textContent = c ? INFO[c][0] + ' \u2715' : ''; };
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
    m.innerHTML = `<div style="max-width:640px;margin:0 auto;padding-top:56px">
      <button class="pill">&lsaquo; Back</button>
      <h1>${INFO[c][0]}</h1><p style="color:var(--d)">${INFO[c][1]}</p>
      <button class="main">Book a ride</button>
      <button class="main">Post a ride</button></div>`;
    const [back, book, post] = m.querySelectorAll('button');
    back.onclick = () => { set(''); go('home'); };
    book.onclick = () => where();
    post.onclick = () => go('post');
  };
})();
