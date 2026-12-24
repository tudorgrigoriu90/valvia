/**
 * DO NOT EDIT: generated from /schema by `npm run gen:types` (ADR 0003).
 * A unit test fails when this file is out of date.
 */

/**
 * A content block on a leaf topic (TS-02.2.3). The type selects the block shape.
 */
export type Block = {
  /**
   * Block type.
   */
  type:
    | 'grading-table'
    | 'normal-range-table'
    | 'threshold-list'
    | 'criteria-checklist'
    | 'note'
    | 'algorithm-reference'
    | 'parameter-glossary'
    | 'prosthetic-catalogue'
    | 'reference-note'
    | 'reference-table';
} & (
  | GradingTableBlock
  | NormalRangeTableBlock
  | ThresholdListBlock
  | CriteriaChecklistBlock
  | NoteBlock
  | AlgorithmReferenceBlock
  | ParameterGlossaryBlock
  | ProstheticCatalogueBlock
  | ReferenceNoteBlock
  | ReferenceTableBlock
);
/**
 * One published number (or range) for a parameter, with who it applies to and where it comes from (TS-02.2.2). Stored exactly as published.
 */
export type Value = {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  parameter: string;
  /**
   * What the value is used for: grading (GRADE), normal-range (NORM), intervention-threshold (INTV), feasibility (FEAS), diagnostic-criterion (CRIT), prognostic-marker (PROG).
   */
  context:
    | 'grading'
    | 'normal-range'
    | 'intervention-threshold'
    | 'feasibility'
    | 'diagnostic-criterion'
    | 'prognostic-marker';
  /**
   * Non-empty single-line text.
   */
  grade?: string;
  /**
   * Comparison as published. 'range' uses min and max; all others use value.
   */
  operator: '<' | '<=' | '>' | '>=' | '=' | 'range';
  /**
   * The published number (single bound).
   */
  value?: number;
  /**
   * Lower end of a published range.
   */
  min?: number;
  /**
   * Upper end of a published range.
   */
  max?: number;
  /**
   * Range only: the source prints a directional threshold as a range of proposed cut-offs (e.g. '≥ 10–13 mm²', audit 06); the operator is shown before the range. Not a bounded interval.
   */
  rangeOperator?: '<' | '<=' | '>' | '>=';
  /**
   * Range only: the lower bound is exclusive (published as '> min'). Default: inclusive.
   */
  minExclusive?: boolean;
  /**
   * Range only: the upper bound is exclusive (published as '< max'). Default: inclusive.
   */
  maxExclusive?: boolean;
  /**
   * Unit as published, also the unit displayed (decision PO-4).
   */
  unit:
    | '1'
    | '%'
    | 'mm'
    | 'cm'
    | 'mm/m²'
    | 'cm/m²'
    | 'mm²'
    | 'cm²'
    | 'cm²/m²'
    | 'mL'
    | 'mL/m²'
    | 'g'
    | 'g/m²'
    | 'g/m^2.7'
    | 'g/m'
    | 'm/s'
    | 'cm/s'
    | 'm/s²'
    | 'cm/s²'
    | 'mmHg'
    | 'ms'
    | 's'
    | 'bpm'
    | 'mL/s'
    | 'mL/min/kg'
    | 'AU'
    | '°'
    | 'years'
    | 'mm/mmHg'
    | 'WU'
    | 'm/s/year';
  /**
   * Modality the value was defined for (Echo, CT or CMR); CT/CMR values are badged (SME decision 4). Must be one of the parameter's modalities.
   */
  modality: 'Echo' | 'CT' | 'CMR';
  /**
   * TTE (default when absent), TEE or stress; TEE and stress values form their own categories on the site (decision PO-5). Only for modality Echo.
   */
  technique?: 'TTE' | 'TEE' | 'stress';
  population: PopulationQualifiers;
  /**
   * Conditions and footnotes printed with the value, e.g. 'Not valid in atrial fibrillation.'
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  caveats?: string[];
  /**
   * Non-empty single-line text.
   */
  setting?: string;
  /**
   * Non-empty single-line text.
   */
  interpretation?: string;
  citation: Citation;
} & {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  parameter: string;
  /**
   * What the value is used for: grading (GRADE), normal-range (NORM), intervention-threshold (INTV), feasibility (FEAS), diagnostic-criterion (CRIT), prognostic-marker (PROG).
   */
  context:
    | 'grading'
    | 'normal-range'
    | 'intervention-threshold'
    | 'feasibility'
    | 'diagnostic-criterion'
    | 'prognostic-marker';
  /**
   * Non-empty single-line text.
   */
  grade?: string;
  /**
   * Comparison as published. 'range' uses min and max; all others use value.
   */
  operator: '<' | '<=' | '>' | '>=' | '=' | 'range';
  /**
   * The published number (single bound).
   */
  value?: number;
  /**
   * Lower end of a published range.
   */
  min?: number;
  /**
   * Upper end of a published range.
   */
  max?: number;
  /**
   * Range only: the source prints a directional threshold as a range of proposed cut-offs (e.g. '≥ 10–13 mm²', audit 06); the operator is shown before the range. Not a bounded interval.
   */
  rangeOperator?: '<' | '<=' | '>' | '>=';
  /**
   * Range only: the lower bound is exclusive (published as '> min'). Default: inclusive.
   */
  minExclusive?: boolean;
  /**
   * Range only: the upper bound is exclusive (published as '< max'). Default: inclusive.
   */
  maxExclusive?: boolean;
  /**
   * Unit as published, also the unit displayed (decision PO-4).
   */
  unit:
    | '1'
    | '%'
    | 'mm'
    | 'cm'
    | 'mm/m²'
    | 'cm/m²'
    | 'mm²'
    | 'cm²'
    | 'cm²/m²'
    | 'mL'
    | 'mL/m²'
    | 'g'
    | 'g/m²'
    | 'g/m^2.7'
    | 'g/m'
    | 'm/s'
    | 'cm/s'
    | 'm/s²'
    | 'cm/s²'
    | 'mmHg'
    | 'ms'
    | 's'
    | 'bpm'
    | 'mL/s'
    | 'mL/min/kg'
    | 'AU'
    | '°'
    | 'years'
    | 'mm/mmHg'
    | 'WU'
    | 'm/s/year';
  /**
   * Modality the value was defined for (Echo, CT or CMR); CT/CMR values are badged (SME decision 4). Must be one of the parameter's modalities.
   */
  modality: 'Echo' | 'CT' | 'CMR';
  /**
   * TTE (default when absent), TEE or stress; TEE and stress values form their own categories on the site (decision PO-5). Only for modality Echo.
   */
  technique?: 'TTE' | 'TEE' | 'stress';
  population: PopulationQualifiers;
  /**
   * Conditions and footnotes printed with the value, e.g. 'Not valid in atrial fibrillation.'
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  caveats?: string[];
  /**
   * Non-empty single-line text.
   */
  setting?: string;
  /**
   * Non-empty single-line text.
   */
  interpretation?: string;
  citation: Citation;
} & {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  parameter: string;
  /**
   * What the value is used for: grading (GRADE), normal-range (NORM), intervention-threshold (INTV), feasibility (FEAS), diagnostic-criterion (CRIT), prognostic-marker (PROG).
   */
  context:
    | 'grading'
    | 'normal-range'
    | 'intervention-threshold'
    | 'feasibility'
    | 'diagnostic-criterion'
    | 'prognostic-marker';
  /**
   * Non-empty single-line text.
   */
  grade?: string;
  /**
   * Comparison as published. 'range' uses min and max; all others use value.
   */
  operator: '<' | '<=' | '>' | '>=' | '=' | 'range';
  /**
   * The published number (single bound).
   */
  value?: number;
  /**
   * Lower end of a published range.
   */
  min?: number;
  /**
   * Upper end of a published range.
   */
  max?: number;
  /**
   * Range only: the source prints a directional threshold as a range of proposed cut-offs (e.g. '≥ 10–13 mm²', audit 06); the operator is shown before the range. Not a bounded interval.
   */
  rangeOperator?: '<' | '<=' | '>' | '>=';
  /**
   * Range only: the lower bound is exclusive (published as '> min'). Default: inclusive.
   */
  minExclusive?: boolean;
  /**
   * Range only: the upper bound is exclusive (published as '< max'). Default: inclusive.
   */
  maxExclusive?: boolean;
  /**
   * Unit as published, also the unit displayed (decision PO-4).
   */
  unit:
    | '1'
    | '%'
    | 'mm'
    | 'cm'
    | 'mm/m²'
    | 'cm/m²'
    | 'mm²'
    | 'cm²'
    | 'cm²/m²'
    | 'mL'
    | 'mL/m²'
    | 'g'
    | 'g/m²'
    | 'g/m^2.7'
    | 'g/m'
    | 'm/s'
    | 'cm/s'
    | 'm/s²'
    | 'cm/s²'
    | 'mmHg'
    | 'ms'
    | 's'
    | 'bpm'
    | 'mL/s'
    | 'mL/min/kg'
    | 'AU'
    | '°'
    | 'years'
    | 'mm/mmHg'
    | 'WU'
    | 'm/s/year';
  /**
   * Modality the value was defined for (Echo, CT or CMR); CT/CMR values are badged (SME decision 4). Must be one of the parameter's modalities.
   */
  modality: 'Echo' | 'CT' | 'CMR';
  /**
   * TTE (default when absent), TEE or stress; TEE and stress values form their own categories on the site (decision PO-5). Only for modality Echo.
   */
  technique?: 'TTE' | 'TEE' | 'stress';
  population: PopulationQualifiers;
  /**
   * Conditions and footnotes printed with the value, e.g. 'Not valid in atrial fibrillation.'
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  caveats?: string[];
  /**
   * Non-empty single-line text.
   */
  setting?: string;
  /**
   * Non-empty single-line text.
   */
  interpretation?: string;
  citation: Citation;
} & {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  parameter: string;
  /**
   * What the value is used for: grading (GRADE), normal-range (NORM), intervention-threshold (INTV), feasibility (FEAS), diagnostic-criterion (CRIT), prognostic-marker (PROG).
   */
  context:
    | 'grading'
    | 'normal-range'
    | 'intervention-threshold'
    | 'feasibility'
    | 'diagnostic-criterion'
    | 'prognostic-marker';
  /**
   * Non-empty single-line text.
   */
  grade?: string;
  /**
   * Comparison as published. 'range' uses min and max; all others use value.
   */
  operator: '<' | '<=' | '>' | '>=' | '=' | 'range';
  /**
   * The published number (single bound).
   */
  value?: number;
  /**
   * Lower end of a published range.
   */
  min?: number;
  /**
   * Upper end of a published range.
   */
  max?: number;
  /**
   * Range only: the source prints a directional threshold as a range of proposed cut-offs (e.g. '≥ 10–13 mm²', audit 06); the operator is shown before the range. Not a bounded interval.
   */
  rangeOperator?: '<' | '<=' | '>' | '>=';
  /**
   * Range only: the lower bound is exclusive (published as '> min'). Default: inclusive.
   */
  minExclusive?: boolean;
  /**
   * Range only: the upper bound is exclusive (published as '< max'). Default: inclusive.
   */
  maxExclusive?: boolean;
  /**
   * Unit as published, also the unit displayed (decision PO-4).
   */
  unit:
    | '1'
    | '%'
    | 'mm'
    | 'cm'
    | 'mm/m²'
    | 'cm/m²'
    | 'mm²'
    | 'cm²'
    | 'cm²/m²'
    | 'mL'
    | 'mL/m²'
    | 'g'
    | 'g/m²'
    | 'g/m^2.7'
    | 'g/m'
    | 'm/s'
    | 'cm/s'
    | 'm/s²'
    | 'cm/s²'
    | 'mmHg'
    | 'ms'
    | 's'
    | 'bpm'
    | 'mL/s'
    | 'mL/min/kg'
    | 'AU'
    | '°'
    | 'years'
    | 'mm/mmHg'
    | 'WU'
    | 'm/s/year';
  /**
   * Modality the value was defined for (Echo, CT or CMR); CT/CMR values are badged (SME decision 4). Must be one of the parameter's modalities.
   */
  modality: 'Echo' | 'CT' | 'CMR';
  /**
   * TTE (default when absent), TEE or stress; TEE and stress values form their own categories on the site (decision PO-5). Only for modality Echo.
   */
  technique?: 'TTE' | 'TEE' | 'stress';
  population: PopulationQualifiers;
  /**
   * Conditions and footnotes printed with the value, e.g. 'Not valid in atrial fibrillation.'
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  caveats?: string[];
  /**
   * Non-empty single-line text.
   */
  setting?: string;
  /**
   * Non-empty single-line text.
   */
  interpretation?: string;
  citation: Citation;
} & {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  parameter: string;
  /**
   * What the value is used for: grading (GRADE), normal-range (NORM), intervention-threshold (INTV), feasibility (FEAS), diagnostic-criterion (CRIT), prognostic-marker (PROG).
   */
  context:
    | 'grading'
    | 'normal-range'
    | 'intervention-threshold'
    | 'feasibility'
    | 'diagnostic-criterion'
    | 'prognostic-marker';
  /**
   * Non-empty single-line text.
   */
  grade?: string;
  /**
   * Comparison as published. 'range' uses min and max; all others use value.
   */
  operator: '<' | '<=' | '>' | '>=' | '=' | 'range';
  /**
   * The published number (single bound).
   */
  value?: number;
  /**
   * Lower end of a published range.
   */
  min?: number;
  /**
   * Upper end of a published range.
   */
  max?: number;
  /**
   * Range only: the source prints a directional threshold as a range of proposed cut-offs (e.g. '≥ 10–13 mm²', audit 06); the operator is shown before the range. Not a bounded interval.
   */
  rangeOperator?: '<' | '<=' | '>' | '>=';
  /**
   * Range only: the lower bound is exclusive (published as '> min'). Default: inclusive.
   */
  minExclusive?: boolean;
  /**
   * Range only: the upper bound is exclusive (published as '< max'). Default: inclusive.
   */
  maxExclusive?: boolean;
  /**
   * Unit as published, also the unit displayed (decision PO-4).
   */
  unit:
    | '1'
    | '%'
    | 'mm'
    | 'cm'
    | 'mm/m²'
    | 'cm/m²'
    | 'mm²'
    | 'cm²'
    | 'cm²/m²'
    | 'mL'
    | 'mL/m²'
    | 'g'
    | 'g/m²'
    | 'g/m^2.7'
    | 'g/m'
    | 'm/s'
    | 'cm/s'
    | 'm/s²'
    | 'cm/s²'
    | 'mmHg'
    | 'ms'
    | 's'
    | 'bpm'
    | 'mL/s'
    | 'mL/min/kg'
    | 'AU'
    | '°'
    | 'years'
    | 'mm/mmHg'
    | 'WU'
    | 'm/s/year';
  /**
   * Modality the value was defined for (Echo, CT or CMR); CT/CMR values are badged (SME decision 4). Must be one of the parameter's modalities.
   */
  modality: 'Echo' | 'CT' | 'CMR';
  /**
   * TTE (default when absent), TEE or stress; TEE and stress values form their own categories on the site (decision PO-5). Only for modality Echo.
   */
  technique?: 'TTE' | 'TEE' | 'stress';
  population: PopulationQualifiers;
  /**
   * Conditions and footnotes printed with the value, e.g. 'Not valid in atrial fibrillation.'
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  caveats?: string[];
  /**
   * Non-empty single-line text.
   */
  setting?: string;
  /**
   * Non-empty single-line text.
   */
  interpretation?: string;
  citation: Citation;
} & {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  parameter: string;
  /**
   * What the value is used for: grading (GRADE), normal-range (NORM), intervention-threshold (INTV), feasibility (FEAS), diagnostic-criterion (CRIT), prognostic-marker (PROG).
   */
  context:
    | 'grading'
    | 'normal-range'
    | 'intervention-threshold'
    | 'feasibility'
    | 'diagnostic-criterion'
    | 'prognostic-marker';
  /**
   * Non-empty single-line text.
   */
  grade?: string;
  /**
   * Comparison as published. 'range' uses min and max; all others use value.
   */
  operator: '<' | '<=' | '>' | '>=' | '=' | 'range';
  /**
   * The published number (single bound).
   */
  value?: number;
  /**
   * Lower end of a published range.
   */
  min?: number;
  /**
   * Upper end of a published range.
   */
  max?: number;
  /**
   * Range only: the source prints a directional threshold as a range of proposed cut-offs (e.g. '≥ 10–13 mm²', audit 06); the operator is shown before the range. Not a bounded interval.
   */
  rangeOperator?: '<' | '<=' | '>' | '>=';
  /**
   * Range only: the lower bound is exclusive (published as '> min'). Default: inclusive.
   */
  minExclusive?: boolean;
  /**
   * Range only: the upper bound is exclusive (published as '< max'). Default: inclusive.
   */
  maxExclusive?: boolean;
  /**
   * Unit as published, also the unit displayed (decision PO-4).
   */
  unit:
    | '1'
    | '%'
    | 'mm'
    | 'cm'
    | 'mm/m²'
    | 'cm/m²'
    | 'mm²'
    | 'cm²'
    | 'cm²/m²'
    | 'mL'
    | 'mL/m²'
    | 'g'
    | 'g/m²'
    | 'g/m^2.7'
    | 'g/m'
    | 'm/s'
    | 'cm/s'
    | 'm/s²'
    | 'cm/s²'
    | 'mmHg'
    | 'ms'
    | 's'
    | 'bpm'
    | 'mL/s'
    | 'mL/min/kg'
    | 'AU'
    | '°'
    | 'years'
    | 'mm/mmHg'
    | 'WU'
    | 'm/s/year';
  /**
   * Modality the value was defined for (Echo, CT or CMR); CT/CMR values are badged (SME decision 4). Must be one of the parameter's modalities.
   */
  modality: 'Echo' | 'CT' | 'CMR';
  /**
   * TTE (default when absent), TEE or stress; TEE and stress values form their own categories on the site (decision PO-5). Only for modality Echo.
   */
  technique?: 'TTE' | 'TEE' | 'stress';
  population: PopulationQualifiers;
  /**
   * Conditions and footnotes printed with the value, e.g. 'Not valid in atrial fibrillation.'
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  caveats?: string[];
  /**
   * Non-empty single-line text.
   */
  setting?: string;
  /**
   * Non-empty single-line text.
   */
  interpretation?: string;
  citation: Citation;
} & {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  parameter: string;
  /**
   * What the value is used for: grading (GRADE), normal-range (NORM), intervention-threshold (INTV), feasibility (FEAS), diagnostic-criterion (CRIT), prognostic-marker (PROG).
   */
  context:
    | 'grading'
    | 'normal-range'
    | 'intervention-threshold'
    | 'feasibility'
    | 'diagnostic-criterion'
    | 'prognostic-marker';
  /**
   * Non-empty single-line text.
   */
  grade?: string;
  /**
   * Comparison as published. 'range' uses min and max; all others use value.
   */
  operator: '<' | '<=' | '>' | '>=' | '=' | 'range';
  /**
   * The published number (single bound).
   */
  value?: number;
  /**
   * Lower end of a published range.
   */
  min?: number;
  /**
   * Upper end of a published range.
   */
  max?: number;
  /**
   * Range only: the source prints a directional threshold as a range of proposed cut-offs (e.g. '≥ 10–13 mm²', audit 06); the operator is shown before the range. Not a bounded interval.
   */
  rangeOperator?: '<' | '<=' | '>' | '>=';
  /**
   * Range only: the lower bound is exclusive (published as '> min'). Default: inclusive.
   */
  minExclusive?: boolean;
  /**
   * Range only: the upper bound is exclusive (published as '< max'). Default: inclusive.
   */
  maxExclusive?: boolean;
  /**
   * Unit as published, also the unit displayed (decision PO-4).
   */
  unit:
    | '1'
    | '%'
    | 'mm'
    | 'cm'
    | 'mm/m²'
    | 'cm/m²'
    | 'mm²'
    | 'cm²'
    | 'cm²/m²'
    | 'mL'
    | 'mL/m²'
    | 'g'
    | 'g/m²'
    | 'g/m^2.7'
    | 'g/m'
    | 'm/s'
    | 'cm/s'
    | 'm/s²'
    | 'cm/s²'
    | 'mmHg'
    | 'ms'
    | 's'
    | 'bpm'
    | 'mL/s'
    | 'mL/min/kg'
    | 'AU'
    | '°'
    | 'years'
    | 'mm/mmHg'
    | 'WU'
    | 'm/s/year';
  /**
   * Modality the value was defined for (Echo, CT or CMR); CT/CMR values are badged (SME decision 4). Must be one of the parameter's modalities.
   */
  modality: 'Echo' | 'CT' | 'CMR';
  /**
   * TTE (default when absent), TEE or stress; TEE and stress values form their own categories on the site (decision PO-5). Only for modality Echo.
   */
  technique?: 'TTE' | 'TEE' | 'stress';
  population: PopulationQualifiers;
  /**
   * Conditions and footnotes printed with the value, e.g. 'Not valid in atrial fibrillation.'
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  caveats?: string[];
  /**
   * Non-empty single-line text.
   */
  setting?: string;
  /**
   * Non-empty single-line text.
   */
  interpretation?: string;
  citation: Citation;
};
export type FlowchartNode = {
  /**
   * Node kind.
   */
  kind: 'step' | 'decision' | 'outcome';
} & (FlowchartStep | FlowchartDecision | FlowchartOutcome) & {
    /**
     * Node kind.
     */
    kind: 'step' | 'decision' | 'outcome';
  } & (FlowchartStep | FlowchartDecision | FlowchartOutcome) & {
    /**
     * Node kind.
     */
    kind: 'step' | 'decision' | 'outcome';
  } & (FlowchartStep | FlowchartDecision | FlowchartOutcome);

