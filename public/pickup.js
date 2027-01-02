/* Pickup code screen: rider sees the code, driver types it to start the ride */
(() => {
  const style = document.createElement('style');
  style.textContent = `
.pk-code{position:relative;width:226px;margin:14px auto 4px}
.pk-code .pk-cells{display:flex;gap:10px;justify-content:center;pointer-events:none}
.pk-code .pk-cell{width:48px;height:56px;border-radius:14px;background:var(--s);border:1px solid var(--l);color:var(--ink);display:grid;place-items:center;font-size:24px;font-weight:700;font-variant-numeric:tabular-nums;transition:border-color .15s,transform .15s}
.pk-code .pk-cell[data-filled]{border-color:var(--g)}
.pk-code .pk-cell[data-active]{border-color:var(--g);box-shadow:0 0 0 3px color-mix(in srgb,var(--g) 22%,transparent)}
.pk-code input{position:absolute;inset:0;width:100%;height:100%;opacity:0;border:0;padding:0;margin:0;font-size:16px;caret-color:transparent}
.pk-code.pk-err .pk-cell{border-color:#ff5d5d;animation:pk-shake .3s}
@keyframes pk-shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-5px)}75%{transform:translateX(5px)}}`;
  document.head.append(style);
})();

window.pickupSheet = async (x) => {
  let d;
  try { d = await api("/api/bookings/" + x.id + "/pickup"); }
  catch (e) { return msg("Not available", esc(e.message)); }
  if (d.started) return msg("Ride started", "Pickup was confirmed. Have a safe trip.");
  if (!x.mine) {
    return sheet('<h2 style="margin-top:0">Your pickup code</h2>' +
      '<b style="display:block;font-size:42px;letter-spacing:10px;margin:12px 0">' + esc(d.code) + '</b>' +
      '<small>Tell this code to the driver only when you get into the vehicle.</small>' +
      '<button class="main" onclick="shut()">Close</button>');
  }
  sheet('<h2 style="margin-top:0">Start ride</h2>' +
    '<small>Ask ' + esc(x.passenger) + ' for the 4-digit code when they get in.</small>' +
    '<div class="pk-code" id="pkCodeWrap"><div class="pk-cells" aria-hidden="true">' +
      '<span class="pk-cell"></span><span class="pk-cell"></span><span class="pk-cell"></span><span class="pk-cell"></span>' +
    '</div><input id="pkCode" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="one-time-code" aria-label="4-digit code"></div>' +
    '<small id="pkErr" role="alert"></small>' +
    '<button class="main" id="pkGo">Start ride</button><button class="main" onclick="shut()">Close</button>');
  const pkWrap = document.getElementById("pkCodeWrap");
  const pkInput = document.getElementById("pkCode");
  const pkCells = [...pkWrap.querySelectorAll(".pk-cell")];
  const paintPk = () => {
    const v = pkInput.value.replace(/\D/g, "").slice(0, 4);
    pkCells.forEach((c, i) => {
      c.textContent = v[i] || "";
      c.toggleAttribute("data-filled", !!v[i]);
      c.toggleAttribute("data-active", i === v.length && document.activeElement === pkInput);
    });
  };
  pkInput.addEventListener("input", paintPk);
  pkInput.addEventListener("focus", paintPk);
  pkInput.addEventListener("blur", paintPk);
  pkInput.focus();
  paintPk();
  document.getElementById("pkGo").onclick = async () => {
    try {
      await api("/api/bookings/" + x.id + "/start", { code: document.getElementById("pkCode").value.trim() });
      shut();
      msg("Ride started", "Have a safe trip.");
    } catch (e) {
      document.getElementById("pkErr").textContent = e.message;
      pkWrap.classList.remove("pk-err");
      void pkWrap.offsetWidth;
      pkWrap.classList.add("pk-err");
    }
  };
};
