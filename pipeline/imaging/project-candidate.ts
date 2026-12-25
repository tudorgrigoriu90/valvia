/** Copy the exact tested sanitized projection to a local production rehearsal input.
 * This is not a release authorization and does not read or publish private authoring data.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, mkdtempSync, renameSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { validateArtwork } from '../../core/imaging/artwork';
import { isReleaseCandidate, verifyTestedCandidate } from '../../site/lib/release-rehearsal';
if (!isReleaseCandidate()) throw new Error('Explicit local candidate profile required');
const parent = '.valvia-reports';
const input = join(parent, 'release-rehearsal');
const sealed = verifyTestedCandidate(JSON.parse(readFileSync(join(input, 'manifest.json'), 'utf8')));
const temp = mkdtempSync(join(parent, 'candidate-projection-'));
mkdirSync(join(temp, 'artwork'));
for (const asset of new Set(sealed.payload.views.flatMap((v) => v.frames.map((f) => f.asset)))) {
  if (!/^[a-f0-9]{64}\.svg$/.test(asset)) throw new Error('Unexpected artwork name');
  const bytes = readFileSync(join(input, 'artwork', asset));
  if (createHash('sha256').update(bytes).digest('hex') + '.svg' !== asset) throw new Error('Candidate artwork changed');
  validateArtwork(bytes.toString('utf8'));
  writeFileSync(join(temp, 'artwork', asset), bytes);
}
writeFileSync(join(temp, 'manifest.json'), JSON.stringify(sealed, null, 2) + '\n');
const destination = join(parent, 'release-candidate');
if (existsSync(destination)) renameSync(destination, join(parent, 'release-candidate-previous-' + String(Date.now())));
renameSync(temp, destination);
process.stdout.write(
  JSON.stringify({
    mode: 'local-production-candidate-only',
    digest: sealed.digest,
    baseline: sealed.payload.baseline,
    views: sealed.payload.views.length,
    methods: sealed.payload.methods.length,
    publicationAuthorized: false,
    clinicallyReviewed: false,
  }) + '\n',
);
