import { expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { excludePrivateAssets } from './private-exclusion.mjs';
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'valvia-private-exclusion-'));
  mkdirSync(join(root, '_astro'));
  const put = (name: string, text: string) => {
    writeFileSync(join(root, name), text);
  };
  put(
    '_astro/PrivateValveExplorer.astro_hash.js',
    'document.querySelector("[data-private-explorer]"); import "./shared.js"; import "./only-private.js";',
  );
  put('_astro/only-private.js', 'import "./other-private.js";');
  put('_astro/other-private.js', 'export const fixture=1;');
  put('_astro/shared.js', 'export const shared=1;');
  put('_astro/public.js', 'import "./shared.js";');
  put('index.html', '<script src="/_astro/public.js"></script>');
  return { root, put };
}
it('excludes only private chunks before cache generation, preserves public transitive dependency', () => {
  const { root } = fixture();
  try {
    expect(excludePrivateAssets(root)).toEqual([
      '_astro/PrivateValveExplorer.astro_hash.js',
      '_astro/only-private.js',
      '_astro/other-private.js',
    ]);
    expect(existsSync(join(root, '_astro/shared.js'))).toBe(true);
    expect(existsSync(join(root, '_astro/public.js'))).toBe(true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
it('fails closed if private path, marker or script is referenced by public output', () => {
  const { root, put } = fixture();
  try {
    put('index.html', '<script src="/_astro/PrivateValveExplorer.astro_hash.js"></script>');
    expect(() => excludePrivateAssets(root)).toThrow('references private review chunk');
    put('index.html', '<p data-geometry-editor>fixture</p>');
    expect(() => excludePrivateAssets(root)).toThrow('Private review marker');
    mkdirSync(join(root, 'imaging-review'));
    put('imaging-review/index.html', 'fixture');
    expect(() => excludePrivateAssets(root)).toThrow('Private route');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
it('allows only local rehearsal routes and scripts under the separate build profile; never private review', () => {
  const { root, put } = fixture();
  try {
    mkdirSync(join(root, 'echo-by-view', 'tte', '01'), { recursive: true });
    put(
      'echo-by-view/tte/01/index.html',
      '<article data-release-rehearsal><script src="/_astro/release.js"></script></article>',
    );
    put('_astro/release.js', 'document.querySelector("[data-release-view]");');
    expect(() => excludePrivateAssets(root)).toThrow('Private route');
    expect(excludePrivateAssets(root, true)).toContain('_astro/PrivateValveExplorer.astro_hash.js');
    expect(existsSync(join(root, '_astro/release.js'))).toBe(true);
    put('echo-by-view/tte/01/index.html', '<article data-release-rehearsal data-authoring-queue></article>');
    expect(() => excludePrivateAssets(root, true)).toThrow('Private review marker');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
it('removes locked view and explorer scripts without dropping a shared Atlas dependency', () => {
  const { root, put } = fixture();
  try {
    put('_astro/ReleaseEchoView.astro_hash.js', 'import "./shared.js";');
    put('_astro/EducationalValveExplorer.astro_hash.js', 'import "./pairs.js";');
    put('_astro/pairs.js', 'export const pairs = [];');
    put('_astro/entry.js', 'document.querySelector("[data-valve-explorer]")');
    expect(excludePrivateAssets(root, true, true)).toEqual(
      expect.arrayContaining([
        '_astro/ReleaseEchoView.astro_hash.js',
        '_astro/EducationalValveExplorer.astro_hash.js',
        '_astro/pairs.js',
        '_astro/entry.js',
      ]),
    );
    expect(existsSync(join(root, '_astro/shared.js'))).toBe(true);
    put('index.html', '<div data-explorer-records="[]"></div>');
    expect(() => excludePrivateAssets(root, true, true)).toThrow('Locked section content');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
