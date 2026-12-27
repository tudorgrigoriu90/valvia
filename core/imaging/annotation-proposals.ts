import { compareText } from '../compare-text';
import type { AnnotationInput } from './annotation-catalogue';
import type { ImagingManifest } from './views';
import type { ReviewNode } from './review';
import { createRegionProposal, type RegionProposal } from './region-proposal';
import { stableKey } from '../values/topic-rules';
import { validateRegion, type RegionRecord, type StructureRecord } from './annotations';
function record(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}
function point(x: unknown): x is { x: number; y: number } {
  return (
    record(x) &&
    Object.keys(x).sort(compareText).join(',') === 'x,y' &&
    typeof x.x === 'number' &&
    typeof x.y === 'number' &&
    Number.isFinite(x.x) &&
    Number.isFinite(x.y)
  );
}
function parse(raw: unknown, manifest: ImagingManifest): RegionProposal {
  const keys = [
    'schemaVersion',
    'frame',
    'renderSha256',
    'structure',
    'term',
    'visibility',
    'polygon',
    'anchor',
    'leader',
    'level',
    'priority',
    'tolerance',
    'confidence',
    'quizEligible',
    'status',
  ];
  if (
    !record(raw) ||
    Object.keys(raw).some((k) => !keys.includes(k)) ||
    raw.schemaVersion !== 2 ||
    raw.status !== 'unreviewed' ||
    raw.quizEligible !== false ||
    typeof raw.frame !== 'string' ||
    typeof raw.renderSha256 !== 'string' ||
    typeof raw.structure !== 'string' ||
    typeof raw.term !== 'string' ||
    !['visible', 'partial', 'absent'].includes(String(raw.visibility)) ||
    !['essential', 'detail'].includes(String(raw.level)) ||
    !['high', 'uncertain'].includes(String(raw.confidence)) ||
    typeof raw.priority !== 'number' ||
    typeof raw.tolerance !== 'number' ||
    !Array.isArray(raw.polygon) ||
    !raw.polygon.every(point) ||
    (raw.anchor !== undefined && !point(raw.anchor)) ||
    (raw.leader !== undefined && !point(raw.leader))
  )
    throw new Error('Invalid unreviewed region proposal');
  const frame = manifest.views.flatMap((v) => v.frames).find((f) => f.id === raw.frame);
  if (frame?.renderSha256 !== raw.renderSha256) throw new Error('Proposal refers to a stale or unknown frame');
  return createRegionProposal(raw as unknown as RegionProposal, frame.viewBox);
}
/** Convert explicit proposal(s) into draft nodes. No implicit review, publication, quiz or structure equivalence. */
export function annotationDraft(input: unknown, manifest: ImagingManifest): AnnotationInput {
  const proposals = Array.isArray(input) ? input : [input];
  if (!proposals.length || proposals.length > 5000) throw new Error('Invalid proposal count');
  const structures = new Map<string, StructureRecord>(),
    regions: RegionRecord[] = [],
    reviewNodes = new Map<string, ReviewNode>();
  for (const raw of proposals) {
    const p = parse(raw, manifest);
    const structure: StructureRecord = { id: p.structure, term: p.term, synonyms: [] };
    const old = structures.get(structure.id);
    if (old && stableKey(old) !== stableKey(structure))
      throw new Error('Conflicting stable structure identity ' + structure.id);
    structures.set(structure.id, structure);
    const id = p.frame + '-' + p.structure;
    if (regions.some((r) => r.id === id)) throw new Error('Duplicate proposed region ' + id);
    const frame = manifest.views.flatMap((v) => v.frames).find((f) => f.id === p.frame);
    if (!frame) throw new Error('Unknown frame');
    const region: RegionRecord = {
      id,
      structure: p.structure,
      frame: p.frame,
      renderSha256: p.renderSha256,
      visibility: p.visibility,
      polygon: p.polygon,
      ...(p.anchor ? { anchor: p.anchor } : {}),
      ...(p.leader ? { leader: p.leader } : {}),
      priority: p.priority,
      level: p.level,
      tolerance: p.tolerance,
      confidence: p.confidence,
      quizEligible: false,
      reviewNode: 'label:' + id,
    };
    validateRegion(region, frame, new Set(structures.keys()));
    regions.push(region);
    const structureKey = 'structure:' + structure.id,
      frameKey = 'frame:' + frame.id;
    reviewNodes.set(structureKey, {
      id: structureKey,
      kind: 'structure',
      payload: structure,
      dependencies: [],
      status: 'draft',
    });
    reviewNodes.set(frameKey, { id: frameKey, kind: 'frame', payload: frame, dependencies: [], status: 'draft' });
    reviewNodes.set(region.reviewNode, {
      id: region.reviewNode,
      kind: 'label',
      payload: region,
      dependencies: [structureKey, frameKey],
      status: 'draft',
    });
  }
  return { structures: [...structures.values()], regions, quizzes: [], reviewNodes: [...reviewNodes.values()] };
}
