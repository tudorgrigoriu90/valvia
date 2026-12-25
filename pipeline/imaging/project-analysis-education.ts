import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { getContent } from '../../site/lib/content';
import { validateDraftSignals } from '../../core/imaging/draft-signals';
import type { Intake } from '../../core/imaging/review-queue';
import { projectAnalysis } from '../../core/imaging/analysis-education';
import { REHEARSAL_METHOD_IDS } from '../../core/imaging/release-projection';
if (process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true')
  throw new Error('Private analysis preparation local only');
const root = '.valvia-reports/private-imaging/';
const intake = JSON.parse(readFileSync(root + 'method-authoring.json', 'utf8')) as Intake;
intake.draftSignals = validateDraftSignals(
  JSON.parse(readFileSync(root + 'draft-signals.json', 'utf8')),
  intake.methods,
);
const { seal, withheld } = projectAnalysis(
  intake,
  getContent().bundle,
  REHEARSAL_METHOD_IDS,
  '23da44aa4507c060f187c2456480b0caf18a11f5',
);
mkdirSync('.valvia-reports/analysis-education', { recursive: true });
writeFileSync('.valvia-reports/analysis-education/manifest.json', JSON.stringify(seal, null, 2) + '\n');
writeFileSync('.valvia-reports/analysis-education/withheld.json', JSON.stringify(withheld, null, 2) + '\n');
process.stdout.write(
  JSON.stringify([
    seal.digest,
    seal.payload.groups.length,
    seal.payload.groups.reduce((n, g) => n + g.panels.length, 0),
    JSON.stringify(withheld),
  ]) + '\n',
);
