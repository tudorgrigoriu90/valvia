import { describe, expect, it } from 'vitest';
import { catalogueDescription, catalogueSearchTitle, sourceLabel, topicDescription, topicSearchTitle } from './seo';

const ase2017 = { issuers: ['ASE', 'EACVI'], year: 2017 };
const esc2025 = { issuers: ['ESC', 'EACTS'], year: 2025 };

describe('sourceLabel (CH-96)', () => {
  it('names each document by issuers and year, newest first, without repeats', () => {
    expect(sourceLabel([ase2017, esc2025, ase2017])).toBe('ESC/EACTS 2025 and ASE/EACVI 2017');
  });

  it('lists at most three documents and counts the rest', () => {
    const many = [2010, 2011, 2012, 2013, 2014].map((year) => ({ issuers: ['ASE'], year }));
    expect(sourceLabel(many)).toBe('ASE 2014, ASE 2013, ASE 2012 and 2 more');
  });

  it('falls back to the society names when no source is cited', () => {
    expect(sourceLabel([])).toBe('ESC/EACVI and ASE documents');
  });
});

describe('topicDescription', () => {
  it('describes a leaf by its place, its sources and its review status', () => {
    expect(
      topicDescription({
        title: 'Aortic stenosis',
        context: ['Valves', 'Aortic valve'],
        sources: [ase2017, esc2025],
        children: [],
        reviewed: false,
      }),
    ).toBe(
      'Aortic stenosis (Valves › Aortic valve): echocardiography reference and cut-off values from ESC/EACTS 2025 and ' +
        'ASE/EACVI 2017, each with its source. Not yet clinically reviewed: verify every value against the original guideline.',
    );
  });

  it('describes a category by its first subtopics', () => {
    expect(
      topicDescription({
        title: 'Valves',
        context: [],
        sources: [],
        children: ['Aortic', 'Mitral', 'Tricuspid', 'Pulmonary', 'Prosthetic', 'Endocarditis'],
        reviewed: true,
      }),
    ).toBe(
      'Valves: Aortic, Mitral, Tricuspid, Pulmonary, Prosthetic and more. Echocardiography reference and cut-off ' +
        'values from ESC/EACVI and ASE documents, each with its source. Verify every value against the original guideline.',
    );
  });
});

describe('catalogueDescription', () => {
  it('describes a model page by its sizes', () => {
    expect(
      catalogueDescription({
        title: 'Magna Ease',
        context: ['Aortic', 'Bioprosthetic', 'Edwards'],
        items: ['19 mm', '21 mm'],
        model: true,
        sources: [{ issuers: ['ASE'], year: 2024 }],
        reviewed: false,
      }),
    ).toBe(
      'Magna Ease (Aortic › Bioprosthetic › Edwards): normal prosthetic valve Doppler values by size (19 mm and 21 mm) ' +
        'from ASE 2024. Not yet clinically reviewed: verify every value against the original guideline.',
    );
  });

  it('describes a list page by what it lists', () => {
    expect(
      catalogueDescription({
        title: 'Mitral prostheses',
        context: [],
        items: ['Bioprosthetic', 'Mechanical'],
        model: false,
        sources: [],
        reviewed: true,
      }),
    ).toBe(
      'Mitral prostheses: Bioprosthetic and Mechanical. Normal prosthetic valve Doppler values by model and size from ' +
        'ESC/EACVI and ASE documents. Verify every value against the original guideline.',
    );
  });
});

describe('search-facing titles', () => {
  it('distinguishes a model used at more than one valve position without changing other titles', () => {
    expect(catalogueSearchTitle('Abbott Epic', 'aortic', ['aortic', 'mitral'])).toBe(
      'Abbott Epic (aortic) | Doppler data by size · Valvia',
    );
    expect(catalogueSearchTitle('Magna Ease', 'aortic', ['aortic'])).toBeUndefined();
  });

  it('keeps reference headings separate from the two contextual search titles', () => {
    expect(topicSearchTitle('diastolic-special-populations')).toBe(
      'Diastolic function in special populations · Valvia',
    );
    expect(topicSearchTitle('special-populations')).toBe('Echo in special populations and athletes · Valvia');
    expect(topicSearchTitle('aortic-stenosis')).toBeUndefined();
  });
});
