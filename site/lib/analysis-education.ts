import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { verifyAnalysis, type AnalysisPayload } from '../../core/imaging/analysis-education';
const root = () => join(process.cwd(), 'release', 'analysis-draft');
export const ANALYSIS_BASELINE = '23da44aa4507c060f187c2456480b0caf18a11f5';
export const ANALYSIS_DIGEST = '8bf00c1808c2e928bd13bfe7d08a8c863272a9cfbc95c16483b5d42a19acb12e';
let cache: AnalysisPayload | undefined;
export function analysisEducation(): AnalysisPayload | undefined {
  if (process.env.VALVIA_ATLAS_PRIVATE_PREVIEW === '1' || !existsSync(join(root(), 'publication.json')))
    return undefined;
  if (cache) return cache;
  const expected = {
    schemaVersion: 1,
    scope: 'analysis-only-educational-draft',
    baseline: ANALYSIS_BASELINE,
    digest: ANALYSIS_DIGEST,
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
    throw new Error('Analysis-only publication decision mismatch');
  const seal = verifyAnalysis(JSON.parse(readFileSync(join(root(), 'manifest.json'), 'utf8')));
  if (seal.digest !== ANALYSIS_DIGEST || seal.payload.baseline !== ANALYSIS_BASELINE)
    throw new Error('Unapproved analysis-only projection revision');
  cache = seal.payload;
  return cache;
}
