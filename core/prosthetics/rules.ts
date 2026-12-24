/**
 * Cross-file and plausibility rules for the prosthetic valve catalogue (TS-02.2.8): parameters and sources exist,
 * units fit the parameter quantity, modality fits the parameter, no negative sizes or pressures, interquartile
 * ranges ordered, each labelled size listed once, a mean gradient above the peak gradient flagged (audit 10).
 */
import type { Parameter } from '../../schema/generated/parameter';
import type { ProstheticValve } from '../../schema/generated/prosthetic';
import type { SourceDocument } from '../../schema/generated/source';
import type { PathSegment } from '../content/yaml';
import { isProstheticEvidence, isReferenceEvidence } from '../sources/registry-rules';
import { allowedUnits, isUnitAllowed } from '../units/units';
import { checkValueModality } from '../values/modality';
import { CAN_BE_NEGATIVE } from '../values/topic-rules';

export interface ProstheticFinding {
  path: PathSegment[];
  rule:
    | 'value-reference'
    | 'citation-reference'
    | 'value-unit'
    | 'value-modality'
    | 'value-sign'
    | 'value-range'
    | 'gradient-order'
    | 'duplicate-size';
  message: string;
}

export interface InvalidReferences {
  parameters: ReadonlySet<string>;
  sources: ReadonlySet<string>;
}

const NONE: InvalidReferences = { parameters: new Set(), sources: new Set() };
const NUMBERS = ['mean', 'median', 'q1', 'q3', 'value'] as const;

export function checkProsthetic(
  valve: ProstheticValve,
  parameters: ReadonlyMap<string, Parameter>,
  sources: ReadonlyMap<string, SourceDocument>,
  invalid: InvalidReferences = NONE,
): ProstheticFinding[] {
  const findings: ProstheticFinding[] = [];
  const seen = new Set<string>();
  valve.sizes.forEach((size, sizeIndex) => {
    if (seen.has(size.size)) {
      findings.push({
        path: ['sizes', sizeIndex, 'size'],
        rule: 'duplicate-size',
        message: `size '${size.size}' is listed more than once`,
      });
    }
    seen.add(size.size);
    size.values.forEach((value, valueIndex) => {
      const base: PathSegment[] = ['sizes', sizeIndex, 'values', valueIndex];
      const add = (field: PathSegment[], rule: ProstheticFinding['rule'], message: string): void => {
        findings.push({ path: [...base, ...field], rule, message });
      };
      const source = value.citation.source;
      if (!sources.has(source) && !invalid.sources.has(source)) {
        add(['citation', 'source'], 'citation-reference', `unknown source '${source}'`);
      }
      const registered = sources.get(source);
      if (registered !== undefined && isReferenceEvidence(registered))
        add(
          ['citation', 'source'],
          'citation-reference',
          'Draft reference evidence is not a prosthetic catalogue source',
        );
      if (registered !== undefined && isProstheticEvidence(registered)) {
        if (value.studyObservation === undefined || value.setting === undefined || value.statistic === 'threshold') {
          add(
            ['citation', 'source'],
            'citation-reference',
            'supplemental prosthetic evidence requires a labelled study observation and cohort setting, never a threshold',
          );
        }
      } else if (value.studyObservation !== undefined || value.statistic === 'model-estimate') {
        add(
          ['citation', 'source'],
          'citation-reference',
          'study observation requires a registered supplemental prosthetic evidence source',
        );
      }
      const observation = value.studyObservation;
      if (
        observation?.measurementN !== undefined &&
        observation.groupN !== undefined &&
        observation.measurementN > observation.groupN
      ) {
        add(['studyObservation', 'measurementN'], 'value-range', 'measurement count cannot exceed group count');
      }
      const parameter = parameters.get(value.parameter);
      if (parameter === undefined) {
        if (!invalid.parameters.has(value.parameter)) {
          add(['parameter'], 'value-reference', `unknown parameter '${value.parameter}'`);
        }
        return;
      }
      if (!isUnitAllowed(parameter.quantity, value.unit)) {
        add(
          ['unit'],
          'value-unit',
          `unit '${value.unit}' is not valid for parameter '${parameter.id}' (${parameter.quantity}: ${allowedUnits(parameter.quantity).join(', ')})`,
        );
      }
      const modality = checkValueModality(value.modality, parameter);
      if (modality !== undefined) add(['modality'], 'value-modality', modality);
      if (!CAN_BE_NEGATIVE.has(parameter.quantity)) {
        for (const field of NUMBERS) {
          const number = value[field];
          if (number !== undefined && number < 0) {
            add([field], 'value-sign', `${field} (${String(number)}) must not be negative for ${parameter.quantity}`);
          }
        }
      }
      const { median, q1, q3 } = value;
      if (median !== undefined && q1 !== undefined && q1 > median) {
        add(['q1'], 'value-range', `q1 (${String(q1)}) must not exceed median (${String(median)})`);
      }
      if (median !== undefined && q3 !== undefined && q3 < median) {
        add(['q3'], 'value-range', `q3 (${String(q3)}) must not be below median (${String(median)})`);
      }
    });
    findings.push(...checkGradientOrder(size.values, sizeIndex));
  });
  return findings;
}

type CatalogueValue = ProstheticValve['sizes'][number]['values'][number];

const central = (value: CatalogueValue): number | undefined => value.mean ?? value.median ?? value.value;

/**
 * Within one size, a mean gradient cannot exceed the peak gradient of the same trace. When the printed central values
 * of the same statistic are inverted (e.g. Hancock I mitral 31 mm: PG 4, MG 4.86 mmHg), the row must carry a caveat
 * saying it is under verification; the published numbers are never swapped.
 */
function checkGradientOrder(values: readonly CatalogueValue[], sizeIndex: number): ProstheticFinding[] {
  const findings: ProstheticFinding[] = [];
  values.forEach((mean, index) => {
    if (!mean.parameter.endsWith('-mean-gradient')) return;
    const peak = values.find(
      (other) =>
        other.parameter === mean.parameter.replace(/-mean-gradient$/, '-peak-gradient') &&
        other.statistic === mean.statistic &&
        other.setting === mean.setting &&
        other.citation.source === mean.citation.source,
    );
    const mg = central(mean);
    const pg = peak === undefined ? undefined : central(peak);
    if (mg === undefined || pg === undefined || mg <= pg) return;
    if ([...(mean.caveats ?? []), ...(peak?.caveats ?? [])].some((caveat) => /under verification/i.test(caveat)))
      return;
    findings.push({
      path: ['sizes', sizeIndex, 'values', index, 'caveats'],
      rule: 'gradient-order',
      message: `mean gradient (${String(mg)}) above the peak gradient (${String(pg)}) as printed: add a caveat saying the row is under verification`,
    });
  });
  return findings;
}
