// Copies the settings the lead function needs (auto-reply text, phone, links) from src/data/settings.json
// into lib/site-settings.js. A plain JavaScript file works with every bundler Cloudflare uses.
import { readFile, writeFile } from "node:fs/promises";

const root = new URL("../", import.meta.url);
const s = JSON.parse(await readFile(new URL("src/data/settings.json", root), "utf8"));
const pick = { businessName: s.businessName, siteUrl: s.siteUrl, email: s.email, phone: s.phone, calendlyUrl: s.calendlyUrl, autoReply: s.autoReply || { enabled: false } };
await writeFile(new URL("lib/site-settings.js", root),
  `// Generated from src/data/settings.json by scripts/build-function-settings.mjs. Don't edit by hand.\nexport default ${JSON.stringify(pick, null, 2)};\n`);
console.log("lib/site-settings.js updated");
