import { bracketSpans } from '../bracket-spans';
/** Explicit educational projection. Private source manuscript and review records never enter the public payload. */
import { createHash } from 'node:crypto';
import { stableKey } from '../values/topic-rules';
import { allCataloguePairs, catalogueKey } from './catalogue';
import { lesion } from './model';
import { inlineText, textBlocks, type Inline } from './private-text';
import type { DraftInteractionCard, InteractionDraft } from './manuscript';

const exact = (a: unknown, b: unknown) => a === b;
export const SOURCE_REGISTER = {
  G: {
    title: 'ESC/EACTS valvular heart disease guideline, 2025',
    role: 'Guideline',
    url: 'https://doi.org/10.1093/eurheartj/ehaf194',
    locator: '§§8–13; diagnostic Table 9; Recommendation Tables 9–12 (separate tables)',
  },
  E: {
    title: 'EACVI consensus on multimodality imaging in multiple valve disease, 2025',
    role: 'Consensus',
    url: 'https://doi.org/10.1093/ehjci/jeaf026',
    locator: 'Tables 1–3, named pair sections and Fig 7',
  },
  A: {
    title: 'ASE/SCMR native regurgitation recommendations, 2017',
    role: 'Consensus',
    url: 'https://doi.org/10.1016/j.echo.2017.01.007',
    locator: '§§II–VII; Table 17 (modifier row, regurgitant target column)',
  },
  S: {
    title: 'EACVI/ASE aortic stenosis focused update, 2017',
    role: 'Consensus',
    url: 'https://www.asecho.org/wp-content/uploads/2017/04/2017ValveStenosisGuideline.pdf',
    locator: 'Peak velocity, mean pressure gradient, continuity area and velocity ratio',
  },
  R: {
    title: 'ASE right heart and pulmonary hypertension recommendations, 2025',
    role: 'Consensus',
    url: 'https://www.asecho.org/wp-content/uploads/2026/08/ASE-Right-Heart-Guidelines-May-2025.pdf',
    locator: 'RVSP measurement and RVOT/pulmonary obstruction discussion',
  },
  P: {
    title: 'ESC/ERS pulmonary hypertension guideline, 2022',
    role: 'Guideline',
    url: 'https://doi.org/10.1093/eurheartj/ehac237',
    locator: '§5.1.5, Fig 5, §8.2.3',
  },
  M: {
    title: 'Mixed valvular heart disease, diagnosis and management, 2025',
    role: 'Expert review',
    url: 'https://doi.org/10.1093/eurheartj/ehaf116',
    locator: 'Valve-specific sections and Table 4; use G for guideline recommendations',
  },
  O: {
    title: 'Outcomes of moderate mixed aortic valve stenosis and regurgitation, 2026',
    role: 'Observational research',
    url: 'https://doi.org/10.1093/eurheartj/ehaf791',
    locator: 'Results; associations, not treatment benefit',
  },
  B: {
    title: 'EACVI Textbook of Echocardiography, 2017 (Unger and Maurer)',
    role: 'Textbook',
    locator: 'Ch 39, opening p. 317, Box 39.1 and Table 39.1',
  },
  T: {
    title: 'ASE rheumatic heart disease recommendations, 2023',
    role: 'Consensus',
    url: 'https://www.asecho.org/wp-content/uploads/2023/01/PIIS0894731722005211.pdf#page=14',
    locator: 'Tricuspid valve section',
  },
  S09: {
    title: 'EAE/ASE stenosis recommendations, 2009',
    role: 'Consensus',
    url: 'https://academic.oup.com/ehjcimaging/article/10/1/1/2465462',
    locator: '§§IV–V, right-sided anatomy and measurement only',
  },
  H: {
    title: 'ESC adult congenital heart disease guidance, 2020',
    role: 'Guideline',
    url: 'https://doi.org/10.1093/eurheartj/ehaa554',
    locator: '§4.8.3, RVOT diagnostic work-up; no transfer of congenital treatment criteria',
  },
  C: {
    title: 'Chronic pulmonary regurgitation and LV preload in repaired tetralogy of Fallot',
    role: 'Population-specific research',
    url: 'https://pubmed.ncbi.nlm.nih.gov/29019299/',
    locator: 'Mechanistic evidence in repaired congenital anatomy only',
  },
  F: {
    title: 'Conservation of volume, derived from ASE/SCMR',
    role: 'Derived illustration',
    url: 'https://doi.org/10.1016/j.echo.2017.01.007',
    locator: '§VII; fixed assumptions, not a clinical cut-off',
  },
  I: {
    title: 'Conditional physiological inference',
    role: 'Derived explanation',
    locator: 'See accompanying source(s); no guideline recommendation class',
  },
} as const;
export type SourceKey = keyof typeof SOURCE_REGISTER;
export type EducationalInline = Inline & { source?: SourceKey };
export type EducationalBlock =
  | { kind: 'heading' | 'paragraph' | 'item'; parts: EducationalInline[] }
  | { kind: 'table'; rows: EducationalInline[][][] };
