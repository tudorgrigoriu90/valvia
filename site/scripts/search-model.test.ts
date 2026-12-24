import { describe, expect, it } from 'vitest';
import { abbreviationContext } from '../lib/search-abbreviations';
import { requestedSize, resultCountLabel, toResultItems, withoutSize, matchesExcerpt, rankItems } from './search-model';

describe('toResultItems (TS-04.4.2)', () => {
  it('maps Pagefind data to title, context and url, with a fallback title', () => {
    expect(
      toResultItems([
        {
          url: '/valvia/a/',
          meta: {
            title: 'Primary MR: severity grading',
            context: 'Valvular heart disease › Mitral valve disease',
            sources: 'ASE native regurgitation 2017 · ESC/EACTS VHD 2025',
          },
        },
        { url: '/valvia/b/', meta: {} },
      ]),
    ).toEqual([
      {
        title: 'Primary MR: severity grading',
        context: 'Valvular heart disease › Mitral valve disease',
        sources: 'ASE native regurgitation 2017 · ESC/EACTS VHD 2025',
        url: '/valvia/a/',
        size: '',
      },
      { title: '/valvia/b/', context: '', sources: '', url: '/valvia/b/', size: '' },
    ]);
  });
});

describe('resultCountLabel', () => {
  it.each([
    [0, 'No results'],
    [1, '1 result'],
    [7, '7 results'],
  ])('labels %i as %j', (count, label) => {
    expect(resultCountLabel(count)).toBe(label);
  });
});

describe('requestedSize (audit 20)', () => {
  it('reads a size only after every other word names the model', () => {
    expect(requestedSize('SAPIEN 3 26', 'SAPIEN 3')).toBe('26');
    expect(requestedSize('sapien 3 26 mm', 'SAPIEN 3')).toBe('26');
    expect(requestedSize('SAPIEN 3 26mm', 'SAPIEN 3')).toBe('26');
    expect(requestedSize('Perimount 21', 'Carpentier-Edwards Perimount')).toBe('21');
  });

  it('never reads a model generation or a lone number as a size', () => {
    expect(requestedSize('SAPIEN 3', 'SAPIEN 3')).toBeUndefined();
    expect(requestedSize('SAPIEN 3', 'SAPIEN XT')).toBeUndefined();
    expect(requestedSize('26', 'SAPIEN 3')).toBeUndefined();
    expect(requestedSize('Evolut 26 mitral', 'Evolut')).toBeUndefined();
    expect(requestedSize('SAPIEN 23 26', 'SAPIEN 3')).toBeUndefined();
  });
});

describe('toResultItems with a requested size (audit 20)', () => {
  const sapien = {
    url: '/valvia/p/aortic/transcatheter/edwards/sapien-3/',
    meta: { title: 'SAPIEN 3', context: 'Aortic › Transcatheter › Edwards', sizes: '20=size-20;23=size-23;26=size-26' },
  };

  it('links straight to the matching row and names it', () => {
    expect(toResultItems([sapien], 'SAPIEN 3 26')).toEqual([
      expect.objectContaining({ url: `${sapien.url}#size-26`, size: '26 mm row' }),
    ]);
  });

  it('says when the size is not in the table and links to the whole table, never a pooled row', () => {
    expect(toResultItems([sapien], 'SAPIEN 3 21 mm')).toEqual([
      expect.objectContaining({ url: sapien.url, size: 'No 21 mm row in this table: all sizes shown' }),
    ]);
  });

  it('leaves results without sizes, or without a requested size, unchanged', () => {
    expect(toResultItems([sapien], 'SAPIEN 3')).toEqual([expect.objectContaining({ url: sapien.url, size: '' })]);
    const topic = { url: '/valvia/t/', meta: { title: 'Aortic stenosis 26' } };
    expect(toResultItems([topic], 'aortic stenosis 26')).toEqual([
      expect.objectContaining({ url: '/valvia/t/', size: '' }),
    ]);
  });

  it('does not jump when the size appears in more than one row', () => {
    const twice = { ...sapien, meta: { ...sapien.meta, sizes: '23=size-23;23=size-m-23' } };
    expect(toResultItems([twice], 'SAPIEN 3 23')).toEqual([
      expect.objectContaining({ url: sapien.url, size: '23 mm: 2 rows' }),
    ]);
  });
});

