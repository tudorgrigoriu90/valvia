# Reviewing the staging build

The local checker is a preflight for a proposed **normal staging** profile. It reads a generated directory and never starts a service, executes page scripts or publishes files. The contents must already be unpacked in a clean, immutable workspace. Do not modify the live build, or copy it to a public development folder.

## Local check

From the package root with Node 24, run the fixed local fixture inspector after the build.

```sh
node --test tests/inspect-stage.test.mjs
node examples/inspect-local.mjs
```

The command exits nonzero for a failed inspection, wrong digest, or missing fixture. It accepts no path arguments. The export `inspectStage(directory)` is synchronous. Inspect `ok`, compare `candidate` to the expected candidate and check the route manifest separately. `issueCount` counts all detected conditions. `issues` contains up to 100 examples. Missing release evidence must block promotion even when this check passes.

### Markup contract

Every page has an explicit head, body and noindex robots meta tag. Use one real banner before main, for example

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex,nofollow">
  <title>Valvia candidate review</title>
</head>
<body>
  <aside data-valvia-stage="rc1">Valvia Staging · rc1</aside>
  <main>Review</main>
</body>
</html>
```

Keep IDs consistent across the directory. Use one to 96 ASCII letters, numbers, dots, underscores or hyphens, beginning with a letter or number. Show the ID separately in the banner. Use a unique ID linked to the exact candidate manifest. Include the banner on the error page. Confirm the orange banner and candidate ID remain legible on a phone, during scroll and inside fullscreen or dialog controls.

Only the seven current Atlas templates in `atlas-assets/` (M01, M05, M06, M08, M09, M10, S13) and simple immediate redirects to an existing local directory with a fallback link can omit the banner. Keep those responses behind authentication too. Test direct visits. Any new template requires an explicit policy update. The checker refuses chained redirects. Omit canonical tags or use the exact https://staging.valvia-echo.se route.

### Build integration

- Compile the review profile from reviewed source in an isolated staging job. Keep existing private Atlas authoring restrictions. Produce separate staging and production outputs. Never transform a production bundle with string replacements for release.
- Exclude Insights flags, live host names, submission paths and sender chunks, including inactive copies. Keep review feedback in the authenticated review service. For staging use a clearly labelled notice with no live collection destinations. Compare against production copy in an isolated test.
- Exclude service worker code, offline bundles and registration controls. Keep the existing deployment and consent regression suites against their intended profiles. Do not include production sitemaps. Omit robots.txt or emit a single deny-all policy. Robots rules and meta tags cannot restrict access. Search crawlers blocked from fetching a page may never see its noindex tag.
- Compare the full candidate's expected routes, assets, clinical target digests and tests with trusted build records. A one-page fixture is sufficient for a unit test. It is insufficient evidence of release completeness.
- Retain the report keyed to the exact artifact digest. Any code, data, evidence or build change must be assessed under the release rules before publication.

### Coverage and limits

The checker implements a conservative profile of generated Valvia HTML. It scans selected text assets, rejects symlinks, unknown file types and compressed sidecars, and ignores binary contents. Static matching can flag harmless literals. It cannot prove the absence of arbitrary network behaviour, runtime rewriting, hidden controls or origin leaks. It does not parse CSS layout or enforce access policies. Use a real browser and deployment probes as separate gates.

A negative control using the older published build from the 29 December audit (acd6cc7, 1,489 files) failed the staging profile as expected. A disposable HTML-only fixture based on that snapshot passed the structural matcher after staging markers, noindex and host substitutions were applied. It contained 574 documents, of which 564 required banners. These controls demonstrate parser compatibility with that older page structure. They do not establish that the current branch can generate a working staging deployment.

## Before admitting reviewers

1. Confirm anonymous requests and unapproved accounts cannot read pages, static assets, frame HTML, PDFs, search indexes, error documents, release metadata or review data. Check direct origin access is restricted. Verify valid HTTPS and host-specific cookies.
2. On authenticated content verify `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`, access expiry, logout and no shared proxy caching. Confirm the authorisation boundary also covers APIs. Test loss of access from a previously approved account.
3. Assert candidate ID and deployment digest against the trusted record. Check navigation, redirects, Back, nested diagrams, enlarged images, saved entries and keyboard shortcuts. Check the site cannot send production statistics, queries or issue submissions. Keep network testing isolated and use synthetic input.
4. Check network requests and browser storage after reload and reconnection. There must be no service worker, offline cache or sender queue left in normal staging. Test a new profile and an existing profile.

## Offline rehearsals

Keep service-worker exercises on a **different disposable test origin**, using a fixture without private review data and with production collection unreachable. A different path on the same origin is insufficient isolation for this purpose. Test cold load, a failed install, an upgrade, two open tabs, offline navigation and removal. Retire the test profile and its caches afterwards. Never loosen the normal staging checks to run this rehearsal.

### Technical references

- [Google Search Central on noindex and crawler access](https://developers.google.com/search/docs/crawling-indexing/block-indexing)
- [MDN on HTTP cache controls](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cache-Control)
- [MDN on service worker registration and scope](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerContainer/register)
