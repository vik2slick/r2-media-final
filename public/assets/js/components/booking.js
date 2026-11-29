/* Calendly inline calendar. The link card shows first (works without JavaScript);
   the live calendar loads only when the visitor gets close to the booking section. */
(function () {
  "use strict";
  var box = R2.$("calendlyBox");
  var fallback = R2.$("calendlyFallback");
  var link = R2.$("calendlyLink");
  if (link) link.href = R2.calendly.link();

  // "Book a call" links: popup if Calendly is already loaded, otherwise the plain link opens Calendly in a new tab
  document.addEventListener("click", function (e) {
    var a = e.target.closest("[data-calendly-popup]");
    if (!a || !window.Calendly) return;
    e.preventDefault();
    window.Calendly.initPopupWidget({ url: R2.calendly.link(null, "hide_gdpr_banner=1") });
  });

  if (!box) return;

  var started = false;
  function mount() {
    if (started) return;
    started = true;
    R2.calendly.load().then(function (C) {
      var widget = document.createElement("div");
      widget.className = "calendly-inline-widget";
      box.insertBefore(widget, fallback);
      C.initInlineWidget({ url: R2.calendly.link(null, "hide_gdpr_banner=1"), parentElement: widget });
      if (fallback) fallback.hidden = true;
    }, function () { started = false; }); // keep the link card; try again next time it comes into view
  }

  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) mount();
    }, { rootMargin: "800px 0px" }).observe(box);
  } else {
    window.addEventListener("load", mount);
  }
})();
