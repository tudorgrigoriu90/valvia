import { describe, expect, it } from 'vitest';
import { previewTitles } from './preview';

describe('previewTitles (CH-110)', () => {
  it('joins up to three titles with middle dots', () => {
    expect(previewTitles(['Aortic', 'Mitral', 'Tricuspid'])).toBe('Aortic · Mitral · Tricuspid');
  });

  it('adds an ellipsis when more subtopics follow', () => {
    expect(previewTitles(['Aortic', 'Mitral', 'Tricuspid', 'Pulmonary'])).toBe('Aortic · Mitral · Tricuspid …');
  });

  it('is empty without subtopics', () => {
    expect(previewTitles([])).toBe('');
  });
});
