import { describe, it, expect } from 'vitest';
import { parseComparison } from './manuscript';
const diagram =
  'flowchart TD\n O["Origin"]\n O -->|A| A1["One"]\n A1 --> A2["Two"]\n O -->|B| B1["Three"]\n B1 --> B2["Four"]';
const table = '| Path | Origin | Result |\n|---|---|---|\n| A | One | Two |\n| B | Three | Four |';
describe('fixed worked comparisons', () => {
  it('reconciles all five labels against table and returns one model', () => {
    expect(parseComparison(diagram, table)).toEqual({
      origin: 'Origin',
      paths: [
        { id: 'A', step: 'One', result: 'Two' },
        { id: 'B', step: 'Three', result: 'Four' },
      ],
    });
  });
  it('rejects altered branch result, missing path and executable diagram grammar', () => {
    for (const changed of [
      table.replace('Four', 'Five'),
      table.replace('| B | Three | Four |', ''),
      table.replace('Origin', 'Other'),
    ])
      expect(() => parseComparison(diagram, changed)).toThrow();
    expect(() => parseComparison(diagram + '\n click O "https://bad.example"', table)).toThrow();
    expect(() => parseComparison(diagram.replace('A1 --> A2', 'B1 --> A2'), table)).toThrow();
  });
});
