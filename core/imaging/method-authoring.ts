/** Version 2 private authoring contract. No automatic associations, publication or clinical calculation. */
import { Ajv2020 } from 'ajv/dist/2020.js';
import schema from '../../schema/imaging-method-v2.schema.json' with { type: 'json' };
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
import type { ImagingManifest } from './views';
import type { ReferenceOccurrence } from '../measurements/reference-join';

export const REGRESSION_METHOD_IDS = [
  'lvedd-2d-plax-adult',
  'aortic-dimensions-adult',
  'lavi-biplane-adult',
  'rv-fac-adult',
  'tapse-mmode-adult',
  'mitral-e-a-adult',
  'mitral-annular-e-prime-adult',
  'pulmonary-venous-flow-adult',
  'lvot-vti-adult',
  'av-vmax-adult',
  'tr-vmax-adult',
  'pisa-radius-adult',
] as const;
const validate = new Ajv2020({ allErrors: true, strict: true }).compile<ImagingMethodV2>(schema);
export interface MethodContext {
  manifest: ImagingManifest;
  parameters: ReadonlySet<string>;
  editions: ReadonlyMap<string, string>;
  occurrences: readonly ReferenceOccurrence[];
}
export function parseMethodDraft(value: unknown, context: MethodContext): ImagingMethodV2 {
  if (!validate(value)) throw new Error('Invalid method draft: ' + JSON.stringify(validate.errors));
  const viewIds = new Set(context.manifest.views.map((v) => v.id));
  const frameIds = new Set(context.manifest.views.flatMap((v) => v.frames.map((f) => f.id)));
  for (const id of value.parameterIds) if (!context.parameters.has(id)) throw new Error('Unknown parameter ' + id);
  for (const id of value.candidateViews) if (!viewIds.has(id)) throw new Error('Unknown candidate view ' + id);
  const roles = new Set<string>();
  for (const group of value.requiredFrames) {
    if (roles.has(group.role)) throw new Error('Duplicate frame role ' + group.role);
    roles.add(group.role);
    for (const f of group.alternatives) {
      if (!frameIds.has(f) || !value.candidateViews.includes(f.slice(0, 2)))
        throw new Error('Unavailable required frame ' + f);
    }
  }
  const evidenceKeys = new Set<string>();
  for (const fact of value.facts) {
    const key = fact.field + '\0' + fact.condition;
    if (evidenceKeys.has(key)) throw new Error('Duplicate field and condition ' + fact.field);
    evidenceKeys.add(key);
    for (const e of fact.evidence) {
      if (e.state === 'candidate' && context.editions.get(e.source) !== e.edition)
        throw new Error('Unknown or mismatched candidate source edition ' + e.source);
    }
  }
  const edgeKeys = new Set<string>();
  for (const candidate of value.candidates) {
    const row = context.occurrences.find((r) => r.key === candidate.occurrence);
    if (
      edgeKeys.has(candidate.occurrence) ||
      !row ||
      !row.labelled ||
      !row.reviewed ||
      !value.parameterIds.includes(candidate.parameter) ||
      row.parameter !== candidate.parameter ||
      value.population !== candidate.population ||
      row.ages.length !== 1 ||
      row.ages[0] !== candidate.population ||
      row.modalities.length !== 1 ||
      row.modalities[0] !== value.modality ||
      // This is a draft TTE edge; unspecified legacy technique is not promoted by this check.
      row.techniques.some((t) => t !== 'TTE') ||
      candidate.technique !== value.technique ||
      row.sources.length !== 1 ||
      row.sources[0] !== candidate.source ||
      context.editions.get(candidate.source) !== candidate.edition ||
      row.anchor !== candidate.returnAnchor
    )
      throw new Error('Incompatible candidate occurrence ' + candidate.occurrence);
    edgeKeys.add(candidate.occurrence);
  }
  return value;
}
/** Caller must still require independently reviewed exact geometry and publication decisions. */
export function groupsSatisfied(method: ImagingMethodV2, frames: readonly string[]): boolean {
  return (
    method.requiredFrames.length > 0 &&
    method.requiredFrames.every((g) => g.alternatives.some((f) => frames.includes(f)))
  );
}
export function indexDraftMethods(methods: readonly ImagingMethodV2[]): Map<string, ImagingMethodV2> {
  const map = new Map<string, ImagingMethodV2>();
  for (const method of methods) {
    if (map.has(method.id)) throw new Error('Duplicate method ' + method.id);
    map.set(method.id, method);
  }
  return map;
}
