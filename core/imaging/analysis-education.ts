/** Standalone signal-analysis educational previews. They are never represented as complete acquisition methods. */
import { createHash } from 'node:crypto';
import { stableKey } from '../values/topic-rules';
import type { ContentBundle } from '../content/types';
import type { Intake } from './review-queue';
import { cleanSignal, type RehearsalField } from './release-projection';
import type { DraftSignal } from './draft-signals';
const exact = (a: unknown, b: unknown) => a === b;
export interface AnalysisPanel {
  signal: DraftSignal;
  guidance: RehearsalField;
}
export interface AnalysisGroup {
  id: string;
  title: string;
  population: 'adult';
  technique: string;
  panels: AnalysisPanel[];
}
export interface AnalysisPayload {
  schemaVersion: 1;
  scope: 'analysis-only-educational-draft';
  clinicalReviewed: false;
  baseline: string;
  groups: AnalysisGroup[];
}
export interface AnalysisSeal {
  digest: string;
  payload: AnalysisPayload;
}
export const digestAnalysis = (p: AnalysisPayload) => createHash('sha256').update(stableKey(p)).digest('hex');
export function projectAnalysis(
  intake: Intake,
  bundle: ContentBundle,
  completeMethods: readonly string[],
  baseline: string,
) {
  const groups: AnalysisGroup[] = [];
  const withheld: { id: string; reason: string }[] = [];
  for (const method of intake.methods) {
    if (
      method.population !== 'adult' ||
      !exact(method.route, 'TTE') ||
      !exact(method.modality, 'Echo') ||
      completeMethods.includes(method.id)
    )
      continue;
    const signals = (intake.draftSignals ?? []).filter((s) => s.method === method.id);
    if (!signals.length) continue;
    const panels: AnalysisPanel[] = [];
    for (const signal of signals) {
      const matching = method.facts.filter((f) => f.field === signal.evidenceField);
      if (matching.length !== 1) {
        withheld.push({ id: signal.id, reason: 'Missing unique source-specific analysis fact' });
        continue;
      }
      const f = matching[0];
      if (!f) throw new Error('Missing matching fact');
      const sources = f.evidence.flatMap((e) => {
        const source = bundle.sources.get(e.source);
        const url = source?.url ?? (source?.doi ? 'https://doi.org/' + source.doi : '');
        return e.state === 'candidate' &&
          e.rights !== 'held' &&
          source?.status === 'current' &&
          String(source.year) === e.edition &&
          url.startsWith('https://')
          ? [{ title: source.shortTitle ?? source.title, edition: e.edition, locator: e.locator, url }]
          : [];
      });
      if (
        !sources.length ||
        sources.length !== f.evidence.length ||
        !exact(signal.calibration, 'none') ||
        !exact(signal.status, 'draft')
      ) {
        withheld.push({
          id: signal.id,
          reason: 'Exact current source, uncalibrated analysis or draft status unresolved',
        });
        continue;
      }
      panels.push({
        signal: cleanSignal(signal),
        guidance: { key: f.field, text: f.text, ...(f.unit ? { unit: f.unit } : {}), sources },
      });
    }
    if (panels.length)
      groups.push({ id: method.id, title: method.title, population: 'adult', technique: method.technique, panels });
  }
  const payload: AnalysisPayload = {
    schemaVersion: 1,
    scope: 'analysis-only-educational-draft',
    clinicalReviewed: false,
    baseline,
    groups,
  };
  return { seal: verifyAnalysis({ payload, digest: digestAnalysis(payload) }), withheld };
}
export function verifyAnalysis(raw: unknown): AnalysisSeal {
  if (!raw || typeof raw !== 'object' || !('payload' in raw) || !('digest' in raw))
    throw new Error('Missing analysis-only draft seal');
  const seal = raw as AnalysisSeal,
    p = seal.payload;
  if (
    !exact(p.schemaVersion, 1) ||
    !exact(p.scope, 'analysis-only-educational-draft') ||
    !exact(p.clinicalReviewed, false) ||
    !/^[a-f0-9]{40}$/.test(p.baseline) ||
    !Array.isArray(p.groups) ||
    !p.groups.length ||
    seal.digest !== digestAnalysis(p) ||
    /drive\.google\.com|chatgpt\.com|\.valvia-reports|sourceLines|<script|javascript:/i.test(JSON.stringify(p))
  )
    throw new Error('Invalid analysis-only draft seal');
  const groupIds = new Set<string>(),
    panelIds = new Set<string>();
  for (const g of p.groups) {
    if (!/^[a-z0-9-]+$/.test(g.id) || groupIds.has(g.id) || !exact(g.population, 'adult') || !g.panels.length)
      throw new Error('Invalid analysis group');
    groupIds.add(g.id);
    for (const { signal, guidance } of g.panels) {
      if (
        signal.method !== g.id ||
        panelIds.has(signal.id) ||
        !exact(signal.status, 'draft') ||
        !exact(signal.calibration, 'none') ||
        signal.evidenceField !== guidance.key ||
        !guidance.sources.length ||
        guidance.sources.some((s) => !s.locator || !s.edition || !s.url.startsWith('https://'))
      )
        throw new Error('Invalid source-specific analysis panel');
      panelIds.add(signal.id);
    }
  }
  return seal;
}
