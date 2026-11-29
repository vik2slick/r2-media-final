import rss from "@astrojs/rss";
import type { APIRoute } from "astro";
import { settings, site, posts } from "../lib/site";

export const GET: APIRoute = async () => rss({
  title: `${settings.businessName} blog`,
  description: "Wedding and event planning ideas from R2 Media: music, photos and photo booths in Sacramento, Napa, the Bay Area and Lake Tahoe.",
  site,
  items: (await posts()).map((p) => ({ title: p.data.title, description: p.data.description, pubDate: p.data.date, link: `/blog/${p.id}` })),
});
