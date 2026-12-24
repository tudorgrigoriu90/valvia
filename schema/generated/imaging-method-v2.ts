/**
 * DO NOT EDIT: generated from /schema by `npm run gen:types` (ADR 0003).
 * A unit test fails when this file is out of date.
 */

export type Frame = string;

/**
 * Private imaging method authoring contract. Candidate records never imply clinical or publication approval.
 */
export interface ImagingMethodV2 {
  schemaVersion: 2;
  id: string;
  title: string;
  /**
   * @minItems 0
   */
  parameterIds: string[];
  /**
   * @minItems 0
   */
  unmappedVariables: string[];
  population: 'adult' | 'paediatric' | 'neonate' | 'preterm' | 'unresolved';
  /**
   * @minItems 0
   */
  exclusions: string[];
  modality: 'Echo';
  route: 'TTE';
  technique:
    '2D' | 'M-mode' | 'PW' | 'TDI' | 'CW' | 'colour' | '3D' | 'strain' | 'derived' | 'qualitative' | 'unresolved';
  /**
   * @minItems 0
   */
  requiredFrames: FrameRole[];
  /**
   * @minItems 0
   */
  candidateViews: string[];
  analysisRequired: boolean;
  nativeUnit?: string;
  phase?: string;
  convention?: string;
  /**
   * @minItems 0
   */
  facts: Fact[];
  /**
   * @minItems 0
   */
  candidates: EdgeCandidate[];
  /**
   * @minItems 1
   */
  holds: [Hold, ...Hold[]];
  lifecycle: 'draft' | 'held';
  origin: 'handoff' | 'legacy-pilot' | 'authoring';
}
export interface FrameRole {
  role: string;
  /**
   * @minItems 1
   */
  alternatives: [Frame, ...Frame[]];
}
export interface Fact {
  field: string;
  text: string;
  unit?: string;
  condition: string;
  /**
   * @minItems 1
   */
  evidence: [Evidence, ...Evidence[]];
}
export interface Evidence {
  source: string;
  edition: string;
  locator: string;
  role:
    | 'guideline-prescription'
    | 'starting-point'
    | 'machine-dependent'
    | 'sme-tip'
    | 'derived'
    | 'observation'
    | 'review';
  state: 'candidate' | 'held';
  rights: 'not-checked' | 'permitted-for-review' | 'held';
}
export interface EdgeCandidate {
  occurrence: string;
  source: string;
  edition: string;
  parameter: string;
  population: 'adult' | 'paediatric' | 'neonate' | 'preterm';
  technique: string;
  returnAnchor: string;
}
export interface Hold {
  field: string;
  reason: string;
  owner: 'echo-sme' | 'source-reviewer' | 'cmr-reviewer' | 'achd-reviewer' | 'engineering';
  nextAction: string;
}
