// Super admin page: sign-in, overview, users, user details, rides and review
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const when = (d) => (d ? new Date(d).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "Never");
const day = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { dateStyle: "medium" }) : "-");
const LABEL = { verified: "Verified", pending: "Waiting", rejected: "Rejected", none: "Not sent" };
const pill = (s) => { const v = s || "none"; return `<span class="pill s-${esc(v)}">${esc(LABEL[v] || v)}</span>`; };
const KIND = { licence: "Driving licence", rc: "Vehicle RC", insurance: "Insurance" };
const BOOK = { accepted: "Accepted", cancelled: "Cancelled", pending: "Waiting for driver", requested: "Requested", rejected: "Declined" };
const bookLabel = (s) => BOOK[s] || s || "-";
const CAT = { women: "Women only", tourist: "Tourist trips", temple: "Temple trips", airport: "Airport & station", "": "Daily rides" };

async function api(path, body) {
  const r = await fetch(path, { method: body ? "POST" : "GET", headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined, credentials: "same-origin" });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Something went wrong");
  return j;
}
function showDash(on) { $("login").hidden = on; $("dash").hidden = !on; }
function showTab(name) {
  document.querySelectorAll(".tabs button").forEach((x) => x.classList.toggle("on", x.dataset.tab === name));
  ["overview", "users", "rides", "review"].forEach((t) => { $("tab-" + t).hidden = t !== name; });
}

/* ---------- Overview ---------- */
function card(title, n, explain) {
  return `<div class="stat"><small>${esc(title)}</small><b>${esc(n ?? 0)}</b><p>${esc(explain)}</p></div>`;
}
async function loadOverview() {
  const o = await api("/api/admin/overview");
  const p = o.people, v = o.verify, d = o.docs, r = o.rides;
  const bookRows = (o.bookings || []).map((b) => `<div class="row"><span>${esc(bookLabel(b.status))}</span><span>${esc(b.n)}</span></div>`).join("")
    || `<p class="muted">No seat requests yet.</p>`;
  $("tab-overview").innerHTML = `
    <div class="cards">
      ${card("People who signed up", p.total_users, "Everyone with an account.")}
      ${card("Logged in at least once", p.logged_in, "People who have signed in.")}
      ${card("Active this week", p.active_7d, "Signed in during the last 7 days.")}
      ${card("Active today", p.active_today, "Signed in during the last 24 hours.")}
      ${card("Passengers verified", v.passengers_verified, "Passenger ID checked and approved by you.")}
      ${card("Drivers verified", v.drivers_verified, "Driver licence, RC and insurance approved.")}
      ${card("Waiting for your review", v.waiting_review, "Sent by users, not yet checked.")}
      ${card("Documents waiting", d.docs_waiting, "Licence, RC or insurance photos to check.")}
      ${card("Rides posted", r.rides_total, "All rides people have offered.")}
      ${card("Upcoming rides", r.rides_upcoming, "Rides that haven't left yet.")}
      ${card("Women-only rides", r.women_rides, "Rides posted in the Women only section.")}
      ${card("Rejected", v.rejected, "Checks you turned down.")}
    </div>
    <div class="sect"><h3>Seat requests by status</h3>${bookRows}</div>`;
  const total = (v.waiting_review || 0) + (d.docs_waiting || 0);
  $("reviewCount").textContent = total ? String(total) : "";
  $("reviewCount").hidden = !total;
}

/* ---------- Users ---------- */
let allUsers = [];
function passes(u, f) {
  if (f === "passenger") return u.passenger === "verified";
  if (f === "driver") return u.driver === "verified";
  if (f === "waiting") return u.passenger === "pending" || u.driver === "pending";
  if (f === "never") return !u.last_login;
  return true;
}
function renderUsers() {
  const q = $("search").value.trim().toLowerCase(), f = $("filter").value;
  const rows = allUsers.filter((u) => passes(u, f) && (!q || String(u.name || "").toLowerCase().includes(q) || String(u.phone || "").includes(q)));
  $("users").innerHTML = rows.length ? rows.map((u) => `<tr class="click" data-id="${esc(u.id)}">
    <td>${esc(u.name)}</td><td>${esc(u.phone)}</td><td>${esc(u.age ?? "-")}</td><td>${esc(u.gender ?? "-")}</td>
    <td>${pill(u.passenger)}</td><td>${pill(u.driver)}</td><td>${esc(u.rides_posted)}</td><td>${esc(u.bookings_made)}</td><td>${esc(when(u.last_login))}</td></tr>`).join("")
    : `<tr><td colspan="9" class="muted">Nobody matches.</td></tr>`;
}
async function loadUsers() { allUsers = await api("/api/admin/users"); renderUsers(); }

