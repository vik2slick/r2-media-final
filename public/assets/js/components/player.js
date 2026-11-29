/* Site music player. Songs come from music/playlist.json, rebuilt from the /music folder on every deploy. */
(function () {
  "use strict";
  var $ = R2.$, cfg = R2.cfg;
  var STORE = "r2player.v1";

  var root = $("player"), audio = $("playerAudio");
  if (!root || !audio) return;
  var playBtn = $("playerPlay"), label = $("playerLabel"), title = $("playerTitle");
  var bar = $("playerProgress"), fill = $("playerFill"), list = $("playerTracks");
  var listBtn = $("playerList"), muteBtn = $("playerMute");

  var tracks = [], index = 0, waitingForTap = false;
  var prefs = { volume: cfg.musicVolume == null ? 0.5 : cfg.musicVolume, muted: false, userPaused: false, min: false };
  var saved = R2.store.get(STORE);
  if (saved) for (var k in saved) prefs[k] = saved[k];
  function save() { R2.store.set(STORE, prefs); }

  audio.volume = prefs.volume;
  audio.muted = prefs.muted;
  root.classList.toggle("is-min", !!prefs.min);
  root.classList.toggle("is-muted", !!prefs.muted);

  function setState(s, text) { root.setAttribute("data-state", s); if (text) label.textContent = text; }
  function setMin(min) {
    root.classList.toggle("is-min", min); prefs.min = min; save();
    if (min) { list.hidden = true; listBtn.setAttribute("aria-expanded", "false"); }
  }
  function fmt(sec) { sec = Math.max(0, Math.floor(sec || 0)); return Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"); }

  function load(i) {
    index = (i + tracks.length) % tracks.length;
    var t = tracks[index];
    audio.src = t.src;
    title.textContent = t.artist ? t.title + " · " + t.artist : t.title;
    Array.prototype.forEach.call(list.children, function (li, n) { li.classList.toggle("active", n === index); });
    if (window.MediaMetadata && navigator.mediaSession) navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist || "R2 Media" });
  }

  function play() {
    if (!tracks.length) return Promise.resolve();
    return Promise.resolve(audio.play()).then(function () {
      waitingForTap = false;
      prefs.userPaused = false; save();
    });
  }
  function playQuietly() { play().catch(function () {}); }

  function toggle() {
    if (!tracks.length) return;
    if (audio.paused) playQuietly();
    else { audio.pause(); prefs.userPaused = true; save(); }
  }

  // Browsers only allow sound after the visitor interacts with the page,
  // so if autoplay is blocked we start on their first tap, click or key press.
  var GESTURES = ["pointerdown", "keydown", "touchend"];
  function armFirstInteraction() {
    waitingForTap = true;
    setState("waiting", "Tap anywhere to start the music");
    function cleanup() { GESTURES.forEach(function (ev) { document.removeEventListener(ev, start, true); }); }
    function start(e) {
      cleanup();
      if (!waitingForTap || (e.target.closest && e.target.closest("#player"))) return; // the player's own buttons handle it
      playQuietly();
    }
    GESTURES.forEach(function (ev) { document.addEventListener(ev, start, true); });
  }

  function renderList() {
    list.innerHTML = tracks.map(function (t, n) {
      return '<li><button type="button" data-track="' + n + '"><span class="tn">' + String(n + 1).padStart(2, "0") +
        '</span><span class="tt">' + R2.esc(t.title) + (t.artist ? "<small>" + R2.esc(t.artist) + "</small>" : "") + "</span></button></li>";
    }).join("");
  }

  /* ---------- Audio events ---------- */
  audio.addEventListener("play", function () { setState("playing", "Now playing"); playBtn.setAttribute("aria-label", "Pause music"); });
  audio.addEventListener("pause", function () { if (!waitingForTap) setState("paused", "Paused"); playBtn.setAttribute("aria-label", "Play music"); });
  audio.addEventListener("ended", function () { load(index + 1); playQuietly(); });
  audio.addEventListener("error", function () { if (tracks.length > 1) { load(index + 1); if (!prefs.userPaused) playQuietly(); } });
  audio.addEventListener("timeupdate", function () {
    var pct = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
    fill.style.width = pct + "%";
    bar.setAttribute("aria-valuenow", Math.round(pct));
    bar.setAttribute("aria-valuetext", fmt(audio.currentTime) + " of " + fmt(audio.duration));
  });

  /* ---------- Controls ---------- */
  playBtn.addEventListener("click", function () {
    // On phones a minimized, playing player expands on tap instead of pausing
    if (root.classList.contains("is-min") && !audio.paused && window.matchMedia("(max-width: 640px)").matches) return setMin(false);
    toggle();
  });
  $("playerPrev").addEventListener("click", function () {
    var resume = !audio.paused || waitingForTap;
    load(audio.currentTime > 3 ? index : index - 1);
    if (resume) playQuietly();
  });
  $("playerNext").addEventListener("click", function () { load(index + 1); playQuietly(); });
  muteBtn.addEventListener("click", function () {
    audio.muted = prefs.muted = !audio.muted; save();
    root.classList.toggle("is-muted", audio.muted);
    muteBtn.setAttribute("aria-label", audio.muted ? "Unmute" : "Mute");
  });
  listBtn.addEventListener("click", function () {
    list.hidden = !list.hidden;
    listBtn.setAttribute("aria-expanded", String(!list.hidden));
  });
  $("playerMin").addEventListener("click", function () { setMin(!root.classList.contains("is-min")); });
  list.addEventListener("click", function (e) {
    var b = e.target.closest("[data-track]");
    if (b) { load(+b.getAttribute("data-track")); playQuietly(); }
  });
  bar.addEventListener("click", function (e) {
    var r = bar.getBoundingClientRect();
    if (audio.duration) audio.currentTime = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * audio.duration;
  });
  bar.addEventListener("keydown", function (e) {
    if (!audio.duration) return;
    if (e.key === "ArrowRight") { audio.currentTime = Math.min(audio.duration, audio.currentTime + 5); e.preventDefault(); }
    if (e.key === "ArrowLeft") { audio.currentTime = Math.max(0, audio.currentTime - 5); e.preventDefault(); }
  });
  if (navigator.mediaSession) {
    try {
      navigator.mediaSession.setActionHandler("nexttrack", function () { load(index + 1); playQuietly(); });
      navigator.mediaSession.setActionHandler("previoustrack", function () { load(index - 1); playQuietly(); });
    } catch (e) {}
  }

  /* ---------- Playlist ---------- */
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  var sources = [cfg.musicEndpoint || "music/playlist.json"];
  (function next(i) {
    if (i >= sources.length) { root.hidden = true; return; }
    fetch(sources[i], { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    }).then(function (data) {
      var arr = (Array.isArray(data) ? data : (data && data.tracks) || []).filter(function (t) { return t && t.src; });
      if (!arr.length) throw new Error("empty");
      tracks = cfg.musicShuffle ? shuffle(arr) : arr;
      renderList();
      load(0);
      root.classList.add("is-ready");
      if (cfg.musicAutoplay !== false && !prefs.userPaused) play().catch(armFirstInteraction);
      else setState("paused", "Tap to play");
    }).catch(function () { next(i + 1); });
  })(0);
})();
