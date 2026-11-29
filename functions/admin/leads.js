// GET /admin/leads — download every lead as a CSV spreadsheet.
// Protected by HTTP Basic Auth: any username, password = the ADMIN_PASSWORD secret.
// Without ADMIN_PASSWORD set, the page does not exist (404).
import { toCsv, hashIp } from "../../lib/leads.js";

const MAX_FAILURES = 10;          // wrong passwords allowed...
const FAILURE_WINDOW = "-15 minutes"; // ...per visitor in this window

const COLUMNS = ["created_at", "source", "name", "email", "phone", "event_type", "event_date", "location",
                 "guests", "services", "package", "budget", "idea", "page"];

function sameText(a, b) {
  const enc = new TextEncoder();
  const x = enc.encode(a), y = enc.encode(b);
  if (x.byteLength !== y.byteLength) return false;
  return crypto.subtle.timingSafeEqual(x, y);
}

function authorized(request, password) {
  const header = request.headers.get("Authorization") || "";
  if (!header.startsWith("Basic ")) return false;
  let decoded = "";
  try { decoded = atob(header.slice(6)); } catch { return false; }
  return sameText(decoded.slice(decoded.indexOf(":") + 1), password);
}

export async function onRequestGet({ request, env }) {
  if (!env.ADMIN_PASSWORD) return new Response("Not found", { status: 404 });
  const ipHash = await hashIp(request.headers.get("CF-Connecting-IP"), env.IP_SALT);
  if (env.DB) {
    const { n } = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_failures WHERE ip_hash = ?1 AND created_at > datetime('now', ?2)")
      .bind(ipHash, FAILURE_WINDOW).first();
    if (n >= MAX_FAILURES) return new Response("Too many wrong passwords. Try again in 15 minutes.", { status: 429, headers: { "Retry-After": "900", "Cache-Control": "no-store" } });
  }
  if (!authorized(request, env.ADMIN_PASSWORD)) {
    // Count real attempts only (a browser's first request has no password yet)
    if (env.DB && request.headers.get("Authorization")) {
      await env.DB.batch([
        env.DB.prepare("INSERT INTO login_failures (ip_hash) VALUES (?1)").bind(ipHash),
        env.DB.prepare("DELETE FROM login_failures WHERE created_at < datetime('now', '-1 day')"),
      ]);
    }
    return new Response("Sign in to download leads", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="R2 Media leads", charset="UTF-8"', "Cache-Control": "no-store" },
    });
  }
  if (!env.DB) return new Response("Database not connected", { status: 500 });
  const { results } = await env.DB.prepare(`SELECT ${COLUMNS.join(", ")} FROM leads ORDER BY id DESC`).all();
  const day = new Date().toISOString().slice(0, 10);
  return new Response(toCsv(results, COLUMNS), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="r2-media-leads-${day}.csv"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
