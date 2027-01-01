/* Pickup code screen: rider sees the code, driver types it to start the ride */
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
    '<input id="pkCode" inputmode="numeric" maxlength="4" placeholder="4-digit code">' +
    '<small id="pkErr" role="alert"></small>' +
    '<button class="main" id="pkGo">Start ride</button><button class="main" onclick="shut()">Close</button>');
  document.getElementById("pkGo").onclick = async () => {
    try {
      await api("/api/bookings/" + x.id + "/start", { code: document.getElementById("pkCode").value.trim() });
      shut();
      msg("Ride started", "Have a safe trip.");
    } catch (e) { document.getElementById("pkErr").textContent = e.message; }
  };
};
