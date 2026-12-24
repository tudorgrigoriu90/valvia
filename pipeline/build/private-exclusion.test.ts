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