export interface EducationalCard {
  id: string;
  key: string;
  heading: string;
  title: string;
  comparison: DraftInteractionCard['comparison'];
  extraDiagrams: DraftInteractionCard['extraDiagrams'];
  details: string[][][];
  directions: { modifier: string; target: string; qualification: string; parts: EducationalInline[] }[];
  explanation: EducationalBlock[];
  sourceKeys: SourceKey[];
  specialist: boolean;
}
export interface EducationalPayload {
  schemaVersion: 1;
  scope: 'educational-draft';
  clinicalReviewed: false;
  baseline: string;
  sourceRegisterDigest: string;
  cards: EducationalCard[];
  shared: { heading: string; blocks: EducationalBlock[] }[];
}
export interface EducationalSeal {
  digest: string;
  payload: EducationalPayload;
}
const sourceKey = (s: string): s is SourceKey => Object.hasOwn(SOURCE_REGISTER, s);
const sourcePattern = /(?<![A-Za-z0-9.])(?:S09|[GEASRPMOBTHCFI])(?=$|[\s,./\]·])/g;
const disallowed =
  /(?:drive\.google\.com|chatgpt\.com|\.valvia-reports|sourceLines|Internal provenance|<script|javascript:|file:\/\/)/i;
const safeHref = (href: string) => {
  const u = new URL(href);
  return (
    u.protocol === 'https:' &&
    !u.username &&
    !u.password &&
    ['doi.org', 'www.asecho.org', 'academic.oup.com', 'pubmed.ncbi.nlm.nih.gov'].includes(u.hostname)
  );
};
function sourcesIn(text: string): SourceKey[] {
  return [...new Set([...text.matchAll(sourcePattern)].map((m) => m[0]).filter(sourceKey))];
}
function citationParts(raw: string): EducationalInline[] {
  const out: EducationalInline[] = [];
  for (const i of inlineText(raw)) {
    if (i.href) {
      if (!safeHref(i.href)) throw new Error('Unapproved external citation');
      out.push(i);
      continue;
    }
    let offset = 0;
    for (const span of bracketSpans(i.text)) {
      const inside = span.inside;
      if (!sourcesIn(inside).length) continue;
      if (span.start > offset) out.push({ text: i.text.slice(offset, span.start) });
      out.push({ text: ' [' });
      let cursor = 0;
      for (const match of inside.matchAll(sourcePattern)) {
        const key = match[0];
        if (!sourceKey(key)) continue;
        if (match.index > cursor) out.push({ text: inside.slice(cursor, match.index) });
        out.push({ text: key, source: key });
        cursor = match.index + key.length;
      }
      if (cursor < inside.length) out.push({ text: inside.slice(cursor) });
      out.push({ text: ']' });
      offset = span.end;
    }
    if (offset < i.text.length) out.push({ text: i.text.slice(offset) });
  }
  return out;
}
const blocks = (body: string, cardOnly = false): EducationalBlock[] =>
  textBlocks(body, cardOnly).map((b) =>
    b.kind === 'table'
      ? { kind: b.kind, rows: b.rows.map((row) => row.map(citationParts)) }
      : { kind: b.kind, parts: citationParts(b.text) },
  );
const cloneComparison = (card: DraftInteractionCard) => ({
  origin: card.comparison.origin,
  paths: card.comparison.paths.map((p) => ({ id: p.id, step: p.step, result: p.result })),
});
const sourceRegisterDigest = () => createHash('sha256').update(stableKey(SOURCE_REGISTER)).digest('hex');
export const digestEducational = (payload: EducationalPayload) =>
  createHash('sha256').update(stableKey(payload)).digest('hex');
