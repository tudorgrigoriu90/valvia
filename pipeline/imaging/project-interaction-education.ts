import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { projectEducational } from '../../core/interactions/educational-draft';
import type { InteractionDraft } from '../../core/interactions/manuscript';
const baseline = '23da44aa4507c060f187c2456480b0caf18a11f5';
if (process.env.GITHUB_ACTIONS === 'true' || process.env.CI === 'true')
  throw new Error('Private source projection is local only');
const privateDraft = JSON.parse(
  readFileSync('.valvia-reports/private-imaging/interactions/interactions.json', 'utf8'),
) as InteractionDraft;
const seal = projectEducational(privateDraft, baseline);
mkdirSync('.valvia-reports/interaction-education', { recursive: true });
writeFileSync('.valvia-reports/interaction-education/manifest.json', JSON.stringify(seal, null, 2) + '\n');
process.stdout.write(
  JSON.stringify([
    seal.digest,
    seal.payload.cards.length,
    seal.payload.cards.reduce((n, c) => n + c.directions.length, 0),
  ]) + '\n',
);
