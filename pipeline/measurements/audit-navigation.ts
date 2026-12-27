/**
 * Deterministic reference inventory, separate from the legacy three-method preview audit.
 * Use --site after Astro to check placement and exact destinations under the configured base.
 * Reports are build artefacts and must not enter the public search index or service worker.
 */
import { deepStrictEqual, ok } from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { compareText } from '../../core/compare-text';
import { withBase } from '../../core/site/base-path';
import { methodBindings } from '../../site/lib/method-bindings';
import { methodOccurrences } from '../../site/lib/method-coverage';
import { type MethodTarget, targetFor } from '../../site/lib/method-targets';
import { approvedAtlas, atlasIndex } from '../../site/lib/tte-atlas';

const base = process.env.VALVIA_BASE ?? '/valvia/';

function inventory() {
  const routes = new Map(atlasIndex().map((e) => [e.code, e.route]));
  const rows = methodOccurrences().map((row) => {
    const targets = row.codes.map((code) => {
      const target = targetFor(code, row.parameter, row.topic);
      const route = routes.get(code);
      ok(route && target, 'Unresolved method ' + row.key + ' ' + code);
      return {
        ...target,
        route,
        url:
          withBase(base, route) + '?from=' + encodeURIComponent(row.key) + '&method=' + encodeURIComponent(target.id),
      };
    });
    const path = withBase(base, row.path);
    return { ...row, reference: row.labelled ? path + '#' + row.anchor : path + '#' + row.block, targets };
  });
  const linked = rows.filter((r) => r.targets.length > 0);
  const codes = new Set(linked.flatMap((r) => r.codes));
  const totals = {
    occurrences: rows.length,
    parameters: new Set(rows.map((r) => r.parameter)).size,
    labelled: rows.filter((r) => r.labelled).length,
    linked: linked.length,
    links: linked.reduce((n, r) => n + r.targets.length, 0),
    articles: codes.size,
    byStatus: Object.fromEntries(
      [...new Set(rows.map((r) => r.status))]
        .sort(compareText)
        .map((key) => [key, rows.filter((r) => r.status === key).length]),
    ),
  };
  const seen = new Set(rows.map((r) => r.key));
  const stale = Object.entries(methodBindings)
    .flatMap(([block, binding]) => Object.keys(binding.routes).map((a) => block + '/' + a))
    .filter((key) => !seen.has(key));
  const articlesWithoutRows = atlasIndex()
    .filter((r) => !codes.has(r.code))
    .map(({ code, title, route }) => ({ code, title, route }));
  return { totals, rows, stale, articlesWithoutRows };
}

type Report = ReturnType<typeof inventory>;