describe('withoutSize (audit 20)', () => {
  it('drops a trailing size so the model is still found when the size is not in its table', () => {
    expect(withoutSize('SAPIEN 3 21')).toBe('SAPIEN 3');
    expect(withoutSize('SAPIEN 3 21 mm')).toBe('SAPIEN 3');
    expect(withoutSize('Mitris 29mm')).toBe('Mitris');
  });

  it('keeps queries without a trailing size, a generation or a lone number', () => {
    expect(withoutSize('SAPIEN 3')).toBeUndefined();
    expect(withoutSize('26')).toBeUndefined();
    expect(withoutSize('EROA')).toBeUndefined();
  });
});

describe('Pagefind relevance safeguard', () => {
  it('rejects long unmatched searches that Pagefind truncates to incidental short marks', () => {
    expect(matchesExcerpt('qwertyzz', 'flow rate <mark>Q</mark>')).toBe(false);
    expect(matchesExcerpt('xqzjvfkmpl nonexistentzetaxylophonequasar', '<mark>none</mark> is preferred')).toBe(false);
  });
  it('retains meaningful prefix, exact abbreviation, stem and model-size fallback matches', () => {
    expect(matchesExcerpt('EROA', 'Effective orifice <mark>EROA</mark>')).toBe(true);
    expect(matchesExcerpt('regurg', 'mitral <mark>regurgitation</mark>')).toBe(true);
    expect(matchesExcerpt('cardiomyopathy', '<mark>cardiomyopath</mark>')).toBe(true);
    expect(matchesExcerpt('SAPIEN 3 26', '<mark>SAPIEN</mark> 3')).toBe(true);
    expect(matchesExcerpt('Q', '<mark>Q</mark>')).toBe(true);
    expect(matchesExcerpt('EROA', undefined)).toBe(true);
  });
});

describe('audit U09 section destinations', () => {
  it('uses the existing canonical parameter anchor, keeping the topic link', () => {
    const result = toResultItems(
      [
        {
          url: '/valvia/rv/',
          meta: {
            title: 'RV function',
            parameterLinks: JSON.stringify([{ id: 'p-tapse', label: 'TAPSE', terms: ['TAPSE'] }]),
          },
        },
      ],
      'tapse',
    );
    expect(result[0]).toMatchObject({ url: '/valvia/rv/', section: { title: 'TAPSE', url: '/valvia/rv/#p-tapse' } });
  });
  it('preserves meaningful parameter symbols while matching Unicode prime variants', () => {
    const data = {
      url: '/valvia/a/',
      meta: {
        parameterLinks: JSON.stringify([
          { id: 'p-eroa', label: 'EROA', terms: ['EROA'] },
          { id: 'p-e-e-prime', label: 'E/e′', terms: ['E/e′'] },
        ]),
      },
    };
    expect(toResultItems([data], 'ΔEROA')[0]?.section).toBeUndefined();
    expect(toResultItems([data], "E/e'")[0]?.section?.url).toBe('/valvia/a/#p-e-e-prime');
  });
  it('only links heading matches on the same canonical topic to a section', () => {
    const data = {
      url: '/valvia/ie/',
      meta: { title: 'Endocarditis' },
      sub_results: [{ title: 'Other indications', url: '/valvia/ie/#other-indications-heading' }],
    };
    expect(toResultItems([data], 'Other indications')[0]?.section).toEqual({
      title: 'Other indications',
      url: '/valvia/ie/#other-indications',
    });
    expect(
      toResultItems(
        [{ ...data, sub_results: [{ title: 'Other indications', url: '/valvia/other/#other-indications-heading' }] }],
        'Other indications',
      )[0]?.section,
    ).toBeUndefined();
  });
});

