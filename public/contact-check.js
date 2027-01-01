(function (root) {
  var WORDS = { zero: "0", oh: "0", one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9" };
  var ADDRESS = "(street|st|road|rd|nagar|colony|avenue|lane|cross|layout|extension|main road)";
  var ADDR_MSG = "Home addresses can't be shared. Use a landmark or area name.";
  var DIG = [0x660, 0x6f0, 0x966, 0x9e6, 0xa66, 0xae6, 0xb66, 0xbe6, 0xc66, 0xce6, 0xd66];
  function clean(input) {
    var t = String(input == null ? "" : input).normalize("NFKC").toLowerCase();
    t = t.replace(/[\u200b-\u200f\u2060\ufe0f\u20e3\u00ad]/g, "");
    t = t.replace(/[\u0660-\u0669\u06f0-\u06f9\u0966-\u096f\u09e6-\u09ef\u0a66-\u0a6f\u0ae6-\u0aef\u0b66-\u0b6f\u0be6-\u0bef\u0c66-\u0c6f\u0ce6-\u0cef\u0d66-\u0d6f]/g, function (c) {
      var cp = c.codePointAt(0), i;
      for (i = 0; i < DIG.length; i++) if (cp >= DIG[i] && cp < DIG[i] + 10) return String(cp - DIG[i]);
      return c;
    });
    return t.replace(/(\d)[olisb](?=\d)/g, function (m, d) { return d + { o: "0", l: "1", i: "1", s: "5", b: "8" }[m.charAt(1)]; });
  }
  var UNITS = "zero one two three four five six seven eight nine onnu ondru rendu irandu moonu moondru munu naalu naangu anju aindhu aaru ezhu yezhu ettu ombodhu onbathu onbadhu poojyam pujyam sifar shunya ek paanch panch saat aath nau".split(" ");
  var TEENS = "ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen".split(" ");
  var TENS = "twenty thirty forty fourty fifty sixty seventy eighty ninety".split(" ");
  function near(a, b) {
    if (a === b) return true;
    if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
    var i = 0, j = 0, miss = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++miss > 1) return false;
      if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; }
    }
    return miss + (a.length - i) + (b.length - j) <= 1;
  }
  function kind(w) {
    var l = [[UNITS, "u"], [TEENS, "t"], [TENS, "y"]], k, i;
    for (k = 0; k < l.length; k++) for (i = 0; i < l[k][0].length; i++) if (near(w, l[k][0][i])) return l[k][1];
    return "";
  }
  // Spoken numbers: "nine two four five six twenty one forty four"
  function spokenNumber(t) {
    var toks = t.match(/[a-z\u0B80-\u0BFF]+|\d+/g) || [], run = 0, words = 0, mult = 1, prev = "", i, w, k;
    function reset() { run = 0; words = 0; mult = 1; prev = ""; }
    for (i = 0; i < toks.length; i++) {
      w = toks[i];
      if (/^\d+$/.test(w)) { run += w.length; prev = "d"; }
      else if (w === "double" || w === "triple") { mult = w === "double" ? 2 : 3; continue; }
      else if ((k = kind(w))) {
        words++;
        if (k === "u") run += prev === "y" ? 0 : mult;
        else run += 2;
        mult = 1; prev = k;
      } else if (w === "and" || w === "then" || w === "space") continue;
      else { reset(); continue; }
      if (words >= 2 && run >= 7) return true;
    }
    return false;
  }
  function check(input) {
    var t = clean(input);
    if (!t.trim()) return "";
    var squish = t.replace(/[^a-z0-9]/g, "");
    if (/(whatsapp|whatsap|watsapp|wtsapp|telegram|instagram|snapchat|gpay|googlepay|phonepe|paytm|callme|pingme|textme|mynumber|mycontact|mymobile|mynum)/.test(squish)) return "Chat apps and contact details can't be shared. Keep the talk in sharemyride.";
    if (spokenNumber(t)) return "Phone numbers can't be shared.";
    if (/[a-z0-9._%+-]+@[a-z0-9.-]+/.test(t) || /(^|\s)@[a-z0-9_.]{3,}/.test(t)) return "Email addresses, UPI IDs and handles can't be shared.";
    if (/(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|in|co|me|app|io|net|org|ly|link)\b)/.test(t)) return "Links can't be shared.";
    if (/\b(whats\s?app|whatsap|watsapp|telegram|instagram|insta|facebook|snapchat|gpay|g\s?pay|google\s?pay|phone\s?pe|paytm|upi)\b/.test(t)) return "Chat apps and payment IDs can't be shared. Payments stay inside sharemyride.";
    if (/\b(call|ping|text|msg|message|dm)\s+(me|pannu|pannunga)\b|\b(my|en|enga)\s+(number|no|num|contact)\b|\b(number|contact)\s+(send|share|kudu|kodunga|anuppu)/.test(t)) return "Contact details can't be shared. Keep the talk in sharemyride.";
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