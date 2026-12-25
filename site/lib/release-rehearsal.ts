/** Read a sealed, sanitized local-only projection. Production never reads this directory. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validateArtwork } from '../../core/imaging/artwork';
import { verifyRehearsal, type RehearsalPayload } from '../../core/imaging/release-projection';
export function isReleaseRehearsal(env: NodeJS.ProcessEnv = process.env) {
  return (
    env.VALVIA_DRAFT_RELEASE_REHEARSAL === '1' &&
    env.GITHUB_ACTIONS !== 'true' &&
    env.CI !== 'true' &&
    env.VALVIA_ATLAS_PRIVATE_PREVIEW !== '1'
  );
}
const root = () => join(process.cwd(), '.valvia-reports/release-rehearsal');
let cache: RehearsalPayload | undefined;
export function releaseRehearsal(): RehearsalPayload | undefined {
  if (!isReleaseRehearsal()) return undefined;
  cache ??= verifyRehearsal(JSON.parse(readFileSync(join(root(), 'manifest.json'), 'utf8'))).payload;
  return cache;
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
