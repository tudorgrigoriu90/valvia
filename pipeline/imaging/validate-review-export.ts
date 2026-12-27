import { privateInput } from '../paths/private-stage';
/** Read a private exported note; fail closed if any content/dependency digest changed. */
import { existsSync, readFileSync } from 'node:fs';
import { buildReviewQueue, type Intake } from '../../core/imaging/review-queue';
import type { ImagingManifest } from '../../core/imaging/views';
import { validateDraftSignals } from '../../core/imaging/draft-signals';
import { validateAcquisitionSchematics } from '../../core/imaging/draft-acquisition-schematic';
import { validateDraftColour } from '../../core/imaging/draft-colour';
import { validateDraftLabels } from '../../core/imaging/draft-labels';
import { validateDraftFigures } from '../../core/imaging/draft-figures';
import { validateReviewExport } from '../../core/imaging/review-export';
const file = process.argv[2];
if (!file) throw new Error('Supply a private review export JSON file');
const manifest = JSON.parse(
  readFileSync('.valvia-reports/private-imaging/artwork/manifest.json', 'utf8'),
) as ImagingManifest;
const intake = JSON.parse(readFileSync('.valvia-reports/private-imaging/method-authoring.json', 'utf8')) as Intake;
const figurePath = '.valvia-reports/private-imaging/draft-figures.json';
if (existsSync(figurePath))
  intake.draftFigures = validateDraftFigures(JSON.parse(readFileSync(figurePath, 'utf8')), manifest, intake.methods);
const signalPath = '.valvia-reports/private-imaging/draft-signals.json';
if (existsSync(signalPath))
  intake.draftSignals = validateDraftSignals(JSON.parse(readFileSync(signalPath, 'utf8')), intake.methods);
const labelPath = '.valvia-reports/private-imaging/draft-labels.json';
if (existsSync(labelPath))
  intake.draftLabels = validateDraftLabels(
    JSON.parse(readFileSync(labelPath, 'utf8')),
    manifest,
    intake.viewHolds.flatMap((v) => v.sourceNotes ?? []),
  );
const colourPath = '.valvia-reports/private-imaging/draft-colour.json';
if (existsSync(colourPath))
  intake.draftColour = validateDraftColour(JSON.parse(readFileSync(colourPath, 'utf8')), intake.methods);
const schematicPath = '.valvia-reports/private-imaging/draft-acquisition-schematics.json';
if (existsSync(schematicPath))
  intake.draftAcquisitionSchematics = validateAcquisitionSchematics(
    JSON.parse(readFileSync(schematicPath, 'utf8')),
    intake.methods,
  );
const { items } = buildReviewQueue(manifest, intake);
const result = validateReviewExport(JSON.parse(readFileSync(privateInput(file), 'utf8')) as unknown, items);
process.stdout.write(
  JSON.stringify({ validated: result.decisions.length, publication: false, reviewStateChanged: false }) + '\n',
);
