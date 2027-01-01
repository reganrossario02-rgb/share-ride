// Photo-style icons for the four ride sections, matched by name
(() => {
  const ICONS = {
    'Women only': 'icons/women.png',
    'Tourist trips': 'icons/tourist.png',
    'Temple trips': 'icons/temple.png',
    'Airport & station': 'icons/airport.png'
  };
  const css = document.createElement('style');
  css.textContent = `.ti-box{width:96px!important;height:96px!important;padding:0!important;margin:0 auto!important;background:none!important;box-shadow:none!important;border-radius:22px;overflow:hidden;display:flex!important;align-items:center;justify-content:center}
.ti-box img{width:100%;height:100%;object-fit:cover;display:block;border-radius:22px}
@media(max-width:420px){.ti-box{width:80px!important;height:80px!important;border-radius:18px}.ti-box img{border-radius:18px}}`;
  document.head.append(css);
  const paint = () => {
    for (const tile of document.querySelectorAll('button, a')) {
      if (tile.querySelector('.ti-box')) continue;
      const names = Object.keys(ICONS).filter(n => tile.textContent.includes(n));
      const old = tile.querySelector('svg, img');
      if (names.length !== 1 || !old) continue;
      const holder = old.parentElement === tile ? document.createElement('span') : old.parentElement;
      if (holder === tile) old.before(holder);
      holder.innerHTML = `<img src="${ICONS[names[0]]}" alt="">`;
      if (holder !== old.parentElement || holder.parentElement === tile) holder.classList.add('ti-box');
      else holder.classList.add('ti-box');
      if (holder.parentElement === tile && !holder.querySelector('img')) holder.remove();
    }
  };
  new MutationObserver(paint).observe(document.body, { childList: true, subtree: true });
  paint();
})();
