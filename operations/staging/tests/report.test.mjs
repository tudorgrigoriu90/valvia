import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
const html = readFileSync(new URL('../Valvia_Release_Rehearsal.html', import.meta.url), 'utf8');

test('offline report is reproducible and contains all eight steps without scripts', () => {
  const generated = execFileSync(
    process.execPath,
    [fileURLToPath(new URL('../examples/report.mjs', import.meta.url))],
    { encoding: 'utf8' },
  );
  assert.equal(generated, html);
  assert.equal((html.match(/<section class="frame" aria-label="Step \d">/g) || []).length, 8);
  assert.doesNotMatch(html, /<(?:link|img|iframe|form)\b|<script\s|\bfetch\s*\(|url\s*\(/i);
  assert.match(html, /The fix reopens two items/);
});
test('offline controls follow the trace, including jump, previous and manual restart', () => {
  // Small DOM stand-in for the inline handler. No layout or rendering assertions.
  const source = html.match(/<script>([\s\S]+?)<\/script>/)[1];
  for (const mobile of [false, true]) {
    const frames = Array.from({ length: 8 }, () => ({}));
    const nodes = {
      '.track': {
        replaceChildren() {
          return undefined;
        },
      },
      '.panel': {
        scrollIntoView() {
          return undefined;
        },
      },
      '#prev': {},
      '#next': {},
      '#jump': {},
      nav: {},
    };
    const document = { querySelectorAll: () => frames, querySelector: (k) => nodes[k], createElement: () => ({}) };
    runInNewContext(source, { document, matchMedia: () => ({ matches: mobile }) });
    const step = (k) =>
      assert.deepEqual(
        frames.filter((x) => !x.hidden),
        [frames[k]],
      );
    step(0);
    assert.ok(nodes['#prev'].disabled);
    nodes['#jump'].onclick();
    step(3);
    nodes['#prev'].onclick();
    step(2);
    for (let i = 3; i < 8; i++) {
      nodes['#next'].onclick();
      step(i);
    }
    assert.equal(nodes['#next'].textContent, 'Restart');
    nodes['#next'].onclick();
    step(0);
  }
});
