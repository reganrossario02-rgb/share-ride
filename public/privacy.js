/* Warns while typing when a message could share contact details */
(() => {
  if (typeof contactCheck !== 'function') return;
  const skipIds = ['ph', 'pw', 'vr', 'ot', 'nm', 'sfPhone'];
  document.addEventListener('input', e => {
    const el = e.target;
    if (!el || !el.matches || !el.matches('input,textarea')) return;
    const type = (el.getAttribute('type') || 'text').toLowerCase();
    if (el.tagName === 'INPUT' && !['text', 'search'].includes(type)) return;
    if (skipIds.includes(el.id) || el.classList.contains('query')) return;
    const host = el.closest('.line') || el;
    let n = host.nextElementSibling;
    while (n && n.classList.contains('addr')) n = n.nextElementSibling;
    let hint = n && n.classList.contains('pv') ? n : null;
    const why = contactCheck(el.value);
    if (why) {
      if (!hint) {
        hint = document.createElement('small');
        hint.className = 'pv';
        hint.setAttribute('role', 'alert');
        hint.style.cssText = 'color:#d9534f;display:block;margin:2px 0 10px';
        host.after(hint);
      }
      hint.textContent = why;
      el.setAttribute('aria-invalid', 'true');
    } else {
      if (hint) hint.remove();
      el.removeAttribute('aria-invalid');
    }
  });
})();