/**
 * Plausibility checks on the values of one topic (TS-02.2.4): unit fits the parameter quantity, modality fits
 * the parameter, no negative sizes, ranges ordered, grades belong to the table, thresholds monotonic across grades.
 * These catch transcription errors before review (hazard log: wrong value, wrong unit).
 */
import type { Parameter } from '../../schema/generated/parameter';
import type { TopicNode } from '../../schema/generated/topic';
import type { PathSegment } from '../content/yaml';
import { allowedUnits, convert, isUnitAllowed, type Quantity } from '../units/units';
import { checkValueModality } from './modality';

export type Block = NonNullable<TopicNode['blocks']>[number];
type GradingTable = Extract<Block, { type: 'grading-table' }>;
export type Value = GradingTable['values'][number];

export interface ValueFinding {
  path: PathSegment[];
  severity: 'error' | 'warning';
  rule:
    | 'value-unit'
    | 'value-modality'
    | 'value-range'
    | 'value-direction'
    | 'value-columns'
    | 'value-sign'
    | 'grade-unknown'
    | 'grade-monotonic'
    | 'grade-overlap';
  message: string;
}

export const CAN_BE_NEGATIVE: ReadonlySet<Quantity> = new Set([
  'percent',
  'ratio',
  'dimensionless',
  'angle',
  'acceleration',
]);

export interface LocatedValue {
  value: Value;
  path: PathSegment[];
}

/** All values of a block with their paths inside the topic file. */
export function valuesOf(block: Block, blockIndex: number): LocatedValue[] {
  const base: PathSegment[] = ['blocks', blockIndex];
  switch (block.type) {
    case 'grading-table':
    case 'normal-range-table':
    case 'threshold-list':
      return block.values.map((value, index) => ({ value, path: [...base, 'values', index] }));
    case 'criteria-checklist':
      return block.criteria.flatMap((criterion, criterionIndex) =>
        (criterion.values ?? []).map((value, index) => ({
          value,
          path: [...base, 'criteria', criterionIndex, 'values', index],
        })),
      );
    default:
      return [];
  }
}

/** A 'Printed as …' caveat with an operator before a range, e.g. 'Printed as ΔEROA ≥ 10–13 mm²' (audit 06). */
const PRINTED_WITH_DIRECTION = /Printed as\b[^.]*?[≥>≤<]\s*-?\d+(?:\.\d+)?[^\s\d–-]{0,4}\s*[–-]\s*-?\d/;

function checkValue({ value, path }: LocatedValue, parameter: Parameter): ValueFinding[] {
  const findings: ValueFinding[] = [];
  const add = (field: string, rule: ValueFinding['rule'], message: string): void => {
    findings.push({ path: [...path, field], severity: 'error', rule, message });
  };
  if (!isUnitAllowed(parameter.quantity, value.unit)) {
    add(
      'unit',
      'value-unit',
      `unit '${value.unit}' is not valid for parameter '${parameter.id}' (${parameter.quantity}: ${allowedUnits(parameter.quantity).join(', ')})`,
    );
  }
  const modalityProblem = checkValueModality(value.modality, parameter);
  if (modalityProblem !== undefined) add('modality', 'value-modality', modalityProblem);
  if (!CAN_BE_NEGATIVE.has(parameter.quantity)) {
    for (const field of ['value', 'min', 'max'] as const) {
      const number = value[field];
      if (number !== undefined && number < 0) {
        add(field, 'value-sign', `${field} (${String(number)}) must not be negative for ${parameter.quantity}`);
      }
    }
  }
  if (value.min !== undefined && value.max !== undefined && value.max <= value.min) {
    add('max', 'value-range', `max (${String(value.max)}) must be greater than min (${String(value.min)})`);
  }
  if (value.operator === 'range' && value.rangeOperator === undefined) {
    const printed = value.caveats?.find((caveat) => PRINTED_WITH_DIRECTION.test(caveat));
    if (printed !== undefined) {
      add(
        'rangeOperator',
        'value-direction',
        `the range is printed with a direction ('${printed}'): set rangeOperator`,
      );
    }
  }
  return findings;
}

/** Setting and interpretation are rendered only by threshold lists; elsewhere they would vanish silently (audit 19). */
function checkColumns({ value, path }: LocatedValue): ValueFinding[] {
  return (['setting', 'interpretation'] as const)
    .filter((field) => value[field] !== undefined)
    .map((field) => ({
      path: [...path, field],
      severity: 'error',
      rule: 'value-columns',
      message: `${field} is shown only in threshold lists: move it to a caveat or the value to a threshold list`,
    }));
}

/** JSON with sorted keys, so qualifiers written in a different order still group together. */
export function stableKey(input: unknown): string {
  if (input === null || typeof input !== 'object') return JSON.stringify(input);
  if (Array.isArray(input)) return `[${input.map(stableKey).join(',')}]`;
  const entries = Object.entries(input as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableKey(v)}`).join(',')}}`;
}

/** The number that positions a value on the grade axis, in the parameter's unit. */
function representative(value: Value, parameter: Parameter): string | undefined {
  const number = value.operator === 'range' ? value.min : value.value;
  if (number === undefined || !isUnitAllowed(parameter.quantity, value.unit)) return undefined;
  try {
    return convert(String(number), value.unit, parameter.unit);
  } catch {
    return undefined;
  }
}

