/* Analytics and ad conversion tracking: Google Tag Manager, and/or Google Analytics 4, Google Ads and Meta Pixel directly.
   Nothing loads until you add IDs in config.js. If you use Tag Manager, set up GA4, Ads and Meta tags inside it
   and leave the direct IDs blank, so nothing is counted twice.
   Privacy: visitors who opted out (privacy page) or whose browser sends Global Privacy Control get Google consent mode
   with ad storage denied, no direct Ads or Meta tags, and r2_ad_opt_out = true in the data layer for Tag Manager rules.
   Conversions: lead (chat or quote form), booking (Calendly), contact (phone or email tap). */
(function () {
  "use strict";
  var a = (R2.cfg && R2.cfg.analytics) || {};
  var labels = a.googleAdsLabels || {};
  var optedOut = navigator.globalPrivacyControl === true || !!R2.store.get("r2.adOptOut");
  var useAds = !optedOut && !!a.googleAdsId;
  var usePixel = !optedOut && !!a.metaPixelId;

  function loadScript(src) { var s = document.createElement("script"); s.async = true; s.src = src; document.head.appendChild(s); }

  // Shared data layer and consent defaults (must be set before any Google tag loads)
  var gtagIds = [a.ga4Id, useAds && a.googleAdsId].filter(Boolean);
  if (a.gtmId || gtagIds.length) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    var ads = optedOut ? "denied" : "granted";
    gtag("consent", "default", { ad_storage: ads, ad_user_data: ads, ad_personalization: ads, analytics_storage: "granted" });
    gtag("js", new Date());
  }

  // Google Tag Manager
  if (a.gtmId) {
    window.dataLayer.push({ r2_ad_opt_out: optedOut });
    window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
    loadScript("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(a.gtmId));
  }

  // Google tag directly (GA4 and/or Google Ads)
  if (gtagIds.length) {
    if (a.ga4Id) gtag("config", a.ga4Id, optedOut ? { allow_google_signals: false, allow_ad_personalization_signals: false } : {});
    if (useAds) gtag("config", a.googleAdsId);
    loadScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(gtagIds[0]));
  }

  // Meta Pixel directly
  if (usePixel) {
    var fbq = window.fbq = function () { fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
    if (!window._fbq) window._fbq = fbq;
    fbq.push = fbq; fbq.loaded = true; fbq.version = "2.0"; fbq.queue = [];
    fbq("init", a.metaPixelId);
    fbq("track", "PageView");
    loadScript("https://connect.facebook.net/en_US/fbevents.js");
  }

  var GA_EVENT = { lead: "generate_lead", booking: "book_appointment", contact: "contact" };
  var META_EVENT = { lead: "Lead", booking: "Schedule", contact: "Contact" };

  // R2.track("lead" | "booking" | "contact", { source, method })
  R2.track = function (kind, detail) {
    detail = detail || {};
    // Tag Manager: Custom Event triggers on generate_lead / book_appointment / contact
    if (a.gtmId) {
      var params = { lead_source: detail.source || "", contact_method: detail.method || "" };
      window.dataLayer.push(Object.assign({ event: GA_EVENT[kind] }, params));
      // The container's GA4 tag picks up gtag() events directly, so GA4 gets conversions with no extra Tag Manager setup
      if (a.ga4ViaGtm) gtag("event", GA_EVENT[kind], params);
    }
    if (gtagIds.length) {
      if (a.ga4Id) gtag("event", GA_EVENT[kind], detail);
      if (useAds && labels[kind]) gtag("event", "conversion", { send_to: a.googleAdsId + "/" + labels[kind] });
    }
    if (usePixel && window.fbq) fbq("track", META_EVENT[kind], detail.source ? { content_name: detail.source } : {});
  };

  // Calendly reports a finished booking to the page
  window.addEventListener("message", function (e) {
    if (e.origin === "https://calendly.com" && e.data && e.data.event === "calendly.event_scheduled") R2.track("booking", { source: "Calendly" });
  });

  // Phone and email taps
  document.addEventListener("click", function (e) {
    var link = e.target.closest && e.target.closest('a[href^="tel:"], a[href^="mailto:"], a[href^="sms:"]');
    if (link) R2.track("contact", { method: link.href.indexOf("tel:") === 0 ? "phone" : link.href.indexOf("sms:") === 0 ? "text" : "email" });
  });
})();
