import { createHash } from 'node:crypto';
import { expect, test } from 'vitest';
import {
  atlasIndex,
  atlasEntry,
  atlasReturns,
  atlasNavigation,
  atlasViews,
  atlasFigures,
  atlasPayloadDigest,
  atlasTemplateSummary,
  atlasAsset,
  approvedAtlas,
} from './tte-atlas';
test('the approved catalogue replaces both public drafts, with unique existing and new routes', () => {
  expect(approvedAtlas()).toBe(true);
  const rows = atlasIndex();
  expect(rows).toHaveLength(164);
  expect(new Set(rows.map((e) => e.route)).size).toBe(164);
  expect(rows.filter((e) => e.action === 'replace')).toHaveLength(43);
  expect(rows.filter((e) => e.route.includes('/analysis/'))).toHaveLength(24);
  expect(atlasNavigation().seed).toHaveLength(164);
  expect(atlasReturns('ctrcd-definitions', 'p-lvef').some((e) => e.code === 'L04')).toBe(true);
  expect(atlasReturns('unknown')).toEqual([]);
  expect(atlasViews().length).toBe(388);
  expect(() => atlasEntry('F04')).toThrow();
  expect(() => atlasAsset('../index.json')).toThrow();
});
test('all approved records have a page-specific figure payload or a specialised layout', () => {
  for (const row of atlasIndex()) {
    const entry = atlasEntry(row.code);
    expect(entry.route).toBe(row.route);
    if (entry.template) {
      const doc = String(atlasAsset(row.code + '.html'));
      expect(doc).toContain('noindex');
      expect(doc).not.toMatch(/<script>| style="|[Ff]or review|review status|[Pp]roposed|clinical review/);
    } else {
      const data = atlasFigures(row.code, '/nested/');
      expect(data.entry.code).toBe(row.code);
      expect(JSON.stringify(data)).not.toContain('@@asset:');
      for (const img of Object.values(data.images)) expect(img.uri).toMatch(/^\/nested\/atlas-assets\//);
    }
  }
  expect(atlasEntry('V21').art[1]?.starting?.shadow).toBeTruthy();
  expect(atlasEntry('F06').formula).toContain('VTI(MV, CW) / VTI(LVOT, PW)');
  expect(atlasEntry('V08').tech).toBe('PW');
});
test('private profiles remain separate from the public approved source', () => {
  for (const key of [
    'VALVIA_ATLAS_PRIVATE_PREVIEW',
    'VALVIA_DRAFT_RELEASE_REHEARSAL',
    'VALVIA_DRAFT_RELEASE_CANDIDATE',
  ]) {
    expect(approvedAtlas({ [key]: '1' })).toBe(false);
    expect(approvedAtlas({ [key]: '0' })).toBe(true);
  }
  expect(() => atlasAsset('M06.json')).toThrow();
  expect(() => atlasAsset('F06.html')).toThrow();
  expect(() => atlasAsset('F04.json')).toThrow();
});

test('public assets serve only the approved catalogue and keep template and JSON routes disjoint', async () => {
  const { GET, getStaticPaths } = await import('../pages/atlas-assets/[file]');
  const names = getStaticPaths().map(({ params }) => params.file);
  expect(new Set(names).size).toBe(names.length);
  const samples = [
    ['V21.json', 'application/json'],
    ['M01.html', 'text/html'],
    ['strain.js', 'text/javascript'],
    [names.find((n) => n.endsWith('.png')) ?? '', 'image/png'],
    [names.find((n) => n.endsWith('.svg')) ?? '', 'image/svg+xml'],
  ] as const;
  for (const [file, mime] of samples) {
    expect(names).toContain(file);
    const response = await GET({ params: { file } } as unknown as Parameters<typeof GET>[0]);
    expect(response.headers.get('Content-Type')).toContain(mime);
    if (file === 'V21.json') expect(await response.json()).toMatchObject({ entry: { code: 'V21' } });
    else expect((await response.arrayBuffer()).byteLength).toBeGreaterThan(100);
  }
});

test('generated payload digests identify the exact bytes for each supported base', () => {
  for (const base of ['/', '/nested/']) {
    for (const row of atlasIndex()) {
      if (atlasEntry(row.code).template) continue;
      const payload = atlasAsset(row.code + '.json', base);
      if (typeof payload !== 'string') throw new Error('Missing JSON payload');
      expect(atlasPayloadDigest(atlasFigures(row.code, base))).toBe(createHash('sha256').update(payload).digest('hex'));
    }
  }
});

test('sealed specialised layouts keep accessible scroll regions and never emit empty display declarations', () => {
  expect(String(atlasAsset('M06.html'))).toContain('class="plot" role="region" tabindex="0"');
  expect(String(atlasAsset('M05.html'))).toContain('class="chart" role="region" tabindex="0"');
  expect(String(atlasAsset('M10.html'))).not.toMatch(/display:\s*[;}"]/);
});

test('seven indexable parent articles reuse text from their sealed templates', () => {
  const summaries = atlasIndex().flatMap((row) => {
    const entry = atlasEntry(row.code);
    const summary = atlasTemplateSummary(entry);
    if (!entry.template) {
      expect(summary).toBeUndefined();
      return [];
    }
    expect(summary).toBeTruthy();
    expect(String(atlasAsset(row.code + '.html'))).toContain('noindex');
    return [summary];
  });
  expect(summaries).toHaveLength(7);
  expect(new Set(summaries).size).toBe(7);
  expect(atlasTemplateSummary(atlasEntry('M06'))).toContain('between the open mitral leaflet tips during diastole');
  expect(atlasTemplateSummary(atlasEntry('M01'))).toContain('first frame after mitral closure');
  expect(atlasTemplateSummary(atlasEntry('M08'))).toContain('smallest cavity');
});