/* ---------- One person ---------- */
async function openUser(id) {
  const d = await api("/api/admin/user/" + id);
  const u = d.user;
  const verif = ["passenger", "driver"].map((role) => {
    const v = (d.verifications || []).find((x) => x.role === role) || {};
    const label = role === "driver" ? "Driver" : "Passenger";
    const extra = v.status ? `<small>Legal name: ${esc(v.legal_name)} · Email: ${esc(v.email)} · Phone: ${esc(v.phone)}${v.licence_expiry ? " · Licence expires " + esc(day(v.licence_expiry)) : ""}${v.reason ? " · Note: " + esc(v.reason) : ""}</small>` : `<small>Not sent yet.</small>`;
    const acts = v.status === "pending" ? `<div class="acts">
      <button class="ok" data-act="verified" data-uid="${esc(u.id)}" data-role="${esc(role)}">Approve</button>
      <button class="no" data-act="rejected" data-uid="${esc(u.id)}" data-role="${esc(role)}">Reject</button></div>` : "";
    return `<div class="card"><div><b>${label}</b> ${pill(v.status)}${extra}</div>${acts}</div>`;
  }).join("");
  const docs = (d.documents || []).map((x) => `<div class="card"><div><b>${esc(KIND[x.kind] || x.kind)}</b> ${pill(x.status)}
      <small>Uploaded ${esc(when(x.uploaded_at))}</small></div>
      <div class="acts"><button class="ok" data-doc="verified" data-uid="${esc(u.id)}" data-kind="${esc(x.kind)}">Approve</button>
      <button class="no" data-doc="rejected" data-uid="${esc(u.id)}" data-kind="${esc(x.kind)}">Reject</button></div></div>`).join("")
    || `<p class="muted">No documents uploaded.</p>`;
  const posted = (d.rides_posted || []).map((r) => `<div class="row"><span>${esc(r.from_place)} → ${esc(r.to_place)}</span><span>${esc(when(r.ride_time))} · ${esc(CAT[r.category] || r.category)}</span></div>`).join("") || `<p class="muted">No rides offered.</p>`;
  const booked = (d.bookings_made || []).map((b) => `<div class="row"><span>${esc(b.from_place)} → ${esc(b.to_place)}</span><span>${esc(bookLabel(b.status))} · ₹${esc(b.agreed_price)}</span></div>`).join("") || `<p class="muted">No seat requests.</p>`;
  $("detailBody").innerHTML = `
    <div class="hero"><h2>${esc(u.name)}</h2>
      <div class="row"><span>Phone</span><span>${esc(u.phone)}</span></div>
      <div class="row"><span>Age</span><span>${esc(u.age ?? "-")}</span></div>
      <div class="row"><span>Gender</span><span>${esc(u.gender ?? "-")}</span></div>
      <div class="row"><span>Last login</span><span>${esc(when(u.last_login))}</span></div>
      <div class="row"><span>Person number</span><span>${esc(u.id)}</span></div></div>
    <h2>Verification</h2>${verif}
    <h2>Documents</h2>${docs}
    <h2>Rides offered</h2><div class="sect">${posted}</div>
    <h2>Seat requests made</h2><div class="sect">${booked}</div>`;
  $("detail").hidden = false;
  $("detail").scrollTop = 0;
}

/* ---------- Rides ---------- */
async function loadRides() {
  const list = await api("/api/admin/rides");
  $("rides").innerHTML = list.length ? list.map((r) => `<tr>
    <td>#${esc(r.id)}</td><td>${esc(r.from_place)}</td><td>${esc(r.to_place)}</td><td>${esc(when(r.ride_time))}</td>
    <td>${esc(r.driver_name || "-")}</td><td>${esc(r.seats)}</td><td>₹${esc(r.price)}</td><td>${esc(CAT[r.category] || r.category)}</td><td>${esc(r.bookings)}</td></tr>`).join("")
    : `<tr><td colspan="9" class="muted">No rides yet.</td></tr>`;
}

