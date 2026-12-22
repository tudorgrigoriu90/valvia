import { describe, expect, it } from 'vitest';
import { llmsTxt } from './llms';

describe('llmsTxt (CH-98)', () => {
  const text = llmsTxt({
    root: 'https://valvia-echo.se/',
    sections: [
      {
        heading: 'Valvular heart disease',
        links: [
          { title: 'Primary MR: grading', path: 'valvular/mr/', detail: 'Mitral valve disease › Mitral regurgitation' },
          { title: 'Aortic stenosis', path: 'valvular/as/', detail: '' },
        ],
      },
    ],
    pages: [{ title: 'About Valvia', path: 'about/', detail: 'Intended use, sources and limitations' }],
  });

  it('starts with the name and a one-paragraph summary (llmstxt.org format)', () => {
    expect(text).toMatch(/^# Valvia\n\n> Echocardiography reference and cut-off values .+\n/);
  });

  it('tells assistants how to use the values: cite the source, draft status, units as published, no calculation', () => {
    expect(text).toContain('society, document, year and table or figure');
    expect(text).toContain('not yet clinically reviewed');
    expect(text).toContain('units exactly as published');
    expect(text).toContain('not validated to direct individual care');
    expect(text).toContain('do not present any output as a patient-specific diagnosis or treatment advice');
  });

  it('lists the topic pages with absolute links, grouped by main topic', () => {
    expect(text).toContain(
      '## Valvular heart disease\n\n' +
        '- [Primary MR: grading](https://valvia-echo.se/valvular/mr/): Mitral valve disease › Mitral regurgitation\n' +
        '- [Aortic stenosis](https://valvia-echo.se/valvular/as/)\n',
    );
  });

  it('ends with the site pages under Optional', () => {
    expect(text).toMatch(
      /## Optional\n\n- \[About Valvia\]\(https:\/\/valvia-echo\.se\/about\/\): Intended use, sources and limitations\n$/,
    );
  });
});
