# Runbook: page-view analytics and search-engine registration

> **Purpose:** turn on Cloudflare Web Analytics and register Valvia with search engines, so the product owner can see how
> many people use the site and search engines and AI assistants find it (CH-99, decision PO-10).
> **Audience:** product owner, engineer. **Last updated:** 2026-11-30

## What the build already does

| Piece | Where | Since |
|---|---|---|
| Every page indexable (404 and slug redirects excluded) | `site/layouts/Base.astro` | CH-95 |
| `robots.txt` (all crawlers, AI crawlers included) and `sitemap.xml` | `pipeline/seo` | CH-95 |
| Canonical URL, descriptions from content, Open Graph preview | `core/site/seo.ts`, `site/public/og-image.png` | CH-96 |
| schema.org structured data (MedicalWebPage, citations, breadcrumbs) | `core/site/structured-data.ts` | CH-97 |
| `llms.txt` for AI assistants | `site/pages/llms.txt.ts` | CH-98 |
| Cookieless analytics beacon, its CSP origins and the privacy text | `core/site/analytics.ts`, `site/pages/privacy.astro` | TS-07.5.1 |

The analytics beacon is only added when a repository variable holds the token. Nothing below needs a code change.

```mermaid
flowchart LR
  CF["Cloudflare dashboard:<br/>add site, copy token"] --> Var["GitHub repository variable<br/>VALVIA_CF_BEACON_TOKEN"]
  Var --> CI["CI on main<br/>(push or Run workflow)"]
  CI --> Site["valvia-echo.se:<br/>beacon + CSP + privacy text"]
  Site --> Stats["Cloudflare Web Analytics<br/>page views"]
  Site --> GSC["Google Search Console /<br/>Bing Webmaster Tools<br/>(sitemap.xml)"]
```

## 1. Cloudflare Web Analytics (product owner, about 10 minutes)

1. Sign in to (or create) a free Cloudflare account. Turn on two-factor authentication (go-live checklist).
2. Open **Analytics & Logs → Web Analytics → Add a site**, enter the hostname `valvia-echo.se` and confirm.
   Choose the **JavaScript snippet** (manual) option. The site is hosted on GitHub Pages, not behind Cloudflare, so
   automatic setup does not apply.
3. From the snippet, copy only the **token**: the value after `"token": ` in `data-cf-beacon='{"token": "…"}'` (letters and
   digits, about 32 characters). Ignore the rest of the snippet; the build writes the script tag itself.
4. In GitHub: **repository → Settings → Secrets and variables → Actions → Variables tab → New repository variable**.
   Name `VALVIA_CF_BEACON_TOKEN`, value the token. Use a *variable*, not a secret: the token is public in every page's
   HTML. Make sure `VALVIA_GOATCOUNTER` is not also set (the build refuses two providers).
5. Deploy: **Actions → CI → Run workflow** on `main` (or wait for the next push).
6. Check, after the deploy job is green:
   - The page source of <https://valvia-echo.se/> contains `static.cloudflareinsights.com/beacon.min.js`.
   - <https://valvia-echo.se/privacy/> says page views are counted with Cloudflare Web Analytics.
   - Open a few pages; visits appear in the Cloudflare dashboard within minutes.
7. Tick "Analytics enabled" in the [go-live checklist](go-live-checklist.md).

Notes:

- Counts are a lower bound: content blockers block the beacon, and visits served offline by the service worker are not
  counted.
- To turn analytics off, delete the variable and run the workflow again; the beacon, its CSP origins and the privacy
  text disappear together.

## 2. Search engines (product owner, about 20 minutes, then days to weeks)

1. **Google Search Console** (<https://search.google.com/search-console>): *Add property → Domain* → `valvia-echo.se`.
   Google shows a `TXT` record; add it in the Loopia DNS editor (same place as the GitHub Pages records,
   [CI/CD](../ci-cd.md#custom-domain-valvia-echose-ts-082-manual)) and press *Verify*.
2. In Search Console: **Sitemaps** → submit `https://valvia-echo.se/sitemap.xml`. Then **URL inspection** →
   `https://valvia-echo.se/` → *Request indexing*.
3. **Bing Webmaster Tools** (<https://www.bing.com/webmasters>): *Import from Google Search Console* (verification and
   sitemap are copied), or add the site and the same sitemap by hand. Bing's index also feeds several other search
   engines and AI assistants with web search.
4. Indexing takes days to weeks. Search Console's *Pages* report shows what is indexed and why pages are left out.

AI assistants and their crawlers read `robots.txt`, `sitemap.xml`, `llms.txt` and the structured data; there is
nothing to register. If the DNS is ever moved behind Cloudflare's proxy, keep its "block AI bots" setting off, or the
`robots.txt` invitation is overridden.

## Checks after a change to these files

- `npm run verify` covers them: unit tests in `pipeline/seo`, `core/site/seo.test.ts`, `structured-data.test.ts`,
  `llms.test.ts`; E2E in `tests/e2e/seo.spec.ts` and `layout.spec.ts`.
- On the live site: <https://valvia-echo.se/robots.txt>, `/sitemap.xml` and `/llms.txt` list `https://valvia-echo.se/`
  URLs. If they show `tudorgrigoriu90.github.io`, the repository variables `VALVIA_SITE` / `VALVIA_BASE` are wrong.
- Google's Rich Results Test (<https://search.google.com/test/rich-results>) parses a topic page's structured data.