/**
 * A node of the content taxonomy (category, subcategory or leaf). One file per node: content/topics/<id>.yaml (TS-02.1.1).
 */
export interface TopicNode {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  /**
   * Taxonomy number for humans (e.g. 3.2.1.2). May change when the tree is reorganised; never used in URLs.
   */
  ref?: string;
  /**
   * URL segment: lowercase kebab-case. May change; old slugs go to formerSlugs.
   */
  slug: string;
  /**
   * Previous slugs of this node; each gets a static redirect page (TS-02.1.3).
   *
   * Items: URL segment: lowercase kebab-case. May change; old slugs go to formerSlugs.
   */
  formerSlugs?: string[];
  /**
   * Previous complete site-relative paths after a taxonomy move or consolidation. Redirects preserve existing links.
   */
  formerPaths?: string[];
  /**
   * Non-empty single-line text.
   */
  title: string;
  /**
   * Parent node id, or null for a root category.
   */
  parent: string | null;
  /**
   * Sort position among siblings.
   */
  order: number;
  /**
   * Alternative names and abbreviations indexed by search (ADR 0004).
   *
   * Items: Non-empty single-line text.
   */
  synonyms?: string[];
  /**
   * Population a node applies to (SME decision 1).
   */
  population: 'adult' | 'paediatric' | 'both';
  /**
   * Delivery wave (sequencing only; all content is P1).
   */
  wave: 'W1' | 'W2';
  /**
   * Editorial status shown on the content status page (TS-03.0.2).
   */
  status: 'draft' | 'in-review' | 'published';
  /**
   * Date of the last SME review (YYYY-MM-DD); shown on the page (TS-04.5.2).
   */
  lastReviewed?: string;
  /**
   * Cross-links (→ in the taxonomy): ids of nodes whose content is also relevant here.
   *
   * Items: Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  seeAlso?: string[];
  /**
   * SME-approved presentation of source differences. Keep numerical data and citation records unchanged except explicit unit normalization.
   */
  comparisonPresentation?: {
    mode: 'overview' | 'contextual';
    /**
     * Non-empty text that may span lines (notes, caveats).
     */
    explanation: string;
    preferEsc?: boolean;
  };
  /**
   * Content blocks of a leaf node, in display order. Only leaves have blocks; nodes without published blocks are hidden.
   */
  blocks?: Block[];
  /**
   * Editorial scope, independent of clinical review.
   */
  coverage?: 'under-development' | 'partial' | 'complete';
}
/**
 * Severity grading table: one column per grade, in order.
 */
