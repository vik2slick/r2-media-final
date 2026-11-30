// Adds a version tag to stylesheet and script links (e.g. style.css?v=3f9a1c2e), taken from the file's contents.
// When a file changes, its link changes, so browsers never mix a new page with an old cached file.
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const cache = new Map<string, string>();
export function asset(path: string): string {
  if (!cache.has(path)) {
    let tag = "";
    try { tag = createHash("sha1").update(readFileSync(`public${path}`)).digest("hex").slice(0, 8); } catch { /* missing file: no tag */ }
    cache.set(path, tag ? `${path}?v=${tag}` : path);
  }
  return cache.get(path)!;
}
