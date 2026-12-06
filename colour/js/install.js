// PWA install helper: registers the service worker and drives #installBtn / #installHelp.
(function () {
  "use strict";
  var deferred = null;
  var ua = navigator.userAgent || "";
  var isIOS = /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  var isStandalone = !!navigator.standalone ||
    !!(window.matchMedia && window.matchMedia("(display-mode: standalone)").matches);

  function el(id) { return document.getElementById(id); }
  function show(id) { var e = el(id); if (e) { e.hidden = false; e.style.removeProperty("display"); } }
  function hide(id) { var e = el(id); if (e) e.hidden = true; }
  function ready(fn) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn);
    else fn();
  }

  window.INSTALL = {
    canPrompt: function () { return !!deferred; },
    isStandalone: isStandalone,
    isIOS: isIOS
  };

  if (isStandalone) document.documentElement.classList.add("standalone");

  if (/^https?:$/.test(location.protocol) && "serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      try { navigator.serviceWorker.register("sw.js").catch(function () {}); } catch (e) {}
    });
  }

  window.addEventListener("beforeinstallprompt", function (ev) {
    ev.preventDefault();
    deferred = ev;
    ready(function () { show("installBtn"); });
  });

  window.addEventListener("appinstalled", function () {
    deferred = null;
    ready(function () { hide("installBtn"); });
  });

  var isMacSafari = /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua) && !(navigator.maxTouchPoints > 1);
  var web = /^https?:$/.test(location.protocol);
  ready(function () {
    if (web && (isIOS || isMacSafari) && !isStandalone) show("installBtn");
    var btn = el("installBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      if (deferred) {
        var p = deferred;
        try {
          p.prompt();
          Promise.resolve(p.userChoice).then(function (c) {
            if (c && c.outcome === "accepted") hide("installBtn");
            deferred = null;
          }).catch(function () {});
        } catch (e) {}
      } else {
        show("installHelp");
      }
    });
  });
})();
