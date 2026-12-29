import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { preloadInsights } from './preload-insights';

it('prioritizes only active HTML, after CSP and before noncritical page scripts', () => {
  const root = mkdtempSync(join(tmpdir(), 'valvia-insights-preload-'));
  try {
    mkdirSync(join(root, '_astro'));
    mkdirSync(join(root, 'topic'));
    const csp = '<meta http-equiv="Content-Security-Policy" content="default-src self">';
    const src = '/valvia/_astro/Insights.astro_astro_type_script_index_0_lang.abcd-123.js';
    const entry = `<script type="module" src="${src}"></script>`;
    const active = `<html lang="en" data-insights="https://insights.invalid"><head>${csp}<title>Fixture</title>${entry}</head><body></body></html>`;
    const inactive = '<html lang="en"><head></head><body></body></html>';
    for (const asset of [
      'insights.abcd-123.js',
      'base-path.abcd.js',
      'preload-helper.abcd.js',
      src.split('/').at(-1) ?? '',
    ])
      writeFileSync(join(root, '_astro', asset), 'export const fixture = true;');
    writeFileSync(join(root, 'index.html'), active);
    writeFileSync(join(root, 'topic', 'index.html'), inactive);
    expect(preloadInsights(root, '/valvia/')).toBe(1);
    const revised = readFileSync(join(root, 'index.html'), 'utf8');
    const prioritized = `<script type="module" async src="${src}"></script>`;
    expect(revised).toContain('<link rel="modulepreload" href="/valvia/_astro/insights.abcd-123.js">');
    expect(revised).toContain('<link rel="modulepreload" href="/valvia/_astro/base-path.abcd.js">');
    expect(revised.indexOf(csp)).toBeLessThan(revised.indexOf(prioritized));
    expect(revised.indexOf(prioritized)).toBeLessThan(revised.indexOf('<title>'));
    expect(revised).not.toContain(entry);
    expect(readFileSync(join(root, 'topic', 'index.html'), 'utf8')).toBe(inactive);
    writeFileSync(join(root, '_astro', 'insights.stale.js'), '');
    expect(() => preloadInsights(root, '/valvia/')).toThrow('exactly one');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
