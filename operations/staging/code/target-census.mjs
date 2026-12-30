// Local, review-only inventory of an exact already-built staging candidate.
// This is deliberately not a trusted release scope or an approval mechanism.
// Every context is tied to a structural identity and immutable input digests.
import { readFileSync, readdirSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { parse } from 'yaml';
import { fileManifest, targetDigest } from './manifest.mjs';
import { compareCanonical, regularFile } from './local-paths.mjs';

const origin = 'https://staging.valvia-echo.se';
const schema = 'valvia.target-census.v1';
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const key = (kind, route, anchor = '') => kind + ':' + targetDigest('structural-identity', { route, anchor });
const sorted = (list) => [...new Set(list)].sort(compareCanonical);
const routeFor = (path) => '/' + path.replace(/(^|\/)index\.html$/, '$1');
const fragment = (node) => node.outerHTML;
const read = (root, path) => readFileSync(regularFile(root, path), 'utf8');
const readJson = (root, path) => JSON.parse(read(root, path));
const scope = 'private-preview-census-v1';

function registry() {
  const targets = new Map();
  function add(kind, route, anchor, payload, dependencies = [], required = true, extra = {}) {
    const id = key(kind, route, anchor);
    need(!targets.has(id), 'duplicate structural target: ' + route + ' ' + anchor);
    targets.set(id, {
      id,
      kind,
      route,
      anchor,
      digest: targetDigest(kind, payload),
      dependsOn: sorted(dependencies),
      required,
      scope,
      ...extra,
    });
    return id;
  }
  return { targets, add };
}

function assetIndex(root, manifest) {
  const files = new Map(manifest.files.map((file) => [file.path, file.sha256]));
  return {
    hash(url) {
      need(typeof url === 'string' && url.startsWith('/') && !url.startsWith('//'), 'nonlocal artifact asset');
      const target = new URL(url, origin);
      need(target.origin === origin && !target.search && !target.hash, 'qualified artifact path not allowed');
      const path = target.pathname.slice(1);
      need(files.has(path), 'artifact file absent: ' + path);
      return files.get(path);
    },
    json(url) {
      this.hash(url);
      return readJson(root, url.slice(1));
    },
  };
}

function sourceIndex(source, add) {
  const renderer = add(
    'shared-renderer',
    '/internal-source/',
    'renderer',
    {
      // The one independently classifiable copy-only path is isolated in its
      // own page target. Other shared/template changes invalidate broadly.
      siteFiles: fileManifest(source + '/site').files.filter(
        (f) => f.path !== 'pages/about.astro' && f.path !== 'README.md',
      ),
      core: fileManifest(source + '/core').digest,
      pipeline: fileManifest(source + '/pipeline').digest,
      schema: fileManifest(source + '/schema').digest,
      lock: read(source, 'package-lock.json'),
      astro: read(source, 'astro.config.mjs'),
    },
    [],
    false,
  );
  const evidence = add(
    'shared-evidence',
    '/internal-source/',
    'evidence',
    {
      parameters: fileManifest(source + '/content/parameters').digest,
      sources: fileManifest(source + '/content/sources').digest,
      prosthetics: fileManifest(source + '/content/prosthetics').digest,
    },
    [],
    false,
  );
  // Unmapped pages use a complete source-data fallback rather than silently
  // treating their rendered bytes as the only dependency. This can reopen
  // more reviews than necessary, but it cannot silently carry an approval.
  const fallback = add(
    'shared-unmapped-source',
    '/internal-source/',
    'unmapped',
    { content: fileManifest(source + '/content').digest, release: fileManifest(source + '/release').digest },
    [evidence],
    false,
  );
  const topics = new Map();
  for (const name of readdirSync(source + '/content/topics')
    .filter((n) => n.endsWith('.yaml'))
    .sort(compareCanonical)) {
    const raw = read(source, 'content/topics/' + name);
    const topic = parse(raw);
    need(typeof topic.slug === 'string' && !topics.has(topic.slug), 'ambiguous source topic');
    // Topic-scoped conservative invalidation: changes to age applicability,
    // criteria, source locator or another block may affect any item on a topic.
    topics.set(topic.slug, add('topic-source', '/internal-source/topics/', topic.slug, { raw }, [evidence], false));
  }
  return { renderer, evidence, fallback, topics };
}

function parsePage(root, path) {
  const d = JSDOM.fragment(read(root, path));
  const marks = d.querySelectorAll('[data-valvia-stage]');
  if (!marks.length) return undefined;
  need(marks.length === 1, 'ambiguous stage identity: ' + path);
  const main = d.querySelectorAll('main');
  need(main.length === 1, 'missing or ambiguous main: ' + path);
  return { route: routeFor(path), candidate: marks[0].dataset.valviaStage, main: main[0] };
}

function atlasSource(source, add, code, deps) {
  need(/^[A-Z]\d{2,3}$/.test(code), 'ambiguous Atlas code');
  const raw = read(source, 'release/tte-atlas/data/entries/' + code + '.json');
  return add('atlas-source', '/internal-source/atlas/', code, { raw }, deps, false);
}

function atlasFrames(a, assets, add, route, sourceDep, renderer, payload) {
  const { entry, images } = payload;
  need(entry.code === a.dataset.atlasCode, 'Atlas payload code mismatch');
  const deps = [sourceDep, renderer];
  const imageHashes = Object.fromEntries(
    Object.keys(images)
      .sort(compareCanonical)
      .map((frame) => [frame, { ...images[frame], sha256: assets.hash(images[frame].uri) }]),
  );
  const result = [];
  for (const frame of entry.art ?? []) {
    const imageKey = frame.use ?? frame.frame;
    need(
      typeof frame.id === 'string' && (typeof frame.base === 'string' || Object.hasOwn(imageHashes, imageKey)),
      'frame identity or asset missing',
    );
    const image =
      typeof frame.base === 'string' ? { inline: true, availableImages: imageHashes } : imageHashes[imageKey];
    result.push(add('atlas-frame', route, frame.id, { frame, image }, deps));
  }
  for (const panel of entry.panels ?? []) {
    need(typeof panel.id === 'string', 'signal panel identity missing');
    result.push(add('atlas-panel', route, panel.id, { panel, images: imageHashes }, deps));
  }
  return result;
}

function atlasTargets(page, source, sources, assets, add) {
  const a = page.main.querySelector('[data-atlas-code][data-method-targets]');
  if (!a) return new Map();
  const code = a.dataset.atlasCode;
  const src = atlasSource(source, add, code, [sources.evidence]);
  const payloadHost = a.querySelector('[data-payload][data-payload-sha]');
  const frameTargets = [];
  if (payloadHost) {
    const path = payloadHost.dataset.payload;
    need(assets.hash(path) === payloadHost.dataset.payloadSha, 'Atlas payload digest mismatch');
    frameTargets.push(...atlasFrames(a, assets, add, page.route, src, sources.renderer, assets.json(path)));
  } else {
    // The seven immutable embedded acquisition documents have no JSON frame
    // selector. Treat their whole exact referenced HTML as one contextual item.
    const path = '/atlas-assets/' + code + '.html';
    frameTargets.push(
      add('embedded-atlas', page.route, code, { path, sha256: assets.hash(path) }, [src, sources.renderer]),
    );
  }
  for (const [anchor, selector] of [
    ['acquisition-instructions', '[data-acquire-guide]'],
    ['measurement-instructions', '[data-measure-guide]'],
  ]) {
    const sections = a.querySelectorAll(selector);
    need(sections.length <= 1, 'ambiguous Atlas instruction section');
    if (sections.length)
      frameTargets.push(
        add(
          'atlas-instruction',
          page.route,
          anchor,
          { rendered: fragment(sections[0]) },
          [src, sources.renderer],
          true,
          { selector },
        ),
      );
  }
  const destinations = new Map();
  const raw = JSON.parse(a.dataset.methodTargets);
  need(Array.isArray(raw), 'Atlas destination registry missing');
  for (const target of raw) {
    need(
      target.code === code && typeof target.id === 'string' && !destinations.has(target.id),
      'ambiguous Atlas destination',
    );
    destinations.set(target.id, {
      id: add('atlas-method', page.route, target.id, { target }, [src, sources.renderer, ...frameTargets]),
      target,
    });
  }
  need(destinations.size > 0, 'Atlas has no contextual destinations');
  return destinations;
}

function guideTargets(page, node, destinations, assets, add, deps) {
  const row = node.closest('[id][data-age-content]');
  need(row && page.main.contains(row), 'method link missing structural row');
  const block = row.closest('section.block[id]');
  const topic = page.route.split('/').findLast(Boolean);
  need(block && topic, 'method link missing structural block or topic');
  const from = topic + '/' + block.id + '/' + row.id;
  const guides = JSON.parse(node.dataset.methodGuides);
  need(
    Array.isArray(guides) && guides.length && node.getAttribute('href') === guides[0].url,
    'method guide registry or primary href differs',
  );
  const result = [];
  for (const guide of guides) {
    const url = new URL(guide.url, origin);
    need(
      url.origin === origin && url.searchParams.get('method') === guide.target.id,
      'method context differs from destination',
    );
    const exact = destinations.get(url.pathname)?.get(guide.target.id);
    need(
      exact && targetDigest('method-target', exact.target) === targetDigest('method-target', guide.target),
      'method destination mismatch',
    );
    need(
      url.searchParams.getAll('from').length === 1 &&
        url.searchParams.get('from') === from &&
        url.searchParams.getAll('method').length === 1,
      'method return context differs',
    );
    need(
      guide.file === '/atlas-assets/' + guide.target.code + '.json' ||
        guide.file === '/atlas-assets/' + guide.target.code + '.html',
      'guide asset code differs',
    );
    const sha256 = assets.hash(guide.file);
    if (guide.digest) need(guide.digest === sha256, 'guide artifact digest mismatch');
    else need(guide.file.endsWith('.html'), 'missing nonlegacy guide digest');
    result.push(
      add('reference-guide', page.route, row.id + ':' + guide.target.id, { guide, sha256, row: row.id }, [
        ...deps,
        exact.id,
      ]),
    );
  }
  return { row: row.id, result };
}

function pageDetails(page, deps, destinations, assets, add) {
  const result = [];
  const guidesByRow = new Map();
  for (const node of page.main.querySelectorAll('[data-method-guides]')) {
    const { row, result: targets } = guideTargets(page, node, destinations, assets, add, deps);
    guidesByRow.set(row, [...(guidesByRow.get(row) ?? []), ...targets]);
    result.push(...targets);
  }
  for (const row of page.main.querySelectorAll('li[id][data-age-content],tr[id][data-age-content]')) {
    // IDs with generated ordinals cannot prove semantic stability across
    // inserted/reordered rows. Topic-source invalidates all rows on that topic.
    const kind = row.id.includes('-fn-') ? 'footnote' : 'reference-row';
    result.push(
      add(kind, page.route, row.id, { rendered: fragment(row), age: row.dataset.ageContent }, [
        ...deps,
        ...(guidesByRow.get(row.id) ?? []),
      ]),
    );
  }
  for (const node of page.main.querySelectorAll('[data-dt-node]')) {
    const heading = node.querySelector('.dt-text[id]');
    need(heading?.id, 'algorithm node missing structural heading');
    result.push(
      add('algorithm-node', page.route, heading.id, { rendered: fragment(node) }, deps, true, {
        node: node.dataset.dtNode,
        block: node.closest('section[id]')?.id ?? '',
      }),
    );
  }
  for (const block of page.main.querySelectorAll('section.block[id]')) {
    result.push(add('content-block', page.route, block.id, { rendered: fragment(block) }, deps));
  }
  for (const h of page.main.querySelectorAll('h2[id],h3[id]')) {
    if (!h.closest('section.block[id]') && !h.closest('[data-dt-node]')) {
      result.push(add('heading', page.route, h.id, { rendered: fragment(h) }, deps));
    }
  }
  return result;
}

function scanDocuments(root, files, candidate) {
  const fallback = { unanchoredBlocks: 0, missingTopicSource: 0, legacyEmbeddedDocuments: 0, redirectDocuments: 0 };
  const html = files.filter((p) => p.path.endsWith('.html'));
  const pages = [];
  const nonPages = [];
  for (const f of html) {
    const page = parsePage(root, f.path);
    if (page) {
      need(page.candidate === candidate, 'mixed candidate marker');
      pages.push(page);
    } else {
      const kind = f.path.startsWith('atlas-assets/') ? 'embedded-atlas' : 'redirect';
      if (kind === 'embedded-atlas') fallback.legacyEmbeddedDocuments++;
      else fallback.redirectDocuments++;
      nonPages.push({ path: f.path, digest: f.sha256, kind });
    }
  }
  return { pages, nonPages, fallback };
}

function collectPage(page, sources, fallback, destinations, assets, add, source) {
  const slug = page.route
    .split('/')
    .findLast(Boolean)
    ?.replace(/\.html$/, '');
  const evidence = sources.topics.get(slug);
  if (!evidence && page.main.querySelector('section.block[id]')) fallback.missingTopicSource++;
  fallback.unanchoredBlocks += page.main.querySelectorAll('section.block:not([id])').length;
  const deps = evidence ? [sources.renderer, evidence] : [sources.renderer, sources.fallback];
  const children = pageDetails(page, deps, destinations, assets, add);
  const methods = [...(destinations.get(page.route)?.values() ?? [])].map((x) => x.id);
  // Whole main is always reviewable as a fallback for prose, non-anchored
  // blocks, tables and controls. It does not claim per-element completeness.
  const pagePayload = { rendered: fragment(page.main) };
  if (page.route === '/about/') pagePayload.copySource = read(source, 'site/pages/about.astro');
  add('page', page.route, 'main', pagePayload, [...deps, ...children, ...methods]);
}

export function targetCensus({ root, record, source }) {
  need(
    record.kind === 'private-preview' &&
      record.simulation === false &&
      record.publicationAuthorized === false &&
      record.published === false,
    'not a private unpublishable candidate',
  );
  const manifest = fileManifest(root);
  need(manifest.digest === record.manifest.digest, 'candidate tree digest mismatch');
  const { add, targets } = registry();
  const sources = sourceIndex(source, add);
  const assets = assetIndex(root, manifest);
  const { pages, nonPages, fallback } = scanDocuments(root, manifest.files, record.candidate);
  const destinations = new Map();
  for (const page of pages) {
    const items = atlasTargets(page, source, sources, assets, add);
    if (items.size) destinations.set(page.route, items);
  }
  for (const page of pages) collectPage(page, sources, fallback, destinations, assets, add, source);
  const entries = [...targets.values()].sort((a, b) => compareCanonical(a.id, b.id));
  const counts = {};
  for (const t of entries) counts[t.kind] = (counts[t.kind] ?? 0) + 1;
  return {
    schema,
    candidate: record.candidate,
    stage: manifest.digest,
    revision: record.baseline,
    sourceTree: record.sourceTree,
    graphDigest: targetDigest('target-census', { entries }),
    publicationEligible: false,
    independentScopeVerified: false,
    counts,
    files: manifest.files.length,
    pages: pages.length,
    nonPages,
    fallback,
    targets: entries,
  };
}