/** Numeric intervals as explicitly encoded; directional ranges are not classification bands. */
function gradingInterval(
  value: Value,
  parameter: Parameter,
): { low: number; high: number; lowClosed: boolean; highClosed: boolean } | undefined {
  const converted = (number: number): number => Number(convert(String(number), value.unit, parameter.unit));
  if (value.operator === 'range') {
    if (value.rangeOperator !== undefined || value.min === undefined || value.max === undefined) return undefined;
    return {
      low: converted(value.min),
      high: converted(value.max),
      lowClosed: value.minExclusive !== true,
      highClosed: value.maxExclusive !== true,
    };
  }
  if (value.value === undefined) return undefined;
  const border = converted(value.value);
  switch (value.operator) {
    case '<':
    case '<=':
      return { low: -Infinity, high: border, lowClosed: false, highClosed: value.operator === '<=' };
    case '>':
    case '>=':
      return { low: border, high: Infinity, lowClosed: value.operator === '>=', highClosed: false };
    case '=':
      return { low: border, high: border, lowClosed: true, highClosed: true };
  }
}

function checkGradingTable(
  block: GradingTable,
  blockIndex: number,
  parameters: ReadonlyMap<string, Parameter>,
): ValueFinding[] {
  const findings: ValueFinding[] = [];
  interface Entry {
    grade: number;
    label: string;
    number: string;
    path: PathSegment[];
    value: Value;
  }
  const groups = new Map<string, { parameter: Parameter; entries: Entry[] }>();

  for (const located of valuesOf(block, blockIndex)) {
    const { value, path } = located;
    const gradeIndex = value.grade === undefined ? -1 : block.grades.indexOf(value.grade);
    if (value.grade !== undefined && gradeIndex === -1) {
      findings.push({
        path: [...path, 'grade'],
        severity: 'error',
        rule: 'grade-unknown',
        message: `grade '${value.grade}' is not one of the table grades: ${block.grades.join(', ')}`,
      });
      continue;
    }
    const parameter = parameters.get(value.parameter);
    if (parameter === undefined || value.grade === undefined) continue;
    const number = representative(value, parameter);
    if (number === undefined) continue;
    const key = stableKey([value.parameter, value.population, value.modality, value.citation.source]);
    const group = groups.get(key) ?? { parameter, entries: [] };
    group.entries.push({ grade: gradeIndex, label: value.grade, number, path, value });
    groups.set(key, group);
  }

  for (const { parameter, entries } of groups.values()) {
    if (new Set(entries.map((entry) => entry.grade)).size !== entries.length) continue;
    const sorted = [...entries].sort((a, b) => a.grade - b.grade);
    let increasing = true;
    let decreasing = true;
    for (let index = 1; index < sorted.length; index += 1) {
      const previous = Number(sorted[index - 1]?.number);
      const current = sorted[index];
      if (current === undefined) continue;
      if (Number(current.number) < previous) increasing = false;
      if (Number(current.number) > previous) decreasing = false;
      if (!increasing && !decreasing) {
        findings.push({
          path: current.path,
          severity: 'error',
          rule: 'grade-monotonic',
          message: `${parameter.id} thresholds are not monotonic across grades: ${sorted
            .map((entry) => `${entry.label} ${entry.number}`)
            .join(', ')} (${parameter.unit})`,
        });
        break;
      }
    }
    if (!increasing && !decreasing) continue;
    for (let index = 1; index < sorted.length; index += 1) {
      const previous = sorted[index - 1];
      const current = sorted[index];
      if (previous === undefined || current?.grade !== previous.grade + 1) continue;
      if (stableKey(previous.value.citation.locator) !== stableKey(current.value.citation.locator)) continue;
      // Same-direction threshold pairs are ordered cut-offs, not two explicit classification bands.
      if (
        (previous.value.operator.startsWith('>') && current.value.operator.startsWith('>')) ||
        (previous.value.operator.startsWith('<') && current.value.operator.startsWith('<'))
      )
        continue;
      const a = gradingInterval(previous.value, parameter);
      const b = gradingInterval(current.value, parameter);
      if (a === undefined || b === undefined) continue;
      const low = Math.max(a.low, b.low);
      const high = Math.min(a.high, b.high);
      const includes = (band: typeof a, n: number): boolean =>
        (n > band.low || (n === band.low && band.lowClosed)) && (n < band.high || (n === band.high && band.highClosed));
      if (low < high || (low === high && includes(a, low) && includes(b, low))) {
        findings.push({
          path: current.path,
          severity: 'warning',
          rule: 'grade-overlap',
          message: `${parameter.id}: adjacent grades '${previous.label}' and '${current.label}' overlap at published limits (${parameter.unit}); preserve the source, disclose ambiguity and obtain clinical review`,
        });
      }
    }
  }
  return findings;
}

export function checkTopicValues(topic: TopicNode, parameters: ReadonlyMap<string, Parameter>): ValueFinding[] {
  const findings: ValueFinding[] = [];
  (topic.blocks ?? []).forEach((block, blockIndex) => {
    for (const located of valuesOf(block, blockIndex)) {
      const parameter = parameters.get(located.value.parameter);
      if (parameter !== undefined) findings.push(...checkValue(located, parameter));
      if (block.type !== 'threshold-list') findings.push(...checkColumns(located));
    }
    if (block.type === 'grading-table') findings.push(...checkGradingTable(block, blockIndex, parameters));
  });
  return findings;
}
