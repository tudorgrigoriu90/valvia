/** Build-time access only. Ordinary builds must never read or emit private data. */
import { createHash } from 'node:crypto';
import { readFileSync, existsSync } from 'node:fs';
import {
  buildAnnotationCatalogue,
  emptyCatalogue,
  type AnnotationInput,
  type AnnotationCatalogue,
} from '../../core/imaging/annotation-catalogue';
import { join } from 'node:path';
import type { InteractionDraft } from '../../core/interactions/manuscript';
import type { ImagingManifest } from '../../core/imaging/views';
import { REGRESSION_METHOD_IDS } from '../../core/imaging/method-authoring';
import type { Intake } from '../../core/imaging/review-queue';
import { validateDraftComponents } from '../../core/imaging/draft-components';
import { validateDraftSignals } from '../../core/imaging/draft-signals';
import { validateAcquisitionSchematics } from '../../core/imaging/draft-acquisition-schematic';
import { validateDraftColour } from '../../core/imaging/draft-colour';
import { validateDraftLabels } from '../../core/imaging/draft-labels';
import { validateDraftFigures } from '../../core/imaging/draft-figures';
import { validateArtwork } from '../../core/imaging/artwork';
export function isPrivateImaging(env: NodeJS.ProcessEnv = process.env) {
  return env.VALVIA_ATLAS_PRIVATE_PREVIEW === '1' && env.GITHUB_ACTIONS !== 'true';
}
const root = () => join(process.cwd(), '.valvia-reports/private-imaging/artwork');
export function privateManifest(): ImagingManifest | undefined {
  if (!isPrivateImaging()) return undefined;
  const raw: unknown = JSON.parse(readFileSync(join(root(), 'manifest.json'), 'utf8'));
  if (!raw || typeof raw !== 'object' || !('schemaVersion' in raw) || raw.schemaVersion !== 1)
    throw new Error('Invalid approved artwork manifest version');
  const manifest = raw as ImagingManifest;
  if (manifest.views.length !== 46 || manifest.counts.frames !== 90 || manifest.counts.drawings !== 87)
    throw new Error('Invalid approved artwork manifest');
  return manifest;
}
export function privateArtwork(asset: string): Buffer {
  if (!isPrivateImaging() || !/^([0-9a-f]{64})\.svg$/.test(asset)) throw new Error('Invalid private artwork request');
  const bytes = readFileSync(join(root(), asset));
  if (createHash('sha256').update(bytes).digest('hex') + '.svg' !== asset)
    throw new Error('Artwork changed after intake');
  validateArtwork(bytes.toString('utf8'));
  return bytes;
}

export function privateInteractionDraft(): InteractionDraft | undefined {
  if (!isPrivateImaging()) return undefined;
  const raw: unknown = JSON.parse(
    readFileSync(join(process.cwd(), '.valvia-reports/private-imaging/interactions/interactions.json'), 'utf8'),
  );
  if (
    !raw ||
    typeof raw !== 'object' ||
    !('schemaVersion' in raw) ||
    raw.schemaVersion !== 2 ||
    !('publication' in raw) ||
    raw.publication !== 'withheld'
  )
    throw new Error('Invalid interaction draft version or publication state');
  const result = raw as InteractionDraft;
  if (
    result.records.length !== 28 ||
    result.counts.directions !== 56 ||
    result.counts.diagrams !== 29 ||
    result.fixtures.length !== 30
  )
    throw new Error('Invalid interaction draft');
  return result;
}

export function privateAuthoring(): Intake | undefined {
  if (!isPrivateImaging()) return undefined;
  const raw: unknown = JSON.parse(
    readFileSync(join(process.cwd(), '.valvia-reports/private-imaging/method-authoring.json'), 'utf8'),
  );
  if (
    !raw ||
    typeof raw !== 'object' ||
    !('methods' in raw) ||
    !Array.isArray(raw.methods) ||
    raw.methods.length < 12 ||
    !('inventory' in raw) ||
    !('viewHolds' in raw)
  )
    throw new Error('Invalid private authoring data');
  const intake = raw as Intake;
  const ids = new Set(intake.methods.map((m) => m.id));
  if (ids.size !== intake.methods.length || !REGRESSION_METHOD_IDS.every((id) => ids.has(id)))
    throw new Error('Missing or duplicate private regression method');
  const figurePath = join(process.cwd(), '.valvia-reports/private-imaging/draft-figures.json');
  if (existsSync(figurePath)) {
    const manifest = privateManifest();
    if (!manifest) throw new Error('Missing private artwork manifest');
    intake.draftFigures = validateDraftFigures(JSON.parse(readFileSync(figurePath, 'utf8')), manifest, intake.methods);
  }
  const signalPath = join(process.cwd(), '.valvia-reports/private-imaging/draft-signals.json');
  if (existsSync(signalPath))
    intake.draftSignals = validateDraftSignals(JSON.parse(readFileSync(signalPath, 'utf8')), intake.methods);
  const labelPath = join(process.cwd(), '.valvia-reports/private-imaging/draft-labels.json');
  if (existsSync(labelPath)) {
    const manifest = privateManifest();
    if (!manifest) throw new Error('Missing private artwork manifest');
    intake.draftLabels = validateDraftLabels(
      JSON.parse(readFileSync(labelPath, 'utf8')),
      manifest,
      intake.viewHolds.flatMap((v) => v.sourceNotes ?? []),
    );
  }
  const colourPath = join(process.cwd(), '.valvia-reports/private-imaging/draft-colour.json');
  if (existsSync(colourPath))
    intake.draftColour = validateDraftColour(JSON.parse(readFileSync(colourPath, 'utf8')), intake.methods);
  const schematicPath = join(process.cwd(), '.valvia-reports/private-imaging/draft-acquisition-schematics.json');
  if (existsSync(schematicPath))
    intake.draftAcquisitionSchematics = validateAcquisitionSchematics(
      JSON.parse(readFileSync(schematicPath, 'utf8')),
      intake.methods,
    );
  const componentPath = join(process.cwd(), '.valvia-reports/private-imaging/draft-components.json');
  if (existsSync(componentPath))
    intake.draftComponents = validateDraftComponents(JSON.parse(readFileSync(componentPath, 'utf8')), intake.methods);
  return intake;
}

export function privateAnnotations(manifest: ImagingManifest): AnnotationCatalogue {
  if (!isPrivateImaging()) return emptyCatalogue();
  const path = join(process.cwd(), '.valvia-reports/private-imaging/annotations.json');
  if (!existsSync(path)) return emptyCatalogue();
  return buildAnnotationCatalogue(JSON.parse(readFileSync(path, 'utf8')) as AnnotationInput, manifest);
}
