/** Explicit local-only public-facing draft rehearsal package. No production authorization. */
import { mkdirSync, writeFileSync, mkdtempSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { getContent } from '../../site/lib/content';
import { privateManifest, privateAuthoring, privateArtwork } from '../../site/lib/private-imaging';
import { projectRehearsal, REHEARSAL_METHOD_IDS } from '../../core/imaging/release-projection';
if (process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true')
  throw new Error('Public-facing draft rehearsal preparation is local-only');
if (process.env.VALVIA_ATLAS_PRIVATE_PREVIEW !== '1') throw new Error('Explicit private input access is required');
const manifest = privateManifest(),
  intake = privateAuthoring();
if (!manifest || !intake) throw new Error('Missing private rehearsal inputs');
const { sealed, withheld } = projectRehearsal(
  manifest,
  intake,
  getContent().bundle,
  REHEARSAL_METHOD_IDS,
  '68002535444b2df8205bdc2f73bd185d99efc52d',
);
const parent = '.valvia-reports';
const destination = join(parent, 'release-rehearsal');
mkdirSync(parent, { recursive: true });
const temp = mkdtempSync(join(parent, 'release-projection-'));
mkdirSync(join(temp, 'artwork'));
for (const asset of new Set(sealed.payload.views.flatMap((v) => v.frames.map((f) => f.asset))))
  writeFileSync(join(temp, 'artwork', asset), privateArtwork(asset));
writeFileSync(join(temp, 'manifest.json'), JSON.stringify(sealed, null, 2) + '\n');
// Retain the previous local snapshot for rollback comparison; never alter a source input or deployed build.
if (existsSync(destination)) renameSync(destination, join(parent, 'release-rehearsal-previous-' + String(Date.now())));
renameSync(temp, destination);
const report = {
  mode: sealed.payload.mode,
  digest: sealed.digest,
  methods: sealed.payload.methods.map((m) => m.id),
  withheld,
  nonselected: intake.methods.filter((m) => !REHEARSAL_METHOD_IDS.some((id) => id === m.id)).map((m) => m.id),
  publicationAuthorized: false,
  clinicalReviewed: false,
};
writeFileSync(join(parent, 'release-rehearsal-private-report.json'), JSON.stringify(report, null, 2) + '\n');
process.stdout.write(JSON.stringify(report) + '\n');