export interface GradingTableBlock {
  /**
   * Explicit age scope for the block, independent of society or imaging technique. Both is only for verified shared content; otherwise the topic's single-age scope or the individual values apply.
   */
  ageApplicability?: 'adult' | 'paediatric' | 'both';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  type: 'grading-table';
  /**
   * Taxonomy content tag.
   */
  tag: 'GRADE';
  /**
   * Non-empty single-line text.
   */
  title?: string;
  /**
   * Grades in display order, from least to most severe (as printed).
   *
   * @minItems 2
   *
   * Items: Non-empty single-line text.
   */
  grades: [string, string, ...string[]];
  /**
   * Values shown in the block.
   *
   * @minItems 1
   */
  values: [Value, ...Value[]];
}
/**
 * Who a value applies to (TS-02.2.5). ageGroup is mandatory so adult and paediatric values are never mixed (hazard log). Bands use inclusive min and exclusive max.
 */
export interface PopulationQualifiers {
  /**
   * Population of this value: exactly one of adult or paediatric.
   */
  ageGroup: 'adult' | 'paediatric';
  /**
   * Sex-specific value; omit when the value applies to both sexes.
   */
  sex?: 'male' | 'female';
  /**
   * Age range the value applies to (min inclusive, max exclusive).
   */
  ageBand?: (
    | {
        min: unknown;
      }
    | {
        max: unknown;
      }
  ) & {
    /**
     * Lower bound (inclusive).
     */
    min?: number;
    /**
     * Upper bound (exclusive).
     */
    max?: number;
    /**
     * Unit of the bounds.
     */
    unit: 'days' | 'months' | 'years';
    /**
     * Non-empty single-line text.
     */
    label?: string;
  };
  /**
   * Body surface area range in m² (DuBois), min inclusive, max exclusive.
   */
  bsaBand?: (
    | {
        min: unknown;
      }
    | {
        max: unknown;
      }
  ) & {
    /**
     * Lower bound in m² (inclusive).
     */
    min?: number;
    /**
     * Upper bound in m² (exclusive).
     */
    max?: number;
    /**
     * Non-empty single-line text.
     */
    label?: string;
  };
  /**
   * Rhythm-specific value (e.g. diastolic function in atrial fibrillation); omit when rhythm-independent.
   */
  rhythm?: 'sinus' | 'atrial-fibrillation';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  zScoreReference?: string;
}
/**
 * Where a value comes from: a registered source plus a locator inside it (TS-02.3.2). Every value has one.
 */