/* ---------- Review ---------- */
async function loadReview() {
  const r = await api("/api/admin/review");
  $("queue").innerHTML = r.verifications.length ? r.verifications.map((x) => `<div class="card">
    <div><b>${esc(x.name)}</b> <span class="muted">· ${esc(x.role === "driver" ? "Driver" : "Passenger")}</span> ${pill(x.status)}
      <small>Legal name: ${esc(x.legal_name)} · Email: ${esc(x.email)} · Phone: ${esc(x.phone)}</small>
      <small>Sent ${esc(when(x.updated_at))}${x.reason ? " · Note: " + esc(x.reason) : ""}</small></div>
    ${x.status === "pending" ? `<div class="acts"><button class="ok" data-act="verified" data-uid="${esc(x.user_id)}" data-role="${esc(x.role)}">Approve</button>
      <button class="no" data-act="rejected" data-uid="${esc(x.user_id)}" data-role="${esc(x.role)}">Reject</button></div>` : ""}</div>`).join("")
    : `<p class="muted">Nothing waiting.</p>`;
  $("docs").innerHTML = r.documents.length ? r.documents.map((x) => `<div class="card">
    <div><b>${esc(KIND[x.kind] || x.kind)}</b> · ${esc(x.name)} ${pill(x.status)}<small>Uploaded ${esc(when(x.uploaded_at))}</small></div>
    ${x.status === "pending" ? `<div class="acts"><button class="ok" data-doc="verified" data-uid="${esc(x.user_id)}" data-kind="${esc(x.kind)}">Approve</button>
      <button class="no" data-doc="rejected" data-uid="${esc(x.user_id)}" data-kind="${esc(x.kind)}">Reject</button></div>` : ""}</div>`).join("")
    : `<p class="muted">No documents uploaded.</p>`;
}

async function refreshAll() { await Promise.all([loadOverview(), loadUsers(), loadRides(), loadReview()]); }

/* ---------- Actions (approve / reject) ---------- */
async function decide(btn) {
  let reason = "";
  const status = btn.dataset.act || btn.dataset.doc;
  if (status === "rejected") { reason = prompt("Reason (the user will see this):") || ""; if (!reason) return; }
  try {
    if (btn.dataset.act) await api("/api/admin/review", { userId: btn.dataset.uid, role: btn.dataset.role, status, reason });
    else await api("/api/admin/doc-review", { userId: btn.dataset.uid, kind: btn.dataset.kind, status });
    await refreshAll();
    if (!$("detail").hidden) await openUser(btn.dataset.uid);
  } catch (err) { alert(err.message); }
}

/* ---------- Wiring ---------- */
$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginErr").textContent = "";
  try {
    await api("/api/admin/login", { code: $("aid").value.trim(), password: $("apw").value });
    $("apw").value = "";
    showDash(true); showTab("overview"); await refreshAll();
  } catch (err) { $("loginErr").textContent = err.message; }
});
$("logout").addEventListener("click", async () => { await api("/api/admin/logout", {}); showDash(false); $("detail").hidden = true; });
document.querySelectorAll(".tabs button").forEach((b) => b.addEventListener("click", () => showTab(b.dataset.tab)));
$("search").addEventListener("input", renderUsers);
$("filter").addEventListener("change", renderUsers);
$("users").addEventListener("click", (e) => { const tr = e.target.closest("tr[data-id]"); if (tr) openUser(tr.dataset.id).catch((err) => alert(err.message)); });
$("closeDetail").addEventListener("click", () => { $("detail").hidden = true; });
$("detailBody").addEventListener("click", (e) => { const b = e.target.closest("button[data-act],button[data-doc]"); if (b) decide(b); });
$("queue").addEventListener("click", (e) => { const b = e.target.closest("button[data-act]"); if (b) decide(b); });
$("docs").addEventListener("click", (e) => { const b = e.target.closest("button[data-doc]"); if (b) decide(b); });
$("today").textContent = "  ·  " + new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });

api("/api/admin/me").then(async (j) => { showDash(!!j.admin); if (j.admin) { showTab("overview"); await refreshAll(); } }).catch(() => showDash(false));