function verifySite({ rows }: Report) {
  // Parsing the rendered HTML also catches a valid URL in the wrong row, duplicate
  // anchors and a shortcut whose primary method differs from its link destination.
  const { JSDOM } = createRequire(import.meta.url)('jsdom') as {
    JSDOM: { fragment: (html: string) => DocumentFragment };
  };
  const checkedRoutes = new Map<string, { targets: MethodTarget[]; back: Map<string, string | null> }>();
  const output = (path: string) => readFileSync(join('dist', path, 'index.html'), 'utf8');
  for (const [path, items] of Object.entries(
    Object.groupBy(
      rows.filter((row) => row.labelled),
      (row) => row.path,
    ),
  )) {
    if (!items) continue;
    const doc = JSDOM.fragment(output(path));
    const links = doc.querySelectorAll('a[data-method-guides]');
    deepStrictEqual(
      links.length,
      items.filter((r) => r.targets.length).length,
      'Unexpected method link count on ' + path,
    );
    for (const row of items) {
      const ids = doc.querySelectorAll('[id="' + row.anchor + '"]');
      const el = ids[0];
      ok(
        el && ids.length === 1 && el.matches('li,tr') && el.closest('section')?.id === row.block,
        'Missing or misplaced row ' + row.key,
      );
      const primary = el.querySelectorAll<HTMLAnchorElement>('a[data-method-guides]');
      if (!row.targets.length) {
        deepStrictEqual(primary.length, 0, 'Unexpected method on ' + row.key);
        continue;
      }
      const a = primary[0];
      ok(a && primary.length === 1 && a.dataset.measureReference === row.key, 'Wrong method origin ' + row.key);
      const guides = JSON.parse(a.dataset.methodGuides ?? '[]') as { target: unknown; url: string }[];
      deepStrictEqual(
        guides.map((g) => g.url),
        row.targets.map((t) => t.url),
        'Wrong guide destinations ' + row.key,
      );
      deepStrictEqual(
        guides.map((g) => g.target),
        row.codes.map((c) => targetFor(c, row.parameter, row.topic)),
        'Wrong figures ' + row.key,
      );
      // JSDOM.fragment parses noscript bodies as raw text in a scripting context.
      const alternatives = [...el.querySelectorAll('noscript')].flatMap((n) => [
        ...JSDOM.fragment(n.innerHTML).querySelectorAll<HTMLAnchorElement>('a'),
      ]);
      deepStrictEqual(
        [a, ...alternatives].map((link) => link.getAttribute('href')),
        row.targets.map((t) => t.url),
        'Wrong fallback destinations ' + row.key,
      );
      for (const { route, code, id } of row.targets) {
        let article = checkedRoutes.get(route);
        if (!article) {
          const articlePage = JSDOM.fragment(output(route)).querySelector<HTMLElement>('article[data-atlas-code]');
          ok(articlePage?.dataset.atlasCode === code, 'Missing Atlas article ' + route);
          const back = new Map<string, string | null>();
          for (const link of articlePage.querySelectorAll<HTMLAnchorElement>('a[data-related-reference]')) {
            const origin = link.dataset.relatedReference;
            if (origin) back.set(origin, link.getAttribute('href'));
          }
          article = { back, targets: JSON.parse(articlePage.dataset.methodTargets ?? '[]') as MethodTarget[] };
          checkedRoutes.set(route, article);
        }
        deepStrictEqual(
          article.targets.filter((t) => t.id === id),
          [targetFor(code, row.parameter, row.topic)],
          'Wrong full-article target ' + row.key + ' ' + id,
        );
        deepStrictEqual(article.back.get(row.key), row.reference, 'Missing exact return ' + row.key + ' ' + route);
      }
    }
  }
}

function exportReport(report: Report) {
  const quote = (s: string) => '"' + s.replaceAll('"', '""') + '"';
  const lines = [
    [
      'Status',
      'Topic',
      'Section',
      'Measurement',
      'Parameter ID',
      'Age group',
      'Modality',
      'Technique',
      'Reference source',
      'Reference published',
      'Reference location',
      'Article codes',
      'Method IDs',
      'Destinations',
      'Notes',
    ],
    ...report.rows.map((r) => [
      r.status,
      r.title,
      r.heading,
      r.label,
      r.parameter,
      r.ages.join(' / '),
      r.modalities.join(' / '),
      r.techniques.join(' / '),
      r.sources.join(' / '),
      r.reviewed ? 'yes' : 'no',
      r.reference,
      r.codes.join(' | '),
      r.targets.map((t) => t.id).join(' | '),
      r.targets.map((t) => t.url).join(' | '),
      r.reason,
    ]),
  ];
  mkdirSync('.valvia-reports', { recursive: true });
  writeFileSync('.valvia-reports/method-coverage.json', JSON.stringify(report, null, 2) + '\n');
  writeFileSync(
    '.valvia-reports/method-coverage.csv',
    '\uFEFF' + lines.map((xs) => xs.map(quote).join(',')).join('\r\n') + '\r\n',
  );
}

if (approvedAtlas()) {
  const report = inventory();
  exportReport(report);
  const { totals, rows, stale } = report;
  const pending = rows.filter((r) => r.status === 'review').map((r) => r.key + ' ' + r.reason);
  ok(!stale.length && !pending.length, 'Update Reference method decisions:\n' + [...stale, ...pending].join('\n'));
  const check = process.argv.includes('--site');
  if (check) verifySite(report);
  process.stdout.write(
    'Reference navigation' + (check ? ' checked in dist' : '') + ' ' + JSON.stringify(totals) + '\n',
  );
}
