#!/usr/bin/env node
// Offline, post-build assertions for Valvia's static Astro output. No HTTP or JS execution.
// Handles well-formed generated HTML, not arbitrary malformed documents or runtime DOM changes.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import assert from 'node:assert/strict';
import { MVP_LOCKED } from '../../core/site/mvp.ts';
import { HOME_SECTIONS } from '../../core/site/home-registry.ts';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    base: { type: 'string', default: process.env.VALVIA_BASE || '/valvia/' },
    origin: { type: 'string', default: process.env.VALVIA_SITE || 'https://tudorgrigoriu90.github.io' },
    help: { type: 'boolean' },
  },
});
if (values.help || positionals.length !== 1) {
  process.stdout.write(
    'Usage: node pipeline/measurements/check-tte.mjs /path/to/valvia/dist [--base /prefix/] [--origin https://valvia-echo.se]',
  );
  process.exit(values.help ? 0 : 2);
}
const origin = new URL(values.origin);
assert(
  /^https?:$/.test(origin.protocol) && origin.href === origin.origin + '/',
  'Use a bare site origin, without a path',
);
let baseEnd = values.base.length;
while (values.base[baseEnd - 1] === '/') baseEnd--;
const base = values.base.slice(0, baseEnd);
assert(/^([/][\w.-]+)*$/.test(base) && !base.split('/').some((s) => s === '.' || s === '..'), 'Invalid --base');
const home = '/',
  directory = '/measurement-atlas/',
  analysis = directory + 'analysis/';
const dist = fileURLToPath(new URL('../../dist/', import.meta.url));
assert.equal(resolve(positionals[0]), resolve(dist), 'Check only the repository production output directory');
const read = (name) =>
  JSON.parse(readFileSync(new URL('../../release/tte-atlas/data/' + name + '.json', import.meta.url), 'utf8'));
const atlas = read('index'),
  links = read('links');
const viewLinks = read('view-links');
assert.equal(viewLinks.length, 388, 'Expected 388 approved acquisition associations');
const byCode = new Map(atlas.map((e) => [e.code, e.route]));
assert.equal(byCode.size, 164, 'Expected 164 distinct Atlas codes');
assert.equal(new Set(atlas.map((e) => e.route)).size, 164, 'Expected 164 distinct routes');
assert.equal(atlas.length, 164);
assert.equal(links.length, 333, 'Expected 333 curated reference relations');
const failures = [];
const check = (ok, message) => {
  if (!ok) failures.push(message);
};
const address = (path) => origin.origin + base + path;
const chars = { amp: '&', lt: '<', gt: '>', apos: "'", quot: '"', nbsp: ' ', colon: ':', sol: '/', num: '#' };
const decode = (s) =>
  s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, entity) => {
    if (entity[0] !== '#') return chars[entity.toLowerCase()] ?? whole;
    const n = entity[1].toLowerCase() === 'x' ? Number.parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return n <= 0x10ffff ? String.fromCodePoint(n) : whole;
  });
const voidTags = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
const normal = (arr) => arr.join(' ').replace(/\s+/g, ' ').trim();
const stale =
  /\b(?:drafts?|unreviewed|not (?:yet )?(?:clinically |SME[- ])?(?:reviewed|approved|validated)|awaiting (?:clinical |SME )?(?:review|approval)|pending (?:expert |clinical |SME )?(?:review|approval)|(?:analysis|atlas|measurement|signal) previews?|preview only|analysis[- ]only|educational preview|staged method families|private (?:method|imaging) authoring|incomplete acquisition methods|under development)\b/i;
const controls =
  /\b(?:approve (?:& next|V21|this entry)|request changes|next pending|export review|import JSON|proposed convention|previous notes|revised entries|review V21|revision list|round [123] version|opening the atlas)\b/i;