export interface Citation {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  source: string;
  /**
   * Position in the source; at least one field is required.
   */
  locator: {
    /**
     * Table number or label (e.g. '8', 'S3').
     */
    table?: string;
    /**
     * Figure number or label (e.g. '2B').
     */
    figure?: string;
    /**
     * Section number (e.g. '6.2.1').
     */
    section?: string;
    /**
     * Page (e.g. 'e45').
     */
    page?: string;
  };
}
/**
 * Normal reference ranges (sex/age/BSA specific via population qualifiers).
 */
export interface NormalRangeTableBlock {
  /**
   * Explicit age scope for the block, independent of society or imaging technique. Both is only for verified shared content; otherwise the topic's single-age scope or the individual values apply.
   */
  ageApplicability?: 'adult' | 'paediatric' | 'both';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  type: 'normal-range-table';
  /**
   * Taxonomy content tag.
   */
  tag: 'NORM';
  /**
   * Non-empty single-line text.
   */
  title?: string;
  /**
   * Values shown in the block.
   *
   * @minItems 1
   */
  values: [Value, ...Value[]];
}
/**
 * List of thresholds (intervention triggers, prognostic markers, criteria).
 */
export interface ThresholdListBlock {
  /**
   * Explicit age scope for the block, independent of society or imaging technique. Both is only for verified shared content; otherwise the topic's single-age scope or the individual values apply.
   */
  ageApplicability?: 'adult' | 'paediatric' | 'both';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  type: 'threshold-list';
  /**
   * Taxonomy content tag.
   */
  tag: 'INTV' | 'PROG' | 'CRIT';
  /**
   * Non-empty single-line text.
   */
  title?: string;
  /**
   * Values shown in the block.
   *
   * @minItems 1
   */
  values: [Value, ...Value[]];
}
/**
 * Checklist of criteria, e.g. TEER feasibility (favourable / challenging / unsuitable).
 */
