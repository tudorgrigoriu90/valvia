import { compareText } from '../compare-text';
/** Local-only, sanitized educational rehearsal. Never clinical approval or release authorization. */
import { createHash } from 'node:crypto';
import type { ImagingFrame, ImagingManifest, ImagingView } from './views';
import type { DraftFigure } from './draft-figures';
import type { DraftLabel } from './draft-labels';
import type { DraftSignal } from './draft-signals';
import type { Intake } from './review-queue';
import type { ContentBundle } from '../content/types';
import type { Mark, Point } from './geometry';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
import { stableKey } from '../values/topic-rules';

// Deliberate internal rehearsal allowlist; never promoted by selection, count, or environment flag.
export const REHEARSAL_METHOD_IDS = [
  'lvedd-2d-plax-adult',
  'aortic-dimensions-adult',
  'lavi-biplane-adult',
  'rv-fac-adult',
  'tapse-mmode-adult',
  'mitral-e-a-adult',
  'mitral-annular-e-prime-adult',
  'lvesd-2d-plax-adult',
  'lv-wall-thickness-2d-plax-adult',
  'lv-volumes-biplane-adult',
  'rv-linear-dimensions-adult',
  'ra-size-2d-adult',
  'lv-eccentricity-2d-adult',
  'lv-linear-2d-psax-paediatric',
  'la-ap-diameter-2d-adult',
  'tricuspid-annulus-2d-adult',
  'rv-lv-basal-diameter-adult',
  'rvot-plax-2d-adult',
  'rv-s-prime-tdi-adult',
] as const;

// Rehearsal candidates added after the initial cohort have exact field, figure
// and signal obligations, in addition to the generic acquisition-group gate.
// A paired ratio must not be reduced to the one surviving span.
const REHEARSAL_COMPLETENESS: Record<
  string,
  {
    fields: readonly string[];
    figures: readonly { id: string; frame: string; field: string }[];
    signals: readonly { id: string; field: string }[];
  }
> = {
  'la-ap-diameter-2d-adult': {
    fields: ['placement', 'end-systolic-phase', 'limits'],
    figures: [{ id: 'la-ap-01e', frame: '01E', field: 'placement' }],
    signals: [],
  },
  'tricuspid-annulus-2d-adult': {
    fields: ['placement', 'indexing', 'limits'],
    figures: [{ id: 'tv-annulus-09a', frame: '09A', field: 'placement' }],
    signals: [],
  },
  'rv-lv-basal-diameter-adult': {
    fields: ['rv-basal', 'lv-basal', 'ratio', 'limits'],
    figures: [
      { id: 'rv-lv-rv-basal-09a', frame: '09A', field: 'rv-basal' },
      { id: 'rv-lv-lv-basal-09a', frame: '09A', field: 'lv-basal' },
    ],
    signals: [],
  },
  'rvot-plax-2d-adult': {
    fields: ['placement', 'quality'],
    figures: [{ id: 'rvot-plax-ed-01a', frame: '01A', field: 'placement' }],
    signals: [],
  },
  'rv-s-prime-tdi-adult': {
    fields: ['sample', 'velocity', 'quality'],
    figures: [{ id: 'tdi-rv-lateral-13a', frame: '13A', field: 'sample' }],
    signals: [{ id: 'rv-s-prime-peak', field: 'velocity' }],
  },
};
export type RenderFrame = Pick<
  ImagingFrame,
  'id' | 'view' | 'title' | 'state' | 'variant' | 'renderSha256' | 'asset' | 'viewBox'
>;
export type RenderView = Pick<ImagingView, 'id' | 'title' | 'window'> & { frames: RenderFrame[] };
export interface RehearsalCitation {
  title: string;
  edition: string;
  locator: string;
  url: string;
}
export interface RehearsalField {
  key: string;
  text: string;
  unit?: string;
  sources: RehearsalCitation[];
}
export interface RehearsalReference {
  key: string;
  path: string;
  anchor: string;
  label: string;
  title: string;
  heading: string;
}
export interface RehearsalMethod {
  id: string;
  title: string;
  population: 'adult' | 'paediatric';
  technique: ImagingMethodV2['technique'];
  parameters: string[];
  requiredFrames: ImagingMethodV2['requiredFrames'];
  fields: RehearsalField[];
  figures: DraftFigure[];
  signals: DraftSignal[];
  references: RehearsalReference[];
}
export interface RehearsalView extends RenderView {
  labels: DraftLabel[];
  acquisition: { population: 'adult' | 'paediatric'; text: string; source: RehearsalCitation }[];
}
export interface RehearsalPayload {
  schemaVersion: 1;
  mode: 'local-rehearsal-only';
  baseline: string;
  views: RehearsalView[];
  methods: RehearsalMethod[];
}
export interface SealedRehearsal {
  payload: RehearsalPayload;
  digest: string;
}
export const digestRehearsal = (payload: RehearsalPayload) =>
  createHash('sha256').update(stableKey(payload)).digest('hex');
