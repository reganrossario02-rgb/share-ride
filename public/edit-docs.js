(() => {
  const pen = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/></svg> Edit';
  const run = () => {
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), found = [];
    while (walk.nextNode()) if (walk.currentNode.nodeValue.trim() === 'Replace') found.push(walk.currentNode);
    found.forEach(text => {
      const b = text.parentElement.closest('button,label');
      if (!b) return;
      const s = document.createElement('span');
      s.style.cssText = 'display:inline-flex;align-items:center;gap:4px';
      s.innerHTML = pen;
      text.replaceWith(s);
      b.style.cssText += ';width:auto;min-width:0;flex:0 0 auto;min-height:32px;height:32px;padding:0 12px;font-size:13px';
    });
  };
  new MutationObserver(run).observe(document.body, { childList: true, subtree: true });
  run();
})();