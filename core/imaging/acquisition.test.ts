import { expect, it } from 'vitest';
import { acquisitionSourceKey, validateAcquisitionNotes, type AcquisitionNote } from './acquisition';
const adult: AcquisitionNote = {
  population: 'adult',
  view: '01',
  text: 'Synthetic adult draft',
  source: 'ASE comprehensive adult TTE',
  edition: '2019',
  locator: 'Test',
  url: 'https://www.asecho.org/wp-content/uploads/2025/04/2019_Comprehensive-TTE.pdf',
  state: 'source-checked-draft',
  hold: 'Needs review',
};
const child: AcquisitionNote = {
  ...adult,
  population: 'paediatric',
  view: '46',
  source: 'ASE comprehensive paediatric TTE',
  edition: '2024',
  url: 'https://www.asecho.org/wp-content/uploads/2024/02/2024-Peds-TTE_PIIS0894731723006223.pdf',
};
const views = new Set(['01', '46']);
it('holds distinct exact adult and paediatric source scopes', () => {
  expect(validateAcquisitionNotes([adult, child], views)).toHaveLength(2);
  expect(acquisitionSourceKey(adult)).not.toBe(acquisitionSourceKey(child));
  for (const bad of [
    { ...adult, view: '46' },
    { ...child, edition: '2019' },
    { ...child, url: adult.url },
    { ...child, state: 'reviewed' },
    { ...child, view: '47' },
    { ...child, hold: '' },
  ])
    expect(() => validateAcquisitionNotes([bad], views)).toThrow();
  expect(() => validateAcquisitionNotes([adult, adult], views)).toThrow();
});
