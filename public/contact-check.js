(function (root) {
  var WORDS = { zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };
  var ADDRESS = "(street|st|road|rd|nagar|colony|avenue|lane|cross|layout|extension|main road)";
  var ADDR_MSG = "Home addresses can't be shared. Use a landmark or area name.";
  function check(input) {
    var t = String(input == null ? "" : input).toLowerCase();
    if (!t.trim()) return "";
    if (/[a-z0-9._%+-]+@[a-z0-9.-]+/.test(t) || /(^|\s)@[a-z0-9_.]{3,}/.test(t)) return "Email addresses, UPI IDs and handles can't be shared.";
    if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|co|me|app|io|net|org|ly|link)\b)/.test(t)) return "Links can't be shared.";
    if (/\b(whats\s?app|whatsap|watsapp|telegram|instagram|insta|facebook|snapchat|gpay|g\s?pay|google\s?pay|phone\s?pe|paytm|upi)\b/.test(t)) return "Chat apps and payment IDs can't be shared. Payments stay inside Share Ride.";
    var d = t.replace(/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/g, " ")
      .replace(/\b\d{1,2}:\d{2}(\s?(am|pm))?\b/g, " ")
      .replace(/\b(zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/g, function (w) { return WORDS[w]; })
      .replace(/(\d)[\s().\-_\/,]+(?=\d)/g, "$1");
    if (/\d{9,}/.test(d)) return "Phone numbers can't be shared.";
    if (/\b(door|house|flat|plot|apartment|apt|villa|block)\s*(no\.?|number|#)?\s*[\d-]+[a-z]?\b/.test(t)) return ADDR_MSG;
    if (new RegExp("\\b\\d{1,4}[a-z]?\\s*,\\s*[a-z. ]{2,30}\\s" + ADDRESS + "\\b").test(t)) return ADDR_MSG;
    if (new RegExp("\\b\\d+[\\/-]\\d+[a-z]?\\s+[a-z. ]{2,30}\\s" + ADDRESS + "\\b").test(t)) return ADDR_MSG;
    if (new RegExp("\\b(no\\.?|#)\\s*\\d+[a-z]?[\\s,]+[a-z. ]{2,30}\\s" + ADDRESS + "\\b").test(t)) return ADDR_MSG;
    return "";
  }
  if (typeof module !== "undefined" && module.exports) module.exports = check;
  else root.contactCheck = check;
})(this);