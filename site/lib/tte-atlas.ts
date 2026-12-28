/** Server-only projection. Validate the entire reviewed snapshot before exposing any of it. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, sep } from 'node:path';
import { createRequire } from 'node:module';
import { publicBuild as approvedAtlas } from '../../core/site/mvp';
import { withBase } from '../../core/site/base-path';
import { contentSecurityPolicy } from '../../core/site/analytics';
import type { AtlasNavigation } from './atlas-navigation';
import { getTemplate } from '../atlas/foundation.mjs';

export const TTE_DIGEST = 'a88fa6877617454072ae94ed7613038e5d870f9d5ae139b0a6adea8117560be1';
const dir = join(process.cwd(), 'release/tte-atlas');
export { approvedAtlas };
const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex');
const read = (path: string) => readFileSync(join(dir, path));
const json = (path: string): unknown => JSON.parse(read('data/' + path + '.json').toString());
interface Row {
  params: string[];
  aliases: string[];
  code: string;
  id: string;
  title: string;
  population: string;
  tech: string;
  route: string;
  revision: string;
  action: 'replace' | 'add';
  group: string;
}
interface Figure {
  frame: string;
  use?: string;
  base?: string;
  starting?: Figure;
  shadow?: string;
  title: string;
}
interface Link {
  href: string;
  topic: string;
  kind: 'topic' | 'row';
  label: string;
  originalKey?: string;
}
interface View {
  frame: string;
  viewIndex: number | null;
  code: string;
  route: string;
  viewRoute: string;
}
export interface Entry extends Row {
  template?: string;
  start?: string;
  extra?: string[];
  intro?: string;
  caveat?: string;
  formula?: string;
  art: Figure[];
  panels: unknown[];
  signals?: unknown[] | undefined;
  kind?: string | undefined;
  firstView?: number | undefined;
  firstPanel?: number | undefined;
  compareDefault?: boolean | undefined;
  pairs?: (number | null)[] | undefined;
  references: Link[];
  sources: { title: string; url: string; locator: string }[];
  topics?: string[];
  related: string[];
  acquire: [string, string][];
  measure: string[];
  checks: string[];
}
export interface Figures {
  entry: Pick<
    Entry,
    'code' | 'tech' | 'art' | 'panels' | 'signals' | 'kind' | 'firstView' | 'firstPanel' | 'pairs' | 'compareDefault'
  >;
  images: Record<string, { vb: number[]; uri: string }>;
}
interface Seal {
  schemaVersion: number;
  mode: string;
  clinicalReviewed: boolean;
  scope: string;
  entries: (Pick<Row, 'code' | 'revision' | 'route' | 'id'> & { status: string })[];
  files: Record<string, string>;
}
function projection() {
  const raw = read('RELEASE.json');
  if (sha(raw) !== TTE_DIGEST) throw new Error('Unrecognised TTE approval manifest');
  const seal = JSON.parse(raw.toString()) as Seal;
  if (
    seal.schemaVersion !== 1 ||
    seal.scope !== 'measurement-atlas/tte' ||
    !seal.clinicalReviewed ||
    seal.mode !== 'replace'
  )
    throw new Error('Wrong TTE release');
  // The handoff also lists its demonstration runtime. Only its sealed data directory is imported here.
  const remaining = new Set(Object.keys(seal.files).filter((p) => p.startsWith('data/')));
  for (const file of readdirSync(join(dir, 'data'), { recursive: true, withFileTypes: true })) {
    if (file.isDirectory()) continue;
    const path = join(file.parentPath, file.name)
      .slice(dir.length + 1)
      .split(sep)
      .join('/');
    if (!file.isFile() || !remaining.delete(path) || sha(read(path)) !== seal.files[path])
      throw new Error('Unapproved TTE file ' + path);
  }
  if (remaining.size) throw new Error('Missing TTE data');
  const rows = json('index') as Row[];
  const byCode = new Map(rows.map((row) => [row.code, row]));
  if (byCode.size !== 164 || new Set(rows.map((r) => r.route)).size !== 164 || rows.length !== seal.entries.length)
    throw new Error('TTE inventory mismatch');
  for (const item of seal.entries) {
    const row = byCode.get(item.code);
    if (
      !row ||
      item.status !== 'approved' ||
      item.id !== row.id ||
      item.route !== row.route ||
      item.revision !== row.revision
    )
      throw new Error('Invalid approval ' + item.code);
  }
  const returns = new Map<string, Row[]>();
  for (const link of json('links') as (Link & { code: string; route: string })[]) {
    const row = byCode.get(link.code);
    if (row?.route !== link.route) throw new Error('Broken TTE reference ' + link.code);
    const name = link.topic + '#' + (link.href.split('#')[1] ?? '');
    returns.set(name, [...(returns.get(name) ?? []), row]);
  }
  const frames = json('frames') as Record<string, { file: string; vb: number[] }>;
  const views = json('view-links') as View[];
  const assets = new Set(readdirSync(join(dir, 'data/assets')));
  const nav = json('navigation') as AtlasNavigation;
  return { rows, byCode, returns, frames, views, assets, nav };
}
let selected: ReturnType<typeof projection> | undefined;
function current() {
  if (!approvedAtlas()) throw new Error('Approved TTE data requested in a private profile');
  return (selected ??= projection());
}
export const atlasIndex = () => current().rows;
export const atlasNavigation = () => current().nav;
export const atlasViews = () => current().views;
export const atlasReturns = (topic: string, anchor = '') =>
  approvedAtlas() ? (current().returns.get(topic + '#' + anchor) ?? []) : [];
export function atlasEntry(code: string, base = '/') {
  const { byCode, assets } = current();
  const row = byCode.get(code);
  if (!row) throw new Error('Unknown TTE code');
  const text = read('data/entries/' + code + '.json')
    .toString()
    .replace(/@@asset:([0-9a-f]{64}\.png)@@/g, (_match, file: string) => {
      if (!assets.has(file)) throw new Error('Unknown texture');
      return withBase(base, 'atlas-assets/' + file);
    });
  const entry = JSON.parse(text) as Entry;
  if (entry.code !== code || entry.revision !== row.revision || entry.route !== row.route || entry.id !== row.id)
    throw new Error('TTE entry mismatch');
  return entry;
}
export function atlasFigures(code: string, base: string): Figures {
  const entry = atlasEntry(code, base);
  const { frames } = current();
  const images: Figures['images'] = {};
  function include(a: Figure) {
    if (!a.base) {
      const key = a.use ?? a.frame;
      const f = frames[key];
      if (!f) throw new Error('Missing TTE frame ' + key);
      images[key] = { vb: f.vb, uri: withBase(base, 'atlas-assets/' + f.file) };
    }
    if (a.starting) include(a.starting);
  }
  entry.art.forEach(include);
  const { tech, art, panels, signals, kind, firstView, firstPanel, compareDefault, pairs } = entry;
  return { entry: { code, tech, art, panels, signals, kind, firstView, firstPanel, compareDefault, pairs }, images };
}
const templates = new Set(['M01', 'M05', 'M06', 'M08', 'M09', 'M10', 'S13']);
export const atlasFiles = () => [
  ...current().assets,
  'strain.js',
  'illustration-ready.js',
  ...atlasIndex().map((r) => r.code + (templates.has(r.code) ? '.html' : '.json')),
];
const strainScript = /<script>([\s\S]*?)<\/script>/;

/** Expose short, exact wording from the sealed approved template on its indexable host.
 * No clinical text is independently authored or stored here. The template remains noindex.
 */
