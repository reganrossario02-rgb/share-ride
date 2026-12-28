document.getElementById("home").insertAdjacentHTML("beforeend", `
  <h3>Post a ride</h3>
  <select id="type" style="width:100%;padding:14px;border-radius:12px"><option value="car">Car</option><option value="bike">Bike</option></select>
  <input id="from" placeholder="From">
  <input id="to" placeholder="To">
  <input id="time" type="datetime-local">
  <input id="seats" type="number" placeholder="Seats">
  <input id="price" type="number" placeholder="Price per seat (Rs.)">
  <button onclick="postRide()">Post ride</button>
  <h3>Find a ride</h3>
  <input id="sfrom" placeholder="From">
  <input id="sto" placeholder="To">
  <button onclick="findRides()">Search</button>
  <div id="results"></div>
`);

async function postRide() {
  const body = {};
  for (const id of ["type", "from", "to", "time", "seats", "price"]) body[id] = $(id).value;
  const res = await fetch("/api/rides", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  alert(res.ok ? "Ride posted" : data.error);
}

async function findRides() {
  const query = new URLSearchParams({ from: $("sfrom").value, to: $("sto").value });
  const rides = await (await fetch("/api/rides?" + query)).json();
  $("results").textContent = rides.length ? "" : "No rides found";
  for (const r of rides) {
    const card = document.createElement("p");
    card.textContent = `${r.from_place} to ${r.to_place} | ${r.time} | ${r.vehicle_type} | ${r.name} | ${r.seats} seat(s) | Rs. ${r.price}`;
    $("results").append(card);
  }
}
