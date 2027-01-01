// Super admin page: sign-in, counts, users and verification review
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const when = (d) => (d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Never");
const pill = (s) => { const v = s || "none"; const label = { verified: "Verified", pending: "Pending", rejected: "Rejected", none: "Not sent" }[v] || v; return `<span class="pill s-${esc(v)}">${esc(label)}</span>`; };

async function api(path, body) {
  const r = await fetch(path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong");
  return j;
}

function showDash(on) { $("login").hidden = on; $("dash").hidden = !on; }

async function load() {
  const [s, u, v] = await Promise.all([api("/api/admin/summary"), api("/api/admin/users"), api("/api/admin/verifications")]);
  $("stats").innerHTML = [
    ["Registered users", s.total], ["Have logged in", s.logged_in], ["Active in 7 days", s.active_7d],
    ["Verified", s.verified], ["Pending review", s.pending], ["Rejected", s.rejected]
  ].map(([k, n]) => `<div class="stat"><span>${esc(k)}</span><b>${esc(n)}</b></div>`).join("");
  $("users").innerHTML = u.length ? u.map((x) => `<tr>
    <td>${esc(x.name)}</td><td>${esc(x.phone)}</td><td>${esc(x.age ?? "-")}</td><td>${esc(x.gender ?? "-")}</td>
    <td>${pill(x.passenger)}</td><td>${pill(x.driver)}</td><td>${esc(when(x.last_login))}</td></tr>`).join("")
    : `<tr><td colspan="7" class="muted">No users yet.</td></tr>`;
  $("queue").innerHTML = v.length ? v.map((x) => `<div class="card">
    <div><b>${esc(x.name)}</b> <span class="muted">· ${esc(x.role)}</span> ${pill(x.status)}
      <small>Legal name: ${esc(x.legal_name)} · Email: ${esc(x.email)} · Phone: ${esc(x.phone)}</small>
      <small>Updated ${esc(when(x.updated_at))}${x.reason ? " · Note: " + esc(x.reason) : ""}</small></div>
    <div class="acts">
      <button class="ok" data-act="verified" data-id="${esc(x.user_id)}" data-role="${esc(x.role)}">Approve</button>
      <button class="no" data-act="rejected" data-id="${esc(x.user_id)}" data-role="${esc(x.role)}">Reject</button>
    </div></div>`).join("") : `<p class="muted">Nothing to review.</p>`;
}

$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginErr").textContent = "";
  try {
    await api("/api/admin/login", { code: $("aid").value.trim(), password: $("apw").value });
    $("apw").value = "";
    showDash(true); await load();
  } catch (err) { $("loginErr").textContent = err.message; }
});

$("logout").addEventListener("click", async () => { await api("/api/admin/logout", {}); showDash(false); });

document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x === b));
  $("tab-users").hidden = b.dataset.tab !== "users";
  $("tab-verify").hidden = b.dataset.tab !== "verify";
}));

$("queue").addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-act]");
  if (!b) return;
  const status = b.dataset.act;
  let reason = "";
  if (status === "rejected") { reason = prompt("Reason for rejection (shown to the user):") || ""; if (!reason) return; }
  try { await api("/api/admin/review", { userId: b.dataset.id, role: b.dataset.role, status, reason }); await load(); }
  catch (err) { alert(err.message); }
});

/* tab switching is handled above; this keeps the queue tab name in sync with the buttons */
api("/api/admin/me").then(async (j) => { showDash(!!j.admin); if (j.admin) await load(); }).catch(() => showDash(false));
