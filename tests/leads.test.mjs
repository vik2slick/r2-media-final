// Lead rules and the lead endpoint (run: npm test)
import test from "node:test";
import assert from "node:assert/strict";
import { parseLead, replyTo, toCsv, hashIp, verifyTurnstile } from "../lib/leads.js";
import { onRequestPost } from "../functions/api/lead.js";

test("parseLead keeps known fields, strips tags and line breaks, caps length", () => {
  const { lead } = parseLead({ name: "<b>Ana</b>\nRuiz", email: "ana@example.com", idea: "x".repeat(5000), evil: "ignored" });
  assert.equal(lead.name, "Ana Ruiz");
  assert.equal(lead.idea.length, 2000);
  assert.equal(lead.evil, undefined);
  assert.equal(lead.source, "Website");
});

test("parseLead requires a name and a valid email", () => {
  assert.ok(parseLead({ name: "", email: "a@b.co" }).error);
  assert.ok(parseLead({ name: "Ana", email: "not-an-email" }).error);
  assert.ok(parseLead(null).error);
});

test("replyTo can't be used to add recipients", () => {
  assert.equal(replyTo("Bob, evil@x.com", "real@client.com"), '"Bob evil x.com" <real@client.com>');
  assert.equal(replyTo('Ana <a@b.c>', "real@client.com"), '"Ana a b.c" <real@client.com>');
  assert.equal(replyTo("", "real@client.com"), "real@client.com");
});

test("toCsv quotes cells and neutralizes spreadsheet formulas", () => {
  const csv = toCsv([{ a: '=HYPERLINK("x")', b: 'say "hi"' }], ["a", "b"]);
  assert.equal(csv, '"a","b"\r\n"\'=HYPERLINK(""x"")","say ""hi"""\r\n');
});

test("hashIp is stable, salted and doesn't contain the address", async () => {
  const a = await hashIp("203.0.113.9", "salt1");
  assert.equal(a, await hashIp("203.0.113.9", "salt1"));
  assert.notEqual(a, await hashIp("203.0.113.9", "salt2"));
  assert.ok(!a.includes("203"));
});

const post = (body, headers = {}) => new Request("https://site.test/api/lead", {
  method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body),
});
const good = { name: "Ana", email: "ana@example.com" };

test("lead endpoint refuses requests without our Origin", async () => {
  assert.equal((await onRequestPost({ request: post(good), env: {} })).status, 403);
  assert.equal((await onRequestPost({ request: post(good, { Origin: "https://evil.test" }), env: {} })).status, 403);
});

test("lead endpoint: honeypot pretends success, bad input is rejected", async () => {
  const origin = { Origin: "https://site.test" };
  assert.equal((await onRequestPost({ request: post({ ...good, website: "spam" }, origin), env: {} })).status, 200);
  assert.equal((await onRequestPost({ request: post({ name: "x" }, origin), env: {} })).status, 422);
});

test("lead endpoint enforces Turnstile when its secret is set", async (t) => {
  const origin = { Origin: "https://site.test" };
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ success: false })));
  const env = { TURNSTILE_SECRET_KEY: "secret" };
  assert.equal((await onRequestPost({ request: post({ ...good, cfToken: "bad" }, origin), env })).status, 403);
  assert.equal((await onRequestPost({ request: post(good, origin), env })).status, 403);
});

test("verifyTurnstile accepts only a confirmed token", async (t) => {
  t.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify({ success: true })));
  assert.equal(await verifyTurnstile("tok", "1.2.3.4", { TURNSTILE_SECRET_KEY: "s" }), true);
  assert.equal(await verifyTurnstile("", "1.2.3.4", { TURNSTILE_SECRET_KEY: "s" }), false);
});

import { firstName, fillTemplate, alertText } from "../lib/leads.js";

test("firstName only lets a plain first name into the auto-reply", () => {
  assert.equal(firstName("Ana Ruiz"), "Ana");
  assert.equal(firstName("José"), "José");
  assert.equal(firstName("Buy-cheap-pills.example.com now"), "");
  assert.equal(firstName("<b>x</b>"), "");
  assert.equal(firstName(""), "");
});

test("fillTemplate fills placeholders and falls back to 'Hi there'", () => {
  assert.equal(fillTemplate("Hi {firstName}, call {phone}", { firstName: "Ana", phone: "(916) 890-4900" }), "Hi Ana, call (916) 890-4900");
  assert.equal(fillTemplate("Hi {firstName},", { firstName: "" }), "Hi there,");
  assert.equal(fillTemplate("{unknown}", {}), "{unknown}");
});

test("alertText has no email address or phone number", () => {
  const t = alertText({ name: "Ana Ruiz", email: "ana@example.com", phone: "916-555-0100", event_type: "Wedding", event_date: "2027-06-06", location: "Napa", source: "Quote form" });
  assert.ok(t.includes("Wedding") && t.includes("Ana") && t.includes("Napa"));
  assert.ok(!t.includes("@") && !t.includes("555"));
});

test("auto-reply goes out only when Turnstile is on; phone alert when NTFY_TOPIC is set", async (t) => {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    calls.push(String(url));
    return new Response(JSON.stringify(String(url).includes("siteverify") ? { success: true } : { id: "x" }));
  });
  const req = () => new Request("https://site.test/api/lead", { method: "POST", headers: { "Content-Type": "application/json", Origin: "https://site.test" },
    body: JSON.stringify({ name: "Ana", email: "ana@example.com", cfToken: "ok" }) });
  const base = { RESEND_API_KEY: "k", LEAD_TO_EMAIL: "me@example.com", LEAD_FROM_EMAIL: "Site <leads@example.com>" };

  // Without Turnstile: only the email to you, no auto-reply to the visitor
  assert.equal((await onRequestPost({ request: req(), env: base })).status, 200);
  assert.equal(calls.filter((u) => u.includes("resend")).length, 1);

  // With Turnstile and ntfy: email to you, auto-reply, and phone alert
  calls.length = 0;
  assert.equal((await onRequestPost({ request: req(), env: { ...base, TURNSTILE_SECRET_KEY: "s", NTFY_TOPIC: "secret-topic" } })).status, 200);
  assert.equal(calls.filter((u) => u.includes("resend")).length, 2);
  assert.equal(calls.filter((u) => u.includes("ntfy.sh/secret-topic")).length, 1);
});
