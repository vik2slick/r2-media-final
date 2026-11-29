// Builds /assets/js/config.js from the CMS settings, so the browser code reads the same values you edit at /admin.
import type { APIRoute } from "astro";
import { settings } from "../../../lib/site";

export const GET: APIRoute = () => {
  const t = settings.tracking;
  const config = {
    calendlyUrl: settings.calendlyUrl,
    leadEndpoint: "/api/lead",
    contactEmail: settings.email,
    musicAutoplay: settings.music.autoplay,
    musicVolume: settings.music.volume,
    musicShuffle: settings.music.shuffle,
    musicEndpoint: "/music/playlist.json",
    analytics: {
      gtmId: t.gtmId, ga4ViaGtm: t.ga4ViaGtm, ga4Id: t.ga4Id, googleAdsId: t.googleAdsId,
      googleAdsLabels: { lead: t.googleAdsLeadLabel, booking: t.googleAdsBookingLabel, contact: t.googleAdsContactLabel },
      metaPixelId: t.metaPixelId,
    },
    turnstileSiteKey: settings.turnstileSiteKey,
    previewMode: false,
  };
  return new Response(`/* Generated from your site settings (edit them at /admin → Settings). */\nwindow.R2_CONFIG = ${JSON.stringify(config, null, 2)};\n`,
    { headers: { "Content-Type": "text/javascript; charset=utf-8" } });
};
