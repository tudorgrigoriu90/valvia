// Phase-one extraction of two actual Valvia review contexts. It intentionally
// does not pretend to enumerate the whole clinical review graph.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { JSDOM } from 'jsdom';
import { targetDigest } from './manifest.mjs';
import { digest } from './release.mjs';

export const FAC_ROUTE = '/chamber-size-and-function/right-ventricle/rv-systolic-function/';
export const FAC_ROW = 'ase-2025-grading--rv-fractional-area-change--5';
export const FAC_ATLAS = '/measurement-atlas/rv-fac-adult/';
export const RENDERER_FILES = [
  'site/scripts/imaging-viewer.ts',
  'site/scripts/method-figure.ts',
  'site/scripts/quick-guide.ts',
  'site/scripts/quick-guide-loader.ts',
  'site/scripts/atlas-fullscreen.ts',
  'site/scripts/release-method-return.ts',
  'site/components/QuickGuide.astro',
  'site/components/ApprovedAtlasPage.astro',
  'site/lib/method-targets.ts',
];
const need = (ok, message) => {
  if (!ok) throw Error(message);
};
function read(root, path) {
  need(
    typeof path === 'string' && /^\/?[a-zA-Z0-9._/-]+$/.test(path) && !path.includes('..') && !path.includes('//'),
    'invalid local path',
  );
  return readFileSync(join(root, path.replace(/^\//, '')));
}
function doc(root, route) {
  return JSDOM.fragment(read(root, route + 'index.html').toString('utf8'));
}
function one(parent, selector) {
  const elements = parent.querySelectorAll(selector);
  need(elements.length === 1, 'Expected one element: ' + selector);
  return elements[0];
}
function shaFiles(root, paths) {
  return Object.fromEntries(paths.map((path) => [path, digest(read(root, path))]));
}

// fixtureRenderer is deliberately available only to the non-publishing
// rehearsal, to exercise dependency invalidation without a clinical edit.
export function realTargets(root, source, { fixtureRenderer = 'rehearsal-a' } = {}) {
  const ref = doc(root, FAC_ROUTE);
  const el = one(ref, '#' + FAC_ROW);
  const link = one(el, 'a[data-method-guides]');
  const guides = JSON.parse(link.getAttribute('data-method-guides'));
  need(guides.length === 1 && guides[0].target.code === 'M04', 'FAC guide changed');
  const g = guides[0];
  const url = new URL(g.url, 'https://staging.valvia-echo.se');
  need(url.pathname === FAC_ATLAS && url.searchParams.get('method') === g.target.id, 'Unexpected FAC link');
  need(url.searchParams.get('from') === 'rv-systolic-function/ase-2025-grading/' + FAC_ROW, 'FAC context lost');
  need(link.getAttribute('href') === g.url, 'FAC guide and href differ');
  const bytes = read(root, g.file);
  need(digest(bytes) === g.digest, 'FAC guide asset digest differs');
  const { entry, images } = JSON.parse(bytes.toString('utf8'));
  need(entry.code === 'M04' && entry.art.length === 2, 'FAC acquisition frames missing');
  const frames = entry.art.map((a) => ({
    id: a.id,
    frame: a.frame,
    overlay: digest(a.marks),
    labels: digest(a.labels),
    image: digest(read(root, images[a.frame].uri)),
  }));
  need(frames.map((f) => f.frame).join(',') === '13A,13C', 'FAC phase pair changed');
  const atlas = doc(root, FAC_ATLAS);
  const targetHost = one(atlas, '[data-method-targets]');
  const destinations = JSON.parse(targetHost.getAttribute('data-method-targets'));
  need(
    Array.isArray(destinations) && destinations.some((d) => d.id === g.target.id),
    'Exact destination unavailable in Atlas',
  );

  const about = one(doc(root, '/about/'), '#team');
  const renderer = {
    digest: targetDigest('renderer', { source: shaFiles(source, RENDERER_FILES), fixtureRenderer }),
    id: 'atlas.frame-selector',
  };
  return [
    {
      id: 'about.spelling',
      digest: targetDigest('about-heading', { route: '/about/', anchor: 'team', text: about.textContent }),
    },
    renderer,
    {
      id: 'reference.fac.link',
      digest: targetDigest('reference-guide', {
        route: FAC_ROUTE,
        anchor: FAC_ROW,
        row: el.outerHTML,
        guide: g,
        frames,
        source: shaFiles(source, [
          'content/topics/rv-systolic-function.yaml',
          'release/tte-atlas/data/entries/M04.json',
        ]),
        atlasDestination: destinations.find((d) => d.id === g.target.id),
      }),
      dependsOn: [renderer.id],
    },
  ];
}