export function sealRehearsal(payload: RehearsalPayload): SealedRehearsal {
  return { payload, digest: digestRehearsal(payload) };
}
export function verifyRehearsal(raw: unknown): SealedRehearsal {
  if (!raw || typeof raw !== 'object' || !('payload' in raw) || !('digest' in raw))
    throw new Error('Missing local rehearsal seal');
  const payload = raw.payload;
  if (
    !payload ||
    typeof payload !== 'object' ||
    !('mode' in payload) ||
    payload.mode !== 'local-rehearsal-only' ||
    !('schemaVersion' in payload) ||
    payload.schemaVersion !== 1 ||
    !('views' in payload) ||
    !Array.isArray(payload.views) ||
    !('methods' in payload) ||
    !Array.isArray(payload.methods) ||
    !('baseline' in payload) ||
    typeof payload.baseline !== 'string' ||
    !/^[a-f0-9]{40}$/.test(payload.baseline) ||
    typeof raw.digest !== 'string' ||
    Object.keys(raw).sort(compareText).join(',') !== 'digest,payload' ||
    Object.keys(payload).sort(compareText).join(',') !== 'baseline,methods,mode,schemaVersion,views'
  )
    throw new Error('Rehearsal seal or scope mismatch');
  const r = raw as SealedRehearsal;
  if (r.digest !== digestRehearsal(r.payload)) throw new Error('Rehearsal seal or scope mismatch');
  return r;
}
const point = (p: Point): Point => ({ x: p.x, y: p.y });
// Copy only geometry properties explicitly consumed by the renderer. No unknown fields from private authoring records.
function cleanMark(mark: DraftFigure['mark']): DraftFigure['mark'] {
  switch (mark.kind) {
    case 'linear':
    case 'colour-width':
      return { kind: mark.kind, start: point(mark.start), end: point(mark.end), bar: mark.bar };
    case 'pw':
    case 'tdi':
      return {
        kind: mark.kind,
        start: point(mark.start),
        end: point(mark.end),
        focus: point(mark.focus),
        gate: mark.gate,
        bar: mark.bar,
      };
    case 'contour':
    case 'vti':
      return { kind: mark.kind, points: mark.points.map(point) };
    case 'peak':
      return { kind: mark.kind, point: point(mark.point), baselineY: mark.baselineY };
    case 'cw':
      return {
        kind: mark.kind,
        start: point(mark.start),
        end: point(mark.end),
        focus: point(mark.focus),
        radius: mark.radius,
      };
    case 'mmode':
      return { kind: mark.kind, start: point(mark.start), end: point(mark.end), spanX: mark.spanX };
    case 'time-interval':
      return { kind: mark.kind, start: point(mark.start), end: point(mark.end), spanY: mark.spanY };
    case 'deceleration':
      return { kind: mark.kind, start: point(mark.start), fit: point(mark.fit), baselineY: mark.baselineY };
    case 'pisa':
      return { kind: mark.kind, start: point(mark.start), end: point(mark.end), shell: mark.shell.map(point) };
    case 'strain':
      return { kind: mark.kind, points: mark.points.map(point), point: point(mark.point), baselineY: mark.baselineY };
    case 'segment':
      return { kind: mark.kind, points: mark.points.map(point), label: mark.label };
    case 'mmode-cursor':
      return { kind: mark.kind, start: point(mark.start), end: point(mark.end) };
    case 'axis-pair':
      return {
        kind: mark.kind,
        start: point(mark.start),
        end: point(mark.end),
        otherStart: point(mark.otherStart),
        otherEnd: point(mark.otherEnd),
        bar: mark.bar,
      };
  }
}
const cleanFigure = (f: DraftFigure): DraftFigure => ({
  id: f.id,
  method: f.method,
  frame: f.frame,
  renderSha256: f.renderSha256,
  title: f.title,
  caption: f.caption,
  evidenceField: f.evidenceField,
  mark: cleanMark(f.mark),
  status: 'draft',
});
export const cleanSignal = (s: DraftSignal): DraftSignal => ({
  id: s.id,
  method: s.method,
  title: s.title,
  caption: s.caption,
  evidenceField: s.evidenceField,
  status: 'draft',
  calibration: 'none',
  kind: s.kind,
  ...(s.strainPhase === undefined
    ? {}
    : { strainPhase: { reference: s.strainPhase.reference, event: s.strainPhase.event, x: s.strainPhase.x } }),
  bounds: [...s.bounds],
  ...(s.baselineY === undefined ? {} : { baselineY: s.baselineY }),
  traces: s.traces.map((t) => ({
    points: t.points.map(point),
    label: t.label,
    kind: t.kind,
    ...(t.timingRole === undefined ? {} : { timingRole: t.timingRole }),
  })),
  labels: s.labels.map((l) => ({ point: point(l.point), text: l.text })),
  marks: s.marks.map((m) => cleanMark(m) as Mark),
});
const cleanLabel = (l: DraftLabel): DraftLabel => ({
  frame: l.frame,
  renderSha256: l.renderSha256,
  structure: l.structure,
  term: l.term,
  abbreviation: l.abbreviation,
  anchor: point(l.anchor),
  position: point(l.position),
  sourceKey: l.sourceKey,
  sourceLocator: l.sourceLocator,
  status: 'draft',
});
const isHttps = (value: string) => {
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};
const exactLiteral = (actual: unknown, expected: unknown) => actual === expected;
export function projectRehearsal(
  manifest: ImagingManifest,
  intake: Intake,
  bundle: ContentBundle,
  selected: readonly string[],
  baseline: string,
) {
  if (
    !/^[a-f0-9]{40}$/.test(baseline) ||
    !selected.length ||
    new Set(selected).size !== selected.length ||
    selected.some((id) => !REHEARSAL_METHOD_IDS.some((x) => x === id))
  )
    throw new Error('Unexpected rehearsal selection');
  const frames = new Map(manifest.views.flatMap((v) => v.frames.map((f) => [f.id, f] as const)));
  const exactFrames = manifest.views.flatMap((v) => v.frames);
  if (
    !exactLiteral(manifest.schemaVersion, 1) ||
    frames.size !== exactFrames.length ||
    manifest.counts.views !== manifest.views.length ||
    manifest.counts.frames !== exactFrames.length ||
    manifest.counts.drawings !== new Set(exactFrames.map((f) => f.asset)).size ||
    manifest.views.some(
      (v) =>
        !/^\d{2}$/.test(v.id) ||
        v.frames.some(
          (f) =>
            f.view !== v.id ||
            !f.id.startsWith(v.id) ||
            !exactLiteral(f.anatomyReview.status, 'approved') ||
            !exactLiteral(f.anatomyReview.revision, 'v4') ||
            !/^[a-f0-9]{64}$/.test(f.renderSha256) ||
            f.asset !== f.renderSha256 + '.svg' ||
            !exactLiteral(f.viewBox.length, 4) ||
            !f.viewBox.every(Number.isFinite) ||
            f.viewBox[2] <= 0 ||
            f.viewBox[3] <= 0,
        ),
    )
  )
    throw new Error('Unapproved, changed, or inconsistent rehearsal artwork manifest');
  const allViews: RehearsalView[] = manifest.views.map((v) => ({
    id: v.id,
    title: v.title,
    window: v.window,
    frames: v.frames.map((f) => ({
      id: f.id,
      view: f.view,
      title: f.title,
      state: f.state,
      variant: f.variant,
      renderSha256: f.renderSha256,
      asset: f.asset,
      viewBox: [...f.viewBox],
    })),
    labels: (intake.draftLabels ?? [])
      .filter((l) => v.frames.some((f) => f.id === l.frame && f.renderSha256 === l.renderSha256))
      .map(cleanLabel),
    acquisition: (intake.viewHolds.find((h) => h.view === v.id)?.sourceNotes ?? [])
      .filter((n) => n.state === 'source-checked-draft' && isHttps(n.url))
      .map((n) => ({
        population: n.population,
        text: n.text,
        source: { title: n.source, edition: n.edition, locator: n.locator, url: n.url },
      })),
  }));
  const methods: RehearsalMethod[] = [];
  const withheld: { id: string; reason: string }[] = [];
  for (const id of selected) {
    const m = intake.methods.find((m) => m.id === id);
    if (!m || !['adult', 'paediatric'].includes(m.population))
      throw new Error('Unknown or unscoped rehearsal method ' + id);
    const fields: RehearsalField[] = m.facts.flatMap((f) => {
      const sources = f.evidence.flatMap((e) => {
        const source = bundle.sources.get(e.source);
        const url = source?.url ?? (source?.doi ? 'https://doi.org/' + source.doi : '');
        return e.state === 'candidate' &&
          e.rights !== 'held' &&
          source?.status === 'current' &&
          String(source.year) === e.edition &&
          isHttps(url)
          ? [{ title: source.shortTitle ?? source.title, edition: e.edition, locator: e.locator, url }]
          : [];
      });
      // Do not display a partly verified fact as settled. Its private record remains in the queue.
      return sources.length > 0 && sources.length === f.evidence.length
        ? [{ key: f.field, text: f.text, ...(f.unit ? { unit: f.unit } : {}), sources }]
        : [];
    });
    const figures = (intake.draftFigures ?? [])
      .filter(
        (f) =>
          f.method === id &&
          fields.filter((x) => x.key === f.evidenceField).length === 1 &&
          frames.get(f.frame)?.renderSha256 === f.renderSha256,
      )
      .map(cleanFigure);
    const signals = (intake.draftSignals ?? [])
      .filter((s) => s.method === id && fields.filter((x) => x.key === s.evidenceField).length === 1)
      .map(cleanSignal);
    const obligation = REHEARSAL_COMPLETENESS[id];
    const missingObligation =
      obligation &&
      (!obligation.fields.every((key) => fields.filter((f) => f.key === key).length === 1) ||
        !obligation.figures.every(
          (required) =>
            figures.filter(
              (f) => f.id === required.id && f.frame === required.frame && f.evidenceField === required.field,
            ).length === 1,
        ) ||
        !obligation.signals.every(
          (required) => signals.filter((s) => s.id === required.id && s.evidenceField === required.field).length === 1,
        ));
    if (
      missingObligation ||
      !fields.length ||
      !m.requiredFrames.length ||
      !m.requiredFrames.every((g) => g.alternatives.some((f) => figures.some((d) => d.frame === f))) ||
      (m.analysisRequired && !signals.length)
    ) {
      withheld.push({
        id,
        reason:
          'Missing sourced fields, exact required acquisition group, complete method-specific panels, or separate analysis diagram',
      });
      continue;
    }
    const references = m.candidates.flatMap((edge) => {
      const r = intake.inventory.occurrenceDetails.find((o) => o.key === edge.occurrence);
      if (
        !r ||
        !intake.inventory.linkedOccurrenceKeys.includes(r.key) ||
        !r.labelled ||
        !r.reviewed ||
        r.anchor !== edge.returnAnchor ||
        r.parameter !== edge.parameter ||
        r.ages.length !== 1 ||
        r.ages[0] !== m.population ||
        r.modalities.length !== 1 ||
        r.modalities[0] !== 'Echo' ||
        r.techniques.length !== 1 ||
        r.techniques[0] !== 'TTE' ||
        r.sources.length !== 1 ||
        r.sources[0] !== edge.source ||
        !/^(?:[a-z0-9-]+\/)+$/.test(r.path) ||
        r.path.startsWith('//') ||
        String(bundle.sources.get(edge.source)?.year) !== edge.edition ||
        edge.technique !== m.technique ||
        edge.population !== m.population
      )
        return [];
      return [{ key: r.key, path: r.path, anchor: r.anchor, label: r.label, title: r.title, heading: r.heading }];
    });
    methods.push({
      id: m.id,
      title: m.title,
      population: m.population as 'adult' | 'paediatric',
      technique: m.technique,
      parameters: [...m.parameterIds],
      requiredFrames: m.requiredFrames.map(
        (g) =>
          ({
            role: g.role,
            alternatives: g.alternatives.filter((f) => figures.some((d) => d.frame === f)),
          }) as typeof g,
      ),
      fields,
      figures,
      signals,
      references,
    });
  }
  return {
    sealed: sealRehearsal({ schemaVersion: 1, mode: 'local-rehearsal-only', baseline, views: allViews, methods }),
    withheld,
  };
}
