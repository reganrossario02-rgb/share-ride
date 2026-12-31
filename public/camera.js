(() => {
  const native = HTMLInputElement.prototype.click;
  HTMLInputElement.prototype.click = function () {
    if (this.type !== 'file' || this.accept !== 'image/*' || !navigator.mediaDevices?.getUserMedia) return native.call(this);
    open(this);
  };
  function open(input) {
    const o = document.createElement('div');
    o.style.cssText = 'position:fixed;inset:0;z-index:99999;background:#000;color:#fff;text-align:center';
    o.innerHTML = `<video autoplay muted playsinline style="width:100%;height:100%;object-fit:contain"></video>
      <img hidden style="position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#000">
      <div data-f style="position:absolute;left:7%;right:7%;top:50%;transform:translateY(-50%);aspect-ratio:1.6;max-height:55%;border:2px solid #fff;pointer-events:none"></div>
      <button data-a="back" style="position:absolute;top:16px;left:12px;background:none;border:0;color:#fff;font-size:18px">&larr; Back</button>
      <p style="position:absolute;left:16px;right:16px;bottom:130px;margin:0;text-shadow:0 1px 3px #000">Make sure all details are visible and clear</p>
      <div data-live style="position:absolute;left:0;right:0;bottom:36px;height:72px">
        <button data-a="gallery" style="position:absolute;left:24px;top:14px;height:44px;padding:0 16px;border-radius:99px;border:0;background:#333;color:#fff">Gallery</button>
        <button data-a="shoot" aria-label="Take photo" disabled style="width:70px;height:70px;border-radius:50%;background:#fff;border:4px solid #000;outline:3px solid #fff"></button>
      </div>
      <div data-done hidden style="position:absolute;left:16px;right:16px;bottom:44px">
        <button data-a="retake" style="padding:12px 24px;margin:0 6px;border-radius:99px;border:1px solid #fff;background:#000;color:#fff">Retake</button>
        <button data-a="use" style="padding:12px 24px;margin:0 6px;border-radius:99px;border:0;background:#fff;color:#000">Use photo</button>
      </div>`;
    document.body.append(o);
    const q = s => o.querySelector(s), video = q('video'), img = q('img');
    let stream, photo, closed = false;
    const close = () => { closed = true; stream?.getTracks().forEach(t => t.stop()); o.remove(); };
    const review = on => { img.hidden = !on; q('[data-f]').hidden = on; q('[data-live]').hidden = on; q('[data-done]').hidden = !on; };
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1080 } } })
      .then(s => {
        if (closed) return s.getTracks().forEach(t => t.stop());
        stream = video.srcObject = s;
        video.onloadedmetadata = () => { q('[data-a=shoot]').disabled = false; };
      })
      .catch(() => { q('p').textContent = 'Camera not available. Allow camera access, or use Gallery.'; });
    o.onclick = e => {
      const a = e.target.dataset.a;
      if (a === 'back') { close(); input.dispatchEvent(new Event('cancel')); }
      if (a === 'gallery') { close(); native.call(input); }
      if (a === 'retake') review(false);
      if (a === 'shoot') {
        const c = document.createElement('canvas');
        c.width = video.videoWidth; c.height = video.videoHeight;
        c.getContext('2d').drawImage(video, 0, 0);
        c.toBlob(b => { photo = new File([b], 'document.jpg', { type: 'image/jpeg' }); img.src = URL.createObjectURL(b); review(true); }, 'image/jpeg', 0.92);
      }
      if (a === 'use') {
        const d = new DataTransfer();
        d.items.add(photo);
        close(); input.files = d.files; input.dispatchEvent(new Event('change'));
      }
    };
  }
})();
