import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { preloadInsights } from './preload-insights';

it('preloads only active HTML pages, with the exact base and no execution', () => {
  const root = mkdtempSync(join(tmpdir(), 'valvia-insights-preload-'));
  try {
    mkdirSync(join(root, '_astro'));
    mkdirSync(join(root, 'topic'));
    const active = '<html lang="en" data-insights="https://insights.invalid"><head></head><body></body></html>';
    const inactive = '<html lang="en"><head></head><body></body></html>';
    writeFileSync(join(root, '_astro', 'insights.abcd-123.js'), 'export const fixture = true;');
    writeFileSync(join(root, 'index.html'), active);
    writeFileSync(join(root, 'topic', 'index.html'), inactive);
    expect(preloadInsights(root, '/valvia/')).toBe(1);
    const revised = readFileSync(join(root, 'index.html'), 'utf8');
    expect(revised).toContain('<link rel="modulepreload" href="/valvia/_astro/insights.abcd-123.js">');
    expect(revised).not.toContain('<script');
    expect(readFileSync(join(root, 'topic', 'index.html'), 'utf8')).toBe(inactive);
    expect(preloadInsights(root, '/valvia/')).toBe(1);
    expect(readFileSync(join(root, 'index.html'), 'utf8')).toBe(revised);
    writeFileSync(join(root, '_astro', 'insights.stale.js'), '');
    expect(() => preloadInsights(root, '/valvia/')).toThrow('exactly one');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
