/* Remi, the R2 Media event assistant: a guided chat that collects event ideas and lead details, then offers a Calendly booking. */
(function () {
  "use strict";
  var $ = R2.$, esc = R2.esc;
  var STORE = "r2chat.v1";

  var panel = $("chatPanel"), launcher = $("chatLauncher"), log = $("chatLog");
  var quick = $("chatQuick"), form = $("chatForm"), input = $("chatText");
  if (!panel || !log) return;

  // Answers for common questions. Edit freely.
  var KB = [
    { k: ["price", "cost", "how much", "rate", "pricing", "budget", "quote"], a: "Every R2 Media quote is custom, based on your date, hours, location and which services you bundle (DJ & MC, photography, photo booth). Tell me a bit about your event and the team will send a personal quote within 24 hours." },
    { k: ["travel", "far", "location", "area", "where are you", "serve", "napa", "bay area", "tahoe", "san francisco"], a: "We're based in Sacramento and cover weddings and events in Napa, the Bay Area, Lake Tahoe and surrounding areas. Any travel costs are included in your quote." },
    { k: ["deposit", "pay", "payment", "contract"], a: "A deposit reserves your date and goes toward your total. The balance is due before the event. Contracts and payments are all handled online." },
    { k: ["song", "music", "playlist", "request", "genre"], a: "You choose. Every client gets an online planner for must-play and do-not-play lists, key moments and guest requests. We blend your picks with what's working on the floor." },
    { k: ["booth", "prints", "props", "gif"], a: "Our photo booths include unlimited prints, a custom template, props, a backdrop, an attendant and instant digital sharing. GIFs and boomerangs are included too." },
    { k: ["photo", "gallery", "pictures", "photographer"], a: "Photography includes edited, high-resolution images in an online gallery, with sneak peeks within 72 hours. Full galleries usually arrive in about 4 weeks." },
    { k: ["video", "film", "videograph", "lighting", "uplight", "monogram", "spark"], a: "Video and specialty lighting like uplighting aren't services we offer. We focus on DJ & MC, photography and photo booths, and every DJ package includes professional sound and dance-floor lighting." },
    { k: ["insur", "liability", "coi"], a: "Yes, we're fully insured and can send a certificate of insurance to your venue." },
    { k: ["setup", "space", "power", "arrive"], a: "We arrive 60 to 90 minutes early to set up. The DJ needs about 8 × 6 ft and the booth about 10 × 10 ft, each near a standard outlet." },
    { k: ["available", "availability", "open date", "free on", "book"], a: "The fastest way to check your date is our booking calendar. I can open it for you, or collect your details and we'll confirm." }
  ];
  var SERVICES = ["DJ & MC", "Photography", "Photo Booth"];
  var GREETING = "Hi! I'm Remi, R2 Media's event assistant.";
  var ORDER = ["type", "date", "location", "guests", "services", "idea", "budget", "name", "email", "phone", "review"];

  var state = R2.store.get(STORE);
  if (!state || !state.step) state = fresh();
  var busy = false, rendered = false;

  function fresh() { return { step: "type", lead: { services: [] }, history: [], open: false }; }
  function save() { R2.store.set(STORE, state); }

  /* ---------- Rendering ---------- */
  function render(item) {
    var el;
    if (item.t === "summary") {
      el = document.createElement("dl");
      el.className = "summary";
      el.innerHTML = item.rows.map(function (r) { return "<div><dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd></div>"; }).join("");
    } else {
      el = document.createElement("div");
      el.className = "msg " + (item.t === "user" ? "msg-user" : "msg-bot");
      el.innerHTML = item.html ? item.text : esc(item.text);
    }
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  }
  function push(item) { state.history.push(item); render(item); save(); }
  function user(text) { push({ t: "user", text: text }); }

  // Rebuild a saved conversation only when the panel is first shown
  function ensureRendered() {
    if (rendered) return;
    rendered = true;
    var frag = document.createDocumentFragment();
    var real = log;
    log = frag;
    state.history.forEach(render);
    log = real;
    log.appendChild(frag);
    log.scrollTop = log.scrollHeight;
    if (state.history.length && QUICK[state.step]) QUICK[state.step]();
  }

  // Bot messages appear one after another with a short typing indicator
  function bot(lines, after) {
    lines = [].concat(lines);
    busy = true;
    clearQuick();
    (function next(i) {
      if (i >= lines.length) { busy = false; if (after) after(); return; }
      var typing = document.createElement("div");
      typing.className = "typing";
      typing.innerHTML = "<i></i><i></i><i></i>";
      log.appendChild(typing);
      log.scrollTop = log.scrollHeight;
      var line = lines[i];
      setTimeout(function () {
        typing.remove();
        push(typeof line === "string" ? { t: "bot", text: line } : line);
        next(i + 1);
      }, Math.min(1100, 350 + String(line.text || line).length * 9));
    })(0);
  }

  /* ---------- Quick replies ---------- */
  function clearQuick() { quick.textContent = ""; }
  function chips(list, multi) {
    clearQuick();
    var selected = multi ? state.lead.services || [] : [];
    list.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (c.primary ? " chip-primary" : "");
      b.textContent = c.label || c;
      if (multi) b.setAttribute("aria-pressed", String(selected.indexOf(c) > -1));
      b.addEventListener("click", function () {
        if (busy) return;
        if (multi && !c.primary) return b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
        if (multi) {
          var picked = Array.prototype.map.call(quick.querySelectorAll('.chip[aria-pressed="true"]'), function (x) { return x.textContent; });
          return handle(picked.join(", ") || "Not sure yet", picked);
        }
        handle(c.value || c.label || c);
      });
      quick.appendChild(b);
    });
  }

  function dateChooser() {
    clearQuick();
    var wrap = document.createElement("div");
    wrap.className = "chat-date";
    var d = document.createElement("input");
    d.type = "date"; d.id = "chatDate"; d.setAttribute("aria-label", "Event date");
    d.min = new Date().toISOString().slice(0, 10);
    var ok = document.createElement("button");
    ok.type = "button"; ok.className = "chip chip-primary"; ok.textContent = "Use this date";
    ok.addEventListener("click", function () {
      if (!d.value || busy) return;
      handle(new Date(d.value + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "long", day: "numeric", year: "numeric" }));
    });
    wrap.append(d, ok);
    var ns = document.createElement("button");
    ns.type = "button"; ns.className = "chip"; ns.textContent = "Not sure yet";
    ns.addEventListener("click", function () { if (!busy) handle("Not sure yet"); });
    quick.append(wrap, ns);
  }

  var QUICK = {
    type: function () { chips(["Wedding", "Company event", "Birthday", "Other party", { label: "I have a question", value: "__question" }]); },
    date: dateChooser,
    location: function () { chips(["Venue not booked yet"]); },
    guests: function () { chips(["Under 50", "50–100", "100–200", "200–300", "300+"]); },
    services: function () { chips(SERVICES.concat({ label: "Done", primary: true }), true); },
    idea: function () { chips(["Skip for now"]); },
    budget: function () { chips(["Under $1,500", "$1,500–$3,000", "$3,000–$5,000", "$5,000+", "Not sure yet"]); },
    phone: function () { chips(["Skip"]); },
    review: function () { chips([{ label: "Send it", value: "__send", primary: true }, { label: "Start over", value: "__restart" }]); },
    after: function () { chips([{ label: "Book a call now", value: "__book", primary: true }, { label: "Ask a question", value: "__question" }]); },
    question: function () { chips([{ label: "Plan my event", value: "__plan", primary: true }, { label: "Book a call", value: "__book" }]); }
  };
  function thenFocus(fn) { return function () { if (fn) fn(); input.focus(); }; }

  /* ---------- Conversation steps ---------- */
  var ASK = {
    date: function () { bot("When is the big day?", QUICK.date); },
    location: function () { bot("Where is it happening? A venue name or city is perfect.", thenFocus(QUICK.location)); },
    guests: function () { bot("About how many guests are you expecting?", QUICK.guests); },
    services: function () { bot("Which services are you interested in? Pick as many as you like.", QUICK.services); },
    idea: function () { bot("Now the fun part. Tell me your vision: the vibe, theme, music, must-have moments, anything you're dreaming about.", thenFocus(QUICK.idea)); },
    budget: function () { bot("Do you have a budget range in mind? This helps us recommend the right package.", QUICK.budget); },
    name: function () { bot("Almost done. What's your name?", thenFocus(clearQuick)); },
    email: function () { bot("Thanks, " + ((state.lead.name || "").split(" ")[0] || "there") + "! What's the best email for your quote?", thenFocus(clearQuick)); },
    phone: function () { bot("And a phone number, in case it's easier to text or call?", thenFocus(QUICK.phone)); },
    review: function () {
      var l = state.lead;
      bot([
        "Here's what I have:",
        { t: "summary", rows: [
          ["Event", l.eventType || "—"], ["Date", l.eventDate || "—"], ["Where", l.location || "—"],
          ["Guests", l.guests || "—"], ["Services", (l.services || []).join(", ") || "Not sure yet"],
          ["Vision", l.idea || "—"], ["Budget", l.budget || "—"], ["Name", l.name || "—"],
          ["Email", l.email || "—"], ["Phone", l.phone || "—"]
        ] },
        "Shall I send this to the R2 Media team?"
      ], QUICK.review);
    },
    question: function () { bot("Sure, ask me anything: pricing, music, photo booths, travel, deposits...", thenFocus(QUICK.question)); }
  };

  function go(step) { state.step = step; save(); if (ASK[step]) ASK[step](); }
  function nextStep(from) { go(ORDER[ORDER.indexOf(from) + 1]); }
  function greet() {
    state.step = "type"; save();
    bot([GREETING, "I can help you plan your event, get a quote, or book a call with our team. What are you celebrating?"], QUICK.type);
  }

  function faqAnswer(text) {
    var t = text.toLowerCase();
    for (var i = 0; i < KB.length; i++) {
      for (var j = 0; j < KB[i].k.length; j++) if (t.indexOf(KB[i].k[j]) > -1) return KB[i].a;
    }
    return null;
  }

  function ideaReply(t) {
    t = t.toLowerCase();
    if (/outdoor|garden|beach|backyard|barn|tent/.test(t)) return "An outdoor setup sounds beautiful. We'll plan weather-ready sound and power with your venue.";
    if (/theme|90s|80s|gatsby|disco|neon|glow|costume|masquerade/.test(t)) return "Love a theme. We can match the music, booth props and print design to it.";
    if (/surprise|proposal|reveal|flash ?mob/.test(t)) return "A surprise moment! We'll cue the music and have the camera ready at exactly the right second.";
    if (/brand|logo|launch|client|conference|team|staff/.test(t)) return "Great. Branded booth prints and a clean, on-brand look are a big part of what we do for companies.";
    if (/latin|bachata|salsa|reggaeton|hip ?hop|afro|bollywood|country|edm|house/.test(t)) return "Great music direction. Our DJs play open format, so we can lean into that style and still keep every generation dancing.";
    return "That sounds like a great event. Our team will read every word of this before your call.";
  }

  /* ---------- Actions ---------- */
  function book() {
    var l = state.lead;
    var prefill = {
      name: l.name, email: l.email,
      notes: [l.eventType, l.eventDate, l.location, l.guests && l.guests + " guests", (l.services || []).join(", "), l.idea].filter(Boolean).join(" | ")
    };
    busy = true;
    R2.calendly.open(prefill).then(function (opened) {
      busy = false;
      if (opened) return bot("I've opened our calendar. Pick any time that works for you.", QUICK.after);
      bot({ t: "bot", html: true, text: 'Pick a time on our calendar: <a href="' + esc(R2.calendly.link(prefill)) + '" target="_blank" rel="noopener">open the booking calendar</a>. It opens in a new tab.' }, QUICK.after);
    });
  }

  function send() {
    var lead = JSON.parse(JSON.stringify(state.lead));
    lead.source = "Chatbot";
    bot("Sending your details...", function () {
      busy = true;
      R2.submitLead(lead).then(function () {
        busy = false;
        // Delivered: forget the visitor's contact details in this browser (shared devices), keep only the chat's place
        state = { step: "after", lead: { services: [] }, history: [], open: state.open };
        save();
        bot(["Done! The R2 Media team has your event details and will reply within one business day.", "Want to lock in a time to talk now? Calls take about 20 minutes."], QUICK.after);
      }, function () {
        busy = false;
        bot("I couldn't send that just now. Please try again, or email us at " + (R2.cfg.contactEmail || "our inbox") + ".", function () {
          chips([{ label: "Try again", value: "__send", primary: true }, { label: "Book a call instead", value: "__book" }]);
        });
      });
    });
  }

  var CHEER = { "wedding": "Congratulations! Weddings are our favorite.", "company event": "Great, we love a good company event.", "birthday": "Happy early birthday to the guest of honor!" };

  function handle(text, multi) {
    text = String(text).trim();
    if (!text || busy) return;

    switch (text) {
      case "__restart": return restart();
      case "__book": user("Book a call"); return book();
      case "__send": user("Send it"); return send();
      case "__plan": user("Plan my event"); state.step = "type"; save(); return bot("Let's do it. What are you celebrating?", QUICK.type);
      case "__question": user("I have a question"); return go("question");
    }

    var step = state.step, l = state.lead;
    user(multi && multi.length ? multi.join(", ") : text);

    if (step === "question" || step === "after") {
      return bot(faqAnswer(text) || "Good question. I'll make sure the team answers that personally. Want me to collect your event details so they can reply?", QUICK.question);
    }

    // A typed question mid-flow gets answered, then the current step repeats
    if (step !== "idea" && step !== "name" && step !== "location" && /\?$/.test(text)) {
      var ans = faqAnswer(text);
      if (ans) return bot([ans, "Now, back to your event."], function () { go(step); });
    }

    switch (step) {
      case "type":
        l.eventType = text;
        return bot([CHEER[text.toLowerCase()] || "Sounds like a party. Let's plan it.", "I'll ask a few quick questions so we can send you an accurate quote."], function () { nextStep("type"); });
      case "date": l.eventDate = text; break;
      case "location": l.location = text; break;
      case "guests": l.guests = text; break;
      case "services": l.services = multi && multi.length ? multi : text.split(/,\s*/); break;
      case "idea":
        l.idea = text === "Skip for now" ? "" : text;
        if (l.idea) return bot(ideaReply(l.idea), function () { nextStep("idea"); });
        break;
      case "budget": l.budget = text; break;
      case "name": l.name = text.replace(/^(my name is|i'm|i am|it's)\s+/i, "").slice(0, 80); break;
      case "email":
        var m = text.match(/[^\s@]+@[^\s@]+\.[^\s@]+/);
        if (!m) return bot("Hmm, that doesn't look like an email address. Could you check it?", thenFocus());
        l.email = m[0]; break;
      case "phone":
        if (text !== "Skip") {
          if (text.replace(/\D/g, "").length < 7) return bot("That number looks short. Try again, or tap Skip.", QUICK.phone);
          l.phone = text;
        }
        break;
      case "review":
        return bot("Tap Send it when you're ready, or Start over to change something.", QUICK.review);
      default:
        return go("type");
    }
    nextStep(step);
  }

  /* ---------- Panel ---------- */
  function restart() {
    state = fresh(); state.open = true;
    log.textContent = "";
    greet();
  }

  function open(topic, pkg) {
    ensureRendered();
    panel.hidden = false;
    launcher.setAttribute("aria-expanded", "true");
    state.open = true; save();
    if (!state.history.length) {
      state.step = "type"; save();
      if (pkg) {
        state.lead.package = pkg;
        bot([GREETING, "Great choice. Let's get you a quote for " + pkg + ". What kind of event is it?"], QUICK.type);
      } else if (topic) {
        bot(GREETING, function () { handle(topic); });
      } else {
        greet();
      }
    } else if (topic && !busy && state.step === "type") {
      handle(topic);
    }
    setTimeout(function () { input.focus({ preventScroll: true }); }, 50);
  }

  function close() {
    panel.hidden = true;
    launcher.setAttribute("aria-expanded", "false");
    state.open = false; save();
    launcher.focus();
  }

  if (state.step === "start") state.step = "type"; // conversations saved by the previous version
  if (state.open) { ensureRendered(); panel.hidden = false; launcher.setAttribute("aria-expanded", "true"); }

  launcher.addEventListener("click", function () { open(); });
  $("chatClose").addEventListener("click", close);
  $("chatRestart").addEventListener("click", function () { if (!busy) restart(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) close(); });
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-open-chat]");
    if (t) open(t.getAttribute("data-chat-topic"), t.getAttribute("data-chat-package"));
  });
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = input.value;
    if (!v.trim() || busy) return;
    input.value = "";
    handle(v);
  });

  // Gently invite visitors after 25 seconds (once per browser)
  if (!R2.store.get("r2chat.nudged") && !state.history.length) {
    setTimeout(function () {
      if (panel.hidden && !state.history.length) {
        launcher.querySelector(".chat-launcher-text").textContent = "Planning an event? Let's chat";
        R2.store.set("r2chat.nudged", 1);
      }
    }, 25000);
  }
})();
