/** Strict parser for the fixed, authored diagram grammar used by the private clinical manuscript.
 * Do not execute Mermaid, Markdown, HTML, patient inputs or computed clinical outcomes. */
export interface Diagram {
  nodes: { id: string; label: string }[];
  edges: { from: string; to: string; path?: 'A' | 'B' }[];
}
export function parseDiagram(source: string): Diagram {
  const lines = source
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim());
  if (lines.shift() !== 'flowchart TD') throw new Error('Unsupported diagram grammar');
  const nodes = new Map<string, string>();
  const edges: Diagram['edges'] = [];
  const token = /^([A-Z][A-Z0-9]*)(?:\["([^"<>]+)"\])?$/;
  const parse = (part: string) => {
    const match = token.exec(part.trim());
    if (!match?.[1]) throw new Error('Invalid diagram node');
    const [, id, label] = match;
    if (label) {
      if (nodes.has(id) && nodes.get(id) !== label) throw new Error('Conflicting diagram label');
      nodes.set(id, label);
    }
    return id;
  };
  for (const line of lines) {
    if (!line) continue;
    const arrow = line.indexOf('-->');
    if (arrow >= 0) {
      const from = parse(line.slice(0, arrow));
      const target = line.slice(arrow + 3).trimStart();
      const path = target.startsWith('|A|') ? 'A' : target.startsWith('|B|') ? 'B' : undefined;
      const to = parse(path ? target.slice(3) : target);
      edges.push({ from, to, ...(path ? { path } : {}) });
    } else parse(line);
  }
  if (!nodes.size || edges.some((e) => !nodes.has(e.from) || !nodes.has(e.to) || e.from === e.to))
    throw new Error('Invalid diagram reference');
  return { nodes: [...nodes].map(([id, label]) => ({ id, label })), edges };
}
export function tableRows(table: string): string[][] {
  const rows = table
    .trim()
    .split(/\r?\n/)
    .filter((line) => line.startsWith('|') && line.endsWith('|'))
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    );
  if (
    rows.length < 3 ||
    rows[1]?.some((cell) => !/^:?-+:?$/.test(cell)) ||
    rows.some((row) => row.length !== rows[0]?.length)
  )
    throw new Error('Invalid comparison table');
  return [rows[0] ?? [], ...rows.slice(2)];
}
export function parseComparison(diagram: string, table: string) {
  const parsed = parseDiagram(diagram),
    nodes = new Map(parsed.nodes.map((n) => [n.id, n.label]));
  const rows = tableRows(table);
  const origin = nodes.get('O');
  if (
    !origin ||
    nodes.size !== 5 ||
    parsed.edges.length !== 4 ||
    rows.length !== 3 ||
    rows[0]?.[0] !== 'Path' ||
    rows[0][1] !== origin ||
    rows[0][2] !== 'Result'
  )
    throw new Error('Invalid fixed comparison');
  const paths = (['A', 'B'] as const).map((id) => {
    const step = nodes.get(id + '1'),
      result = nodes.get(id + '2');
    if (
      !step ||
      !result ||
      !parsed.edges.some((e) => e.from === 'O' && e.to === id + '1' && e.path === id) ||
      !parsed.edges.some((e) => e.from === id + '1' && e.to === id + '2' && !e.path)
    )
      throw new Error('Invalid path topology');
    const row = rows.find((r) => r[0] === id);
    if (row?.[1] !== step || row[2] !== result) throw new Error('Comparison diagram/table mismatch');
    return { id, step, result };
  });
  return { origin, paths };
}

/** Private typed intake. Source text remains private; only independently reviewed claims can be published later. */
export interface DraftInteractionCard {
  id: string;
  key: string;
  heading: string;
  title: string;
  comparison: ReturnType<typeof parseComparison>;
  extraDiagrams: Diagram[];
  details: string[][][];
  directions: { modifier: string; target: string; qualification: string; text: string; review: 'draft' }[];
  body: string;
  sourceLines: [number, number];
  review: 'draft';
  publication: 'withheld';
}
export interface InteractionDraft {
  schemaVersion: 2;
  sourceDigest: string;
  review: 'draft';
  publication: 'withheld';
  records: DraftInteractionCard[];
  fixtures: { id: string; scenario: string; expected: string }[];
  sharedSections: { heading: string; text: string }[];
  counts: { pairs: number; directions: number; diagrams: number; fixtures: number };
}
