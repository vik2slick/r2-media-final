/* Drifting blue sparkles and confetti behind the hero.
   Runs only while the hero is on screen and the tab is visible; colors are read once per theme change, not every frame. */
(function () {
  "use strict";
  var canvas = R2.$("heroSparkle");
  if (!canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  var motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var dark = window.matchMedia("(prefers-color-scheme: dark)");
  var w = 0, h = 0, parts = [], spark = "#8ec5ff", confetti = "#1769e8";
  var onScreen = true, frame = 0;

  function readColors() {
    var cs = getComputedStyle(document.documentElement);
    spark = cs.getPropertyValue("--accent-2").trim() || spark;
    confetti = cs.getPropertyValue("--accent-fill").trim() || confetti;
  }

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var count = Math.round(Math.min(90, w * h / 14000));
    parts = [];
    for (var i = 0; i < count; i++) parts.push({
      x: Math.random() * w, y: Math.random() * h, r: .6 + Math.random() * 2.2,
      vy: .12 + Math.random() * .35, vx: (Math.random() - .5) * .2, tw: Math.random() * 6.28,
      confetti: Math.random() < .22, rot: Math.random() * 6.28, hue: Math.random()
    });
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.tw += .03; p.y += p.vy; p.x += p.vx + Math.sin(p.tw) * .15; p.rot += .02;
      if (p.y > h + 10) { p.y = -10; p.x = Math.random() * w; }
      var a = .35 + .45 * Math.abs(Math.sin(p.tw));
      ctx.globalAlpha = a;
      if (p.confetti) {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
        ctx.fillStyle = p.hue < .5 ? confetti : spark;
        ctx.fillRect(-p.r * 1.6, -p.r * .6, p.r * 3.2, p.r * 1.2);
        ctx.restore();
      } else {
        ctx.fillStyle = spark;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
        if (p.r > 2) { ctx.globalAlpha = a * .5; ctx.fillRect(p.x - p.r * 3, p.y - .4, p.r * 6, .8); ctx.fillRect(p.x - .4, p.y - p.r * 3, .8, p.r * 6); }
      }
    }
    ctx.globalAlpha = 1;
  }

  function running() { return onScreen && !document.hidden && !motion.matches; }
  function loop() { frame = 0; draw(); if (running()) frame = requestAnimationFrame(loop); }
  function kick() { if (!frame && running()) frame = requestAnimationFrame(loop); }

  readColors(); size(); draw();
  kick();

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) { onScreen = entries[0].isIntersecting; kick(); }).observe(canvas);
  }
  document.addEventListener("visibilitychange", kick);
  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { size(); draw(); }, 150);
  }, { passive: true });
  var recolor = function () { readColors(); if (!running()) draw(); };
  (dark.addEventListener ? dark.addEventListener("change", recolor) : dark.addListener(recolor));
  new MutationObserver(recolor).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
})();
