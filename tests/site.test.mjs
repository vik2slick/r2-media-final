// Checks the built site in dist/ (run after npm run build: npm test)
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";

const dist = new URL("../dist/", import.meta.url).pathname;
const pages = [];
(function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) { if (name !== "admin") walk(p); } else if (name.endsWith(".html")) pages.push(p);
  }
})(dist);
const rel = (p) => "/" + path.relative(dist, p);

test("a 404 page exists (otherwise Cloudflare serves the home page for every unknown address)", () => {
  assert.ok(existsSync(dist + "404.html"));
  assert.match(readFileSync(dist + "404.html", "utf8"), /<meta name="robots" content="noindex">/);
});

for (const file of pages) {
  const html = readFileSync(file, "utf8");
  test(`${rel(file)}: search basics`, () => {
    const title = (html.match(/<title>(.*?)<\/title>/) || [])[1];
    assert.ok(title, "has a title");
    assert.ok(title.replace(/&amp;/g, "&").length <= 65, `title is ${title.length} characters`);
    const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1];
    assert.ok(desc && desc.length >= 50 && desc.length <= 165, "description is 50-165 characters");
    assert.ok(/<link rel="canonical"/.test(html) || /content="noindex"/.test(html), "has a canonical link");
    assert.equal((html.match(/<h1\b/g) || []).length, 1, "exactly one h1");
    assert.match(html, /<html lang="en">/);
  });
  test(`${rel(file)}: images, structured data and links`, () => {
    for (const img of html.match(/<img\b[^>]*>/g) || []) assert.match(img, /\balt[\s=>]/, `image has alt: ${img.slice(0, 80)}`);
    for (const [, json] of html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)) assert.doesNotThrow(() => JSON.parse(json));
    for (const [, href] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      if (href === "/" || href.startsWith("//")) continue;
      const target = path.join(dist, href);
      const ok = existsSync(target) || existsSync(target + ".html") || existsSync(path.join(target, "index.html")) || href.startsWith("/api/") || href.startsWith("/admin");
      assert.ok(ok, `link resolves: ${href}`);
    }
  });
}

test("sitemap lists pages with dates and leaves out 404 and admin", () => {
  const xml = readFileSync(dist + "sitemap-0.xml", "utf8");
  assert.ok(!/404|\/admin/.test(xml));
  assert.equal((xml.match(/<url>/g) || []).length, (xml.match(/<lastmod>/g) || []).length);
  assert.match(readFileSync(dist + "robots.txt", "utf8"), /Sitemap: https:\/\/.+\/sitemap-index\.xml/);
});

test("editor code is pinned with an integrity hash and the editor has a strict policy", () => {
  assert.match(readFileSync(dist + "admin/index.html", "utf8"), /decap-cms@\d+\.\d+\.\d+\/dist\/decap-cms\.js" integrity="sha384-/);
  assert.match(readFileSync(dist + "_headers", "utf8"), /\/admin\/\*[\s\S]*Content-Security-Policy: default-src 'self'/);
});
