/* Dots under the swipeable card rows (rows only scroll on phones; CSS hides the dots elsewhere). */
(function () {
  "use strict";
  var rows = document.querySelectorAll("[data-carousel]");

  Array.prototype.forEach.call(rows, function (row) {
    var cards = Array.prototype.slice.call(row.children);
    var dots = document.createElement("div");
    dots.className = "carousel-dots";
    var buttons = cards.map(function (card, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.setAttribute("aria-label", "Show card " + (i + 1) + " of " + cards.length);
      b.setAttribute("aria-current", String(i === 0));
      b.addEventListener("click", function () { row.scrollTo({ left: card.offsetLeft - cards[0].offsetLeft, behavior: "smooth" }); });
      dots.appendChild(b);
      return b;
    });
    row.after(dots);

    if (!("IntersectionObserver" in window)) return;
    // Track how much of each card is visible inside the row; the most visible one is "current".
    // No scroll listener and no layout reads on scroll.
    var ratios = cards.map(function () { return 0; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { ratios[cards.indexOf(e.target)] = e.intersectionRatio; });
      var best = ratios.indexOf(Math.max.apply(null, ratios));
      buttons.forEach(function (b, i) { b.setAttribute("aria-current", String(i === best)); });
    }, { root: row, threshold: [0.25, 0.5, 0.75, 1] });
    cards.forEach(function (c) { io.observe(c); });
  });
})();
