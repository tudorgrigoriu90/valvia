/**
 * Local preflight for the static review bundle, after build and before upload.
 * Designed for Valvia's generated markup. This does not authorise a deployment.
 */
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { basename, join } from 'node:path';
import { compareCanonical, regularFile } from './local-paths.mjs';

const origin = 'https://staging.valvia-echo.se';
const embedded = /^atlas-assets\/(?:M01|M05|M06|M08|M09|M10|S13)\.html$/;
const maxExamples = 100;
const extensions = /\.(?:html?|js|mjs|cjs|js.map|css|json|webmanifest|xml|svg|txt)$/i;
const blocked = [
  [/\b(?:counts|insights)\.valvia-echo\.se\b/i, 'production Insights host'],
  [/\/v1\/(?:count|miss)\b/i, 'Insights submission route'],
  [/\bserviceWorker\b|\bcaches\s*[.[]|\bimportScripts\s*\(/, 'offline API or worker code'],
];

function attributes(text) {
  const values = new Map();
  let rest = text.trim();
  while (rest && rest !== '/') {
    const name = /^[^\s=/>]+/.exec(rest)?.[0];
    if (!name) throw new Error('malformed attribute');
    rest = rest.slice(name.length).trimStart();
    let value = '';
    if (rest.startsWith('=')) {
      rest = rest.slice(1).trimStart();
      const raw = /^(?:"[^"]*"|'[^']*'|[^\s>]+)/.exec(rest)?.[0];
      if (!raw) throw new Error('missing attribute value');
      value = raw;
      if (raw.startsWith('"') || raw.startsWith("'")) value = raw.slice(1, -1);
      rest = rest.slice(raw.length).trimStart();
    }
    const key = name.toLowerCase();
    if (values.has(key)) throw new Error('duplicate attribute ' + key);
    values.set(key, value);
  }
  return values;
}

// Restricted generated-HTML profile. Ignore markers inside comments, raw text
// and templates. Browser checks must still verify actual visibility and layout.
function tags(content) {
  const visible = content
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|template|noscript|textarea|title)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '');
  const parsed = [];
  for (const tag of visible.matchAll(/<(\/?)\s*([a-z][a-z0-9:-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi)) {
    const [, slash, name, attrs] = tag;
    parsed.push({ name: name.toLowerCase(), close: !!slash, attrs, start: tag.index, end: tag.index + tag[0].length });
  }
  return { visible, parsed };
}

function documentShape(parsed, elements, report) {
  const head = elements('head')[0];
  const end = parsed.find((t) => t.name === 'head' && t.close);
  const body = elements('body')[0];
  if (!head || !end || !body || !(head.start < end.start && end.start < body.start)) {
    report('missing or misplaced head/body');
  }
  const inHead = parsed
    .filter((t) => t.name === 'meta' && !t.close && t.start > head?.start && t.end < end?.end)
    .map((t) => attributes(t.attrs));
  const robots = inHead.filter((a) => a.get('name')?.toLowerCase() === 'robots');
  const directives = new Set((robots[0]?.get('content') ?? '').toLowerCase().split(/[\s,]+/));
  if (robots.length !== 1 || !directives.has('noindex') || directives.has('index')) {
    report('one explicit noindex directive required in head');
  }
  if (elements('base').length) report('unexpected base tag');
  if (parsed.some((t) => !t.close && /(?:^|\s)data-insights(?:-|=|\s|$)/i.test(t.attrs))) {
    report('Insights attributes present');
  }

  return body;
}
function checkRoute(file, paths, redirects, elements, attrsOf, report) {
  const pagePath = '/' + file.replace(/(^|\/)index\.html$/, '$1');
  let canonicalPath = pagePath;
  const refresh = attrsOf('meta').filter((a) => a.get('http-equiv')?.toLowerCase() === 'refresh');
  const redirect =
    refresh.length === 1 && /^0\s*;\s*url=(\/(?!\/)[a-z0-9/-]*\/)$/i.exec(refresh[0].get('content') ?? '');
  if (refresh.length) {
    const dest = redirect?.[1];
    if (
      !dest ||
      dest === pagePath ||
      !paths.has(dest.slice(1) + 'index.html') ||
      elements('main').length ||
      !attrsOf('a').some((a) => a.get('href') === dest)
    ) {
      report('redirect must immediately target a different existing local page with a matching fallback link');
    }
    if (dest) redirects.set(file, dest.slice(1) + 'index.html');
    canonicalPath = dest;
  }
  const canonicals = attrsOf('link').filter((a) => a.get('rel')?.toLowerCase().split(/\s+/).includes('canonical'));
  if (canonicals.length > 1 || (canonicals.length && canonicals[0].get('href') !== origin + canonicalPath)) {
    report('canonical must be absent or name this staging route');
  }
  return refresh.length > 0;
}
function checkBanner(visible, parsed, elements, body, report) {
  const banners = parsed.filter((t) => !t.close && /(?:^|\s)data-valvia-stage(?:=|\s|$)/i.test(t.attrs));
  if (banners.length !== 1) {
    report('expected one stage banner');
    return null;
  }
  const banner = banners[0];
  const attrs = attributes(banner.attrs);
  const id = attrs.get('data-valvia-stage');
  if (!id || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,95}$/.test(id)) {
    report('missing or invalid candidate id');
    return null;
  }
  const closing = parsed.find((t) => t.start >= banner.end && t.name === banner.name && t.close);
  const plain = visible
    .slice(banner.end, closing?.start)
    .replace(/<[^<>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (
    !closing ||
    !['aside', 'div', 'header', 'section'].includes(banner.name) ||
    banner.start < body?.end ||
    banner.start > elements('main')[0]?.start ||
    attrs.has('hidden') ||
    attrs.has('inert') ||
    attrs.get('aria-hidden') === 'true' ||
    /display\s*:\s*none|visibility\s*:\s*hidden/i.test(attrs.get('style') ?? '') ||
    !/\bvalvia staging\b/i.test(plain) ||
    !plain.split(/[^a-zA-Z0-9._-]+/).includes(id)
  ) {
    report('visible Valvia Staging banner and matching candidate id required before main');
  }
  return id;
}

function checkDocument(file, source, paths, redirects, report) {
  const { visible, parsed } = tags(source);
  const elements = (name) => parsed.filter((x) => !x.close && x.name === name);
  const attrsOf = (name) => elements(name).map((t) => attributes(t.attrs));
  const body = documentShape(parsed, elements, report);
  if (checkRoute(file, paths, redirects, elements, attrsOf, report) || embedded.test(file)) return null;
  return checkBanner(visible, parsed, elements, body, report);
}

function collectPaths(directory, paths, report) {
  function walk(rel) {
    try {
      const current = join(directory, rel);
      const stat = lstatSync(current);
      if (stat.isSymbolicLink()) return report(rel || '.', 'symlinks are forbidden');
      if (stat.isDirectory()) {
        for (const name of readdirSync(current).sort(compareCanonical)) walk(rel ? rel + '/' + name : name);
      } else if (rel && stat.isFile()) {
        if (rel.includes('\\')) report(rel, 'nonportable file path');
        else paths.add(rel);
      } else report(rel || '.', 'expected a directory tree of regular files');
    } catch (e) {
      report(rel || '.', e.code ?? 'cannot inspect directory');
    }
  }
  walk('');
}

function inspectFile(directory, file, paths, redirects, fail) {
  if (/^(?:sw|service[-_]?worker)(?:[.-].*)?\.(?:m?js)$/i.test(basename(file))) fail('worker file');
  if (/^sitemap.*\.xml(?:\.gz)?$/i.test(basename(file))) fail('sitemap in staging');
  if (/\.(?:br|gz|xhtml|shtml|php)$/i.test(file)) fail('uninspected compressed or non-static output');
  if (!extensions.test(file)) {
    if (!/\.(?:png|avif|gif|webp|jpe?g|ico|woff2?|ttf|pf_fragment|pf_index|pagefind|pf_meta|wasm)$/i.test(file)) {
      fail('unrecognised file type');
    }
    return null;
  }

  const source = readFileSync(regularFile(directory, file), 'utf8');
  if (source.includes('\uFFFD')) fail('invalid or ambiguous text encoding');
  for (const [pattern, detail] of blocked) if (pattern.test(source)) fail(detail);
  if (file === 'robots.txt' && !/^User-agent:\s*\*\s+Disallow:\s*\/$/i.test(source.trim())) {
    fail('expected User-agent: * and Disallow: / only');
  }
  if (!/\.html?$/i.test(file)) return null;
  return checkDocument(file, source, paths, redirects, fail);
}

export function inspectStage(directory) {
  const issues = [];
  const paths = new Set();
  const redirects = new Map();
  let issueCount = 0,
    pages = 0,
    candidate = null;
  const report = (file, message) => {
    issueCount++;
    if (issues.length < maxExamples) issues.push(file + ': ' + message);
  };
  collectPaths(directory, paths, report);
  if (!paths.has('index.html')) report('index.html', 'no root document');
  for (const file of paths) {
    const fail = (message) => report(file, message);
    try {
      const id = inspectFile(directory, file, paths, redirects, fail);
      if (id) {
        pages++;
        candidate ??= id;
        if (id !== candidate) fail('mixed candidate ids');
      }
    } catch (e) {
      fail(e.code ?? e.message ?? 'inspection failure');
    }
  }
  for (const [file, dest] of redirects) {
    if (redirects.has(dest)) report(file, 'redirect chain or cycle');
  }
  if (!pages) report('.', 'no reviewable staging pages');
  return { ok: issueCount === 0, issues, issueCount, files: paths.size, pages, candidate };
}
