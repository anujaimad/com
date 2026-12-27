/*!
 * Copyright (c) 2026 Imad(TM) (Anuja Imad). All rights reserved.
 * The design, content, images, videos and code of this website belong entirely to Imad(TM).
 * No part of it may be copied, downloaded, republished, modified or reused without written permission.
 * Third-party libraries, and artwork or music by others, remain the property of their owners.
 */
/* Shared by the home page and the Projects page.
   1. One sound switch for the whole site, remembered between pages.
   2. "Drag to move" hint: shown only after 5 seconds without moving the page. */
(function () {
  "use strict";
  var root = document.documentElement, on = true, listeners = [];
  try { on = localStorage.getItem("sound") !== "off"; } catch (e) {}

  function apply() {
    if (window.Howler) window.Howler.mute(!on);
    listeners.forEach(function (fn) { fn(on); });
  }
  window.SiteSound = {
    get: function () { return on; },
    set: function (value) {
      on = !!value;
      try { localStorage.setItem("sound", on ? "on" : "off"); } catch (e) {}
      // leave a moment for the "turn off" sound to be heard
      if (on) apply(); else setTimeout(function () { if (!on) apply(); }, 180);
    },
    onChange: function (fn) { listeners.push(fn); }
  };
  if (window.Howler) window.Howler.mute(!on);

  // One player for the home page albums. It starts inside the tap itself, which iPhones require,
  // and nothing is downloaded until an album is chosen.
  var tune = null, current = "", done = null;
  window.SiteMusic = {
    play: function (src, onend) {
      if (!tune) {
        tune = new Audio();
        tune.addEventListener("ended", function () { var fn = done; window.SiteMusic.stop(current); if (fn) fn(); });
      }
      done = onend;
      if (current !== src) { current = src; tune.src = src; }
      try { tune.currentTime = 0; } catch (e) {}
      tune.muted = !on;
      tune.volume = 0.8;
      root.setAttribute("data-song", "");
      var p = tune.play();
      if (p) p.catch(function (e) { if (e.name === "AbortError" || current !== src) return; window.SiteMusic.stop(src); if (onend) onend(); });
    },
    // the stop button: whatever is playing, stop it
    halt: function () { if (tune) { tune.pause(); window.SiteMusic.stop(current); } },
    stop: function (src) {
      if (!tune || src !== current) return;
      tune.pause();
      current = "";
      done = null;
      root.removeAttribute("data-song");
    }
  };
  listeners.push(function (v) { if (tune) tune.muted = !v; });
  // another tab changed the switch
  window.addEventListener("storage", function (e) { if (e.key === "sound") { on = e.newValue !== "off"; apply(); } });

  var timer, down = null;
  function wait() {
    root.removeAttribute("data-hint");
    clearTimeout(timer);
    timer = setTimeout(function () { root.setAttribute("data-hint", ""); }, 5000);
  }
  function overDialog(e) { return e.target && e.target.closest && e.target.closest("dialog"); }
  window.addEventListener("pointerdown", function (e) { down = overDialog(e) ? null : { x: e.clientX, y: e.clientY }; }, true);
  window.addEventListener("pointermove", function (e) {
    if (down && Math.abs(e.clientX - down.x) + Math.abs(e.clientY - down.y) > 5) wait();
  }, true);
  ["pointerup", "pointercancel", "blur"].forEach(function (n) { window.addEventListener(n, function () { down = null; }, true); });
  window.addEventListener("wheel", function (e) { if (!overDialog(e)) wait(); }, { capture: true, passive: true });
  window.addEventListener("touchmove", function (e) { if (!overDialog(e)) wait(); }, { capture: true, passive: true });
  document.addEventListener("scroll", function (e) { if (!overDialog(e)) wait(); }, { capture: true, passive: true });
  wait();
})();

