/** Read the exact unified clinical draft privately; never populate the public record registry from it. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, realpathSync } from 'node:fs';
import { resolve, join, relative, sep } from 'node:path';
import { parseComparison, parseDiagram, tableRows } from '../../core/interactions/manuscript';
import { allCataloguePairs, catalogueKey } from '../../core/interactions/catalogue';
import { lesion } from '../../core/interactions/model';
const expected = 'adf36770e288499bf7085ab193537fd24372b6989cfd5f444c4c36a51c6542ef';
export function importInteractionDraft(path: string, outputDir: string) {
  const bytes = readFileSync(path);
  if (createHash('sha256').update(bytes).digest('hex') !== expected) throw new Error('Unapproved manuscript revision');
  const source = bytes.toString('utf8');
  const cards = [...source.matchAll(/^## (VI\d{2})\n([\s\S]*?)(?=^## )/gm)];
  const seen = new Set<string>();
  const records = cards.map((m) => {
    const id = m[1] ?? '',
      body = m[2] ?? '';
    const heading = /^### (.+)$/m.exec(body)?.[1];
    const title = /^\*\*(.+?)\*\*\s*$/m.exec(body)?.[1];
    const codes = /^([A-Z]{2}) \+ ([A-Z]{2})/.exec(heading ?? '');
    const a = lesion(codes?.[1]),
      b = lesion(codes?.[2]);
    const key = a && b ? catalogueKey(a, b) : undefined;
    if (!heading || !title || !key || seen.has(key)) throw new Error('Invalid unique pair ' + id);
    seen.add(key);
    const diagrams = [...body.matchAll(/```mermaid\n([\s\S]*?)\n```/g)].map((d) => d[1] ?? '');
    const tables = [...body.matchAll(/^(?:\|[^\n]+\|\n?)+/gm)].map((t) => t[0].trim());
    if (diagrams.length !== (id === 'VI05' ? 2 : 1) || tables.length !== (id === 'VI05' || id === 'VI24' ? 2 : 1))
      throw new Error('Invalid diagram or table count ' + id);
    const comparison = parseComparison(diagrams[0] ?? '', tables[0] ?? '');
    const directions = [...body.matchAll(/^- \*\*([A-Z]{2}) → ([A-Z]{2})([^*]*)\*\* — (.+)$/gm)].map((d) => ({
      modifier: d[1],
      target: d[2],
      qualification: d[3]?.trim(),
      text: d[4],
      review: 'draft',
    }));
    if (
      directions.length !== 2 ||
      directions.some(
        (d) =>
          !a ||
          !b ||
          !lesion(d.modifier) ||
          !lesion(d.target) ||
          ![a, b].includes(lesion(d.modifier) ?? a) ||
          ![a, b].includes(lesion(d.target) ?? a) ||
          d.target === d.modifier,
      ) ||
      directions[0]?.target === directions[1]?.target
    )
      throw new Error('Missing independently authored direction ' + id);
    return {
      id,
      key,
      heading,
      title,
      comparison,
      extraDiagrams: diagrams.slice(1).map(parseDiagram),
      details: tables.slice(1).map(tableRows),
      directions,
      body,
      sourceLines: [
        source.slice(0, m.index).split('\n').length,
        source.slice(0, m.index + m[0].length).split('\n').length - 1,
      ],
      review: 'draft',
      publication: 'withheld',
    };
  });
  const fixtures = [...source.matchAll(/^\| (F\d{2}) \| (.*?) \| (.*?) \|$/gm)].map((m) => ({
    id: m[1],
    scenario: m[2],
    expected: m[3],
  }));
  const sharedSections = [
    ...source.matchAll(/^## ([1-9]\. [^\n]+|Implementation|Sources)\n([\s\S]*?)(?=^## |(?![\s\S]))/gm),
  ].map((m) => ({
    heading: m[1],
    text: m[2],
  }));
  if (
    records.length !== 28 ||
    seen.size !== allCataloguePairs().length ||
    fixtures.length !== 30 ||
    sharedSections.length !== 9 ||
    new Set(fixtures.map((f) => f.id)).size !== 30
  )
    throw new Error('Incomplete clinical draft inventory');
  // Retain full manuscript sections by section boundaries, including the final source register.
  const result = {
    schemaVersion: 2,
    sourceDigest: expected,
    review: 'draft',
    publication: 'withheld',
    records,
    fixtures,
    sharedSections,
    counts: {
      pairs: records.length,
      directions: records.reduce((n, r) => n + r.directions.length, 0),
      diagrams: records.reduce((n, r) => n + 1 + r.extraDiagrams.length, 0),
      fixtures: fixtures.length,
    },
  };
  const destination = resolve(outputDir),
    privateRoot = resolve('.valvia-reports');
  if (!destination.startsWith(privateRoot + sep)) throw new Error('Draft output must remain private');
  mkdirSync(destination, { recursive: true });
  const actual = realpathSync(destination);
  if (relative(resolve('.'), actual).split(sep)[0] !== '.valvia-reports')
    throw new Error('Draft output resolves outside private directory');
  writeFileSync(join(actual, 'interactions.json'), JSON.stringify(result, null, 2) + '\n');
  return result.counts;
}
if (process.argv[2] && process.argv[3])
  process.stdout.write(JSON.stringify(importInteractionDraft(process.argv[2], process.argv[3])) + '\n');
