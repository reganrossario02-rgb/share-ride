/* Post ride: stops on the way. The stop box opens in the bottom sheet, so the ride form's own fields stay as they were. */
(() => {
  let list = [];
  const el = (tag, text, css) => { const e = document.createElement(tag); if (text) e.textContent = text; if (css) e.style.cssText = css; return e; };
  const pill = 'padding:8px 14px;border-radius:99px;border:1px solid var(--l);background:var(--bg);color:inherit;font-weight:600;font-size:13px;margin:0 8px 8px 0';

  function draw(box) {
    box.textContent = '';
    box.append(el('b', 'Stops on the way (optional)', 'display:block;font-size:13px;margin:6px 0 8px'));
    list.forEach((name, i) => {
      const b = el('button', (i + 1) + '. ' + name + '  \u00d7', pill);
      b.type = 'button';
      b.setAttribute('aria-label', 'Remove stop ' + name);
      b.onclick = () => { list.splice(i, 1); draw(box); };
      box.append(b);
    });
    if (list.length < 5) {
      const add = el('button', '+ Add stop', pill);
      add.type = 'button';
      add.onclick = () => ask(box);
      box.append(add);
    }
    box.append(el('small', 'Add them in the order you will pass them.', 'display:block;margin-bottom:6px'));
  }

  function ask(box) {
    sheet('<h2 style="margin-top:0">Add a stop</h2><input id="stopname" type="text" maxlength="100" placeholder="Stop location"><button class="main" id="stopok" type="button">Add</button>');
    const input = document.getElementById('stopname');
    document.getElementById('stopok').onclick = () => {
      const name = input.value.trim();
      if (name.length < 2) return input.focus();
      list.push(name);
      shut();
      draw(box);
    };
    input.focus();
  }

  function place() {
    const card = document.querySelector('#m .pp-wrap .pp-card');
    if (!card || card.querySelector('.st-box')) return;
    const box = el('div');
    box.className = 'st-box';
    card.append(box);
    draw(box);
  }

  /* send the stops with the new ride, and clear them once it is posted */
  const send = window.fetch.bind(window);
  window.fetch = async (url, opt) => {
    if (url !== '/api/rides' || opt?.method !== 'POST') return send(url, opt);
    const res = await send(url, { ...opt, body: JSON.stringify({ ...JSON.parse(opt.body), stops: list }) });
    if (res.ok) { list = []; const box = document.querySelector('#m .st-box'); if (box) draw(box); }
    return res;
  };

  new MutationObserver(place).observe(document.getElementById('m'), { childList: true, subtree: true });
  place();
})();
