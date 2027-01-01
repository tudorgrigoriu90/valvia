// Independent first-pass parity diagnostic on two verified file trees.
// It deliberately cannot issue a production-parity receipt. Generated
// JavaScript, policy pages, build configuration, source and runtime diffs
// still require independent classification and browser evidence.
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import { fileManifest } from './manifest.mjs';
import { regularFile } from './local-paths.mjs';

const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const embedded = /^atlas-assets\/(?:M01|M05|M06|M08|M09|M10|S13)\.html$/;
const reportModule = /^\/_astro\/ReportLink\.astro_astro_type_script_index_0_lang\.[A-Za-z0-9_-]+\.js$/;
const hashedModule = /(src="\/_astro\/[^"]+?)\.[a-zA-Z0-9_-]+\.js"/g;
const stageAttributes = ['data-stage-frame-id', 'data-stage-panel-id', 'data-stage-method-id'];
const clinicalAsset = (p) => p.startsWith('atlas-assets/') || p.startsWith('echo-views/');
function read(root, p) {
  return readFileSync(regularFile(root, p), 'utf8');
}
function removeReporting(main, production, report) {
  for (const node of main.querySelectorAll('.report-link')) {
    const valid = production
      ? node.matches('div[data-report-context][data-pagefind-ignore]') && node.querySelector('a[data-report-issue]')
      : node.matches('p[data-pagefind-ignore]') && node.textContent === 'Public reporting disabled in staging.';
    need(valid, 'unexpected reporting widget');
    node.remove();
    report.reportingWidgets++;
  }
  for (const script of main.querySelectorAll('script[type="module"][src]')) {
    if (reportModule.test(script.getAttribute('src'))) {
      need(production, 'public report script in staging projection');
      script.remove();
      report.reportingModules++;
    }
  }
}
function normalize(main, production, report) {
  for (const attr of stageAttributes)
    for (const node of main.querySelectorAll('[' + attr + ']')) {
      need(!production, 'review annotation in public document');
      node.removeAttribute(attr);
    }
  removeReporting(main, production, report);
  return main.outerHTML.replace(hashedModule, '$1.[hash].js"');
}
function compareMain(prod, stage, path, report) {
  const x = JSDOM.fragment(read(prod, path)).querySelector('main');
  const y = JSDOM.fragment(read(stage, path)).querySelector('main');
  if (!x && !y) return;
  report.mainDocuments++;
  if (!x || !y) {
    report.unclassifiedMain.push(path);
    return;
  }
  if (normalize(x, true, report) === normalize(y, false, report)) return;
  if (path === 'privacy/index.html' || path === 'about/index.html')
    report.policyPagesNeedingIndependentReview.push(path);
  else report.unclassifiedMain.push(path);
}
function compareClinicalAsset(prod, stage, path, a, b, report) {
  if (a && b && a.sha256 === b.sha256) {
    report.identicalClinicalAssets++;
    return;
  }
  if (a && b && embedded.test(path)) {
    const x = read(prod, path).replace('<meta name="robots" content="noindex">', '');
    const y = read(stage, path).replace('<meta name="robots" content="noindex,nofollow">', '');
    if (x === y) {
      report.embeddedIndexingOnly.push(path);
      return;
    }
  }
  report.unclassifiedClinicalAssets.push(path);
}
function compareIndex(productionRoot, stagingRoot, name, prodPath, stagePath, label, content) {
  if (!prodPath || !stagePath) return { name, equal: false };
  const a = JSON.parse(read(productionRoot, prodPath)),
    b = JSON.parse(read(stagingRoot, stagePath));
  const fields = (v) => Object.keys(v).length === 2 && typeof v[label] === 'string' && Array.isArray(v[content]);
  return {
    name,
    equal: fields(a) && fields(b) && JSON.stringify(a[content]) === JSON.stringify(b[content]),
    productionLabel: a[label],
    stagingLabel: b[label],
  };
}
function indexPayloads(productionRoot, stagingRoot, a, b) {
  const oneFinder = (map) => {
    const paths = [...map.keys()].filter((p) => /^finder-index\/[a-f0-9]+\.json$/.test(p));
    return paths.length === 1 ? paths[0] : undefined;
  };
  return [
    compareIndex(
      productionRoot,
      stagingRoot,
      'algorithm-index',
      a.has('algorithm-index.json') ? 'algorithm-index.json' : null,
      b.has('algorithm-index.json') ? 'algorithm-index.json' : null,
      'version',
      'entries',
    ),
    compareIndex(
      productionRoot,
      stagingRoot,
      'saved-destinations',
      a.has('saved-destinations.json') ? 'saved-destinations.json' : null,
      b.has('saved-destinations.json') ? 'saved-destinations.json' : null,
      'version',
      'destinations',
    ),
    compareIndex(productionRoot, stagingRoot, 'finder-index', oneFinder(a), oneFinder(b), 'release', 'models'),
  ];
}
export function compareProjections({ productionRoot, stagingRoot, expectedProduction, expectedStaging }) {
  const prod = fileManifest(productionRoot),
    stage = fileManifest(stagingRoot);
  need(prod.digest === expectedProduction && stage.digest === expectedStaging, 'projection tree binding differs');
  const a = new Map(prod.files.map((f) => [f.path, f])),
    b = new Map(stage.files.map((f) => [f.path, f]));
  const report = {
    production: prod.digest,
    staging: stage.digest,
    mainDocuments: 0,
    reportingWidgets: 0,
    reportingModules: 0,
    missingHtml: [],
    extraHtml: [],
    unclassifiedMain: [],
    policyPagesNeedingIndependentReview: [],
    identicalClinicalAssets: 0,
    embeddedIndexingOnly: [],
    unclassifiedClinicalAssets: [],
    otherChangedFiles: [],
    independentParityVerified: false,
    publicationEligible: false,
  };
  const names = new Set([...a.keys(), ...b.keys()]);
  for (const path of names) {
    if (clinicalAsset(path)) compareClinicalAsset(productionRoot, stagingRoot, path, a.get(path), b.get(path), report);
    if (path.endsWith('.html')) {
      if (!a.has(path)) report.extraHtml.push(path);
      else if (!b.has(path)) report.missingHtml.push(path);
      else compareMain(productionRoot, stagingRoot, path, report);
    } else if (!clinicalAsset(path) && a.get(path)?.sha256 !== b.get(path)?.sha256) report.otherChangedFiles.push(path);
  }
  report.indexPayloads = indexPayloads(productionRoot, stagingRoot, a, b);
  return report;
}