export interface CriteriaChecklistBlock {
  /**
   * Explicit age scope for the block, independent of society or imaging technique. Both is only for verified shared content; otherwise the topic's single-age scope or the individual values apply.
   */
  ageApplicability?: 'adult' | 'paediatric' | 'both';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  type: 'criteria-checklist';
  /**
   * Taxonomy content tag.
   */
  tag: 'FEAS' | 'CRIT';
  /**
   * Non-empty single-line text.
   */
  title?: string;
  /**
   * Criteria in display order.
   *
   * @minItems 1
   */
  criteria: [
    {
      /**
       * Non-empty text that may span lines (notes, caveats).
       */
      text: string;
      /**
       * Feasibility category, when the source assigns one.
       */
      category?: 'favourable' | 'challenging' | 'unsuitable';
      /**
       * Numeric thresholds belonging to the criterion.
       */
      values?: Value[];
      citation: Citation;
    },
    ...{
      /**
       * Non-empty text that may span lines (notes, caveats).
       */
      text: string;
      /**
       * Feasibility category, when the source assigns one.
       */
      category?: 'favourable' | 'challenging' | 'unsuitable';
      /**
       * Numeric thresholds belonging to the criterion.
       */
      values?: Value[];
      citation: Citation;
    }[],
  ];
}
/**
 * Free-text note, e.g. measurement method or pitfalls.
 */
