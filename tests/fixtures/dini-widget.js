(function () {
  var tag = document.currentScript;
  var base = new URL(tag.src).origin;
  var business = tag.dataset.business || "rison";
  var portfolio = tag.dataset.portfolio || null;
  var dark = tag.dataset.theme || "auto";          // data-theme="light", "dark" or "auto"
  var darkCss = "#box{background:#162032;color:#e2e8f0}.m{background:#243248}.u{background:#115e59}" +
    "#wa{color:#2dd4bf}form{border-color:#2b3a52}input{background:#0b1220;color:#e2e8f0;border-color:#2b3a52}";
  var host = document.createElement("div");
  document.body.appendChild(host);
  var root = host.attachShadow({ mode: "open" });
  root.innerHTML =
    '<style>*{box-sizing:border-box;font-family:system-ui,sans-serif}' +
    'button{cursor:pointer;border:0;background:#0f766e;color:#fff;border-radius:999px;font-size:15px}' +
    '#open{position:fixed;right:16px;bottom:16px;z-index:99999;padding:14px 18px;box-shadow:0 4px 14px #0004}' +
    '#box{position:fixed;right:12px;bottom:12px;width:min(360px,calc(100vw - 24px));height:min(520px,80vh);' +
    'z-index:100000;background:#fff;color:#111;border-radius:16px;box-shadow:0 8px 30px #0005;' +
    'display:none;flex-direction:column;overflow:hidden}' +
    'header{background:#0f766e;color:#fff;padding:12px 14px;display:flex;justify-content:space-between;align-items:center}' +
    '#log{flex:1;overflow:auto;padding:12px}' +
    '.m{margin:6px 0;padding:9px 12px;border-radius:12px;white-space:pre-wrap;font-size:14px;background:#f1f5f9;max-width:90%}' +
    '.u{margin-left:auto;background:#ccfbf1}' +
    '#wa{display:block;text-align:center;padding:8px;color:#0f766e;font-weight:600;text-decoration:none;font-size:14px}' +
    'form{display:flex;gap:8px;padding:10px;border-top:1px solid #e2e8f0}' +
    'input{flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:999px;padding:10px 14px;font-size:16px}' +
    'form button{padding:0 16px}' +
    '' + '</style><style id="dk"></style>' +
    '<button id="open">Chat</button><div id="box" role="dialog" aria-label="Chat">' +
    '<header><b id="name">Chat</b><button id="close" aria-label="Close">✕</button></header>' +
    '<div id="log" aria-live="polite"></div><a id="wa" target="_blank" rel="noopener">Continue on WhatsApp</a>' +
    '<form><input maxlength="500" placeholder="Type your question" aria-label="Your question">' +
    '<button>Send</button></form></div>';
  var $ = function (s) { return root.querySelector(s); };
  var loaded = false;
  var html = document.documentElement, system = matchMedia("(prefers-color-scheme: dark)");
  function paint() {
    var t = dark === "page" ? html.getAttribute("data-theme") : dark;
    $("#dk").textContent = t === "dark" || (t !== "light" && system.matches) ? darkCss : "";
  }
  paint();
  if (system.addEventListener) system.addEventListener("change", paint);
  if (dark === "page") new MutationObserver(paint).observe(html, { attributes: true, attributeFilter: ["data-theme"] });

  // Sit above the site's own floating buttons (WhatsApp, enquiry list, cookie notice).
  var left = tag.dataset.side === "left";
  if (left) { $("#open").style.left = "16px"; $("#open").style.right = "auto"; $("#box").style.left = "12px"; $("#box").style.right = "auto"; }
  function place() {
    var btn = $("#open"), clear = 16, me = btn.getBoundingClientRect(), x1 = me.left, x2 = me.right;
    var list = document.querySelectorAll(".fabs, #ds-cookie, [data-dini-avoid]");
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      if (r.height && r.right > x1 && r.left < x2) clear = Math.max(clear, window.innerHeight - r.top + 10);
    }
    btn.style.bottom = clear + "px";
  }
  function watch() {
    var list = document.querySelectorAll(".fabs, #ds-cookie, [data-dini-avoid]");
    for (var i = 0; i < list.length; i++) {
      if (window.ResizeObserver) new ResizeObserver(place).observe(list[i]);
      new MutationObserver(place).observe(list[i], { attributes: true });
      list[i].addEventListener("transitionend", place);
    }
    place();
  }
  if (document.readyState === "complete") watch(); else window.addEventListener("load", watch);
  window.addEventListener("resize", place);
  function add(text, mine) {
    var d = document.createElement("div");
    d.className = mine ? "m u" : "m";
    d.textContent = text;               // textContent: never runs HTML
    $("#log").appendChild(d);
    $("#log").scrollTop = $("#log").scrollHeight;
    return d;
  }
  $("#open").onclick = function () {
    $("#box").style.display = "flex";
    if (loaded) return;
    loaded = true;
    fetch(base + "/api/config/" + business).then(function (r) { return r.json(); }).then(function (c) {
      $("#name").textContent = c.name; $("#wa").href = c.whatsapp; add(c.greeting);
    }).catch(function () { loaded = false; add("Chat is not available right now."); });
  };
  $("#close").onclick = function () { $("#box").style.display = "none"; };
  $("form").onsubmit = function (e) {
    e.preventDefault();
    var input = $("input"), text = input.value.trim();
    if (!text) return;
    input.value = ""; add(text, true);
    var wait = add("…");
    fetch(base + "/api/chat", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ business: business, portfolio: portfolio, message: text })
    }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (d) {
      wait.textContent = d.answer;
      $("#wa").href = d.whatsapp + "?text=" + encodeURIComponent("Hello! I have a question: " + text);
    }).catch(function () { wait.textContent = "Sorry, something went wrong. Please use WhatsApp."; });
  };
})();
