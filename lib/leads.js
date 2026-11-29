// Shared lead rules for the Pages Functions: field limits, cleaning, email text and CSV export.

// Request field -> [database column, max length, email label]
export const FIELDS = {
  source:    ["source", 40, "Source"],
  name:      ["name", 100, "Name"],
  email:     ["email", 150, "Email"],
  phone:     ["phone", 40, "Phone"],
  eventType: ["event_type", 60, "Event"],
  eventDate: ["event_date", 60, "Date"],
  location:  ["location", 200, "Location"],
  guests:    ["guests", 40, "Guests"],
  services:  ["services", 200, "Services"],
  package:   ["package", 60, "Package"],
  budget:    ["budget", 60, "Budget"],
  idea:      ["idea", 2000, "Event idea"],
  page:      ["page", 300, "Page"],
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Strip tags and line breaks, trim, cap length. Arrays (services) become "a, b".
export function clean(value, max) {
  if (Array.isArray(value)) value = value.map(String).join(", ");
  if (value == null) return "";
  return String(value).replace(/<[^>]*>/g, "").replace(/[\r\n]+/g, " ").trim().slice(0, max);
}

// Returns { lead } with database column names, or { error } for the visitor.
export function parseLead(input) {
  if (!input || typeof input !== "object") return { error: "Invalid request" };
  const lead = {};
  for (const [key, [column, max]] of Object.entries(FIELDS)) lead[column] = clean(input[key], max);
  if (!lead.source) lead.source = "Website";
  if (!lead.name || !EMAIL_RE.test(lead.email)) return { error: "Name and a valid email are required" };
  return { lead };
}

export function emailText(lead, receivedAt) {
  const lines = ["New lead from the R2 Media website", ""];
  for (const [column, , label] of Object.values(FIELDS)) {
    if (lead[column]) lines.push(`${(label + ":").padEnd(13)}${lead[column]}`);
  }
  lines.push(`${"Received:".padEnd(13)}${receivedAt}`);
  return lines.join("\n");
}

// Spreadsheet-safe CSV: quote every cell, neutralize leading = + - @ so Excel/Sheets don't run formulas.
export function toCsv(rows, columns) {
  const cell = (v) => {
    let s = v == null ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  };
  return [columns.map(cell).join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
}

export function json(status, data, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...extraHeaders },
  });
}

// One-way hash of the visitor's IP, so rate limiting works without storing raw IP addresses.
export async function hashIp(ip, salt) {
  const bytes = new TextEncoder().encode(`${salt || "r2-media"}:${ip || "unknown"}`);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 32);
}

// Reply-To for lead emails. The visitor's name is reduced to plain characters and quoted,
// so commas or angle brackets in it can't add extra recipients.
export function replyTo(name, email) {
  const safe = String(name || "").replace(/["\\<>,;:()\[\]@\r\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  return safe ? `"${safe}" <${email}>` : email;
}

// Cloudflare Turnstile check. True only when Cloudflare confirms the token.
export async function verifyTurnstile(token, ip, env) {
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  const form = new FormData();
  form.append("secret", env.TURNSTILE_SECRET_KEY);
  form.append("response", token);
  if (ip) form.append("remoteip", ip);
  try {
    const res = await fetch(env.TURNSTILE_VERIFY_URL || "https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const data = await res.json();
    if (data.success !== true) console.error("Turnstile rejected", data["error-codes"]);
    return data.success === true;
  } catch (e) {
    console.error("Turnstile check failed", e);
    return false;
  }
}

// First name for the client's auto-reply: letters only (plus - and '), so the email can't carry a spammer's text.
export function firstName(name) {
  const first = String(name || "").trim().split(/\s+/)[0] || "";
  return /^[\p{L}][\p{L}'-]{0,19}$/u.test(first) ? first : "";
}

// Fills {firstName}, {calendlyUrl}, {phone}, {siteUrl} and {businessName} in the auto-reply text from the settings.
export function fillTemplate(template, values) {
  return String(template || "").replace(/\{(\w+)\}/g, (m, key) => (key in values ? values[key] : m))
    .replace(/Hi ,/g, "Hi there,");
}

// Short phone alert: no email address or phone number, only enough to know a lead arrived.
export function alertText(lead) {
  const who = firstName(lead.name) || "someone";
  const parts = [lead.event_type || "Event", lead.event_date, lead.location].filter(Boolean).join(" · ");
  return `${parts} — from ${who} (${lead.source}). Check your email.`;
}