export interface NoteBlock {
  /**
   * Explicit age scope for the block, independent of society or imaging technique. Both is only for verified shared content; otherwise the topic's single-age scope or the individual values apply.
   */
  ageApplicability?: 'adult' | 'paediatric' | 'both';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  type: 'note';
  /**
   * Taxonomy content tag.
   */
  tag: 'METH' | 'CRIT';
  /**
   * Non-empty single-line text.
   */
  title?: string;
  /**
   * Non-empty text that may span lines (notes, caveats).
   */
  text: string;
  citation?: Citation;
}
/**
 * Algorithm from the source document: always cited and linked; optionally redrawn as a flowchart in Valvia's own format (decision PO-11). The source figure is never copied.
 */
export interface AlgorithmReferenceBlock {
  /**
   * Explicit age scope for the block, independent of society or imaging technique. Both is only for verified shared content; otherwise the topic's single-age scope or the individual values apply.
   */
  ageApplicability?: 'adult' | 'paediatric' | 'both';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  type: 'algorithm-reference';
  /**
   * Taxonomy content tag.
   */
  tag: 'ALG';
  /**
   * Non-empty single-line text.
   */
  title: string;
  citation: Citation;
  /**
   * Direct https link to the algorithm, when available.
   */
  url?: string;
  flowchart?: Flowchart;
}
/**
 * Decision logic of a source algorithm as a directed acyclic graph: starts at `start`, every node reachable, no cycles (decision PO-11).
 */
