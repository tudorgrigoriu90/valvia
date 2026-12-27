import { compareText } from '../../core/compare-text';
/** Read only an explicitly selected sanitized local projection. Ordinary production never reads either directory. */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateArtwork } from '../../core/imaging/artwork';
import { verifyRehearsal, type RehearsalPayload } from '../../core/imaging/release-projection';
export function isReleaseRehearsal(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.VALVIA_DRAFT_RELEASE_REHEARSAL === '1' &&
    env.VALVIA_DRAFT_RELEASE_CANDIDATE !== '1' &&
    env.GITHUB_ACTIONS !== 'true' &&
    env.CI !== 'true' &&
    env.VALVIA_ATLAS_PRIVATE_PREVIEW !== '1'
  );
}
export const TESTED_CANDIDATE_DIGEST = '1e1f2b3080788eb7961442785ac024929e52954df4c5c3baa26f7f5b170b84f5';
export const TESTED_CANDIDATE_BASELINE = '68002535444b2df8205bdc2f73bd185d99efc52d';
export function isReleaseCandidate(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.VALVIA_DRAFT_RELEASE_CANDIDATE === '1' &&
    env.VALVIA_DRAFT_RELEASE_REHEARSAL !== '1' &&
    env.VALVIA_ATLAS_PRIVATE_PREVIEW !== '1' &&
    env.GITHUB_ACTIONS !== 'true' &&
    env.CI !== 'true'
  );
}
const publishedRoot = () => join(process.cwd(), 'release', 'atlas-draft');
export function isPublishedDraft(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.VALVIA_DRAFT_RELEASE_CANDIDATE !== '1' &&
    env.VALVIA_DRAFT_RELEASE_REHEARSAL !== '1' &&
    env.VALVIA_ATLAS_PRIVATE_PREVIEW !== '1' &&
    existsSync(join(publishedRoot(), 'publication.json'))
  );
}
export function isDraftProjection(env: NodeJS.ProcessEnv = process.env) {
  return isReleaseRehearsal(env) || isReleaseCandidate(env) || isPublishedDraft(env);
}
const root = () =>
  isPublishedDraft()
    ? publishedRoot()
    : join(process.cwd(), '.valvia-reports', isReleaseCandidate() ? 'release-candidate' : 'release-rehearsal');
const cache = new Map<string, RehearsalPayload>();
export function verifyTestedCandidate(raw: unknown) {
  const sealed = verifyRehearsal(raw);
  if (sealed.digest !== TESTED_CANDIDATE_DIGEST || sealed.payload.baseline !== TESTED_CANDIDATE_BASELINE)
    throw new Error('Production rehearsal candidate differs from the exact browser-tested draft projection');
  return sealed;
}
export function verifyPublication(raw: unknown) {
  const expected = {
    schemaVersion: 1,
    scope: 'staged-educational-draft',
    digest: TESTED_CANDIDATE_DIGEST,
    baseline: TESTED_CANDIDATE_BASELINE,
    clinicalReviewed: false,
    publicationAuthorized: true,
  };
  if (
    !raw ||
    typeof raw !== 'object' ||
    Object.keys(raw).sort(compareText).join(',') !== Object.keys(expected).sort(compareText).join(',') ||
    Object.entries(expected).some(([key, value]) => (raw as Record<string, unknown>)[key] !== value)
  )
    throw new Error('Missing or inconsistent exact educational draft publication decision');
}
export function releaseRehearsal(): RehearsalPayload | undefined {
  if (!isDraftProjection()) return undefined;
  const directory = root();
  if (!cache.has(directory)) {
    const raw: unknown = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));
    const published = isPublishedDraft();
    if (published) verifyPublication(JSON.parse(readFileSync(join(directory, 'publication.json'), 'utf8')));
    const sealed = isReleaseCandidate() || published ? verifyTestedCandidate(raw) : verifyRehearsal(raw);
    cache.set(directory, sealed.payload);
  }
  return cache.get(directory);
}
export function rehearsalArtwork(asset: string): Buffer {
  const payload = releaseRehearsal();
  if (
    !payload ||
    !/^([0-9a-f]{64})\.svg$/.test(asset) ||
    !payload.views.some((v) => v.frames.some((f) => f.asset === asset))
  )
    throw new Error('Unlisted rehearsal artwork');
  const bytes = readFileSync(join(root(), 'artwork', asset));
  if (createHash('sha256').update(bytes).digest('hex') + '.svg' !== asset) throw new Error('Rehearsal artwork changed');
  validateArtwork(bytes.toString('utf8'));
  return bytes;
}
