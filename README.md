# R2 Media website (Astro + content editor + Cloudflare)

DJ · Photography · Photo Booth. A fast website with a blog, a lead-capture chat assistant, quote form, music player and Calendly booking. You edit it in your browser at **yoursite.com/admin**, and every change goes live automatically in about a minute. No manual deploys.

## How it works

```
You edit at /admin  ──▶  saved to GitHub  ──▶  Cloudflare rebuilds  ──▶  live in ~1 minute
```

| Layer | What it is | Where it lives |
|---|---|---|
| **Website** | Astro: turns the templates and your content into plain, fast HTML pages. Photos are resized and converted to WebP automatically. | `src/` |
| **Content editor** | Decap CMS at `/admin`. Edit text, reviews, FAQ, packages, blog posts, photos and songs. Each "Publish" is saved to GitHub. | `public/admin/` |
| **Content** | Plain files: JSON for page text and lists, Markdown for blog posts. | `src/data/`, `src/content/` |
| **Code storage** | GitHub keeps every version of the site, so any change can be undone. | github.com |
| **Hosting** | Cloudflare Pages builds the site from GitHub on every change and serves it worldwide, with HTTPS. | Cloudflare |
| **Server code** | Pages Functions for leads, the leads download and editor sign-in. | `functions/`, `lib/` |
| **Spam protection** | Cloudflare Turnstile: an invisible "are you human" check on the chat and quote form. | settings + Cloudflare |
| **Lead database** | Cloudflare D1. Every chat and form lead is saved here first. | `migrations/` |
| **Lead emails** | Resend, called from the lead Function. | resend.com |
| **Interactive parts** | Plain JavaScript: chat assistant, music player, booking, quote form, tracking. | `public/assets/js/` |

## Project layout

```
src/data/settings.json       business details, links, Calendly, tracking IDs, music options
src/data/home.json           home page text and photos, section by section
src/content/blog/            blog posts (Markdown)
src/content/reviews/         one file per review      ┐
src/content/faqs/            one file per question    │ the order field sets the order on the page
src/content/packages/        one file per package     │
src/content/services/        one file per service     ┘
src/assets/images/           photos (resized automatically at build time)
src/pages/                   page templates: home, blog, privacy, plus robots.txt, llms.txt, rss.xml, config.js
src/components/, src/layouts/  shared pieces: header, footer, logo, music player and chat markup
public/admin/                the content editor (config.yml lists every editable field)
public/assets/               styles, scripts, logo files
public/music/                songs; playlist.json is the order and titles
functions/api/lead.js        receives leads (POST /api/lead)
functions/api/auth.js, callback.js   GitHub sign-in for the editor
functions/admin/leads.js     password-protected CSV download of all leads (/admin/leads), locks after 10 wrong passwords
tests/                       automated checks (npm test)
.github/workflows/           daily rebuild so scheduled blog posts go live
wrangler.toml                Cloudflare settings (database link, lead email addresses)
```

## One-time setup (about 30 minutes)

You need free accounts at GitHub, Cloudflare and Resend, and Node.js 22 or newer on your computer.

**1. Put the project on GitHub.**
Create a new **private** repository on github.com (e.g. `r2-media-site`), then in this folder:
```
git remote add origin https://github.com/YOUR-USERNAME/r2-media-site.git
git push -u origin main
```

**2. Create the lead database** (skip if you already made `r2-leads` for the previous version and reuse its id).
```
npm install
npx wrangler login
npx wrangler d1 create r2-leads
```
Paste the `database_id` it prints into `wrangler.toml`, then create the tables:
```
npm run db:migrate
```
Commit and push that change (`git commit -am "Set database id" && git push`).

**3. Connect Cloudflare to GitHub.**
Cloudflare dashboard → Workers & Pages → Create → Pages → **Connect to Git** → pick the repository.
- Framework preset: **Astro**
- Build command: `npm run build`
- Build output directory: `dist`

Save and deploy. From now on, every change on GitHub (from the editor or from your computer) rebuilds and publishes the site.

> If you already created a Pages project named `r2-media` by uploading with Wrangler, Cloudflare can't switch it to Git. Create the Git-connected project with a new name (e.g. `r2-media-site`), move your custom domain to it, then delete the old one. Update `name` in `wrangler.toml` to match.

**4. Turn on editor sign-in (a GitHub App, so the editor can only touch this one repository).**
On github.com → Settings → Developer settings → GitHub Apps → **New GitHub App**:
- GitHub App name: e.g. `R2 Media editor`; Homepage URL: your site address
- Callback URL: your site address + `/api/callback` (e.g. `https://r2-media-site.pages.dev/api/callback`)
- Webhook: uncheck **Active**
- Repository permissions: **Contents: Read and write** (Metadata: Read-only is added automatically). Nothing else.
- Where can this GitHub App be installed: **Only on this account**

