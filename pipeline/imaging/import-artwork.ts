/** Import only the exact v4 anatomically approved source, into a private staging directory.
 * Do not put source archives, review logs or TIFFs in site/public. */
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep, join } from 'node:path';
import { validateArtwork } from '../../core/imaging/artwork';

const EXPECTED_INDEX = 'c74e8debd63014e2744cf96a3dfe1050c9da56f5275dac1adaab489f44408582';
const sha = (data: Buffer) => createHash('sha256').update(data).digest('hex');
interface IndexFrame {
  Code: string;
  View: string;
  Title: string;
  'Phase or plane': string;
  Variant: string;
  Collection: string;
  'Base code': string;
  'Anatomy and orientation': string;
  'SVG master': string;
  'TIFF master': string;
  'SHA-256 SVG': string;
  'SHA-256 TIFF': string;
  'Final approval date': string;
  proposedRenderPath: string;
  renderSHA256: string;
  viewBox: string;
}
interface IndexView {
  view: string;
  title: string;
  proposedWindow: string;
  frames: IndexFrame[];
}
function within(root: string, child: string) {
  if (isAbsolute(child) || child.split('/').includes('..')) throw new Error('Invalid artwork path');
  const real = realpathSync(resolve(root, child));
  if (!real.startsWith(root + sep)) throw new Error('Artwork outside approved root');
  return real;
}
export function importApprovedArt(indexPath: string, artworkDir: string, outputDir: string) {
  const input = readFileSync(indexPath);
  if (sha(input) !== EXPECTED_INDEX) throw new Error('Unapproved source intake index');
  const root = realpathSync(artworkDir);
  // The output is confined to the ignored private preview directory, including via symlinks.
  const destination = resolve(outputDir);
  const privateRoot = resolve('.valvia-reports');
  if (destination !== privateRoot && !destination.startsWith(privateRoot + sep))
    throw new Error('Output must remain private');
  mkdirSync(destination, { recursive: true });
  const realDest = realpathSync(destination);
  if (relative(resolve('.'), realDest).split(sep)[0] !== '.valvia-reports')
    throw new Error('Private directory resolves outside workspace');
  const checks = readFileSync(join(root, 'SHA256SUMS.txt'), 'utf8').trim().split(/\r?\n/);
  if (checks.length !== 199) throw new Error('Expected 199 source checksum entries');
  const checksumMap = new Map<string, string>();
  for (const entry of checks) {
    const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(entry);
    if (!match?.[1] || !match[2] || checksumMap.has(match[2]) || sha(readFileSync(within(root, match[2]))) !== match[1])
      throw new Error('Source checksum failure');
    checksumMap.set(match[2], match[1]);
  }
  const index = JSON.parse(input.toString('utf8')) as { views: IndexView[] };
  const used = new Set<string>(),
    renderNames = new Set<string>();
  const views = index.views.map((view) => {
    const frames = view.frames.map((f) => {
      if (
        !/^\d{2}[A-H]$/.test(f.Code) ||
        !f.Code.startsWith(view.view) ||
        used.has(f.Code) ||
        f['Anatomy and orientation'] !== 'Approved' ||
        f['Final approval date'] !== '2026-12-24'
      )
        throw new Error('Invalid frame approval ' + f.Code);
      used.add(f.Code);
      if (
        checksumMap.get(f['SVG master']) !== f['SHA-256 SVG'] ||
        checksumMap.get(f['TIFF master']) !== f['SHA-256 TIFF'] ||
        checksumMap.get(f.proposedRenderPath) !== f.renderSHA256
      )
        throw new Error('Mismatched indexed file ' + f.Code);
      const bytes = readFileSync(within(root, f.proposedRenderPath));
      const validated = validateArtwork(bytes.toString('utf8'));
      if (validated.viewBox.join(' ') !== f.viewBox.trim().split(/[ ,]+/).map(Number).join(' '))
        throw new Error('Changed viewBox ' + f.Code);
      const asset = f.renderSHA256 + '.svg';
      renderNames.add(asset);
      writeFileSync(join(realDest, asset), bytes);
      return {
        id: f.Code,
        view: f.View,
        title: f.Title,
        state: f['Phase or plane'],
        variant: f.Variant,
        collection: f.Collection,
        baseFrame: f['Base code'],
        sourceSha256: f['SHA-256 SVG'],
        renderSha256: f.renderSHA256,
        asset,
        viewBox: validated.viewBox,
        anatomyReview: { status: 'approved' as const, date: f['Final approval date'], revision: 'v4' },
        annotationReview: 'unreviewed' as const,
      };
    });
    return { id: view.view, title: view.title, window: view.proposedWindow, frames };
  });
  if (views.length !== 46 || used.size !== 90 || renderNames.size !== 87)
    throw new Error('Approved inventory counts mismatch');
  const manifest = {
    schemaVersion: 1,
    views,
    counts: { views: views.length, frames: used.size, drawings: renderNames.size },
    clinicalReview: 'Anatomy only; no separate measurement, labels, quiz or acquisition approval.',
  };
  writeFileSync(join(realDest, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}
if (process.argv[2] && process.argv[3] && process.argv[4]) {
  const manifest = importApprovedArt(process.argv[2], process.argv[3], process.argv[4]);
  process.stdout.write(JSON.stringify(manifest.counts) + '\n');
}