export function projectEducational(draft: InteractionDraft, baseline: string): EducationalSeal {
  if (
    draft.counts.pairs !== 28 ||
    draft.counts.directions !== 56 ||
    draft.counts.diagrams !== 29 ||
    draft.counts.fixtures !== 30 ||
    !exact(draft.publication, 'withheld')
  )
    throw new Error('Invalid original private inventory');
  const cards = draft.records.map((card) => {
    const sourceKeys = [
      ...new Set(
        [...bracketSpans(card.body)]
          .filter((span) => card.body[span.end] !== '(')
          .flatMap((span) => sourcesIn(span.inside)),
      ),
    ];
    // VI05 has no individual inline locators in the two directional paragraphs; preserve its explicit adjacent sources.
    if (card.id === 'VI05') sourceKeys.push('S', 'E', 'G', 'P');
    if (!sourceKeys.length) throw new Error('Missing source mapping ' + card.id);
    const directions = card.directions.map((d) => ({
      modifier: d.modifier,
      target: d.target,
      qualification: d.qualification,
      parts: citationParts(d.text),
    }));
    return {
      id: card.id,
      key: card.key,
      heading: card.heading,
      title: card.title,
      comparison: cloneComparison(card),
      extraDiagrams: card.extraDiagrams.map((d) => ({
        nodes: d.nodes.map((n) => ({ id: n.id, label: n.label })),
        edges: d.edges.map((e) => ({ from: e.from, to: e.to, ...(e.path ? { path: e.path } : {}) })),
      })),
      details: card.details.map((t) => t.map((r) => [...r])),
      directions,
      explanation: blocks(card.body, true),
      sourceKeys: [...new Set(sourceKeys)],
      specialist: ['VI11', 'VI12', 'VI13', 'VI14', 'VI27', 'VI28'].includes(card.id),
    };
  });
  const shared = draft.sharedSections
    .filter((s) => /^[2-6]\. /.test(s.heading))
    .map((s) => ({ heading: s.heading, blocks: blocks(s.text) }));
  const payload: EducationalPayload = {
    schemaVersion: 1,
    scope: 'educational-draft',
    clinicalReviewed: false,
    baseline,
    sourceRegisterDigest: sourceRegisterDigest(),
    cards,
    shared,
  };
  const seal = { payload, digest: digestEducational(payload) };
  return verifyEducational(seal);
}
export function verifyEducational(raw: unknown): EducationalSeal {
  if (!raw || typeof raw !== 'object' || !('payload' in raw) || !('digest' in raw))
    throw new Error('Missing educational interaction seal');
  const seal = raw as EducationalSeal,
    p = seal.payload;
  if (
    !exact(p.schemaVersion, 1) ||
    !exact(p.scope, 'educational-draft') ||
    !exact(p.clinicalReviewed, false) ||
    !/^[a-f0-9]{40}$/.test(p.baseline) ||
    p.sourceRegisterDigest !== sourceRegisterDigest() ||
    !Array.isArray(p.cards) ||
    p.cards.length !== 28 ||
    !Array.isArray(p.shared) ||
    p.shared.length !== 5 ||
    seal.digest !== digestEducational(p) ||
    disallowed.test(JSON.stringify(p))
  )
    throw new Error('Invalid educational projection');
  const keys = new Set(allCataloguePairs().map((pair) => catalogueKey(...pair)));
  let diagrams = 0;
  const verifyParts = (parts: EducationalInline[]) => {
    if (
      !Array.isArray(parts) ||
      parts.some(
        (i) =>
          typeof i.text !== 'string' ||
          (i.href !== undefined && !safeHref(i.href)) ||
          (i.source !== undefined && !sourceKey(i.source)),
      )
    )
      throw new Error('Invalid public text');
  };
  const verifyBlocks = (bs: EducationalBlock[]) => {
    for (const b of bs) {
      if (b.kind === 'table') {
        for (const row of b.rows) for (const parts of row) verifyParts(parts);
      } else verifyParts(b.parts);
    }
  };
  for (const [index, c] of p.cards.entries()) {
    if (
      c.id !== 'VI' + String(index + 1).padStart(2, '0') ||
      !keys.delete(c.key) ||
      !c.sourceKeys.length ||
      c.sourceKeys.some((k) => !sourceKey(k)) ||
      c.directions.length !== 2 ||
      new Set(c.directions.map((d) => d.target)).size !== 2 ||
      c.comparison.paths.map((a) => a.id).join(',') !== 'A,B'
    )
      throw new Error('Invalid pair identity ' + c.id);
    for (const d of c.directions) {
      const a = lesion(d.modifier),
        b = lesion(d.target);
      if (!a || !b || catalogueKey(a, b) !== c.key) throw new Error('Invalid directional evidence');
      if (
        d.qualification.startsWith('[') &&
        sourcesIn(d.qualification).includes('A') &&
        !['AR', 'MR', 'TR', 'PR'].includes(d.target)
      )
        throw new Error('ASE Table 17 evidence assigned to stenotic target');
      verifyParts(d.parts);
    }
    verifyBlocks(c.explanation);
    diagrams += 1 + c.extraDiagrams.length;
  }
  if (keys.size || diagrams !== 29) throw new Error('Incomplete educational catalogue');
  p.shared.forEach((s) => {
    verifyBlocks(s.blocks);
  });
  return seal;
}