describe('search result ranking and defensive metadata handling', () => {
  it('only accepts a unique, valid parameter anchor and falls back on invalid metadata', () => {
    const aliases = [{ id: 'p-e', label: 'E', terms: ['E'] }];
    const data = (parameterLinks: string) => ({ url: '/valvia/a/', meta: { parameterLinks } });
    expect(toResultItems([data('invalid JSON')], 'E')[0]?.section).toBeUndefined();
    expect(toResultItems([data(JSON.stringify(aliases))], '')[0]?.section).toBeUndefined();
    expect(toResultItems([data(JSON.stringify([...aliases, ...aliases]))], 'E')[0]?.section).toBeUndefined();
    expect(toResultItems([data(JSON.stringify([{ ...aliases[0], id: '#invalid' }]))], 'E')[0]?.section).toBeUndefined();
    expect(
      toResultItems([{ ...data(JSON.stringify(aliases)), excerpt: '<mark>other</mark>' }], 'E')[0]?.section?.url,
    ).toBe('/valvia/a/#p-e');
    expect(toResultItems([{ ...data('[]'), excerpt: '<mark>other</mark>' }], 'Z')).toHaveLength(0);
  });
  it('ignores malformed and unrelated section anchors; retains an exact multiword title within a heading', () => {
    const url = '/valvia/a/';
    const data = {
      url,
      meta: { title: 'Topic' },
      sub_results: [
        { url: '#missing-title-heading' },
        { title: 'Unrelated', url: `${url}#unrelated-heading` },
        { title: 'Exact phrase', url: 'https://other.invalid/valvia/a/#external-heading' },
        { title: 'Exact phrase', url: `${url}#not-a-section` },
        { title: 'The exact phrase heading', url: `${url}#canonical-heading` },
      ],
    };
    expect(toResultItems([data], 'Exact phrase')[0]?.section).toEqual({
      title: 'The exact phrase heading',
      url: `${url}#canonical`,
    });
    expect(toResultItems([data], 'phrase')[0]?.section).toBeUndefined();
  });
  it('ranks exact titles, title words and explicit sections above incidental mentions in stable order', () => {
    const items = toResultItems(
      [
        { url: '/mention/', meta: { title: 'Unrelated' } },
        {
          url: '/section/',
          meta: { title: 'Other' },
          sub_results: [{ title: 'RV measures', url: '/section/#rv-heading' }],
        },
        { url: '/phrase/', meta: { title: 'Normal RV measures' } },
        { url: '/exact/', meta: { title: 'RV measures' } },
      ],
      'RV measures',
    );
    expect(rankItems([...items], 'RV measures').map((item) => item.url)).toEqual([
      '/exact/',
      '/phrase/',
      '/section/',
      '/mention/',
    ]);
    expect(rankItems([...items], '').map((item) => item.url)).toEqual(items.map((item) => item.url));
  });
});
it('recognizes child LVEDD aliases without selecting a method, while LVESD remains distinct', () => {
  const data = [
    {
      url: '/valvia/paediatric-echocardiography/lv-dimensions-and-z-scores/',
      meta: { title: 'LV dimensions and z-scores' },
    },
  ];
  for (const query of ['LVEDD', 'LVIDd', 'Children LVEDD', 'LV end-diastolic diameter'])
    expect(toResultItems(data, query)[0]?.url).toMatch(/#lvedd-method$/);
  expect(toResultItems(data, 'LVIDs')[0]?.url).not.toContain('#');
});

it('explains ambiguous congenital abbreviations without choosing a reference', () => {
  expect(abbreviationContext['data-abbr-pvr']).toContain('pulmonary valve replacement');
  expect(abbreviationContext['data-abbr-aso']).toContain('atrial septal occluder');
  expect(abbreviationContext['data-abbr-laa']).toContain('left atrial area');
  expect(abbreviationContext['data-abbr-lca']).toContain('left carotid artery');
  expect(abbreviationContext['data-abbr-rvot']).toContain('branch pulmonary artery');
  expect(Object.hasOwn(abbreviationContext, 'data-abbr-lvedd')).toBe(false);
});