export function atlasTemplateSummary(entry: Entry): string | undefined {
  if (!entry.template) return undefined;
  const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
    JSDOM: { fragment: (html: string) => DocumentFragment };
  };
  const doc = getTemplate(entry, read('data/templates/' + entry.template + '.html').toString());
  // Extract only the small text elements, not the embedded megabytes of reviewed artwork.
  const branch = entry.start;
  const marker = branch ? '<div class="for-' + branch + '"><div class="steps">' : '';
  const position = branch ? doc.indexOf(marker) : -1;
  const list = position < 0 ? undefined : /<ol>([\s\S]*?)<\/ol>/.exec(doc.slice(position + marker.length))?.[1];
  const text = branch
    ? [...(list ?? '').matchAll(/<li>([^<]+)<\/li>/g)].slice(0, 2).map((match) => match[1])
    : [/<p class="intro">([^<]+)<\/p>/.exec(doc)?.[1], /<dl><div><dt>[^<]+<\/dt><dd>([^<]+)<\/dd>/.exec(doc)?.[1]];
  if (text.length !== 2 || text.some((part) => !part?.trim()))
    throw new Error('Missing reviewed template summary text: ' + entry.code);
  return JSDOM.fragment(text.join(' ')).textContent;
}

function templateDocument(code: string) {
  const entry = atlasEntry(code);
  if (!entry.template) throw new Error('TTE layout missing');
  const doc = getTemplate(entry, read('data/templates/' + entry.template + '.html').toString());
  // Keep the site CSP. Move inline rules into the hashed stylesheet, and serve the strain script separately.
  // The reader can isolate one selected drawing inside the original template document.
  // Keep the template CSS cascade and its clinical overlays intact.
  const rules: string[] = [
    readFileSync(join(process.cwd(), 'site/atlas/pager.css'), 'utf8'),
    readFileSync(join(process.cwd(), 'site/atlas/template-fullscreen.css'), 'utf8'),
    '.console .ig-caption, .console .ig-caption > span:last-child{color:#d8f4f0} .plot [data-template-scroll]{overflow:auto;min-width:0} .plot:has([data-template-scroll]){overflow:visible} [data-template-scroll]:focus-visible{outline:2px solid #197dc7;outline-offset:1px}',
    `
    body[data-guide-branch] [data-guide-branch] > :not([data-guide-branch],[data-guide-picture]),
    body[data-guide-branch] > :not([data-guide-branch]) { display:none !important }
    body[data-guide-branch],body[data-guide-branch] [data-guide-branch] {
      display:block!important;float:none!important;background:transparent!important;
      margin:0!important;padding:0!important;border:none!important;
      min-height:0!important;min-width:0!important;max-width:none!important;
      width:100%!important;height:auto!important;overflow:hidden!important
    }
    body[data-guide-branch] svg[data-guide-picture] {
      display:block!important;min-width:0!important;width:100%!important;
      height:100vh!important;max-height:none!important;margin:0!important
    }`,
  ];
  const full = doc.includes('<head>')
    ? doc
    : doc.replace('<html lang="en">', '<html lang="en"><head>').replace('<main', '</head><body><main') +
      '</body></html>';
  const html = full
    .replace(strainScript, '<script src="./strain.js"></script>')
    // These are keyboard-scrollable chart containers, not extra tab stops on decorative artwork.
    .replace(
      /<div class="(plot|chart)" tabindex="0" aria-label=/g,
      '<div class="$1" role="region" tabindex="0" aria-label=',
    )
    .replace(/ style="([^"]*)"/g, (_, style: string) => {
      if (style === 'display:') return '';
      const key = 't' + String(rules.length);
      rules.push('[data-tte-rule="' + key + '"]{' + style + '}');
      return ' data-tte-rule="' + key + '"';
    });
  return html
    .replace(
      '<head>',
      '<head><meta name="robots" content="noindex"><meta http-equiv="Content-Security-Policy" content="' +
        contentSecurityPolicy(undefined) +
        '">',
    )
    .replace(
      '</head>',
      '<style>' + rules.join('') + '</style><script type="module" src="./illustration-ready.js"></script></head>',
    )
    .replace('<body>', '<body data-atlas-initial data-pagefind-ignore="all">');
}
/** The browser verifies the exact generated JSON against this page-bound digest before using it. */
export function atlasPayloadDigest(figures: Figures): string {
  return sha(Buffer.from(JSON.stringify(figures)));
}
export function atlasAsset(file: string, base = '/') {
  if (current().assets.has(file)) return new Uint8Array(read('data/assets/' + file));
  if (file === 'illustration-ready.js')
    return readFileSync(join(process.cwd(), 'site/atlas/illustration-ready.mjs'), 'utf8');
  if (file === 'strain.js') {
    const program = strainScript.exec(read('data/templates/gls.html').toString())?.[1];
    if (!program) throw new Error('Missing strain controller');
    return program.replace(
      "el.style.display=on?'':'none'",
      "el.removeAttribute('data-tte-rule');el.style.display=on?'':'none'",
    );
  }
  const code = file.split('.')[0] ?? '';
  if (file === code + '.html' && templates.has(code)) return templateDocument(code);
  if (file === code + '.json' && !templates.has(code)) return JSON.stringify(atlasFigures(code, base));
  throw new Error('Unknown Atlas asset');
}
