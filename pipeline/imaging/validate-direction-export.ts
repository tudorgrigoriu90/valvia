import { readFileSync } from 'node:fs';
import type { InteractionDraft } from '../../core/interactions/manuscript';
import { validateDraftReviewExport } from '../../core/interactions/draft-review';
const file = process.argv[2];
if (!file) throw new Error('Supply a private direction review file');
const draft = JSON.parse(
  readFileSync('.valvia-reports/private-imaging/interactions/interactions.json', 'utf8'),
) as InteractionDraft;
const result = validateDraftReviewExport(JSON.parse(readFileSync(file, 'utf8')) as unknown, draft);
process.stdout.write(
  JSON.stringify({ directionDecisions: result.records.length, publication: false, reviewStateChanged: false }) + '\n',
);
