/* Post ride opens only when the driver's documents allow it. Otherwise go to Account. */
(() => {
  let turn = 0;

  const previous = go;
  go = async t => {
    const mine = ++turn;
    if ((t || tab) !== 'post' || !me) return previous(t);
    let why = '';
    // the server still blocks posting if this check cannot run
    try { await api('/api/post-check'); } catch (e) { why = e.message || ''; }
    if (mine !== turn) return; // the user tapped something else meanwhile
    if (!/^(Upload these|Waiting for)/.test(why)) return previous(t);
    try { localStorage.setItem('role', 'offer'); } catch {} // show the Driving section
    await previous('me');
    msg(why.startsWith('Waiting') ? 'Approval pending' : 'Upload documents first', esc(why));
  };
})();
