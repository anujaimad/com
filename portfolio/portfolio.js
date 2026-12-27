/*!
 * Copyright (c) 2026 Imad(TM) (Anuja Imad). All rights reserved.
 * The design, content, images, videos and code of this website belong entirely to Imad(TM).
 * No part of it may be copied, downloaded, republished, modified or reused without written permission.
 * Third-party libraries, and artwork or music by others, remain the property of their owners.
 */
/* Portfolio: renders projects.js, opens a project in a dialog, lightbox for photos.
   To add a project: add an entry to projects.js (see README in this folder). */
(function () {
  "use strict";

  var data = null;
  var current = null;      // project currently open
  var lbIndex = 0;         // index inside current.gallery

  var $ = function (id) { return document.getElementById(id); };
  var grid = $("grid"), stats = $("stats"), logos = $("logos");
  var pdialog = $("project-dialog"), lb = $("lightbox");
  var lbImg = $("lb-img"), lbCap = $("lb-cap");

  function h(tag, attrs, kids) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "text") n.textContent = attrs[k];
      else if (k === "html") n.innerHTML = attrs[k];
      else if (k === "class") n.className = attrs[k];
      else n.setAttribute(k, attrs[k]);
    });
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }

  var ICON_PLAY = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4.8v14.4a.8.8 0 0 0 1.2.7l11.3-7.2a.8.8 0 0 0 0-1.4L8.2 4.1A.8.8 0 0 0 7 4.8z" fill="currentColor"/></svg>';

  // optional per-project cover look: { fit, position, background }
  function styleCover(box, img, p) {
    var s = p.cover_style;
    if (!s || !img) return;
    if (s.fit) { img.style.objectFit = s.fit; if (s.fit === "contain") img.style.padding = s.padding || "8%"; }
    if (s.position) img.style.objectPosition = s.position;
    if (s.background) box.style.background = s.background;
  }

  // the home page's own button, dashed line and badge styles
  var BTN = "inline-flex items-center justify-center whitespace-nowrap font-medium ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 bg-secondary text-secondary-foreground hover:bg-secondary/80 h-9 rounded-md px-3 text-sm gap-2";
  var LINE = "h-[1px] w-full shrink mix-blend-multiply dark:mix-blend-lighten bg-transparent border-t-[1px] border-dashed line";
  var BADGE = "inline-flex items-center rounded-lg border px-2.5 py-0.5 h-fit border-secondary bg-secondary/40 tabular text-xs font-normal text-muted-foreground w-fit";
  var ICON_FOLDER = '<svg class="w-5 h-5" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/></svg>';

  var ICON_OUT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 7h9v9M17 7 7 17"/></svg>';

  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }

  function counts(p) {
    return {
      photos: (p.gallery || []).length,
      films: (p.videos || []).length
    };
  }

  function renderStats(list) {
    var photos = 0, films = 0;
    list.forEach(function (p) { var c = counts(p); photos += c.photos; films += c.films; });
    stats.innerHTML = "";
    [["Projects", list.length], ["Photos", photos], ["Films", films]].forEach(function (s) {
      stats.appendChild(h("li", { class: BTN }, [h("b", { text: s[1] + "+" }), document.createTextNode(" " + s[0])]));
    });
  }

  // Right side of a project box: a film that plays while the pointer is on it,
  // a photo, or (when there is neither) a panel with the project name.
  function mediaFor(p) {
    var v = p.preview, box;
    if (v && v.video) {
      var video = h("video", { src: v.video, poster: v.poster || "", preload: "none", loop: "", playsinline: "", width: v.width, height: v.height, "aria-label": p.title + " film", controlslist: "nodownload noremoteplayback", disablepictureinpicture: "" });
      video.style.aspectRatio = v.width + " / " + v.height;
      box = h("div", { class: "media" + (v.height > v.width ? " tall" : "") }, [video, h("img", { class: "thumb", src: v.poster || "", alt: "", draggable: "false" }), h("span", { class: "play", "aria-hidden": "true", html: ICON_PLAY })]);
      var start = function () { startFilm(video); };
      var stop = function () { video.pause(); try { video.currentTime = 0; } catch (e) {} };
      video.addEventListener("playing", function () { if (!video.paused) box.classList.add("on"); });
      video.addEventListener("pause", function () { box.classList.remove("on"); });
      if (window.matchMedia("(hover: hover)").matches) {
        box.addEventListener("mouseenter", start);
        box.addEventListener("mouseleave", stop);
      } else {
        // phones and tablets: tap to play, tap again to stop; it also stops when scrolled away
        box.tapFilm = function () { video.paused ? start() : stop(); };
        if ("IntersectionObserver" in window) new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (!e.isIntersecting && !video.paused) stop(); });
        }, { threshold: 0.2 }).observe(video);
      }
      box.stopFilm = stop;
    } else if ((v && v.image) || p.cover) {
      box = h("div", { class: "media" }, [h("img", { src: (v && v.image) || p.cover, alt: p.title, loading: "lazy" })]);
    } else {
      box = h("div", { class: "media" }, [h("div", { class: "nameplate", "aria-hidden": "true", text: p.title })]);
    }
    return box;
  }

  function renderCards(list) {
    grid.innerHTML = "";
    if (!list.length) {
      grid.appendChild(h("p", { class: "empty", text: "Projects will appear here soon." }));
      return;
    }
    list.forEach(function (p) {
      var media = mediaFor(p);
      var view = h("button", { class: BTN + " view", type: "button", "aria-label": "View " + p.title, html: ICON_FOLDER + "<span>View project</span>" });
      var open = function () { if (media.stopFilm) media.stopFilm(); openProject(p.id, true); };
      view.addEventListener("click", open);
      media.addEventListener("click", media.tapFilm || open);
      grid.appendChild(h("section", { class: "panel row", "aria-label": p.title }, [
        h("div", { class: "info" }, [
          h("div", { class: "head" }, [
            h("span", { class: "rounded-sm square", "aria-hidden": "true", style: "background:" + (p.color || "#1798D5") }),
            h("div", null, [h("h2", { class: "text-base font-medium", text: p.title }), h("p", { class: "text-sm text-muted-foreground", text: p.tagline || "" })])
          ]),
          h("div", { class: LINE }),
          p.objective ? h("p", { class: "text-base leading-relaxed", text: p.objective }) : null,
          p.highlights ? h("ul", { class: "points text-sm text-muted-foreground" }, p.highlights.map(function (t) { return h("li", { text: t }); })) : null,
          h("div", { class: "badges" }, (p.kind || []).slice(0, 3).map(function (k) { return h("span", { class: BADGE, text: k }); })),
          view
        ]),
        media
      ]));
    });
  }

  // one continuous line: the set of logos is repeated so the loop has no gap
  function renderLogos(list) {
    logos.innerHTML = "";
    if (!list || !list.length) { logos.closest(".worked").hidden = true; return; }
    var perHalf = Math.max(1, Math.ceil(16 / list.length));
    for (var half = 0; half < 2; half++) {
      var ul = h("ul", { class: "set" });
      for (var n = 0; n < perHalf; n++) list.forEach(function (l) {
        var copy = half > 0 || n > 0;
        ul.appendChild(h("li", copy ? { "aria-hidden": "true" } : null, [
          h("img", { class: "on-light", src: l.src, alt: copy ? "" : l.name, draggable: "false" }),
          h("img", { class: "on-dark", src: l.src_dark || l.src, alt: copy ? "" : l.name, draggable: "false" })
        ]));
      });
      logos.appendChild(ul);
    }
    logos.style.animationDuration = perHalf * list.length * 7 + "s";
  }

  function openProject(id, pushHash) {
    var p = data.projects.filter(function (x) { return x.id === id; })[0];
    if (!p) return;
    current = p;
    $("pd-kind").textContent = (p.kind || []).join(" · ");
    var title = $("pd-title"); title.textContent = "";
    if (p.link && /^https:\/\//.test(p.link)) {
      title.appendChild(h("a", { href: p.link, target: "_blank", rel: "noopener noreferrer", title: "Open the " + p.title + " website", html: "<span></span>" + ICON_OUT }));
      title.querySelector("span").textContent = p.title;
    } else title.textContent = p.title;
    $("pd-desc").textContent = p.description || p.tagline || "";

    var cover = $("pd-cover"); cover.innerHTML = "";
    var pic = (p.preview && (p.preview.poster || p.preview.image)) || p.cover;
    if (pic) cover.appendChild(h("img", { src: pic, alt: "", draggable: "false" }));
    cover.hidden = !pic;

    var vwrap = $("pd-videos-wrap"), vbox = $("pd-videos"); vbox.innerHTML = "";
    (p.videos || []).forEach(function (v) {
      var video = h("video", { controls: "", controlslist: "nodownload noremoteplayback", disablepictureinpicture: "", playsinline: "", preload: "metadata", src: v.src });
      video.muted = !sound.get();
      video.addEventListener("play", function () { if (playing && playing !== video) playing.pause(); stopSong(); playing = video; });
      if (v.poster) video.setAttribute("poster", v.poster);
      vbox.appendChild(h("figure", null, [video, v.title ? h("figcaption", { text: v.title }) : null]));
    });
    vwrap.hidden = !(p.videos && p.videos.length);

    var gwrap = $("pd-gallery-wrap"), gbox = $("pd-gallery"); gbox.innerHTML = "";
    (p.gallery || []).forEach(function (g, i) {
      var b = h("button", { type: "button", "aria-label": "View photo " + (i + 1) + " of " + p.gallery.length }, [
        h("img", { src: g.src, alt: g.alt || (p.title + " photo " + (i + 1)), loading: "lazy", decoding: "async" })
      ]);
      if (g.fit) { b.firstChild.style.objectFit = g.fit; b.firstChild.style.padding = "10%"; b.firstChild.style.boxSizing = "border-box"; }
      b.addEventListener("click", function () { openLightbox(i); });
      gbox.appendChild(b);
    });
    gwrap.hidden = !(p.gallery && p.gallery.length);

    if (!pdialog.open) pdialog.showModal();
    pdialog.querySelector(".pd-body").scrollTop = 0;
    if (pushHash) history.replaceState(null, "", "#" + p.id);
  }

  function openLightbox(i) {
    if (!current || !current.gallery || !current.gallery.length) return;
    lbIndex = (i + current.gallery.length) % current.gallery.length;
    var g = current.gallery[lbIndex];
    lbImg.src = g.src;
    lbImg.alt = g.alt || current.title;
    lbCap.textContent = current.title + " · " + (lbIndex + 1) + " / " + current.gallery.length;
    if (!lb.open) lb.showModal();
    lb.querySelector(".lb-prev").hidden = current.gallery.length < 2;
    lb.querySelector(".lb-next").hidden = current.gallery.length < 2;
  }

  // ----- events -----
  pdialog.addEventListener("click", function (e) {
    if (e.target.closest("[data-close]") || e.target === pdialog) pdialog.close();
  });
  pdialog.addEventListener("close", function () {
    pdialog.querySelectorAll("video").forEach(function (v) { v.pause(); });
    current = null;
    if (location.hash) history.replaceState(null, "", location.pathname + location.search);
  });

  lb.addEventListener("click", function (e) {
    if (e.target.closest("[data-close]")) return lb.close();
    if (e.target.closest(".lb-prev")) return openLightbox(lbIndex - 1);
    if (e.target.closest(".lb-next")) return openLightbox(lbIndex + 1);
    if (e.target === lb) lb.close();
  });
  document.addEventListener("keydown", function (e) {
    if (!lb.open) return;
    if (e.key === "ArrowLeft") openLightbox(lbIndex - 1);
    if (e.key === "ArrowRight") openLightbox(lbIndex + 1);
  });

  window.addEventListener("hashchange", function () {
    var id = location.hash.slice(1);
    if (id && data && data.projects.some(function (p) { return p.id === id; })) openProject(id, false);
  });

  // ----- boot -----
  // ----- board: drag to move, like the home page -----
  var vp = $("viewport"), drag = null;
  function centre() { vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; }
  centre();
  window.addEventListener("resize", centre);
  vp.focus({ preventScroll: true });
  vp.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0 || e.target.closest(".content")) return;
    drag = { x: e.clientX, y: e.clientY, l: vp.scrollLeft, t: vp.scrollTop };
  });
  window.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    vp.scrollLeft = drag.l - dx;
    vp.scrollTop = drag.t - dy;
  });
  window.addEventListener("pointerup", function () { drag = null; });
  window.addEventListener("blur", function () { drag = null; });

  // ----- toolbar: theme and sound (both shared with the home page) -----
  var root = document.documentElement;
  var sound = window.SiteSound || { get: function () { return true; }, set: function () {}, onChange: function () {} };
  function play(name) { if (!sound.get()) return; var a = new Audio("../sounds/" + name + ".wav"); a.play().catch(function () {}); }
  function showSound() {
    var on = sound.get();
    root.classList.toggle("muted-audio", !on);
    $("audio").setAttribute("aria-pressed", String(!on));
    document.querySelectorAll("video").forEach(function (v) { v.muted = !on; });
    tell(on ? "unMute" : "mute");
  }
  sound.onChange(showSound);
  $("theme").addEventListener("click", function () {
    var dark = root.classList.toggle("dark");
    root.classList.toggle("light", !dark);
    try { localStorage.setItem("theme", dark ? "dark" : "light"); } catch (e) {}
    play(dark ? "darkmode" : "lightmode");
  });
  $("audio").addEventListener("click", function () {
    var on = !sound.get();
    if (!on) play("turn-off");
    sound.set(on);
    showSound();
    if (on) play("turn-on");
  });

  // Films play with sound. Browsers refuse sound until the visitor has clicked or
  // pressed a key once, so until then the film runs silent and the sound joins in after.
  var playing = null, blocked = false;
  function startFilm(v) {
    if (playing && playing !== v) playing.pause();
    stopSong();
    playing = v;
    v.muted = !sound.get();
    return v.play().catch(function (err) {
      if (err.name !== "NotAllowedError" || playing !== v) return;
      blocked = true;
      v.muted = true;
      return v.play().catch(function () {});
    });
  }
  ["pointerup", "keydown"].forEach(function (n) {
    document.addEventListener(n, function () {
      if (!blocked) return;
      blocked = false;
      if (playing && !playing.paused) playing.muted = !sound.get();
    }, true);
  });

  // ----- albums: click to play, click again to stop, like the home page -----
  // The songs come from their official YouTube uploads (data-yt).
  var song = null, player = $("player"), YT = "https://www.youtube-nocookie.com";
  function tell(func) {
    var f = player.querySelector("iframe");
    if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: "command", func: func, args: [] }), YT);
  }
  function stopSong() {
    if (!song) return;
    song.classList.remove("playing");
    song = null;
    $("pl-frame").textContent = "";
    player.hidden = true;
  }
  document.querySelectorAll(".album").forEach(function (el) {
    var at = null;
    function toggle() {
      var same = song === el;
      stopSong();
      if (playing) playing.pause();
      if (same) return;
      song = el;
      el.classList.add("playing");
      $("pl-title").textContent = el.dataset.album;
      $("pl-artist").textContent = el.dataset.artist;
      var f = h("iframe", { title: el.dataset.album, allow: "autoplay; encrypted-media", referrerpolicy: "strict-origin-when-cross-origin",
        src: YT + "/embed/" + el.dataset.yt + "?autoplay=1&playsinline=1&rel=0&enablejsapi=1&mute=" + (sound.get() ? 0 : 1) + (/^http/.test(location.origin) ? "&origin=" + encodeURIComponent(location.origin) : "") });
      f.addEventListener("load", function () { f.contentWindow.postMessage(JSON.stringify({ event: "listening" }), YT); });
      $("pl-frame").appendChild(f);
      player.hidden = false;
    }
    el.addEventListener("pointerdown", function (e) { at = { x: e.clientX, y: e.clientY }; });
    el.addEventListener("click", function (e) { if (!at || Math.abs(e.clientX - at.x) + Math.abs(e.clientY - at.y) < 8) toggle(); });
    el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(); } });
  });
  $("pl-stop").addEventListener("click", stopSong);
  window.addEventListener("message", function (e) {
    if (e.origin !== YT || !song) return;
    try { var m = JSON.parse(e.data); if (m.info && m.info.playerState === 0) stopSong(); } catch (x) {}
  });

  data = window.PORTFOLIO;
  if (!data || !data.projects) {
    grid.appendChild(h("p", { class: "empty", text: "Could not load projects. Check projects.js for a typing mistake." }));
    return;
  }
  renderStats(data.projects);
  renderCards(data.projects);
  renderLogos(data.worked_with);
  var startId = location.hash.slice(1);
  if (data.projects.some(function (p) { return p.id === startId; })) openProject(startId, false);
  // ----- phones and small tablets: the objects sit between the project boxes -----
  var small = window.matchMedia("(max-width: 860px)"), holder = document.querySelector(".items"), things = [].slice.call(holder.children);
  function place() {
    document.querySelectorAll(".strip").forEach(function (n) { n.remove(); });
    things.forEach(function (n) { holder.appendChild(n); });
    if (!small.matches) { centre(); return; }
    var kind = function (n) { return n.classList.contains("album") ? 0 : n.innerHTML.indexOf("small/photo") > 0 ? 1 : n.innerHTML.indexOf("Book Cover") > 0 ? 2 : 3; };
    var groups = [[], [], [], []], gaps = [].slice.call(grid.children), turn = 0;
    things.forEach(function (n) { groups[kind(n)].push(n); });
    // two or three different things in every gap; the seed keeps it the same on every visit
    var seed = 7, rnd = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    gaps.forEach(function (row, i) {
      var strip = h("div", { class: "strip", "aria-hidden": "true" }), n = Math.ceil(things.length / gaps.length), picked = [], tries = 0;
      while (picked.length < n && tries++ < 12) {
        var g = groups[(turn++ * 3 + i) % 4];
        if (g.length) picked.push(g.shift());
      }
      picked.forEach(function (t, k) {
        var cell = h("div", { class: "cell" });
        cell.style.transform = "translate(" + Math.round(rnd() * 16 - 8) + "px," + Math.round(rnd() * 44 - 22) + "px)";
        cell.appendChild(t);
        strip.appendChild(cell);
      });
      row.insertAdjacentElement("afterend", strip);
    });
  }
  small.addEventListener("change", place);
  place();
  showSound();
})();
