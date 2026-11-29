/* R2 core: shared helpers every component uses. Loaded right after config.js. */
(function () {
  "use strict";
  var cfg = window.R2_CONFIG || {};
  var R2 = (window.R2 = window.R2 || {});
  R2.cfg = cfg;

  R2.$ = function (id) { return document.getElementById(id); };

  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  R2.esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return ESC[c]; }); };

  // localStorage can be missing or throw (private mode, blocked storage); never let that break the page
  R2.store = {
    get: function (key) { try { return JSON.parse(localStorage.getItem(key)); } catch (e) { return null; } },
    set: function (key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} }
  };

  // Cloudflare Turnstile: an invisible "are you human" check, run only when a lead is sent.
  // Most visitors never see anything; a suspicious one gets a one-click check at the bottom of the screen.
  var turnstile = { box: null, id: null, loading: null, pending: null };
  function loadTurnstile() {
    if (turnstile.loading) return turnstile.loading;
    turnstile.loading = new Promise(function (resolve, reject) {
      window.r2TurnstileReady = resolve;
      var s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=r2TurnstileReady";
      s.async = true;
      s.onerror = function () { turnstile.loading = null; reject(new Error("Bot check failed to load")); };
      document.head.appendChild(s);
    });
    return turnstile.loading;
  }
  function humanToken() {
    if (!cfg.turnstileSiteKey) return Promise.resolve("");
    return loadTurnstile().then(function () {
      return new Promise(function (resolve, reject) {
        var timer = setTimeout(function () { finish(); reject(new Error("Bot check timed out")); }, 60000);
        function finish() { clearTimeout(timer); turnstile.pending = null; if (turnstile.box) turnstile.box.hidden = true; }
        turnstile.pending = { ok: function (t) { finish(); resolve(t); }, fail: function () { finish(); reject(new Error("Bot check failed")); } };
        if (!turnstile.box) {
          turnstile.box = document.createElement("div");
          turnstile.box.className = "r2-turnstile";
          document.body.appendChild(turnstile.box);
          turnstile.id = window.turnstile.render(turnstile.box, {
            sitekey: cfg.turnstileSiteKey, execution: "execute", appearance: "interaction-only", action: "lead",
            callback: function (t) { if (turnstile.pending) turnstile.pending.ok(t); },
            "error-callback": function () { if (turnstile.pending) turnstile.pending.fail(); },
            "before-interactive-callback": function () { turnstile.box.hidden = false; }
          });
        } else {
          window.turnstile.reset(turnstile.id);
        }
        window.turnstile.execute(turnstile.box);
      });
    });
  }

  // Send a lead to the server (or fake it in preview mode)
  R2.submitLead = function (lead) {
    lead.page = location.href.split("#")[0];
    lead.submittedAt = new Date().toISOString();
    if (cfg.previewMode) {
      return new Promise(function (resolve) { setTimeout(function () { resolve({ ok: true, preview: true }); }, 700); });
    }
    return humanToken().then(function (token) {
      if (token) lead.cfToken = token;
      return fetch(cfg.leadEndpoint || "/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lead)
      });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        if (!res.ok || !data.ok) throw new Error(data.error || "Request failed");
        if (R2.track) R2.track("lead", { source: lead.source });
        return data;
      });
    });
  };

  // Calendly is heavy (it pulls in ~100 third-party requests), so it loads only when a component asks for it
  var calendlyPromise = null;
  R2.calendly = {
    link: function (prefill, extra) {
      var url = cfg.calendlyUrl || "https://calendly.com/";
      var q = [];
      if (prefill && prefill.name) q.push("name=" + encodeURIComponent(prefill.name));
      if (prefill && prefill.email) q.push("email=" + encodeURIComponent(prefill.email));
      if (prefill && prefill.notes) q.push("a1=" + encodeURIComponent(prefill.notes));
      if (extra) q.push(extra);
      return url + (q.length ? (url.indexOf("?") > -1 ? "&" : "?") + q.join("&") : "");
    },
    load: function () {
      if (calendlyPromise) return calendlyPromise;
      calendlyPromise = new Promise(function (resolve, reject) {
        if (window.Calendly) return resolve(window.Calendly);
        var css = document.createElement("link");
        css.rel = "stylesheet";
        css.href = "https://assets.calendly.com/assets/external/widget.css";
        document.head.appendChild(css);
        var js = document.createElement("script");
        js.src = "https://assets.calendly.com/assets/external/widget.js";
        js.async = true;
        var timer = setTimeout(function () { reject(new Error("Calendly timed out")); }, 8000);
        js.onload = function () { clearTimeout(timer); window.Calendly ? resolve(window.Calendly) : reject(new Error("Calendly missing")); };
        js.onerror = function () { clearTimeout(timer); reject(new Error("Calendly failed to load")); };
        document.head.appendChild(js);
      });
      calendlyPromise.catch(function () { calendlyPromise = null; }); // allow a retry later
      return calendlyPromise;
    },
    // Resolves true if the popup opened, false if Calendly couldn't load (callers then show a link)
    open: function (prefill) {
      return R2.calendly.load().then(function (C) {
        C.initPopupWidget({ url: R2.calendly.link(prefill, "hide_gdpr_banner=1") });
        return true;
      }, function () { return false; });
    }
  };

  var year = R2.$("year");
  if (year) year.textContent = new Date().getFullYear();
})();
