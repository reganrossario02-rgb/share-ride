/* Post ride opens only after the driver's documents are uploaded. Otherwise go to Account. */
(() => {
  const NEED = { licence: 'Driving licence', rc: 'Vehicle RC', insurance: 'Insurance' };
  let turn = 0;

  const previous = go;
  go = async t => {
    const mine = ++turn;
    if ((t || tab) !== 'post' || !me) return previous(t);
    let list;
    // if the check fails, the server still blocks posting without documents
    try { list = await api('/api/documents'); } catch { list = null; }
    if (mine !== turn) return; // the user tapped something else meanwhile
    const missing = list ? Object.keys(NEED).filter(k => !list.some(d => d.kind === k && d.status !== 'rejected')) : [];
    if (!missing.length) return previous(t);
    try { localStorage.setItem('role', 'offer'); } catch {} // show the Driving section
    await previous('me');
    msg('Upload documents first', 'To post a ride, add: ' + missing.map(k => NEED[k]).join(', ') + '.');
  };
})();
