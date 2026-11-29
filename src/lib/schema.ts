// Structured data (schema.org) for search engines and AI assistants, built from the CMS settings.
import { settings, site, telSchema, socials } from "./site";

export const business = () => ({
  "@context": "https://schema.org",
  "@type": "EntertainmentBusiness",
  "@id": `${site}/#business`,
  name: settings.businessName,
  description: settings.description,
  url: `${site}/`,
  logo: `${site}/assets/img/brand/r2-media-logo-original.png`,
  image: `${site}/assets/img/brand/og-image.jpg`,
  telephone: telSchema,
  email: settings.email,
  foundingDate: settings.foundingYear,
  founder: { "@type": "Person", name: settings.founder, alternateName: settings.founderAlias },
  address: { "@type": "PostalAddress", addressLocality: settings.baseCity, addressRegion: settings.region, addressCountry: "US" },
  areaServed: settings.serviceAreas.map((name) => ({ "@type": "Place", name })),
  makesOffer: settings.searchServices.map((name) => ({ "@type": "Offer", itemOffered: { "@type": "Service", name } })),
  potentialAction: { "@type": "ReserveAction", target: settings.calendlyUrl, name: "Book a free consultation call" },
  sameAs: socials.map(([, url]) => url),
});

export const website = () => ({
  "@context": "https://schema.org", "@type": "WebSite", "@id": `${site}/#website`,
  name: settings.businessName, url: `${site}/`, publisher: { "@id": `${site}/#business` },
});

export const faqPage = (faqs: { question: string; answer: string }[]) => ({
  "@context": "https://schema.org", "@type": "FAQPage",
  mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
});

export const servicePage = (p: { name: string; description: string; serviceType: string; areaServed: string[]; url: string }) => ({
  "@context": "https://schema.org", "@type": "Service",
  name: p.name, description: p.description, serviceType: p.serviceType, url: p.url,
  provider: { "@id": `${site}/#business` },
  areaServed: (p.areaServed.length ? p.areaServed : settings.serviceAreas).map((name) => ({ "@type": "Place", name })),
});

export const breadcrumbs = (items: [string, string][]) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: items.map(([name, url], i) => ({ "@type": "ListItem", position: i + 1, name, item: url })),
});
