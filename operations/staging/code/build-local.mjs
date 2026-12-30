// Local-only phase-one build adapter. It cannot publish, connect to UpCloud,
// or accept authentic review/test evidence. A disposable clone is mandatory.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import {
  repoRoot,
  fixtureRoot,
  node22 as pinnedNode,
  npmCache as pinnedCache,
  compareCanonical,
  inside,
} from './local-paths.mjs';
import { inspectStage } from './inspect-stage.mjs';
import { fileManifest } from './manifest.mjs';
import { digest } from './release.mjs';

export const baseline = '5f4f178f54166cadec64110c77397062a3afaf18';
export const stageSite = 'https://staging.valvia-echo.se';
const embedded = /^atlas-assets\/(?:M01|M05|M06|M08|M09|M10|S13)\.html$/;
const candidatePattern = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/;
const fail = (msg) => {
  throw new Error(msg);
};

export function replaceExactly(input, old, updated) {
  const count = input.split(old).length - 1;
  if (count !== 1) fail('Source substitution no longer matches pinned source exactly: ' + old.slice(0, 100));
  return input.replace(old, updated);
}

function edit(root, path, transform) {
  const file = join(root, path);
  const old = readFileSync(file, 'utf8');
  const next = transform(old);
  if (old === next) fail('Unapplied staging substitution: ' + path);
  writeFileSync(file, next);
}

function replaceSection(text, before, after, replacement) {
  const start = text.indexOf(before),
    end = text.indexOf(after, start + before.length);
  if (start < 0 || end < 0 || text.includes(before, start + before.length))
    fail('Could not isolate staging-only section');
  return text.slice(0, start) + replacement + text.slice(end);
}

// The public site and the Google-protected private preview have different
// hosting and account boundaries. Never display the public-only notice as a
// description of the private service. Apply these substitutions on the
// disposable private build only; no production privacy source is changed.
function privatePolicy(text, privateReview) {
  text = replaceSection(
    text,
    '    <h2 id="summary">',
    '    <h2 id="analytics"',
    '    <h2 id="summary">Summary</h2>\n' +
      '    <p>This is the private Valvia staging preview, not the public website. Access requires an individually approved Google account. The public Valvia website remains free to use without an account. Private staging does not submit usage statistics or unsuccessful search words to Valvia Insights. Please keep patient details and personal information out of searches, filters and review notes.</p>\n',
  );
  text = replaceSection(
    text,
    '    <h2 id="hosting">',
    '    <h2 id="reports">',
    '    <h2 id="hosting">Private hosting and sign-in</h2>\n' +
      '    <p>The private staging service is hosted by UpCloud in Stockholm, Sweden. Google handles sign-in. Valvia verifies the Google account identifier against the private access list and keeps its assigned role. A restricted session cookie is used to keep you signed in. Network delivery exposes technical information such as IP addresses and browser headers.</p>\n' +
      (privateReview
        ? '    <p>Private review records keep provisional comments, decisions, reviewer identity, timestamps and the exact staging candidate and target as part of the project review history. They are separate from the public site, cannot authorise publication, and are not sent to production Insights or public issue trackers.</p>\n'
        : '') +
      '    <p>The public Valvia website is hosted separately on GitHub Pages. Public search and advertising reports do not measure searches within this private preview.</p>\n',
  );
  text = replaceExactly(
    text,
    'Closing the tab normally ends its session. Clearing site data can remove preferences, saved references and offline\n      content. Clear browser history separately to remove history entries.',
    'Closing a tab normally ends its tab-specific state. Use Account / sign out to end the private login session. Clearing site data can remove preferences and saved references on this staging origin; it does not erase server-side review records. Clear browser history separately to remove history entries.',
  );
  text = replaceSection(
    text,
    '    <h2 id="privacy-contact">',
    "    <p>\n      <a href={withBase(base, '/')}>Back to the home page</a>",
    '    <h2 id="privacy-contact">Privacy requests</h2>\n    <p>For a private request about Valvia staging, contact the owner at <a href="mailto:valvia.echo@gmail.com">valvia.echo@gmail.com</a>. Google provides this mailbox through Gmail. Do not include patient information. Do not use a public issue tracker for a private request.</p>\n',
  );
  text = replaceExactly(
    text,
    "import { analyticsConfig, privacyContact } from '../../core/site/analytics';",
    "import { analyticsConfig } from '../../core/site/analytics';",
  );
  return replaceExactly(text, 'const email = privacyContact(process.env);\n', '');
}