Create it, note the **Client ID**, and generate a **client secret**. Then click **Install App** (left menu) → your account → **Only select repositories** → `r2-media-site`.
Sign-ins last 8 hours; after that the editor asks you to sign in again.

> Why a GitHub App: an OAuth App's sign-in can read and change *every* repository on your account. A GitHub App's sign-in only works on the repositories you installed it on.

**Secrets.** In Cloudflare → your Pages project → Settings → Variables and Secrets, add these as encrypted secrets (Production):
- `GITHUB_CLIENT_ID` and `GITHUB_CLIENT_SECRET` from the GitHub App
- `RESEND_API_KEY` (lead emails) and `ADMIN_PASSWORD` (leads download). Use a long random password, 20+ characters.
- `IP_SALT`: any long random text (e.g. from a password generator). It keeps the visitor codes used for rate limiting impossible to reverse.
- `TURNSTILE_SECRET_KEY`: see the spam protection step below.

**5. Point the editor at your repository and site.**
In `public/admin/config.yml`, set `repo` to `YOUR-USERNAME/r2-media-site` and set `base_url`, `site_url` and `display_url` to your site address. In `src/data/settings.json` set `siteUrl` to the same address. Commit and push.

**Spam protection (Turnstile).** Cloudflare dashboard → Turnstile → Add widget: name it, add your site's domain(s) (e.g. `r2-media-site.pages.dev` and your own domain), widget mode **Invisible**. Paste the **site key** into the editor → Business details & settings → Turnstile site key, and save the **secret key** as `TURNSTILE_SECRET_KEY` (above). The check is on whenever the secret is set.

**Optional: lock /admin behind Cloudflare Access.** Cloudflare dashboard → Zero Trust → Access → Applications → Self-hosted, for `yourdomain.com/admin` (covers the editor and the leads download), allowing only your email. Free for up to 50 people. Then a stolen password alone isn't enough.

**6. Lead emails.** In Resend, verify your domain and create an API key (step 4 stores it). In `wrangler.toml`, set `LEAD_FROM_EMAIL`, e.g. `"R2 Media Website <leads@yourdomain.com>"`, and push.

**7. Custom domain.** Cloudflare → your Pages project → Custom domains. When it's connected, update the addresses from step 5 and the OAuth App's two URLs to the domain.

**Scheduled posts.** Cloudflare → your Pages project → Settings → Builds → Deploy hooks → Add (branch `main`), copy the URL. On GitHub → your repository → Settings → Secrets and variables → Actions → New repository secret named `CLOUDFLARE_DEPLOY_HOOK` with that URL. A small job then rebuilds the site every morning, publishing posts dated that day.

**8. Search engines.** Add the site in Google Search Console and Bing Webmaster Tools and submit `https://yourdomain.com/sitemap-index.xml`.

## Everyday editing

Go to **yourdomain.com/admin** and sign in with GitHub.

- **Blog posts:** Blog posts → New. Write in the editor (bold, headings, lists, links, photos). Turn on "Draft" to save without publishing, or pick a future publish date to schedule it. Keep the "Google title" under 60 characters.
- **Home page text and photos:** Pages & settings → Home page text and photos. Each section of the page has its own group.
- **Reviews, FAQ, packages, services:** each has its own list. Change "Order on the page" to reorder.
- **Phone, email, links, Calendly, tracking IDs:** Pages & settings → Business details & settings.
- **Songs:** the music player is **off** for now. To bring it back: Pages & settings → Music playlist → Add songs → upload an MP3 (under 25 MB), then Business details & settings → Music player → turn on **Show the music player**. To delete a song for good, delete its file from `public/music` on github.com.

Click **Publish → Publish now**. The site updates in about a minute (watch progress in Cloudflare → your project → Deployments). To undo a change, revert its commit on GitHub, or ask Claude.

Photos: upload JPG or PNG straight from your phone or camera. The site makes small and large WebP versions automatically, so you don't need to resize. Fill in the description field: it's used by screen readers and by Google Images.

## Working on your computer (optional)

```
npm install
npm run dev        # site at http://localhost:4321 with live reload
npm run cms        # then open http://localhost:4321/admin/index.html to use the editor without GitHub sign-in
npm run preview    # full Cloudflare test with leads: copy .dev.vars.example to .dev.vars first,
                   # run npm run db:migrate:local once, then open http://localhost:8788
```
`npm run build` also type-checks the code, and `npm test` checks the lead rules and every built page (titles, descriptions, one heading, image descriptions, working links, structured data, sitemap, 404 page, editor security). Run both before pushing code changes.
Push to GitHub when you're done and Cloudflare publishes it. `npm run deploy` still works for a manual deploy, but you don't need it.

## Leads

