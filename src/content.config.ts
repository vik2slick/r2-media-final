// Editable content. Each folder in src/content is one list the CMS (/admin) can add to, edit and reorder.
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const ordered = { order: z.number().default(100) };

export const collections = {
  services: defineCollection({
    loader: glob({ pattern: "*.json", base: "src/content/services" }),
    schema: z.object({ title: z.string(), icon: z.enum(["dj", "camera", "booth"]), summary: z.string(), items: z.array(z.string()).default([]), ...ordered }),
  }),
  packages: defineCollection({
    loader: glob({ pattern: "*.json", base: "src/content/packages" }),
    schema: z.object({ name: z.string(), description: z.string(), items: z.array(z.string()).default([]), featured: z.boolean().default(false), flag: z.string().default(""), ...ordered }),
  }),
  reviews: defineCollection({
    loader: glob({ pattern: "*.json", base: "src/content/reviews" }),
    schema: z.object({ title: z.string(), text: z.string(), caption: z.string().default("Wedding client · WeddingWire review"), rating: z.number().min(1).max(5).default(5), ...ordered }),
  }),
  faqs: defineCollection({
    loader: glob({ pattern: "*.json", base: "src/content/faqs" }),
    schema: z.object({ question: z.string(), answer: z.string(), ...ordered }),
  }),
  blog: defineCollection({
    loader: glob({ pattern: "*.md", base: "src/content/blog" }),
    schema: z.object({
      title: z.string(),
      seoTitle: z.string().optional(),
      description: z.string(),
      date: z.coerce.date(),
      updated: z.coerce.date().optional(),
      cover: z.string().optional(),
      coverAlt: z.string().default(""),
      draft: z.boolean().default(false),
    }),
  }),
};
