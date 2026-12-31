/* Account: document progress toward being able to post a ride */
(() => {
  const DOCS = [["licence", "Driving licence"], ["rc", "Vehicle RC"], ["insurance", "Insurance"]];
  const TEXT = { missing: "Not uploaded", pending: "Under review", verified: "Verified", rejected: "Rejected. Upload again" };
  const MARK = { missing: "", pending: "…", verified: "✓", rejected: "!" };
  const CLASS = { missing: "todo", pending: "wait", verified: "done", rejected: "bad todo" };
  const SCORE = { missing: 0, rejected: 0, pending: 0.5, verified: 1 };

  async function mount() {
    if (tab !== "me") return;
    const box = document.querySelector("#m .ap > .ap");
    if (!box || box.querySelector(".dp")) return;
    let list = [], ready = false;
    try { list = await api("/api/documents"); } catch (e) { return; }
    try { await api("/api/post-check"); ready = true; } catch (e) {}
    if (!box.isConnected || box.querySelector(".dp")) return;

    const status = (k) => { const s = (list.find((x) => x.kind === k) || {}).status; return s ? (SCORE[s] === undefined ? "pending" : s) : "missing"; };
    const rows = DOCS.map(([k, name]) => ({ k, name, s: status(k) }));
    const pct = ready ? 100 : Math.round(rows.reduce((n, r) => n + SCORE[r.s], 0) / rows.length * 100);
    const need = rows.filter((r) => r.s === "missing" || r.s === "rejected").map((r) => r.name);
    const wait = rows.filter((r) => r.s === "pending").map((r) => r.name);
    const note = ready
      ? "You can post rides now." + (wait.length ? " Still under review: " + wait.join(", ") + "." : "")
      : need.length ? "Upload " + need.join(", ") + " to start posting rides."
      : "Waiting for approval: " + wait.join(", ") + ". You can post once they are approved.";

    const el = document.createElement("div");
    el.className = "dp";
    el.innerHTML = '<div class="dp-top"><b>Ready to post rides</b><span class="dp-pct">' + pct + '%</span></div>' +
      '<div class="dp-bar"><i style="width:' + pct + '%"></i></div><small>' + esc(note) + '</small><ul class="dp-list">' +
      rows.map((r, i) => '<li class="' + CLASS[r.s] + '" data-k="' + r.k + '"><span class="dp-dot">' + (MARK[r.s] || (i + 1)) + '</span><b>' +
        esc(r.name) + '</b><span class="t">' + TEXT[r.s] + '</span></li>').join("") + "</ul>";
    el.querySelectorAll("li.todo").forEach((li) => { li.onclick = () => pickDoc(li.dataset.k); });
    box.prepend(el);
  }

  const previous = go;
  go = async (t) => { await previous(t); mount(); };
  mount();
})();