They arrive by email, and you can download all of them anytime at `https://yourdomain.com/admin/leads` (any username, your `ADMIN_PASSWORD`). How a lead flows: chat or form → `/api/lead` → checked (valid email, your own site, not a bot, at most 5 per visitor per 10 minutes) → saved to D1 → emailed to you with Reply-To set to the client.

### Instant reply and phone alerts

- **Auto-reply to the client:** every chat or form lead gets an immediate thank-you email with your Calendly link and phone number. Edit the wording in the editor → Business details & settings → Instant reply to new leads. It needs Resend (`RESEND_API_KEY`, `LEAD_FROM_EMAIL`) **and** Turnstile (`TURNSTILE_SECRET_KEY`): the auto-reply goes to whatever address a visitor types, so it only runs once Turnstile confirms a real person.
- **Alert on your phone:** install the free **ntfy** app (iPhone or Android), tap **+**, and subscribe to a topic with a long random name nobody could guess (e.g. `r2-leads-` plus 20 random letters). In Cloudflare, add that name as the secret `NTFY_TOPIC`. Each new lead then pings your phone with the event type, date and the person's first name (contact details stay in your email and the leads download).

### Area and service pages

`/napa-wedding-dj`, `/lake-tahoe-wedding-dj`, `/bay-area-event-dj` and `/sacramento-photo-booth-rental` live in `src/content/landing/` and are edited in the editor under **Area & service pages**. Add more (Roseville, Davis, Folsom…) with **New Page**; each page needs its own real content, not a copy of another page with the city swapped. They're linked from the footer and included in the sitemap automatically.

Privacy housekeeping is automatic: visitor IP codes are erased after a day, and the chat forgets a visitor's contact details in their browser once their request is sent. To delete old leads automatically, add a variable `LEAD_RETENTION_MONTHS` (e.g. `24`) in `wrangler.toml` under `[vars]`; it's off by default so your lead history stays complete.

## Security

- Leads: accepted only from your own site, checked by Turnstile, rate-limited, and validated; the lead email's Reply-To can't be tampered with.
- Leads download: password plus a lockout after 10 wrong tries in 15 minutes (optionally Cloudflare Access).
- Editor: the GitHub App limits sign-in to this repository; the editor's code is pinned to an exact version with an integrity hash; `/admin` has a strict Content-Security-Policy. To upgrade the editor, change the version **and** the `integrity` hash in `public/admin/index.html` together (Claude can do this).
- Every page: security headers in `public/_headers`. Be careful what you add in Google Tag Manager: any tag there runs as part of your site.

## Search (SEO, AEO, GEO)

Built automatically from your content on every change:
- Structured data (schema.org): business details from Settings, the FAQ from your FAQ list, and an article entry for each blog post.
- `sitemap-index.xml` (all pages and posts, with last-updated dates), a real 404 page, `robots.txt`, `rss.xml` (blog feed) and `llms.txt` (a plain summary for AI assistants, including your FAQ and post list).
- Every page has a canonical link and share preview; blog posts use their cover photo.

Blog tip: one post per question couples actually search for ("Napa wedding DJ cost", "photo booth vs. photographer"), with the city in the title, does more for ranking than anything else you can edit.

## Analytics and ads

Google Tag Manager `GTM-M9VQX8QV` is installed, and GA4 `G-QPKRMRD7Y7` runs inside it. All IDs are in the editor → Business details & settings → Tracking and ads. The site sends these events (don't add GA4 Event tags for them in Tag Manager, or they're counted twice):

| Event | When | Extra fields |
|---|---|---|
| `generate_lead` | chat or quote-form lead saved | `lead_source` |
| `book_appointment` | Calendly booking completed | `lead_source` ("Calendly") |
| `contact` | phone or email tapped | `contact_method` |

Mark `generate_lead` and `book_appointment` as key events in GA4. Add Google Ads and Meta later, inside Tag Manager. Visitors who opt out on the privacy page, or whose browser sends Global Privacy Control, get ad storage denied and `r2_ad_opt_out = true` (use it as a blocking exception on the Meta Pixel tag).

## Free plan limits (from Cloudflare's docs)

- Static files: unlimited requests; 20,000 files per site; 25 MB per file.
- 500 builds per month (each editor "Publish" is one build).
- Pages Functions: 100,000 requests per day.
- D1: 5 million rows read and 100,000 rows written per day, 5 GB storage.

Keep long videos on YouTube and embed them; GitHub repositories work best under about 1 GB in total.

## Logo, colors and rights

The logo is an SVG in `src/components/LogoSprite.astro`, colored by the `--logo-*` tokens at the top of `public/assets/css/style.css`. `--accent-fill` is the exact logo blue. Only upload photos and music you have the rights to use. Have the privacy policy (`src/pages/privacy.astro`) reviewed for your business before running ads.
