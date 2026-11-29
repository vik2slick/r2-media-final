import type { APIRoute } from "astro";
import { site } from "../lib/site";
export const GET: APIRoute = () => new Response(`User-agent: *\nDisallow: /admin\n\nSitemap: ${site}/sitemap-index.xml\n`);
