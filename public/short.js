/* Short place names and simple dates for ride lists */
window.shortPlace = (s) => {
  const first = String(s || "").split(",")[0].trim();
  const name = first.charAt(0).toUpperCase() + first.slice(1);
  return name.length > 30 ? name.slice(0, 29).trim() + "…" : name;
};
window.whenText = (t) => String(t || "").replace(/^0(\d)/, "$1");
