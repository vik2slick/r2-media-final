// A plain summary of the business for AI assistants (llms.txt), built from the CMS content.
import type { APIRoute } from "astro";
import { settings, site, telSchema, ordered, posts, landingPages } from "../lib/site";

export const GET: APIRoute = async () => {
  const faqs = await ordered("faqs");
  const blog = await posts();
  const areas = await landingPages();
  const text = `# ${settings.businessName}

> ${settings.description}

- Founded by ${settings.founder} (${settings.founderAlias}); in business since ${settings.foundingYear}
- Based in ${settings.baseCity}; serves ${settings.serviceAreas.join(", ")} and surrounding areas
- Services: ${settings.searchServices.join("; ")}
- Events: weddings, company events, birthdays and parties
- Pricing: custom quote for every event, sent within 24 hours
- Reviews: 5.0 on WeddingWire (${settings.weddingwire})
- Phone: ${telSchema} · Email: ${settings.email}
- Book a free 30-minute consultation: ${settings.calendlyUrl}
- Website: ${site}/

## Frequently asked questions

${faqs.map(({ data }) => `### ${data.question}\n${data.answer}`).join("\n\n")}
${areas.length ? `\n## Service and area pages\n\n${areas.map((p) => `- [${p.data.seoTitle}](${site}/${p.id}): ${p.data.description}`).join("\n")}\n` : ""}${blog.length ? `\n## Blog\n\n${blog.map((p) => `- [${p.data.title}](${site}/blog/${p.id}): ${p.data.description}`).join("\n")}\n` : ""}`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
