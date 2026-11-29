// Builds public/music/playlist.json from the audio files in public/music. Runs before every deploy (npm run build).
//
// Naming: "Artist - Song Title.mp3" shows as "Song Title · Artist".
// Order: alphabetical, so prefix with numbers ("01 Artist - Song.mp3") to set it.
// Custom titles or order: edit playlist.json by hand; entries for files that still exist keep your
// title, artist and position. New files are added after them, deleted files are dropped.
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const dir = fileURLToPath(new URL("../public/music/", import.meta.url));
const AUDIO = new Set([".mp3", ".m4a", ".aac", ".ogg", ".oga", ".wav", ".webm", ".opus"]);
const MAX_BYTES = 25 * 1024 * 1024; // Cloudflare Pages limit per file

function niceTitle(file) {
  let name = path.parse(file).name.replace(/^\d+[\s._-]+/, "");
  if (!name.includes(" - ")) name = name.replace(/[_-]/g, " ");
  const [a, b] = name.split(" - ", 2).map((s) => s.trim());
  if (b !== undefined) return { title: b, artist: a };
  return { title: a.replace(/\s+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()), artist: "" };
}

const names = (await readdir(dir, { withFileTypes: true }))
  .filter((d) => d.isFile() && AUDIO.has(path.extname(d.name).toLowerCase()))
  .map((d) => d.name)
  .sort((x, y) => x.localeCompare(y, undefined, { numeric: true, sensitivity: "base" }));

let previous = [];
try {
  const data = JSON.parse(await readFile(path.join(dir, "playlist.json"), "utf8"));
  previous = Array.isArray(data) ? data : data.tracks || [];
} catch {}
const custom = new Map(previous.filter((t) => t && t.src).map((t) => [decodeURIComponent(path.basename(t.src)), t]));

const ordered = [...custom.keys()].filter((n) => names.includes(n)).concat(names.filter((n) => !custom.has(n)));
const tracks = [];
for (const file of ordered) {
  const { size } = await stat(path.join(dir, file));
  if (size > MAX_BYTES) { console.warn(`Skipped ${file}: ${(size / 1048576).toFixed(1)} MB is over Cloudflare's 25 MB per-file limit`); continue; }
  const meta = { ...niceTitle(file), ...(custom.has(file) ? { title: custom.get(file).title, artist: custom.get(file).artist ?? "" } : {}) };
  tracks.push({ src: "/music/" + encodeURIComponent(file), title: meta.title || niceTitle(file).title, artist: meta.artist });
}

await writeFile(path.join(dir, "playlist.json"), JSON.stringify({ tracks }, null, 2) + "\n");
console.log(`playlist.json: ${tracks.length} song${tracks.length === 1 ? "" : "s"}`);
