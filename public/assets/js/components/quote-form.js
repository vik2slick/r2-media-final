/* Quote request form: validate, send through R2.submitLead, report the result. */
(function () {
  "use strict";
  var form = R2.$("quoteForm");
  var status = R2.$("formStatus");
  if (!form) return;
  var nameEl = R2.$("qf-name"), emailEl = R2.$("qf-email");
  var btn = form.querySelector("button[type=submit]");

  function say(text, kind) { status.className = "form-status" + (kind ? " " + kind : ""); status.textContent = text; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var data = {};
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) data[el.name] = el.value.trim(); });

    var bad = false;
    nameEl.removeAttribute("aria-invalid");
    emailEl.removeAttribute("aria-invalid");
    if (!data.name) { nameEl.setAttribute("aria-invalid", "true"); bad = true; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) { emailEl.setAttribute("aria-invalid", "true"); bad = true; }
    if (bad) return say("Please add your name and a valid email.", "err");

    data.source = "Quote form";
    btn.disabled = true;
    say("Sending...");
    R2.submitLead(data).then(function () {
      form.reset();
      say("Thanks! We'll be in touch within one business day.", "ok");
    }, function () {
      say("We couldn't send that. Please email " + (R2.cfg.contactEmail || "us") + ".", "err");
    }).then(function () { btn.disabled = false; });
  });
})();
