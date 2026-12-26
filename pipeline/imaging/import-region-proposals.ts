/** Private authoring utility; never overwrite a reviewed catalogue or a prior draft. */
import { readFileSync, writeFileSync } from 'node:fs';
import { privateInput, privateOutput } from '../paths/private-stage';
import { annotationDraft } from '../../core/imaging/annotation-proposals';
import { indexReview, digestRecord } from '../../core/imaging/review';
import type { ImagingManifest } from '../../core/imaging/views';
const source = process.argv[2],
  output = process.argv[3];
if (
  !source ||
  !output ||
  !output.startsWith('.valvia-reports/private-imaging/') ||
  !output.endsWith('-draft.json') ||
  output.includes('..')
)
  throw new Error('Supply proposal JSON and a new private -draft.json output path');
const manifest = JSON.parse(
  readFileSync('.valvia-reports/private-imaging/artwork/manifest.json', 'utf8'),
) as ImagingManifest;
const result = annotationDraft(JSON.parse(readFileSync(privateInput(source), 'utf8')) as unknown, manifest);
writeFileSync(privateOutput(output), JSON.stringify(result, null, 2) + '\n', { flag: 'wx' });
const graph = indexReview(result.reviewNodes);
process.stdout.write(
  JSON.stringify({
    structures: result.structures.length,
    regions: result.regions.length,
    reviewDigests: [...graph.keys()].map((id) => ({ id, digest: digestRecord(id, graph) })),
    status: 'unreviewed',
    publication: false,
  }) + '\n',
);
