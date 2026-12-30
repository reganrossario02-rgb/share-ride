/* Asks every logged-in user for name, age and gender once */
(() => {
  let done = false;
  async function ask() {
    if (done || document.getElementById('dName')) return;
    let d;
    try { d = await api('/api/my-details'); } catch { return; }
    if (d.age) { done = true; return; }
    if (document.getElementById('dName')) return;
    sheet(`<h2 style="margin-top:0">About you</h2>
      <input id="dName" placeholder="Your name" maxlength="50" value="${esc(d.name || '')}">
      <input id="dAge" type="number" min="18" max="100" placeholder="Age">
      <select id="dGender"><option value="">Select gender</option><option>Male</option><option>Female</option><option>Other</option><option>Prefer not to say</option></select>
      <small id="dErr" role="alert"></small>
      <button class="main" id="dSave">Continue</button>`);
    document.getElementById('dSave').onclick = async () => {
      try {
        await api('/api/my-details', { name: $('dName').value, age: Number($('dAge').value), gender: $('dGender').value });
        done = true;
        shut();
        go(tab);
      } catch (e) { $('dErr').textContent = e.message; }
    };
  }
  const previous = go;
  go = async (t) => { await previous(t); ask(); };
  ask();
})();