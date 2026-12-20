# Documentation and design assets

> **Purpose:** sources of binary assets committed elsewhere, and how to regenerate them.
> **Audience:** engineer, Claude Code sessions. **Last updated:** 2026-12-20

| Source | Output | Used for |
|---|---|---|
| [`og-image.html`](og-image.html) | [`site/public/og-image.png`](../../site/public/og-image.png) (1200 × 630) | Link previews (`og:image`, `twitter:card`), CH-96 |

The logo (PO-12, CH-116) is drawn by hand in a 100 × 100 SVG from the product owner's brand sheet; the same paths are in
[`site/components/Logo.astro`](../../site/components/Logo.astro), [`site/public/icon.svg`](../../site/public/icon.svg) (white ring
on navy) and the social preview, which also repeats the tagline. After
changing either, render it again with the pre-installed Playwright Chromium:

```bash
node -e "const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:630}});await p.goto('file://'+process.cwd()+'/docs/assets/og-image.html');await p.screenshot({path:'site/public/og-image.png'});await b.close()})()"
```

The image is not precached by the service worker (only crawlers and link previews read it).
