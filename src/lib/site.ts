// Shared helpers: settings, ordered collections, and responsive images from src/assets/images.
import { getCollection } from "astro:content";
import { getImage } from "astro:assets";
import type { ImageMetadata } from "astro";
import { settings } from "./data";

export { settings };
export const site = settings.siteUrl.replace(/\/+$/, "");
export const telHref = "tel:+1" + settings.phone.replace(/\D/g, "");
export const telSchema = "+1-" + settings.phone.replace(/\D/g, "").replace(/(\d{3})(\d{3})(\d{4})/, "$1-$2-$3");
export const socials = [
  ["Instagram", settings.instagram], ["Facebook", settings.facebook], ["YouTube", settings.youtube], ["WeddingWire", settings.weddingwire],
].filter(([, url]) => url) as [string, string][];

export async function ordered<C extends "services" | "packages" | "reviews" | "faqs">(name: C) {
  const items = await getCollection(name);
  return items.sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}

export async function posts() {
  // Drafts and posts dated in the future stay hidden (a daily rebuild publishes scheduled posts on their date)
  const now = Date.now();
  const all = await getCollection("blog", ({ data }) => import.meta.env.DEV || (!data.draft && data.date.getTime() <= now));
  return all.sort((a, b) => b.data.date.getTime() - a.data.date.getTime());
}

// Photos uploaded in the CMS land in src/assets/images and are referenced as "/src/assets/images/name.jpg"
const files = import.meta.glob<{ default: ImageMetadata }>("/src/assets/images/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG}", { eager: true });

export function photo(path: string): ImageMetadata {
  const key = path.startsWith("/") ? path : "/" + path;
  const file = files[key];
  if (!file) throw new Error(`Photo not found: ${path}. Upload it in the CMS or put it in src/assets/images.`);
  return file.default;
}

// A responsive <img>: an 800px version plus the full-size one, like the hand-made -800 files before
export async function responsive(path: string, maxWidth = 1600) {
  const meta = photo(path);
  const full = Math.min(meta.width, maxWidth);
  const widths = [...new Set([Math.min(800, full), full])];
  const img = await getImage({ src: meta, widths, format: "webp", quality: 80 });
  const small = await getImage({ src: meta, width: widths[0], format: "webp", quality: 80 });
  const height = Math.round((meta.height * full) / meta.width);
  return { src: small.src, srcset: img.srcSet.attribute, width: full, height };
}

export const absolute = (p: string) => site + (p.startsWith("/") ? p : "/" + p);

// Page title for Google: adds " | R2 Media" only when the result still fits in about 60 characters
export function pageTitle(title: string) {
  const full = `${title} | ${settings.businessName}`;
  return full.length <= 60 ? full : title;
}

export async function landingPages() {
  const all = await getCollection("landing");
  return all.sort((a, b) => a.data.order - b.data.order || a.id.localeCompare(b.id));
}
