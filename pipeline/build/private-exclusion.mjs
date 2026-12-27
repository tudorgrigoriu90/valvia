// @ts-check
import { existsSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

/** @param {string} a @param {string} b */
function compareText(a, b) {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

const privateMarker =
  /data-(?:private-explorer|private-echo-view|private-view-return|candidate-figure|candidate-signal|candidate-frame|draft-acquisition-schematic|draft-colour-figure|draft-label-frame|draft-label-mode|geometry-editor|geometry-export-complete|reviewed-anatomy|authoring-queue|view-comparison|practice-highlight)/;
const privateEntry = /^(?:PrivateValveExplorer|PrivateMeasurementReturn|ReviewedAnatomy|_\.\.\.record_|_\.\.\.view_)\./;
const lockedEntry = /^(?:EducationalValveExplorer|ValveExplorer|ReleaseEchoView|ReleaseMeasurementPage)\./;
const lockedMarker = /data-(?:valve-explorer|educational-explorer|release-frame|release-view|explorer-records)\b/;
const privateRoute = /^(?:imaging-review|imaging-artwork|visual-standard-review)(?:\/|$)/;
const rehearsalRoute = /^(?:echo-by-view\/tte|rehearsal-artwork)(?:\/|$)/;
const rehearsalMarker = /data-release-/;
/** @param {string} directory @returns {string[]} */
function walk(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

/**
 * Astro may bundle scripts for static routes that return no production paths.
 * Remove only private entry chunks and their exclusively private dependencies.
 * A public reference to a private entry or route fails the build, rather than silently breaking it.
 * Called before CSP, search and service-worker generation.
 * @param {string} root
 * @param {boolean} [rehearsal] allow an authorized projection
 * @param {boolean} [locked] exclude MVP-inaccessible explorer and view bundles
 * @returns {string[]}
 */
export function excludePrivateAssets(root, rehearsal = false, locked = false) {
  if (!existsSync(root)) throw new Error('Production output missing');
  const files = walk(root);
  const local = (/** @type {string} */ f) => relative(root, f).split(sep).join('/');
  for (const path of files)
    if (privateRoute.test(local(path)) || (!rehearsal && rehearsalRoute.test(local(path))))
      throw new Error('Private route rendered in production: ' + local(path));
  const assets = files.filter((f) => local(f).startsWith('_astro/') && /\.(?:m?js|css)$/.test(f));
  const texts = new Map(
    files
      .filter((f) => /\.(?:html|m?js|css|json|txt|xml|webmanifest)$/.test(f))
      .map((f) => [f, readFileSync(f, 'utf8')]),
  );
  const seeds = new Set(
    assets.filter(
      (f) =>
        (locked && (lockedEntry.test(local(f).split('/').at(-1) ?? '') || lockedMarker.test(texts.get(f) ?? ''))) ||
        privateEntry.test(local(f).split('/').at(-1) ?? '') ||
        privateMarker.test(texts.get(f) ?? '') ||
        (!rehearsal && rehearsalMarker.test(texts.get(f) ?? '')),
    ),
  );
  const references = (/** @type {string} */ f) =>
    assets.filter((a) => a !== f && (texts.get(f) ?? '').includes(local(a).split('/').at(-1) ?? ''));
  const closure = new Set(seeds);
  for (const f of closure) for (const dep of references(f)) closure.add(dep);
  /** @type {Set<string>} */
  const keep = new Set();
  for (const f of texts.keys()) {
    if (closure.has(f)) continue;
    if (locked && lockedMarker.test(texts.get(f) ?? ''))
      throw new Error('Locked section content in public output: ' + local(f));
    if (privateMarker.test(texts.get(f) ?? '') || (!rehearsal && rehearsalMarker.test(texts.get(f) ?? '')))
      throw new Error('Private review marker in public output: ' + local(f));
    for (const dep of references(f)) if (closure.has(dep)) keep.add(dep);
  }
  for (const f of keep) for (const dep of references(f)) if (closure.has(dep)) keep.add(dep);
  for (const f of seeds) if (keep.has(f)) throw new Error('Public output references private review chunk: ' + local(f));
  const removed = [...closure].filter((f) => !keep.has(f));
  for (const f of removed) rmSync(f);
  return removed.map(local).sort(compareText);
}
