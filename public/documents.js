// Real uploads for Driving licence, Vehicle RC and Insurance
const docGo = go;
const DOCS = { 'Driving licence': 'licence', 'Vehicle RC': 'rc', 'Insurance': 'insurance' };
const DOC_TEXT = { pending: 'Uploaded, under review', verified: 'Verified', rejected: 'Rejected, upload again' };

go = async (t) => {
  await docGo(t);
  if (tab !== 'me') return;
  let list = [];
  try { list = await api('/api/documents'); } catch (e) {}
  if (tab !== 'me') return;
  [...$('m').querySelectorAll('button.row')].forEach((el) => {
    const a = el.getAttribute('onclick') || '';
    const name = Object.keys(DOCS).find((n) => a.includes("docs['" + n + "']"));
    if (!name) return;
    const kind = DOCS[name];
    const d = list.find((x) => x.kind === kind);
    const small = el.querySelector('small');
    if (small) small.textContent = d ? (DOC_TEXT[d.status] || 'Uploaded') : 'Tap to upload';
    el.onclick = () => pickDoc(kind);
  });
};

const shrinkPhoto = (file) => new Promise((ok, no) => {
  const url = URL.createObjectURL(file), im = new Image();
  im.onload = () => {
    const s = Math.min(1, 1400 / Math.max(im.width, im.height));
    const c = document.createElement('canvas');
    c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
    c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    ok(c.toDataURL('image/jpeg', 0.7));
  };
  im.onerror = () => { URL.revokeObjectURL(url); no(new Error('Could not read this photo. Try a JPG or PNG.')); };
  im.src = url;
});

function pickDoc(kind) {
  const f = document.createElement('input');
  f.type = 'file'; f.accept = 'image/*'; f.style.display = 'none';
  document.body.appendChild(f);
  f.addEventListener('cancel', () => f.remove());
  f.onchange = async () => {
    const file = f.files[0];
    f.remove();
    if (!file) return;
    if (!file.type.startsWith('image/')) return msg('Photos only', 'Please choose a photo of the document.');
    sheet('<h2 style="margin-top:0">Uploading...</h2><small>Please wait</small>');
    try {
      const image = await shrinkPhoto(file);
      await api('/api/documents', { kind, image });
      await go();
      msg('Uploaded', 'Your document is saved and under review.');
    } catch (e) { msg('Sorry', esc(e.message || 'Upload failed')); }
  };
  f.click();
}