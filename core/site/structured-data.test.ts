import { describe, expect, it } from 'vitest';
import { jsonLd, medicalWebPage, website } from './structured-data';

const origin = 'https://valvia-echo.se';
const ase = {
  title: 'Recommendations for noninvasive evaluation of native valvular regurgitation',
  issuers: ['ASE'],
  year: 2017,
  journal: 'J Am Soc Echocardiogr',
  doi: '10.1016/j.echo.2017.01.007',
};

describe('website (CH-97)', () => {
  it('describes the site as a schema.org WebSite', () => {
    expect(website(`${origin}/`, 'Echo values.')).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Valvia',
      url: 'https://valvia-echo.se/',
      description: 'Echo values.',
      inLanguage: 'en',
    });
  });
});

describe('medicalWebPage', () => {
  const page = medicalWebPage({
    origin,
    home: '/',
    path: '/valves/mr/',
    title: 'Primary MR',
    description: 'Grading.',
    breadcrumbs: [
      { name: 'Home', path: '/' },
      { name: 'Valves', path: '/valves/' },
    ],
    sources: [ase, { ...ase, doi: undefined, url: 'https://example.org/doc' }, ase],
    lastReviewed: undefined,
  });
  const [webPage, trail] = page['@graph'];

  it('links the page to the site, its audience and its cited documents', () => {
    expect(page['@context']).toBe('https://schema.org');
    expect(webPage).toMatchObject({
      '@type': 'MedicalWebPage',
      '@id': 'https://valvia-echo.se/valves/mr/',
      url: 'https://valvia-echo.se/valves/mr/',
      name: 'Primary MR',
      description: 'Grading.',
      inLanguage: 'en',
      isPartOf: { '@type': 'WebSite', name: 'Valvia', url: 'https://valvia-echo.se/' },
      audience: { '@type': 'MedicalAudience', audienceType: 'Clinician' },
    });
    expect(webPage.citation).toEqual([
      {
        '@type': 'ScholarlyArticle',
        name: ase.title,
        author: [{ '@type': 'Organization', name: 'ASE' }],
        datePublished: '2017',
        isPartOf: { '@type': 'Periodical', name: 'J Am Soc Echocardiogr' },
        url: 'https://doi.org/10.1016/j.echo.2017.01.007',
        identifier: { '@type': 'PropertyValue', propertyID: 'DOI', value: '10.1016/j.echo.2017.01.007' },
      },
      {
        '@type': 'ScholarlyArticle',
        name: ase.title,
        author: [{ '@type': 'Organization', name: 'ASE' }],
        datePublished: '2017',
        isPartOf: { '@type': 'Periodical', name: 'J Am Soc Echocardiogr' },
        url: 'https://example.org/doc',
      },
    ]);
    expect(webPage).not.toHaveProperty('lastReviewed');
  });

  it('adds a breadcrumb trail ending at the page itself', () => {
    expect(trail).toEqual({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://valvia-echo.se/' },
        { '@type': 'ListItem', position: 2, name: 'Valves', item: 'https://valvia-echo.se/valves/' },
        { '@type': 'ListItem', position: 3, name: 'Primary MR', item: 'https://valvia-echo.se/valves/mr/' },
      ],
    });
  });

  it('states the review date only for reviewed pages and omits a missing journal', () => {
    const reviewed = medicalWebPage({
      origin,
      home: '/',
      path: '/a/',
      title: 'A',
      description: 'A.',
      breadcrumbs: [],
      sources: [{ title: 'T', issuers: ['ESC', 'EACTS'], year: 2025 }],
      lastReviewed: '2027-01-15',
    });
    const [node] = reviewed['@graph'];
    expect(node.lastReviewed).toBe('2027-01-15');
    expect(node.citation).toEqual([
      {
        '@type': 'ScholarlyArticle',
        name: 'T',
        author: [
          { '@type': 'Organization', name: 'ESC' },
          { '@type': 'Organization', name: 'EACTS' },
        ],
        datePublished: '2025',
      },
    ]);
  });
});

describe('jsonLd', () => {
  it('serialises safely for a script data block (no closing tag can break out)', () => {
    const text = jsonLd({ name: '</script><script>alert(1)</script> & <!--' });
    expect(text).not.toMatch(/<|>/);
    expect(JSON.parse(text)).toEqual({ name: '</script><script>alert(1)</script> & <!--' });
  });
});
