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
    if (/\b(call|ping|text|msg|message|dm)\s+(me|pannu|pannunga)\b|\b(my|en|enga)\s+(number|no|num|contact)\b|\b(number|contact)\s+(send|share|kudu|kodunga|anuppu)/.test(t)) return "Contact details can't be shared. Keep the talk in Share Ride.";
    var TA = { onnu: "1", ondru: "1", rendu: "2", irandu: "2", moonu: "3", moondru: "3", naalu: "4", naangu: "4", anju: "5", aindhu: "5", aaru: "6", ezhu: "7", ettu: "8", ombodhu: "9", onbathu: "9", poojyam: "0" };
    var n = t.replace(/\b[a-z]+\b/g, function (w) { return TA.hasOwnProperty(w) ? TA[w] : w; })
      .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine)\b/g, function (w) { return WORDS[w]; })
      .replace(/\bdouble\s*(\d)/g, "$1$1").replace(/\btriple\s*(\d)/g, "$1$1$1");
    var d = n.replace(/\b\d{1,2}[\/.\-]\d{1,2}[\/.\-]\d{2,4}\b/g, " ")
      .replace(/\b\d{1,2}:\d{2}(\s?(am|pm))?\b/g, " ")
      .replace(/\b(zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/g, function (w) { return WORDS[w]; })
      .replace(/(\d)[^a-z0-9\u0B80-\u0BFF₹]+(?=\d)/g, "$1").replace(/(\d)o(?=\d)/g, "$10");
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