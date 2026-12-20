import { describe, expect, it } from 'vitest';
import type { Parameter } from '../../schema/generated/parameter';
import type { LoadedValue } from '../content/types';
import { comparableNumbers, displayNumbers, formatValue, OPERATOR_SYMBOLS } from './format';

const area: Parameter = { id: 'eroa', name: 'EROA', quantity: 'area', unit: 'cm²', modalities: ['Echo'] };
const ratio: Parameter = { id: 'ee', name: 'E/e′', quantity: 'ratio', unit: '1', modalities: ['Echo'] };

const value = (fields: Record<string, unknown>): LoadedValue => fields as unknown as LoadedValue;

describe('formatValue', () => {
  it('formats a single bound in the published unit with the operator symbol (PO-4)', () => {
    expect(formatValue(value({ operator: '>=', unit: 'mm²', published: { value: '40' } }), area)).toBe('≥ 40 mm²');
  });

  it('formats a range with an en dash', () => {
    expect(formatValue(value({ operator: 'range', unit: 'cm²', published: { min: '0.20', max: '0.39' } }), area)).toBe(
      '0.20–0.39 cm²',
    );
  });

  it('spells out exclusive bounds as published', () => {
    expect(
      formatValue(
        value({ operator: 'range', unit: 'cm²', minExclusive: true, published: { min: '0.30', max: '0.39' } }),
        area,
      ),
    ).toBe('> 0.30 to ≤ 0.39 cm²');
    expect(
      formatValue(
        value({ operator: 'range', unit: 'cm²', maxExclusive: true, published: { min: '0.30', max: '0.39' } }),
        area,
      ),
    ).toBe('≥ 0.30 to < 0.39 cm²');
  });

  it('keeps the direction of a threshold printed as a range of proposed cut-offs (audit 06)', () => {
    const directional = (rangeOperator: string, min: string, max: string): LoadedValue =>
      value({ operator: 'range', rangeOperator, unit: 'mm²', published: { min, max } });
    expect(formatValue(directional('>=', '10', '13'), area)).toBe('≥ 10–13 mm²');
    expect(formatValue(directional('>', '18', '20'), area)).toBe('> 18–20 mm²');
    expect(formatValue(directional('<', '4', '5'), area)).toBe('< 4–5 mm²');
    expect(formatValue(directional('<=', '4', '5'), area)).toBe('≤ 4–5 mm²');
  });

  it('omits the unit of dimensionless values', () => {
    expect(formatValue(value({ operator: '>', unit: '1', published: { value: '14' } }), ratio)).toBe('> 14');
  });

  it('maps every operator to its symbol', () => {
    expect(OPERATOR_SYMBOLS).toEqual({ '<': '<', '<=': '≤', '>': '>', '>=': '≥', '=': '=' });
  });
});

describe('displayNumbers (PO-4: units as published)', () => {
  it('returns the published numbers and the published unit, unconverted', () => {
    expect(
      displayNumbers(value({ operator: 'range', unit: 'mm²', published: { min: '20', max: '39' } }), area),
    ).toEqual({ unit: 'mm²', numbers: ['20', '39'] });
  });

  it('returns undefined when the unit does not fit the parameter', () => {
    expect(displayNumbers(value({ operator: '>', unit: 'mm', published: { value: '4' } }), area)).toBeUndefined();
  });
});

describe('comparableNumbers', () => {
  it('converts to the common unit so values from different sources can be compared', () => {
    expect(
      comparableNumbers(value({ operator: 'range', unit: 'mm²', published: { min: '20', max: '39' } }), area),
    ).toEqual({ unit: 'cm²', numbers: ['0.20', '0.39'] });
  });

  it('returns undefined when the unit does not fit the parameter', () => {
    expect(comparableNumbers(value({ operator: '>', unit: 'mm', published: { value: '4' } }), area)).toBeUndefined();
  });
});
