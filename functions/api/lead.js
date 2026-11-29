// POST /api/lead — receives leads from the chat assistant and the quote form.
// Saves each lead to the D1 database (binding DB) and emails it through Resend (secret RESEND_API_KEY).
// The lead counts as received if either step works, so a mail outage never loses a lead.
import { parseLead, emailText, json, hashIp, replyTo, verifyTurnstile, firstName, fillTemplate, alertText } from "../../lib/leads.js";
import settings from "../../src/data/settings.json" with { type: "json" };

const MAX_BODY = 20000;          // bytes
const RATE_LIMIT = 5;            // submissions...
const RATE_WINDOW = "-10 minutes"; // ...per visitor in this window

export async function onRequestPost({ request, env, waitUntil }) {
  // Only accept posts from this site (plus any extra origins listed in ALLOWED_ORIGINS).
  // Browsers always send Origin on these requests; scripts that leave it out are refused.
  const origin = request.headers.get("Origin");
  const allowed = [new URL(request.url).origin, ...(env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean)];
  if (!origin || !allowed.includes(origin)) return json(403, { ok: false, error: "Origin not allowed" });

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json(413, { ok: false, error: "Request too large" });
  let input;
  try { input = JSON.parse(raw); } catch { return json(400, { ok: false, error: "Invalid request" }); }

  // Honeypot: bots fill the hidden "website" field. Pretend success, store nothing.
  if (input && input.website) return json(200, { ok: true });

  const { lead, error } = parseLead(input);
  if (error) return json(422, { ok: false, error });

  // Cloudflare Turnstile (invisible bot check). On whenever TURNSTILE_SECRET_KEY is set.
  const ip = request.headers.get("CF-Connecting-IP");
  if (env.TURNSTILE_SECRET_KEY) {
    const human = await verifyTurnstile(input.cfToken, ip, env);
    if (!human) return json(403, { ok: false, error: "We couldn't verify your request. Please refresh the page and try again." });
  }

  const receivedAt = new Date().toISOString();
  const ipHash = await hashIp(ip, env.IP_SALT);

  let saved = false;
  if (env.DB) {
    try {
      const { recent } = await env.DB
        .prepare("SELECT COUNT(*) AS recent FROM leads WHERE ip_hash = ?1 AND created_at > datetime('now', ?2)")
        .bind(ipHash, RATE_WINDOW).first();
      if (recent >= RATE_LIMIT) return json(429, { ok: false, error: "Too many requests. Please try again shortly." });

      await env.DB.prepare(
        `INSERT INTO leads (source, name, email, phone, event_type, event_date, location, guests, services, package, budget, idea, page, ip_hash)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14)`
      ).bind(lead.source, lead.name, lead.email, lead.phone, lead.event_type, lead.event_date, lead.location, lead.guests,
             lead.services, lead.package, lead.budget, lead.idea, lead.page, ipHash).run();
      saved = true;
      // Housekeeping: IP codes are only needed for the 10-minute rate limit, so erase them after a day.
      // Optional LEAD_RETENTION_MONTHS deletes old leads entirely (off unless you set it).
      const cleanup = [env.DB.prepare("UPDATE leads SET ip_hash = NULL WHERE ip_hash IS NOT NULL AND created_at < datetime('now', '-1 day')")];
      const months = parseInt(env.LEAD_RETENTION_MONTHS, 10);
      if (months > 0) cleanup.push(env.DB.prepare("DELETE FROM leads WHERE created_at < datetime('now', ?1)").bind(`-${months} months`));
      await env.DB.batch(cleanup);
    } catch (e) {
      console.error("D1 error", e);
    }
  }

  let emailed = false;
  if (env.RESEND_API_KEY && env.LEAD_TO_EMAIL && env.LEAD_FROM_EMAIL) {
    try {
      const res = await fetch(env.RESEND_API_URL || "https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          from: env.LEAD_FROM_EMAIL,
          to: env.LEAD_TO_EMAIL.split(",").map((s) => s.trim()),
          reply_to: replyTo(lead.name, lead.email),
          subject: `New ${lead.event_type || "event"} lead: ${lead.name}`,
          text: emailText(lead, receivedAt),
        }),
      });
      emailed = res.ok;
      if (!res.ok) console.error("Resend error", res.status, await res.text());
    } catch (e) {
      console.error("Email error", e);
    }
  }

  if (!saved && !emailed) return json(500, { ok: false, error: "Could not record your request" });

  // After answering the visitor: auto-reply to the client and a phone alert to you (both optional)
  const later = [];
  const auto = settings.autoReply || {};
  // The auto-reply goes to the address the visitor typed, so it only runs when Turnstile has confirmed a real person
  // (otherwise bots could use your site to email strangers).
  if (auto.enabled && env.RESEND_API_KEY && env.LEAD_FROM_EMAIL && (env.TURNSTILE_SECRET_KEY || env.AUTO_REPLY_WITHOUT_TURNSTILE === "true")) {
    const values = { firstName: firstName(lead.name), calendlyUrl: settings.calendlyUrl, phone: settings.phone, siteUrl: settings.siteUrl, businessName: settings.businessName };
    later.push(fetch(env.RESEND_API_URL || "https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: env.LEAD_FROM_EMAIL,
        to: [lead.email],
        reply_to: (env.LEAD_TO_EMAIL || settings.email).split(",")[0].trim(),
        subject: fillTemplate(auto.subject, values),
        text: fillTemplate(auto.message, values),
      }),
    }).then(async (r) => { if (!r.ok) console.error("Auto-reply error", r.status, await r.text()); }).catch((e) => console.error("Auto-reply error", e)));
  }
  // Instant phone alert through the free ntfy app (set NTFY_TOPIC to a long random name)
  if (env.NTFY_TOPIC) {
    later.push(fetch(`${env.NTFY_SERVER || "https://ntfy.sh"}/${encodeURIComponent(env.NTFY_TOPIC)}`, {
      method: "POST",
      headers: { Title: `New ${settings.businessName || "website"} lead`, Priority: "high", Tags: "tada" },
      body: alertText(lead),
    }).catch((e) => console.error("Alert error", e)));
  }
  if (later.length) {
    const all = Promise.all(later);
    if (waitUntil) waitUntil(all); else await all;
  }
  return json(200, { ok: true });
}

export function onRequest() {
  return json(405, { ok: false, error: "Method not allowed" }, { Allow: "POST" });
}
