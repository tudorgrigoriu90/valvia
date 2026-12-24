import { stableKey } from '../values/topic-rules';
import type { ImagingManifest } from './views';
import { validateRegion, type RegionRecord, type StructureRecord } from './annotations';
import { indexReview, isReviewed, type ReviewNode } from './review';
export interface QuizRecord {
  id: string;
  task?: 'find-structure' | 'name-highlighted' | 'manual';
  frame: string;
  region: string;
  question: string;
  answer: string;
  distractors: string[];
  explanation: string;
  reviewNode: string;
}
export interface AnnotationInput {
  structures: StructureRecord[];
  regions: RegionRecord[];
  quizzes: QuizRecord[];
  reviewNodes: ReviewNode[];
}
export interface AnnotationCatalogue {
  structures: StructureRecord[];
  regions: RegionRecord[];
  quizzes: QuizRecord[];
}
export function emptyCatalogue(): AnnotationCatalogue {
  return { structures: [], regions: [], quizzes: [] };
}
/** Only exact reviewed payloads can feed viewer labels or practice. Input remains private. */
export function buildAnnotationCatalogue(input: AnnotationInput, manifest: ImagingManifest): AnnotationCatalogue {
  const graph = indexReview(input.reviewNodes);
  const ids = new Set<string>();
  for (const structure of input.structures) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(structure.id) || !structure.term.trim() || ids.has(structure.id))
      throw new Error('Invalid structure identity');
    ids.add(structure.id);
  }
  for (const structure of input.structures)
    if (structure.parent && !ids.has(structure.parent)) throw new Error('Unknown parent structure');
  const frames = new Map(manifest.views.flatMap((v) => v.frames.map((f) => [f.id, f] as const)));
  const structures = input.structures.filter((s) => {
    const n = graph.get('structure:' + s.id);
    return n?.kind === 'structure' && stableKey(n.payload) === stableKey(s) && isReviewed(n.id, graph);
  });
  const reviewedIds = new Set(structures.map((s) => s.id));
  const regionIds = new Set<string>();
  const regions = input.regions.filter((r) => {
    const frame = frames.get(r.frame);
    if (!frame || regionIds.has(r.id)) throw new Error('Unknown frame or duplicate region');
    regionIds.add(r.id);
    validateRegion(r, frame, ids);
    const node = graph.get(r.reviewNode),
      frameNode = graph.get('frame:' + r.frame);
    const boundFrame = frameNode?.kind === 'frame' && stableKey(frameNode.payload) === stableKey(frame);
    if (
      node?.kind !== 'label' ||
      stableKey(node.payload) !== stableKey(r) ||
      !boundFrame ||
      !node.dependencies.includes('frame:' + r.frame) ||
      !node.dependencies.includes('structure:' + r.structure) ||
      !reviewedIds.has(r.structure)
    )
      return false;
    return isReviewed(node.id, graph) && r.visibility !== 'absent';
  });
  const seen = new Set<string>();
  const quizzes = input.quizzes.filter((q) => {
    if (
      (q.task !== undefined && !['find-structure', 'name-highlighted', 'manual'].includes(q.task)) ||
      !q.id.trim() ||
      seen.has(q.id) ||
      !q.question.trim() ||
      !q.answer.trim() ||
      !q.explanation.trim() ||
      q.distractors.includes(q.answer) ||
      new Set(q.distractors).size !== q.distractors.length
    )
      throw new Error('Invalid or ambiguous quiz record');
    seen.add(q.id);
    const region = regions.find(
      (r) =>
        r.id === q.region &&
        r.frame === q.frame &&
        r.quizEligible &&
        r.confidence === 'high' &&
        r.visibility === 'visible',
    );
    const node = graph.get(q.reviewNode);
    return (
      !!region &&
      node?.kind === 'quiz' &&
      stableKey(node.payload) === stableKey(q) &&
      node.dependencies.includes(region.reviewNode) &&
      isReviewed(node.id, graph)
    );
  });
  return { structures, regions, quizzes };
}