export interface Flowchart {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  start: string;
  /**
   * Optional multi-selection opening decision; all positive branches are independent. The exclusive target clears all other choices.
   */
  parallelStart?: {
    /**
     * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
     */
    exclusiveTarget: string;
    /**
     * A root branch always displayed, independent of the mutually exclusive opening choices. May require its negative outcome before a separate reassuring conclusion can be displayed.
     */
    independentCheck?: {
      /**
       * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
       */
      target: string;
      gate: {
        /**
         * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
         */
        outcome: string;
        /**
         * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
         */
        requires: string;
        /**
         * Non-empty text that may span lines (notes, caveats).
         */
        detail: string;
      };
    };
    /**
     * Presentation order for independently reached outcomes, highest urgency first; no combined recommendation is implied.
     *
     * @minItems 1
     *
     * Items: Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
     */
    outcomeOrder: [string, ...string[]];
    /**
     * Non-empty text that may span lines (notes, caveats).
     */
    adaptation: string;
    /**
     * Links to the source sections or recommendation tables relevant to the adaptation.
     *
     * @minItems 1
     */
    referenceLinks?: [
      {
        /**
         * Non-empty single-line text.
         */
        label: string;
        url: string;
      },
      ...{
        /**
         * Non-empty single-line text.
         */
        label: string;
        url: string;
      }[],
    ];
    /**
     * Independent contextual qualifier displayed beside each reached outcome and in the full static reading. The first option is the conservative default; this does not change recommendation classes or order.
     */
    qualifier?: {
      /**
       * Non-empty single-line text.
       */
      title: string;
      /**
       * Non-empty text that may span lines (notes, caveats).
       */
      detail: string;
      /**
       * @minItems 2
       */
      options: [
        {
          /**
           * Non-empty single-line text.
           */
          label: string;
          /**
           * Non-empty text that may span lines (notes, caveats).
           */
          detail: string;
        },
        {
          /**
           * Non-empty single-line text.
           */
          label: string;
          /**
           * Non-empty text that may span lines (notes, caveats).
           */
          detail: string;
        },
        ...{
          /**
           * Non-empty single-line text.
           */
          label: string;
          /**
           * Non-empty text that may span lines (notes, caveats).
           */
          detail: string;
        }[],
      ];
    };
    /**
     * Optional explanations keyed by root branch target.
     */
    branchDetails?: {
      /**
       * Non-empty text that may span lines (notes, caveats).
       */
      [k: string]: string;
    };
  };
  /**
   * @minItems 2
   */
  nodes: [FlowchartNode, FlowchartNode, ...FlowchartNode[]];
  /**
   * Patients or situations the algorithm is meant for, as stated by the source (shown before the first question).
   *
   * @minItems 1
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  appliesTo?: [string, ...string[]];
  /**
   * Patients or situations the source excludes from the algorithm (shown before the first question).
   *
   * @minItems 1
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  exclusions?: [string, ...string[]];
  /**
   * Footnotes shown under the flowchart (abbreviations, caveats).
   *
   * @minItems 1
   *
   * Items: Non-empty text that may span lines (notes, caveats).
   */
  notes?: [string, ...string[]];
}
/**
 * A box that leads to one next box (an assessment or an action).
 */
export interface FlowchartStep {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  kind: 'step';
  /**
   * Non-empty single-line text.
   */
  text: string;
  /**
   * Non-empty text that may span lines (notes, caveats).
   */
  detail?: string;
  /**
   * Bulleted list inside the box (criteria, findings), in source order.
   *
   * @minItems 1
   *
   * Items: Non-empty single-line text.
   */
  items?: [string, ...string[]];
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  next?: string;
  /**
   * Class of recommendation printed for this box or path in the source, if any.
   */
  recommendationClass?: 'I' | 'IIa' | 'IIb' | 'III';
  /**
   * Level of evidence the source gives for this box or path, if any (shown next to the class).
   */
  levelOfEvidence?: 'A' | 'B' | 'C';
}
/**
 * A question with two or more labelled branches.
 */
export interface FlowchartDecision {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  kind: 'decision';
  /**
   * Non-empty single-line text.
   */
  text: string;
  /**
   * Non-empty text that may span lines (notes, caveats).
   */
  detail?: string;
  /**
   * Bulleted list inside the box (criteria, findings), in source order.
   *
   * @minItems 1
   *
   * Items: Non-empty single-line text.
   */
  items?: [string, ...string[]];
  /**
   * @minItems 2
   */
  branches: [
    {
      /**
       * Non-empty single-line text.
       */
      label: string;
      /**
       * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
       */
      to: string;
      /**
       * Offer this branch only when every condition holds on the path so far: the named question was answered with the branch of that label (CH-117). Use it when the source restricts a branch to some patients (e.g. asymptomatic only).
       *
       * @minItems 1
       */
      onlyIf?: [
        {
          /**
           * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
           */
          node: string;
          /**
           * Non-empty single-line text.
           */
          answer: string;
        },
        ...{
          /**
           * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
           */
          node: string;
          /**
           * Non-empty single-line text.
           */
          answer: string;
        }[],
      ];
      /**
       * Class of recommendation printed for this box or path in the source, if any.
       */
      recommendationClass?: 'I' | 'IIa' | 'IIb' | 'III';
      /**
       * Level of evidence the source gives for this box or path, if any (shown next to the class).
       */
      levelOfEvidence?: 'A' | 'B' | 'C';
    },
    {
      /**
       * Non-empty single-line text.
       */
      label: string;
      /**
       * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
       */
      to: string;
      /**
       * Offer this branch only when every condition holds on the path so far: the named question was answered with the branch of that label (CH-117). Use it when the source restricts a branch to some patients (e.g. asymptomatic only).
       *
       * @minItems 1
       */
      onlyIf?: [
        {
          /**
           * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
           */
          node: string;
          /**
           * Non-empty single-line text.
           */
          answer: string;
        },
        ...{
          /**
           * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
           */
          node: string;
          /**
           * Non-empty single-line text.
           */
          answer: string;
        }[],
      ];
      /**
       * Class of recommendation printed for this box or path in the source, if any.
       */
      recommendationClass?: 'I' | 'IIa' | 'IIb' | 'III';
      /**
       * Level of evidence the source gives for this box or path, if any (shown next to the class).
       */
      levelOfEvidence?: 'A' | 'B' | 'C';
    },
    ...{
      /**
       * Non-empty single-line text.
       */
      label: string;
      /**
       * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
       */
      to: string;
      /**
       * Offer this branch only when every condition holds on the path so far: the named question was answered with the branch of that label (CH-117). Use it when the source restricts a branch to some patients (e.g. asymptomatic only).
       *
       * @minItems 1
       */
      onlyIf?: [
        {
          /**
           * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
           */
          node: string;
          /**
           * Non-empty single-line text.
           */
          answer: string;
        },
        ...{
          /**
           * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
           */
          node: string;
          /**
           * Non-empty single-line text.
           */
          answer: string;
        }[],
      ];
      /**
       * Class of recommendation printed for this box or path in the source, if any.
       */
      recommendationClass?: 'I' | 'IIa' | 'IIb' | 'III';
      /**
       * Level of evidence the source gives for this box or path, if any (shown next to the class).
       */
      levelOfEvidence?: 'A' | 'B' | 'C';
    }[],
  ];
  /**
   * Class of recommendation printed for this box or path in the source, if any.
   */
  recommendationClass?: 'I' | 'IIa' | 'IIb' | 'III';
  /**
   * Level of evidence the source gives for this box or path, if any (shown next to the class).
   */
  levelOfEvidence?: 'A' | 'B' | 'C';
}
/**
 * An end of the algorithm (recommendation, diagnosis or grade).
 */
