// Checks the CMS-edited settings and home page files when the site builds.
// A missing or empty required field stops the build with a clear message (the live site stays as it was).
import { z } from "astro/zod";
import rawSettings from "../data/settings.json";
import rawHome from "../data/home.json";

const text = z.string().trim().min(1, "can't be empty");
const optional = z.string().default("");
const url = z.url("must be a full web address starting with https://");
const optionalUrl = z.union([url, z.literal("")]).default("");
const photo = z.string().regex(/^\/src\/assets\/images\/[^/]+\.(jpe?g|png|webp|avif)$/i, "must be a photo uploaded in the editor");
const heading = { eyebrow: text, heading: text, headingAccent: optional };

const settingsSchema = z.object({
  siteUrl: url, businessName: text, description: text, seoTitle: text, seoDescription: text,
  shareTitle: text, shareDescription: text, founder: text, founderAlias: optional, foundingYear: text,
  phone: z.string().regex(/^\(\d{3}\) \d{3}-\d{4}$/, "must look like (916) 890-4900"), email: z.email("must be a valid email address"),
  baseCity: text, region: text, serviceAreas: z.array(text).min(1), searchServices: z.array(text).min(1),
  servicesLine: text, serviceAreaLine: text, calendlyUrl: url,
  instagram: optionalUrl, facebook: optionalUrl, youtube: optionalUrl, weddingwire: optionalUrl,
  turnstileSiteKey: optional,
  autoReply: z.object({ enabled: z.boolean(), subject: text, message: text }),
  music: z.object({ enabled: z.boolean().default(false), autoplay: z.boolean(), volume: z.number().min(0).max(1), shuffle: z.boolean() }),
  tracking: z.object({
    gtmId: optional, ga4ViaGtm: z.boolean(), ga4Id: optional, googleAdsId: optional,
    googleAdsLeadLabel: optional, googleAdsBookingLabel: optional, googleAdsContactLabel: optional, metaPixelId: optional,
  }),
});

const homeSchema = z.object({
  hero: z.object({
    keywordHeading: text, title: text, titleAccent: text, lead: text, primaryButton: text, secondaryButton: text,
    image: photo, imageAlt: text, inset: photo, insetAlt: text, insetFocus: optional, tagScript: optional, tagText: optional,
  }),
  services: z.object({ ...heading, intro: text }),
  decks: z.object({ ...heading, cards: z.array(z.object({
    script: text, title: text, text: text, image: photo, imageAlt: text, imageFocus: optional,
    inset: photo, insetAlt: text, insetFocus: optional, insetLeft: z.boolean().default(false),
  })) }),
  events: z.object({ ...heading, cards: z.array(z.object({ title: text, text: text, button: text, chatTopic: text, image: photo })) }),
  timeline: z.object({ ...heading, intro: text, button: text, listLabel: text,
    items: z.array(z.object({ time: text, title: text, detail: optional })) }),
  process: z.object({ eyebrow: text, heading: text,
    steps: z.array(z.object({ title: text, text: text, link: z.enum(["none", "chat", "book"]).default("none"), linkText: optional })) }),
  packages: z.object({ eyebrow: text, heading: text, intro: text }),
  gallery: z.object({ ...heading, items: z.array(z.object({
    image: photo, alt: text, caption: optional, size: z.enum(["large", "wide", "small"]).default("wide"), focus: optional })) }),
  about: z.object({ ...heading, text: text, facts: z.array(z.object({ label: text, value: text, wide: z.boolean().default(false) })) }),
  reviews: z.object({ eyebrow: text, heading: text, linkText: text, score: text, scoreNote: optional,
    categories: z.array(z.object({ label: text, score: text })) }),
  faq: z.object({ eyebrow: text, heading: text }),
  book: z.object({ ...heading, intro: text, ticks: z.array(text) }),
  contact: z.object({ eyebrow: text, heading: text }),
});

function check<S extends z.ZodType>(schema: S, data: unknown, file: string): z.output<S> {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const problems = result.error.issues.map((i) => `  • ${i.path.join(" → ") || "(file)"}: ${i.message}`).join("\n");
  throw new Error(`${file} has a problem (fix it in the editor at /admin):\n${problems}`);
}

export const settings = check(settingsSchema, rawSettings, "Business details & settings (src/data/settings.json)");
export const home = check(homeSchema, rawHome, "Home page text and photos (src/data/home.json)");
