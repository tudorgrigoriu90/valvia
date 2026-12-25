/** Publication reads only the sealed, explicitly authorised educational projection. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { verifyEducational, type EducationalPayload } from '../../core/interactions/educational-draft';
const root = () => join(process.cwd(), 'release', 'interaction-draft');
export const INTERACTION_EDUCATION_BASELINE = '23da44aa4507c060f187c2456480b0caf18a11f5';
export const INTERACTION_EDUCATION_DIGEST = '6ad0e1c35b39ef4aa4e26fffabe3b1dc034574c8ac089d7c718f9af49adf5b39';
export function isEducationalInteractionRelease() {
  return process.env.VALVIA_ATLAS_PRIVATE_PREVIEW !== '1' && existsSync(join(root(), 'publication.json'));
}
let memo: EducationalPayload | undefined;
export function educationalInteractions(): EducationalPayload | undefined {
  if (!isEducationalInteractionRelease()) return undefined;
  if (memo) return memo;
  const expected = {
    schemaVersion: 1,
    scope: 'educational-draft',
    baseline: INTERACTION_EDUCATION_BASELINE,
    digest: INTERACTION_EDUCATION_DIGEST,
    publicationAuthorized: true,
    clinicalReviewed: false,
  };
  const decision: unknown = JSON.parse(readFileSync(join(root(), 'publication.json'), 'utf8'));
  if (
    !decision ||
    typeof decision !== 'object' ||
    Object.keys(decision).length !== Object.keys(expected).length ||
    Object.entries(expected).some(([k, v]) => (decision as Record<string, unknown>)[k] !== v)
  )
    throw new Error('Interaction draft decision does not match the exact authorized release');
  const seal = verifyEducational(JSON.parse(readFileSync(join(root(), 'manifest.json'), 'utf8')));
  if (seal.digest !== INTERACTION_EDUCATION_DIGEST || seal.payload.baseline !== INTERACTION_EDUCATION_BASELINE)
    throw new Error('Interaction release changed after the exact scope decision');
  memo = seal.payload;
  return memo;
}