export interface FlowchartOutcome {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  kind: 'outcome';
  /**
   * Safe stop (CH-117): Valvia draws no conclusion on this path (the source leaves it open, or the clinical reading is unresolved). The text says why and what to consult.
   */
  stop?: true;
  /**
   * Non-empty single-line text.
   */
  text: string;
  /**
   * Non-empty text that may span lines (notes, caveats).
   */
  detail?: string;
  /**
   * Bulleted list inside the box (criteria, findings), in source order.
   *
   * @minItems 1
   *
   * Items: Non-empty single-line text.
   */
  items?: [string, ...string[]];
  /**
   * Class of recommendation printed for this box or path in the source, if any.
   */
  recommendationClass?: 'I' | 'IIa' | 'IIb' | 'III';
  /**
   * Level of evidence the source gives for this box or path, if any (shown next to the class).
   */
  levelOfEvidence?: 'A' | 'B' | 'C';
}
/**
 * Generated list of every registered parameter (abbreviation, name, synonyms, unit, modalities) for the glossary leaf (CH-61). Holds no values: the list comes from content/parameters, so it cannot drift.
 */
export interface ParameterGlossaryBlock {
  /**
   * Explicit age scope for the block, independent of society or imaging technique. Both is only for verified shared content; otherwise the topic's single-age scope or the individual values apply.
   */
  ageApplicability?: 'adult' | 'paediatric' | 'both';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  type: 'parameter-glossary';
  /**
   * Taxonomy content tag.
   */
  tag: 'METH';
  /**
   * Non-empty single-line text.
   */
  title?: string;
}
/**
 * Prosthetic valve catalogue (CH-80, PO-9): lists every valve in content/prosthetics by position, group, manufacturer and model; holds no values itself.
 */
export interface ProstheticCatalogueBlock {
  /**
   * Explicit age scope for the block, independent of society or imaging technique. Both is only for verified shared content; otherwise the topic's single-age scope or the individual values apply.
   */
  ageApplicability?: 'adult' | 'paediatric' | 'both';
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  type: 'prosthetic-catalogue';
  /**
   * Taxonomy content tag.
   */
  tag: 'NORM';
  /**
   * Non-empty single-line text.
   */
  title?: string;
}
export interface ReferenceNoteBlock {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  tag: 'METH' | 'CRIT';
  /**
   * Non-empty single-line text.
   */
  title: string;
  ageApplicability: 'adult' | 'paediatric' | 'both';
  /**
   * Non-empty text that may span lines (notes, caveats).
   */
  context: string;
  /**
   * @minItems 1
   */
  citations: [Citation, ...Citation[]];
  type: 'reference-note';
  /**
   * Non-empty text that may span lines (notes, caveats).
   */
  text: string;
}
export interface ReferenceTableBlock {
  /**
   * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
   */
  id: string;
  tag: 'METH' | 'CRIT';
  /**
   * Non-empty single-line text.
   */
  title: string;
  ageApplicability: 'adult' | 'paediatric' | 'both';
  /**
   * Non-empty text that may span lines (notes, caveats).
   */
  context: string;
  /**
   * @minItems 1
   */
  citations: [Citation, ...Citation[]];
  type: 'reference-table';
  /**
   * @minItems 2
   *
   * Items: Non-empty single-line text.
   */
  columns: [string, string, ...string[]];
  /**
   * @minItems 1
   */
  rows: [
    {
      /**
       * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
       */
      id: string;
      /**
       * @minItems 2
       *
       * Items: Non-empty single-line text.
       */
      cells: [string, string, ...string[]];
      /**
       * @minItems 1
       */
      citations: [Citation, ...Citation[]];
      ageGroup: 'adult' | 'paediatric';
      evidenceType: 'reported' | 'derived';
      /**
       * Non-empty text that may span lines (notes, caveats).
       */
      scope: string;
    },
    ...{
      /**
       * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
       */
      id: string;
      /**
       * @minItems 2
       *
       * Items: Non-empty single-line text.
       */
      cells: [string, string, ...string[]];
      /**
       * @minItems 1
       */
      citations: [Citation, ...Citation[]];
      ageGroup: 'adult' | 'paediatric';
      evidenceType: 'reported' | 'derived';
      /**
       * Non-empty text that may span lines (notes, caveats).
       */
      scope: string;
    }[],
  ];
  model?: {
    /**
     * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
     */
    id: string;
    /**
     * Non-empty single-line text.
     */
    edition: string;
    /**
     * Non-empty text that may span lines (notes, caveats).
     */
    bsaMethod: string;
    /**
     * Non-empty text that may span lines (notes, caveats).
     */
    transform: string;
    /**
     * Non-empty text that may span lines (notes, caveats).
     */
    dispersion: string;
    /**
     * Non-empty text that may span lines (notes, caveats).
     */
    precision: string;
    calculationEnabled: false;
    /**
     * Stable identifier: lowercase kebab-case, never changed or reused (ADR 0003).
     */
    zScoreReference?: string;
  };
}