export function prepareSource(
  root,
  { editorialFixture = false, privatePreview = false, privateReview = false, privacyNoticeRevision = false } = {},
) {
  if (privacyNoticeRevision && !privatePreview) fail('Private policy requires private preview');
  if (privateReview && !privatePreview) fail('Review shell requires private preview');
  if (editorialFixture && privatePreview) fail('Fictional edits are forbidden in real previews');
  if (privateReview) prepareReviewContext(root);
  edit(root, 'site/layouts/Base.astro', (text) => {
    text = replaceExactly(text, "      import '../scripts/register-sw';\n", '');
    text = replaceExactly(text, "      import '../scripts/offline-indicator';\n", '');
    text = replaceExactly(text, '    <link rel="manifest" href={withBase(base, \'manifest.webmanifest\')} />\n', '');
    return replaceSection(text, '    <p class="offline-indicator"', '    <main id="main">', '');
  });
  edit(root, 'site/pages/privacy.astro', (text) => {
    text = replaceSection(
      text,
      '    <h2 id="offline">',
      '    <h2 id="hosting">',
      privatePreview
        ? '    <h2 id="offline">Offline access</h2>\n    <p>Offline storage is disabled in private staging.</p>\n'
        : '    <h2 id="offline">Offline access</h2>\n    <p>Offline storage is disabled in this local staging rehearsal.</p>\n',
    );
    text = replaceSection(
      text,
      '    <h2 id="reports">',
      '    <h2 id="privacy-contact">',
      '    <h2 id="reports"><span id="problem-reports">Reporting a problem</span></h2>\n    <p>Public reporting is disabled during staging review.</p>\n',
    );
    return privacyNoticeRevision ? privatePolicy(text, privateReview) : text;
  });
  edit(
    root,
    'site/components/ReportLink.astro',
    () => '<p class="report-link" data-pagefind-ignore>Public reporting disabled in staging.</p>\n',
  );
  edit(root, 'site/pages/about.astro', (text) => {
    text = replaceSection(
      text,
      '    <h2 id="report">',
      '    {support && (',
      '    <h2 id="report">Report a problem</h2>\n    <p>Public reporting is disabled during staging review.</p>\n\n',
    );
    text = replaceExactly(text, "import { REPOSITORY } from '../../core/site/report';\n", '');
    if (editorialFixture)
      text = replaceExactly(
        text,
        '<h2 id="team">The people behind Valvia</h2>',
        '<h2 id="team">The people behind Valvia.</h2>',
      );
    return text;
  });
}

// Stable frame and method IDs are emitted from the exact selected model in
// the disposable staging build only; no positional inference in the browser.
export function prepareReviewContext(root) {
  edit(root, 'site/atlas/figures.mjs', (text) => {
    text = replaceExactly(
      text,
      'return `<figure>\n    <div class="vf-window',
      'return `<figure data-stage-frame-id="${esc(entry.art[index].id)}">\n    <div class="vf-window',
    );
    text = replaceExactly(
      text,
      '    <figure>\n      <div class="vf-trace',
      '    <figure data-stage-panel-id="${esc(item.id)}">\n      <div class="vf-trace',
    );
    return replaceExactly(text, "  'data-vf',\n", "  'data-vf',\n  'data-stage-frame-id',\n  'data-stage-panel-id',\n");
  });
  edit(root, 'site/scripts/approved-tte.ts', (text) =>
    replaceExactly(
      text,
      '  if (name) name.textContent = t?.label ?? title;',
      '  if (name) { name.textContent = t?.label ?? title; if(t) name.dataset.stageMethodId = t.id; else delete name.dataset.stageMethodId; }',
    ),
  );
}

