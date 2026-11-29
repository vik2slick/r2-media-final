// Astro settings. The site address comes from the CMS settings (src/data/settings.json).
import { defineConfig } from "astro/config";
import sitemap from "@astrojs/sitemap";
import { readdirSync, readFileSync } from "node:fs";
import remarkCmsImages from "./src/lib/remark-cms-images.mjs";
import settings from "./src/data/settings.json" with { type: "json" };

// "Last updated" for each blog post (its updated date, else its publish date), for the sitemap
const postDates = {};
for (const file of readdirSync("src/content/blog").filter((f) => f.endsWith(".md"))) {
  const front = readFileSync(`src/content/blog/${file}`, "utf8").split("---")[1] || "";
  const pick = (key) => (front.match(new RegExp(`^${key}:\\s*["']?(\\d{4}-\\d{2}-\\d{2})`, "m")) || [])[1];
  postDates[`/blog/${file.replace(/\.md$/, "")}`] = pick("updated") || pick("date");
}
const today = new Date().toISOString().slice(0, 10);

export default defineConfig({
  site: settings.siteUrl,
  trailingSlash: "never",
  build: { format: "file" }, // privacy.html is served at /privacy, like before
  markdown: { remarkPlugins: [remarkCmsImages] },
  integrations: [sitemap({
    filter: (page) => !page.includes("/admin") && !page.includes("/404"),
    serialize: (item) => ({ ...item, lastmod: postDates[new URL(item.url).pathname] || today }),
  })],
});
