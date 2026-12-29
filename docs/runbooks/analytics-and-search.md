# Insights and search-engine registration

## 1. Privacy and deployment

This patch replaces the optional third-party analytics code. The old GoatCounter and Cloudflare variables have no effect. Remove obsolete values from repository settings when authorised. Keep the public workflows in `off` mode. Search Console verification and search engine indexing work independently.

### Notice release

- Set `VALVIA_PRIVACY_EMAIL` to the verified mailbox for private enquiries. This address is public. Rebuild when it changes. The separate optional `VALVIA_CONTACT_EMAIL` continues to control the issue-report fallback.
- The public workflow sets `VALVIA_INSIGHTS_MODE=off`. A missing mode is also off. The footer opens one **Privacy & settings** page. No statistics invitation, preference read, event processing, collector permission in CSP or request should occur. A dormant static script can be among the offline files. It cannot run without an enabled page and an eligible origin.
- New offline copies require a separate user action. Keep existing safety updates available and test upgrading a prior installation. See the [storage inventory](../insights-storage.md) for all trigger, persistence and clearance details. Ordinary hosting and indexing requests continue. A decision about analytics does not control these.
- Verify the live HTML, headers, injected scripts, hosting and the operator’s no-sale commitment before publishing. See [GitHub Pages data collection](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection) and [GitHub’s privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- Use the separately delivered private import and reporting tools with approved aggregates. Keep the receiver closed. Never place private code, owner tokens, data files or reports under the site, in public artifacts or in the offline cache.

### Optional statistics release

Make a separate reviewed workflow change. Do not copy fixture settings, allow untrusted URLs, enable PR builds or publish a local test fixture. Keep private, draft and rehearsal profiles off. The client also checks the deployed origin, automation state and whether it is running in a top-level document. The test override is limited to loopback and two reserved `.invalid` origins. Automated production checks must use controlled browsers and keep statistics off.

Before switching on, record the operator, intended markets, approved concepts, actual processors and sub-processors, network and error logging, data locations, access policy, contracts, retention and deletion jobs. Confirm legal bases, user rights, complaint routes, transfers and safeguards, any health-data implications and the need for a privacy impact assessment with the responsible reviewer. Evaluate the separate reminder flag, the legacy offline migration and any remaining functional storage independently. Keep combined-report language. Low counts, repeated activity and network metadata can still be sensitive. This design does not establish anonymity or legal compliance.

| Public build setting | Meaning |
|---|---|
| `VALVIA_SITE` | The canonical public HTTPS origin without a trailing slash. |
| `VALVIA_PRIVACY_EMAIL` | Confirmed mailbox for private requests. |
| `VALVIA_INSIGHTS_MODE` | `off` by default. `active` enables the opt-in interface. `retired` keeps historical disclosures after shutdown. |
| `VALVIA_INSIGHTS_OPERATOR`, `VALVIA_INSIGHTS_PROCESSOR` | Reviewed public operator name and the provider processing requests. |
| `VALVIA_INSIGHTS_ORIGIN` | Dedicated HTTPS intake origin, distinct from the site and report host. The aggregate route is `/v1/count`. Optional search wording uses `/v1/miss` on the same host. |
| `VALVIA_INSIGHTS_NOTICE` | Approved supplementary public text covering processing, recipients, legal bases, rights, complaints, transfers and retention. Keep under 1,800 characters. Insert no markup or secrets. |
| `VALVIA_INSIGHTS_REVISION` | New positive integer on every material change, including wording, codebook, purpose or recipient. Never reuse an earlier revision, including after rollback. |
| `VALVIA_INSIGHTS_APPROVAL` | Set to `reviewed-v1` only after separate documented approval. The value alone cannot enable anything. |

Each active page contains a single public revision derived from release configuration. It is constant across visitors. Use the private verifier to compare the compiled origin pair, CSP and revision with receiver settings. The receiver must accept only the new revision. Turn off the old receiver first. Keep its credentials, control files and reverse proxy separate from the public site.

### Decisions and evidence

Keep a controlled record of the reviewed text, purpose and permission version, release commit, activation period, recipients, tests and operator approval for each release. The receipt on the device contains the answer, expiry and public revision. The receiver holds no per-person consent log. Obtain approval of this evidence model before activation. A request using the right revision is not proof of consent or identity.

A successful completed global search can show an invitation inside the results. It does not count that search. A positive choice authorises future eligible actions for six calendar months. Neither page loads nor ordinary usage extend expiry. A refusal stays in effect across permission versions until it expires. A different version invalidates a prior yes. Changing the setting from another tab cancels unsent work. Counts already received cannot be retrieved by visitor. Clear site data to remove the choice.

A first-invitation refusal permits one informational notice. A session flag, a same-origin channel and a shared Web Lock group overlapping tabs. The first eligible new visible document with an unused flag can claim it under an exclusive lock. Mark it consumed at display. An overlapping tab, page restore or uncertain session suppresses the confirmation. Restored tabs may count as the original visit. Settings, a prior withdrawal, an unavailable API or disabled browser storage must never force a prompt. There is no enable action on the confirmation. Display and dismissal are never measured.

### Optional unsuccessful search wording

Set `VALVIA_INSIGHTS_MISSES=reviewed-v1` only for an approved active release or the synthetic fixture.
Without it, the wording control and transport are disabled. Keep this setting in retired mode if historical
wording disclosures are still needed. The production pair is `https://valvia-echo.se` and
`https://counts.valvia-echo.se`. Never publish the localhost fixture. Use a new release revision. A prior
grant for counts alone does not grant access to text. Either purpose can be withdrawn independently.

After a separate opt-in, the first completed main-search submission with zero results in a given search
generation can POST `{version, query}` to `/v1/miss`. Aggregate packets and DOM events exclude the phrase. Drop failed indexes,
unsubmitted typing, stale results and obvious personal identifiers. Do not retain client payloads, body logs
or error traces. The separate private inbox at `https://insights.valvia-echo.se/misses` contains raw text.
Restrict it to named editors. Keep it out of backups and exports. Remove entries within 30 days of first receipt.
Use the separate receiver gates and stop instructions in the private handoff. Confirm any additional providers
and the actual data path before making a public statement. This release adds no Google Analytics scripts.

### What can be counted

| Action | Code and boundary |
|---|---|
| Global search | `search` on an explicit successful lookup or eligible result selection. Local complete-phrase matching groups LAVI, LVOT VTI and their reviewed synonyms. `unknown` covers the rest. The lookup must succeed across the required indexes. |
| No matches | `zero` for a completed lookup with no results. Errors and unclicked results do not qualify. |
| First result | One `selected` marginal cell for `reference` or `atlas`. A separate service request contains no topic and no navigation trail. |
| Content page | One `open` cell for a visible new Reference article or Atlas guide. Skip index listings without content, reloads, restores, iframes, prerender and hidden pages. |

Search typing, the standalone Atlas filter, model suggestions, clinical values and answer choices are outside scope. The aggregate route accepts only ten metric/code combinations. A packet contains exactly `version`, `metric`, `code` and an integer `count` from 1 through 20. Fetch uses no credentials, no referrer and no redirects. Normal delivery still exposes technical metadata. The browser does not attach user identifiers. A short in-memory batch flushes on a timer, a full cell, page exit or explicit result selection. There is no durable queue, retry or offline replay. Closing a tab, network failure or withdrawal can drop cells. Treat rates as directional estimates for the participating sample. Counts cannot identify a number of people or establish clinical outcomes.

### Shutdown and recovery

Remove the private enable file, set the receiver switch off, then publish `retired` with the former operator, contact, processor and appropriate historical notice while totals remain. Stale cached clients can try to deliver until refreshed. The receiver must reject them. Check offline updates and retain the pruning job. After all relevant records expire and the disclosure is reviewed, return to `off`. Never roll back to legacy third-party beacons.

### Checks before activation

Run the repository suite, the separate synthetic browser job and private service tests from the handoff. Check the first and return banners, refusal across tabs, another-tab withdrawal, expired or changed permissions, rapid search changes, unreachable indexes, hidden pages, offline safety updates and actual phones. Inspect requests and storage before and after each choice. Test suppression in both the dashboard and export. Verify private access denial for a missing, invalid or revoked owner credential. Keep the receiver off until all release checks and publication approval are recorded.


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