/* Content protection. It makes copying hard; no website can fully block a screenshot. */
(function () {
  "use strict";
  var root = document.documentElement, since = 0, HIDE_WHEN_AWAY = true;

  // never run inside someone else's page
  if (window.top !== window.self) { root.innerHTML = ""; return; }

  function stop(e) { e.preventDefault(); e.stopPropagation(); }
  ["contextmenu", "dragstart", "selectstart", "copy", "cut"].forEach(function (n) { document.addEventListener(n, stop, true); });

  function hide() { since = Date.now(); root.setAttribute("data-shield", ""); }
  function show() { root.removeAttribute("data-shield"); }

  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase(), cmd = e.metaKey || e.ctrlKey;
    // screenshot keys: Cmd+Shift+3/4/5, Win+Shift+S, Print Screen
    if ((e.metaKey && e.shiftKey) || k === "printscreen") hide();
    // save, print, view source, developer tools
    if ((cmd && !e.shiftKey && !e.altKey && (k === "s" || k === "p" || k === "u")) ||
        (e.metaKey && e.altKey && /^(Key)?[IJCU]$/.test(e.code)) ||
        (e.ctrlKey && e.shiftKey && /^Key[IJC]$/.test(e.code)) || k === "f12") stop(e);
  }, true);
  document.addEventListener("keyup", function (e) {
    if ((e.key || "").toLowerCase() !== "printscreen") return;
    hide();
    try { navigator.clipboard.writeText(""); } catch (x) {}
  }, true);
  document.addEventListener("pointermove", function (e) {
    if (Date.now() - since > 1500 && !e.metaKey && document.hasFocus()) show();
  }, true);
  document.addEventListener("pointerdown", function () { if (Date.now() - since > 600) show(); }, true);

  var TOUCH = window.matchMedia("(pointer: coarse)").matches;
  if (HIDE_WHEN_AWAY && TOUCH) {
    document.addEventListener("visibilitychange", function () { document.hidden ? hide() : show(); });
    window.addEventListener("pageshow", show);
  } else if (HIDE_WHEN_AWAY) {
    window.addEventListener("blur", function () {
      setTimeout(function () { if (!document.activeElement || document.activeElement.tagName !== "IFRAME") hide(); }, 0);
    });
    window.addEventListener("focus", show);
    document.addEventListener("visibilitychange", function () { document.hidden ? hide() : show(); });
  }
})();

/* Home page on phones: keep the whole profile card visible above the toolbar. */
(function () {
  "use strict";
  var root = document.documentElement;
  function card() { return document.querySelector(".orchestration.grid > .orchestration"); }
  function fit() {
    var c = card();
    if (!c) return false;
    root.style.removeProperty("--home-scale"); root.style.removeProperty("--home-shift"); root.style.removeProperty("--home-side");
    // measure the card as if the board had not been moved yet, so turning the phone never makes it jump
    var board = document.querySelector(".cursor-move"), r = c.getBoundingClientRect(), t = board && getComputedStyle(board).transform,
      m = t && t !== "none" ? new DOMMatrixReadOnly(t) : { m41: 0, m42: 0 };
    r = { left: r.left - m.m41, top: r.top - m.m42, width: r.width, height: r.height };
    var top = 16, room = window.innerHeight - top - 92, phone = window.innerWidth <= 860;
    if (!phone && r.height <= room && r.top >= 8) return true;
    // shrink a little when that is enough; never below a readable size. If it is still too tall,
    // start at the top of the card and let the visitor drag down.
    var k = Math.max(0.78, Math.min(1, room / r.height)), h = r.height * k;
    root.style.setProperty("--home-scale", k);
    root.style.setProperty("--home-shift", Math.round(top + Math.max(0, room - h) / 2 + h / 2 - (r.top + r.height / 2)) + "px");
    r = c.getBoundingClientRect();
    root.style.setProperty("--home-side", Math.round(window.innerWidth / 2 - (r.left - m.m41 + r.width / 2)) + "px");
    return true;
  }
  if (document.querySelector("#viewport")) return;
  var n = 0, t = setInterval(function () { if ((fit() && ++n > 6) || n++ > 60) clearInterval(t); }, 250);
  // the address bar of a phone sliding away is not a real change of size
  var w = window.innerWidth, hh = window.innerHeight;
  window.addEventListener("resize", function () {
    if (w === window.innerWidth && Math.abs(hh - window.innerHeight) < 130) return;
    w = window.innerWidth; hh = window.innerHeight; fit();
  });
})();

/* Moving the board by holding an album or a book must not count as a click on it. */
(function () {
  "use strict";
  var from = null, moved = false;
  window.addEventListener("pointerdown", function (e) { from = { x: e.clientX, y: e.clientY }; moved = false; }, true);
  window.addEventListener("pointermove", function (e) {
    if (from && Math.abs(e.clientX - from.x) + Math.abs(e.clientY - from.y) > 10) moved = true;
  }, true);
  window.addEventListener("click", function (e) {
    if (moved && e.detail && !e.target.closest("canvas, button, input, video, dialog")) { e.preventDefault(); e.stopPropagation(); }
    from = null; moved = false;
  }, true);
})();

/* Phones have no pointer to hover with: a tap opens a book, a second tap or a tap elsewhere closes it. */
(function () {
  "use strict";
  if (!window.matchMedia("(pointer: coarse)").matches) return;
  var open = null, BOOK = '[class*="transform-style:preserve-3d"]';
  function close(b) {
    b.classList.remove("book-open");
    setTimeout(function () { if (b !== open) b.classList.remove("book-3d"); }, 320);
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest(BOOK), was = open;
    open = null;
    if (was) close(was);
    if (!b || b === was) return;
    open = b;
    b.classList.add("book-3d");
    b.getBoundingClientRect(); // let the flat 3D pose be drawn first, so it turns instead of jumping
    b.classList.add("book-open");
  });
})();