/** Tokenize generated HTML in one forward scan, respecting quoted attribute values. */
function* htmlTokens(html) {
  let cursor = 0;
  while (cursor < html.length) {
    if (html[cursor] !== '<') {
      const next = html.indexOf('<', cursor);
      const end = next < 0 ? html.length : next;
      yield html.slice(cursor, end);
      cursor = end;
      continue;
    }
    if (!/^<\/?[a-zA-Z]/.test(html.slice(cursor, cursor + 3))) {
      // Ignore document declarations, or a lone angle bracket.
      if (html.startsWith('<!', cursor)) {
        const end = html.indexOf('>', cursor + 2);
        cursor = end < 0 ? html.length : end + 1;
      } else cursor++;
      continue;
    }
    let quote = '';
    let end = cursor + 1;
    for (; end < html.length; end++) {
      const char = html[end];
      if (quote) {
        if (char === quote) quote = '';
      } else if (char === '"' || char === "'") quote = char;
      else if (char === '>') break;
    }
    if (end === html.length) throw new Error('Unterminated generated HTML tag');
    yield html.slice(cursor, end + 1);
    cursor = end + 1;
  }
}
function inspect(html, path) {
  const isAtlas = path.startsWith(directory),
    isHome = path === home;
  const ids = new Map(),
    views = new Set(),
    seen = new Set(),
    anchors = new Map(),
    canonicals = [],
    words = [],
    descriptions = [];
  let noindex = false,
    banner = false,
    reviewer = false,
    privateBuild = false,
    homeLink = false,
    disabledTee = false;
  const stack = [{}];
  const clean = html.replace(/<!--[\s\S]*?-->|<(script|style|textarea)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  const expectMain = /<main\b/i.test(clean);
  // Respect quoted attributes, e.g. serialized data-atlas-data and inline SVG.
  for (const token of htmlTokens(clean)) {
    const parent = stack.at(-1);
    const match = /^<(\/?)([\w:-]+)/.exec(token);
    if (!match) {
      // Only the disabled Home modality may describe TEE as under development.
      // Keep the stale-copy guard active for every Atlas method and its clinical status.
      if (parent.teeStatus && decode(token).trim() === 'Under development') continue;
      if (!parent.ignored && (!isHome || parent.homeAtlas)) words.push(decode(token));
      continue;
    }
    const tag = match[2].toLowerCase();
    if (match[1]) {
      for (let i = stack.length - 1; i > 0; --i) {
        if (stack[i].tag === tag) {
          stack.length = i;
          break;
        }
      }
      continue;
    }
    const attr = Object.create(null);
    for (const [, k, a, b, c] of token
      .slice(match[0].length, -1)
      .matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g))
      attr[k.toLowerCase()] = decode(a ?? b ?? c ?? '');
    const classes = (attr.class || '').split(/\s+/),
      id = attr.id || '';
    const homeAtlas =
      parent.homeAtlas ||
      'data-atlas-home' in attr ||
      attr['data-home-section'] === 'atlas' ||
      classes.includes('home-section--atlas') ||
      /^atlas-home-/.test(id) ||
      'data-atlas-browser' in attr;
    const ignored = parent.ignored || /^(svg|template|math|noscript)$/.test(tag);
    const search =
      parent.search ||
      tag === 'search' ||
      attr.role === 'search' ||
      /(?:^|[-_\s])(?:search|finder|pagefind-ui)(?:$|[-_\s])/i.test(id + ' ' + (attr.class || '')) ||
      Object.keys(attr).some((k) => /^data-(?:atlas-)?(?:search|finder-results)(?:-|$)/.test(k));
    const inMain = parent.inMain || tag === 'main';
    const hidden = parent.hidden || 'hidden' in attr || attr['aria-hidden'] === 'true';
    if (
      isHome &&
      homeAtlas &&
      tag === 'input' &&
      attr.type === 'radio' &&
      attr.value === 'TEE' &&
      'data-atlas-modality' in attr &&
      'disabled' in attr &&
      attr['aria-describedby'] === 'home-atlas-tee-status'
    )
      disabledTee = true;
    const teeStatus = disabledTee && homeAtlas && tag === 'span' && id === 'home-atlas-tee-status';
    if (!voidTags.has(tag) && !token.endsWith('/>'))
      stack.push({ tag, homeAtlas, ignored, search, inMain, hidden, teeStatus });
    if (ignored) continue;
    if (tag === 'link' && /(?:^|\s)canonical(?:\s|$)/i.test(attr.rel || '')) canonicals.push(attr.href);
    if (tag === 'meta') {
      if (/^(robots|googlebot)$/i.test(attr.name || '') && /\b(noindex|none)\b/i.test(attr.content || ''))
        noindex = true;
      if (
        /^(description|og:description|og:title|twitter:description|twitter:title)$/i.test(
          attr.name || attr.property || '',
        )
      )
        descriptions.push(attr.content || '');
    }
    if (tag === 'html' && attr['data-private-atlas-preview'] === 'true') privateBuild = true;
    if (isAtlas || (isHome && homeAtlas)) {
      if (classes.includes('review-banner') || id === 'atlas-home-review' || classes.includes('atlas-method-review'))
        banner = true;
      if (
        'data-accept' in attr ||
        'data-refnote' in attr ||
        'data-original' in attr ||
        /^(approve|revise|roundLog|importer|reviewNow)$/.test(id) ||
        (tag === 'a' && /\/imaging-review\//.test(attr.href || ''))
      )
        reviewer = true;
      words.push(attr['aria-label'] || '', attr.alt || '', attr.title || '');
    }
    const outside = search || (expectMain && !inMain);
    if (id) {
      // A duplicate elsewhere in the DOM can intercept a fragment before main.
      if (seen.has(id)) ids.set(id, 2);
      else if (!outside) ids.set(id, 1);
      seen.add(id);
    }
    if (MVP_LOCKED && (attr.href || 'data-release-return-view' in attr || 'data-release-origin' in attr)) {
      check(
        !('data-release-return-view' in attr || 'data-release-origin' in attr) &&
          !/\/(?:echo-by-view|valve-interaction-explorer)(?:[/?#]|$)/.test(attr.href || ''),
        path + ' links to a locked section',
      );
    }
    if (outside) continue;
    // Echo by View reveals the appropriate return links when its frame is selected.
    if (tag === 'a' && attr.href && (attr.href.includes('?fromview=') || 'data-release-origin' in attr))
      views.add(attr.href);
    if (tag !== 'a' || !attr.href || hidden || 'download' in attr) continue;
    let url;
    try {
      url = new URL(attr.href, address(path));
    } catch {
      continue;
    }
    if (url.origin !== origin.origin || !url.pathname.startsWith(base + '/')) continue;
    if (
      url.search &&
      !(
        attr['data-method-guides'] &&
        attr['data-measure-reference'] &&
        url.searchParams.get('from') === attr['data-measure-reference'] &&
        JSON.parse(attr['data-method-guides']).some(
          (g) =>
            g.url === attr.href &&
            byCode.get(g.target.code) === url.pathname.slice(base.length) &&
            g.target.id === url.searchParams.get('method'),
        )
      ) &&
      !links.some(
        (l) =>
          l.originalKey &&
          base + l.route === url.pathname &&
          l.href.split('#')[0] === path &&
          url.search === '?from=' + encodeURIComponent(l.originalKey),
      )
    )
      continue;
    // A row with two valid techniques exposes its alternatives in the guide and in a noscript fallback.
    // The full audit independently checks each pair, the fallback and the exact row origin.
    if (attr['data-method-guides']) {
      for (const guide of JSON.parse(attr['data-method-guides']).slice(1)) {
        const to = new URL(guide.url, address(path));
        const alternate = byCode.get(guide.target.code);
        if (
          !alternate ||
          to.origin !== origin.origin ||
          to.pathname !== base + alternate ||
          to.searchParams.get('from') !== attr['data-measure-reference'] ||
          to.searchParams.get('method') !== guide.target.id
        )
          continue;
        if (!anchors.has(alternate)) anchors.set(alternate, new Set());
        anchors.get(alternate).add(to.hash);
      }
    }
    const target = url.pathname.slice(base.length);
    if (target.startsWith(directory)) homeLink = true;
    if (!anchors.has(target)) anchors.set(target, new Set());
    anchors.get(target).add(url.hash);
  }
  if (isAtlas) {
    check(!noindex && !privateBuild, path + ' is noindex or a private build');
    check(
      canonicals.length === 1 && canonicals[0] === address(path),
      path + ' expected a single canonical ' + address(path),
    );
  }
  if (isAtlas || isHome) {
    check(!banner, path + ' retains an Atlas review banner');
    const text = normal([
      ...words,
      ...descriptions.flatMap((t) =>
        isHome ? t.split(/[.!?]/).filter((s) => /measurement atlas|signal analysis/i.test(s)) : [t],
      ),
    ]);
    // The common footer describes interactive pathways, independently of the Atlas.
    const old = stale.exec(
      text
        .replace('Interactive pathways are not validated to direct individual care.', '')
        .replace(/echo by view (?:· )?educational preview/gi, ''),
    );
    check(!old, path + ' has possible obsolete Atlas copy: ' + old?.[0]);
    check(!reviewer && !controls.test(text), path + ' exposes review controls');
    if (isHome) {
      check(homeLink, 'Home has no static Atlas link');
      const outside = normal([...htmlTokens(clean)].filter((token) => !token.startsWith('<')));
      check(
        !/(?:measurement atlas|signal analysis)(?: is| remains)?(?: an?)? (?:unreviewed|(?:educational )?previews?|draft|not (?:yet )?clinically reviewed)\b/i.test(
          outside,
        ),
        'Home retains an Atlas preview notice',
      );
    }
  }
  return { ids, anchors, views };
}

const cache = new Map();
function page(route) {
  assert(
    /^\/(?:[a-zA-Z0-9._-]+\/)*$/.test(route) && !route.split('/').some((p) => p === '.' || p === '..'),
    'Invalid route ' + route,
  );
  if (!cache.has(route)) {
    const file = join(dist, route, 'index.html');
    if (!existsSync(file)) {
      failures.push('Missing static page ' + route);
      cache.set(route, { ids: new Map(), anchors: new Map(), views: new Set() });
    } else cache.set(route, inspect(readFileSync(file, 'utf8'), route));
  }
  return cache.get(route);
}
function reaches(from, to) {
  const fragments = page(from).anchors.get(to);
  return (
    !!fragments && [...fragments].some((hash) => !hash || page(to).ids.get(decodeURIComponent(hash.slice(1))) === 1)
  );
}
const allowedRoutes = new Set([directory, analysis, ...byCode.values()]);
const atlasFolder = join(dist, directory);
if (existsSync(atlasFolder)) {
  for (const entry of readdirSync(atlasFolder, { recursive: true })) {
    const leaf = entry.replaceAll('\\', '/');
    if (!/(^|\/)index\.html$/.test(leaf)) continue;
    const candidate = directory + leaf.slice(0, -'index.html'.length);
    check(allowedRoutes.has(candidate), 'Extra Atlas page outside the approved catalogue ' + candidate);
  }
}
if (MVP_LOCKED) {
  const locked = HOME_SECTIONS.filter((s) => s.lifecycle === 'development').map((s) => s.key);
  for (const key of [...locked, 'rehearsal-artwork'])
    check(!existsSync(join(dist, key)), 'Locked MVP directory was emitted: ' + key);
}
page(home);
page(analysis);
check(reaches(directory, analysis), 'Atlas directory must link to the analysis hub');
for (const { code, route } of atlas) {
  assert(route.startsWith(directory) && route !== directory && route !== analysis, 'Unexpected route ' + route);
  page(route);
  check(
    reaches(directory, route) || reaches(analysis, route),
    code + ' missing from the directory and analysis hub: ' + route,
  );
}
for (const { code, route, href } of links) {
  assert.equal(byCode.get(code), route, 'Wrong Atlas route for ' + code);
  const [reference, fragment] = href.split('#');
  const hash = fragment ? '#' + fragment : '';
  check(page(route).anchors.get(reference)?.has(hash), code + ' missing forward link ' + href);
  if (fragment)
    check(page(reference).ids.get(decodeURIComponent(fragment)) === 1, 'Expected exactly one target for ' + href);
  check(reaches(reference, route), reference + ' missing return link to ' + code + ' ' + route);
}
for (const { code, frame, route, viewRoute } of viewLinks) {
  assert.equal(byCode.get(code), route, 'Wrong acquisition route for ' + code);
  // Keep the entire sealed collection of associations intact, even when its destination is withheld.
  check(
    viewRoute.startsWith('/echo-by-view/tte/' + frame.slice(0, 2) + '/?frame=' + frame + '&'),
    code + ' invalid acquisition frame ' + frame,
  );
  if (MVP_LOCKED) continue;
  const target = viewRoute.split('?')[0];
  check(page(route).views.has(base + viewRoute), code + ' missing Echo by View link for ' + frame);
  check(
    page(target).views.has(base + route + '?fromview=' + frame),
    target + ' missing return link to ' + code + ' for ' + frame,
  );
}
if (failures.length) {
  const issues = [...new Set(failures)];
  console.error(
    issues.length +
      ' distinct site issue(s):\n' +
      issues
        .slice(0, 60)
        .map((s) => '  - ' + s)
        .join('\n'),
  );
  if (issues.length > 60) console.error('Further issues omitted. Fix these and run again.');
  process.exitCode = 1;
} else {
  process.stdout.write(
    'PASS: Home, both hubs, ' +
      atlas.length +
      ' Atlas pages and ' +
      links.length +
      ' two-way reference relations and ' +
      viewLinks.length +
      (MVP_LOCKED
        ? ' acquisition associations retained offline with view routes locked ('
        : ' acquisition associations (') +
      cache.size +
      ' pages).\n',
  );
  process.stdout.write(
    'Static HTML only. Check visual accuracy, responsive controls, search, offline updates and actual link context in a browser.\n',
  );
}