function paths(root, relative = '') {
  return readdirSync(join(root, relative), { withFileTypes: true })
    .flatMap((entry) => {
      const rel = relative ? relative + '/' + entry.name : entry.name;
      if (entry.isDirectory()) return paths(root, rel);
      if (!entry.isFile()) fail('Nonregular staged file: ' + rel);
      return [rel];
    })
    .sort(compareCanonical);
}

function wrapDocument(output, rel, candidate, privatePreview, privateReview) {
  const file = join(output, rel);
  let html = readFileSync(file, 'utf8');
  // Generated HTML uses one robots meta per noindex page. Keep all other
  // serialized bytes (including CSP style hashes) untouched.
  html = html.replace(/<meta\b(?=[^>]*\bname=["']robots["'])[^>]*>/gi, '');
  html = replaceExactly(html, '</head>', '<meta name="robots" content="noindex,nofollow"></head>');
  if (!embedded.test(rel) && !/<meta\b[^>]*http-equiv=["']refresh["']/i.test(html)) {
    html = replaceExactly(html, '</head>', '<link rel="stylesheet" href="/stage-rehearsal.css"></head>');
    if (privateReview)
      html = replaceExactly(
        html,
        '</head>',
        '<link rel="stylesheet" href="/stage-review/private-review.css"><script type="module" src="/stage-review/private-review.mjs"></script></head>',
      );
    const body = html.match(/<body\b[^>]*>/i)?.[0];
    if (!body) fail('Missing body: ' + rel);
    html = replaceExactly(
      html,
      body,
      body +
        '<aside data-valvia-stage="' +
        candidate +
        '" data-pagefind-ignore>Valvia Staging · ' +
        candidate +
        (privatePreview
          ? ' · private preview · publication disabled <form method="get" action="/auth/session"><button type="submit">Account / sign out</button></form></aside>'
          : ' · local rehearsal only</aside>'),
    );
  }
  writeFileSync(file, html);
}

export function wrapStage(source, output, candidate, { privatePreview = false, privateReview = false } = {}) {
  if (privateReview && !privatePreview) fail('Review requires private preview');
  if (
    !candidatePattern.test(candidate) ||
    existsSync(output) ||
    resolve(source) === resolve(output) ||
    inside(source, output)
  )
    fail('Invalid fresh staging destination or ID');
  // Validate source before copying, reject linked/ambiguous entries.
  const sourceManifest = fileManifest(source);
  cpSync(source, output, { recursive: true, errorOnExist: true, force: false });
  for (const outer of ['sw.js', 'sitemap.xml', 'robots.txt', 'manifest.webmanifest']) {
    const file = join(output, outer);
    if (existsSync(file)) rmSync(file);
  }
  writeFileSync(join(output, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
  if (existsSync(join(output, 'stage-rehearsal.css'))) fail('Staging shell unexpectedly present in clean build');
  writeFileSync(
    join(output, 'stage-rehearsal.css'),
    '[data-valvia-stage]{position:sticky;top:0;z-index:90;background:#ffd39e;color:#261c12;padding:.5rem 1rem;text-align:center;font:600 0.9rem/1.35 system-ui,sans-serif;} [data-stage-review-target]{display:inline-block;margin:.4rem;font:inherit;border:1px solid currentColor;padding:.25rem .5rem;border-radius:.3rem;color:inherit;}\n',
  );
  if (privateReview) {
    const dir = join(output, 'stage-review');
    if (existsSync(dir)) fail('Review shell already present');
    mkdirSync(dir);
    for (const name of ['private-review.mjs', 'private-review.css', 'context.mjs'])
      cpSync(fileURLToPath(new URL('../review-ui/' + name, import.meta.url)), join(dir, name), {
        errorOnExist: true,
        force: false,
      });
  }
  for (const rel of paths(output).filter((p) => p.endsWith('.html')))
    wrapDocument(output, rel, candidate, privatePreview, privateReview);
  if (fileManifest(source).digest !== sourceManifest.digest) fail('Source tree changed during wrapping');
  const report = inspectStage(output);
  if (!report.ok || report.candidate !== candidate) fail('Staging preflight failed: ' + JSON.stringify(report));
  return { source: sourceManifest.digest, stage: fileManifest(output), report };
}

function run(cmd, args, cwd, env) {
  const result = spawnSync(cmd, args, { cwd, env, stdio: 'inherit' });
  if (result.error || result.status !== 0) fail(cmd + ' failed: ' + (result.error ?? result.status));
}

function buildIsolated({
  repo,
  root,
  node22,
  npmCache,
  candidate,
  privatePreview,
  privateReview = false,
  privacyNoticeRevision = false,
}) {
  if (privacyNoticeRevision && (!privatePreview || !candidate.endsWith('-policy-v3')))
    fail('New private policy requires its own candidate identity');
  if (process.env.CI === 'true' || process.env.GITHUB_ACTIONS === 'true')
    fail('Local rehearsal must never run in Actions');
  repo = resolve(repo);
  root = resolve(root);
  node22 = resolve(node22);
  if (existsSync(root) || inside(repo, root) || root === repo)
    fail('Use a new sibling directory outside the source checkout');
  if (!candidatePattern.test(candidate)) fail('Invalid candidate ID');
  const revision = execFileSync('/usr/bin/git', ['rev-parse', 'main'], { cwd: repo, encoding: 'utf8' }).trim();
  if (revision !== baseline) fail('Baseline moved; re-review adapter assumptions');
  if (execFileSync(node22, ['--version'], { encoding: 'utf8' }).trim() !== 'v22.23.4')
    fail('Expected pinned site Node 22.23.4');
  mkdirSync(root, { mode: 0o700 });
  const checkout = join(root, 'build-source'),
    stage = join(root, 'staging-only');
  run('/usr/bin/git', ['clone', '--no-hardlinks', '--local', '--branch', 'main', repo, checkout], root, {
    PATH: '/usr/bin:/bin',
    HOME: root,
  });
  if (execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: checkout, encoding: 'utf8' }).trim() !== revision)
    fail('Wrong source checkout');
  // Never inherit a collection origin, secret or deployment configuration.
  const env = {
    PATH: '/usr/bin:/bin',
    HOME: join(root, 'home'),
    LANG: 'C.UTF-8',
    TZ: 'UTC',
    ASTRO_TELEMETRY_DISABLED: '1',
    VALVIA_SITE: stageSite,
    VALVIA_BASE: '/',
    VALVIA_INSIGHTS_MODE: 'off',
    VALVIA_INSIGHTS_MISSES: 'off',
  };
  mkdirSync(env.HOME, { mode: 0o700 });
  // Offline only: the caller prepopulates the cache via an authorised npm ci.
  const npmCli = join(dirname(process.execPath), '../lib/node_modules/npm/bin/npm-cli.js');
  run(node22, [npmCli, 'ci', '--offline', '--ignore-scripts', '--cache', resolve(npmCache)], checkout, env);
  prepareSource(checkout, { editorialFixture: !privatePreview, privatePreview, privateReview, privacyNoticeRevision });
  // Same ordered steps as package.json build, with the tsx loader rather than
  // its CLI IPC server (the sandbox disallows opening that socket).
  const buildSteps = [
    ['pipeline/build/production-guard.mjs'],
    ['--import', 'tsx', 'pipeline/measurements/coverage.ts'],
    ['node_modules/astro/bin/astro.mjs', 'build'],
    ['--import', 'tsx', 'pipeline/redirects/cli.ts'],
    ['--import', 'tsx', 'pipeline/csp/cli.ts'],
    ['--import', 'tsx', 'pipeline/seo/cli.ts'],
    ['node_modules/pagefind/lib/runner/bin.cjs', '--site', 'dist'],
    ['--import', 'tsx', 'pipeline/pwa/cli.ts'],
    ['pipeline/measurements/check-tte.mjs', 'dist'],
    ['--import', 'tsx', 'pipeline/measurements/audit-navigation.ts', '--site'],
    ['--import', 'tsx', 'pipeline/links/cli.ts', '--site'],
  ];
  for (const step of buildSteps) run(node22, step, checkout, env);
  const {
    source,
    stage: manifest,
    report,
  } = wrapStage(join(checkout, 'dist'), stage, candidate, { privatePreview, privateReview });
  // Check the wrapped tree as well as clean build. Keep the existing link
  // checker unchanged, with a different directory argument.
  run(
    node22,
    [
      '--import',
      'tsx',
      '--input-type=module',
      '-e',
      'import {checkBuiltSite} from "./pipeline/links/check.ts"; const issues=checkBuiltSite(process.argv[1],"/"); if(issues.length){process.stderr.write(JSON.stringify(issues)+"\\n");process.exit(1)}',
      stage,
    ],
    checkout,
    env,
  );
  const record = {
    simulation: !privatePreview,
    ...(privateReview ? { provisionalReview: true, publicationEligible: false } : {}),
    ...(privatePreview ? { kind: 'private-preview', publicationAuthorized: false } : {}),
    published: false,
    candidate,
    baseline: revision,
    sourceTree: execFileSync('/usr/bin/git', ['rev-parse', 'HEAD^{tree}'], { cwd: checkout, encoding: 'utf8' }).trim(),
    lockfile: digest(readFileSync(join(checkout, 'package-lock.json'))),
    node: '22.23.4',
    stageSite,
    cleanBuild: source,
    manifest,
    report,
    // Source substitutions and synthetic editorial edit are not committed or deployable.
    changes: execFileSync('/usr/bin/git', ['diff', '--stat'], { cwd: checkout, encoding: 'utf8' }).trim(),
  };
  writeFileSync(join(root, 'stage-record.json'), JSON.stringify(record, null, 2));
  return { candidate, files: manifest.files.length, stageDigest: manifest.digest, report };
}

export function buildLocal({ candidate = 'dry-rc1', ...options }) {
  return buildIsolated({ ...options, candidate, privatePreview: false });
}

// An actual baseline preview: no synthetic content, no review authority,
// no deploy capability. The artifact manifest is still independently checked.
export function buildPrivatePreview({ repo, root, node22, npmCache }) {
  return buildIsolated({
    repo,
    root,
    node22,
    npmCache,
    candidate: 'baseline-' + baseline.slice(0, 8),
    privatePreview: true,
  });
}

export function buildPrivateReview({ repo, root, node22, npmCache }) {
  return buildIsolated({
    repo,
    root,
    node22,
    npmCache,
    candidate: 'review-baseline-' + baseline.slice(0, 8),
    privatePreview: true,
    privateReview: true,
  });
}

// Separate local candidate. Existing hosted binding and review database are
// deliberately not replaced; the current hosted runtime will deny this ID.
export function buildPrivateReviewPolicyPreview({ repo, root, node22, npmCache }) {
  return buildIsolated({
    repo,
    root,
    node22,
    npmCache,
    candidate: 'review-baseline-' + baseline.slice(0, 8) + '-policy-v3',
    privatePreview: true,
    privateReview: true,
    privacyNoticeRevision: true,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 2) fail('Usage: node operations/staging/code/build-local.mjs (fixed local paths)');
  process.stdout.write(
    JSON.stringify(
      buildLocal({ repo: repoRoot, root: fixtureRoot, node22: pinnedNode, npmCache: pinnedCache }),
      null,
      2,
    ) + '\n',
  );
}
