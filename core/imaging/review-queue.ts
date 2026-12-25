/** One private queue across views, frame annotations, methods and coverage dispositions. */
import type { ImagingManifest } from './views';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
import type { buildCoverageInventory } from './coverage';
import { digestRecord, indexReview, type ReviewNode } from './review';
import { validateDraftComponents, type DraftComponent } from './draft-components';
import type { DraftSignal } from './draft-signals';
import type { DraftAcquisitionSchematic } from './draft-acquisition-schematic';
import type { DraftColour } from './draft-colour';
import type { DraftLabel } from './draft-labels';
import type { DraftFigure } from './draft-figures';
import { acquisitionSourceKey, type AcquisitionNote } from './acquisition';
export type { AcquisitionNote } from './acquisition';
export interface Intake {
  methods: ImagingMethodV2[];
  draftFigures?: DraftFigure[];
  draftLabels?: DraftLabel[];
  draftColour?: DraftColour[];
  draftAcquisitionSchematics?: DraftAcquisitionSchematic[];
  draftSignals?: DraftSignal[];
  draftComponents?: DraftComponent[];
  inventory: ReturnType<typeof buildCoverageInventory>;
  viewHolds: {
    view: string;
    title: string;
    frames: string[];
    hold: string;
    owner: string;
    sourceNotes?: AcquisitionNote[];
  }[];
}
export interface QueueItem {
  id: string;
  kind: ReviewNode['kind'];
  title: string;
  state: 'held' | 'draft';
  reason: string;
  owner: string;
  digest: string;
  frame?: string;
  method?: string;
}
type Pending = Omit<QueueItem, 'digest'>;
export function buildReviewQueue(manifest: ImagingManifest, intake: Intake) {
  const nodes: ReviewNode[] = [];
  const pending: Pending[] = [];
  const add = (n: ReviewNode, item?: Omit<Pending, 'id' | 'kind'>) => {
    nodes.push(n);
    if (item) pending.push({ id: n.id, kind: n.kind, ...item });
  };
  for (const view of manifest.views) {
    for (const frame of view.frames) {
      add({ id: 'frame:' + frame.id, kind: 'frame', payload: frame, dependencies: [], status: 'draft' });
      const labels = intake.draftLabels?.filter((l) => l.frame === frame.id) ?? [];
      add(
        {
          id: 'label:' + frame.id,
          kind: 'label',
          payload: {
            frame: frame.id,
            regions: [],
            reason: 'No independently reviewed label region supplied',
            ...(labels.length ? { labels } : {}),
          },
          dependencies: ['frame:' + frame.id, ...new Set(labels.map((l) => 'source:' + l.sourceKey))],
          status: 'held',
        },
        {
          title: frame.id + ' · ' + frame.title,
          state: 'held',
          reason: labels.length
            ? 'Draft teaching callouts are placed; independently review visibility, landmarks and exact regions. These are not quiz targets.'
            : 'Supply exact visible structures, landmarks and reviewed hit regions for this approved unlabelled anatomy.',
          owner: 'echo-sme',
          frame: frame.id,
        },
      );
      add(
        {
          id: 'quiz:' + frame.id,
          kind: 'quiz',
          payload: { frame: frame.id, questions: [], reason: 'No reviewed quiz truth' },
          dependencies: ['label:' + frame.id],
          status: 'held',
        },
        {
          title: frame.id + ' · Practice',
          state: 'held',
          reason: 'No independently reviewed and unambiguous regions or answer set.',
          owner: 'echo-sme',
          frame: frame.id,
        },
      );
    }
  }
  for (const view of intake.viewHolds) {
    add(
      {
        id: 'acquisition:' + view.view,
        kind: 'acquisition',
        payload: view,
        dependencies: [
          ...new Set(
            view.frames
              .map((f) => 'frame:' + f)
              .concat((view.sourceNotes ?? []).map((e) => 'source:' + acquisitionSourceKey(e))),
          ),
        ],
        status: 'held',
      },
      { title: 'View ' + view.view + ' · ' + view.title, state: 'held', reason: view.hold, owner: view.owner },
    );
  }
  const evidence = new Map<string, { source: string; edition: string }>();
  for (const method of intake.methods)
    for (const fact of method.facts)
      for (const e of fact.evidence) evidence.set(e.source + '-' + e.edition, { source: e.source, edition: e.edition });
  for (const view of intake.viewHolds)
    for (const e of view.sourceNotes ?? [])
      evidence.set(acquisitionSourceKey(e), { source: e.source, edition: e.edition });
  for (const [key, e] of evidence)
    add(
      { id: 'source:' + key, kind: 'source', payload: e, dependencies: [], status: 'held' },
      {
        title: e.source + ' · ' + e.edition,
        state: 'held',
        reason: 'Confirm exact edition, locators, scope and reuse rights; source metadata is not clinical approval.',
        owner: 'source-reviewer',
      },
    );
  const components = validateDraftComponents(intake.draftComponents ?? [], intake.methods);
  for (const method of intake.methods) {
    const componentLinks = components.filter((c) => c.derived === method.id);
    const deps = [
      ...new Set(
        method.requiredFrames
          .flatMap((group) => group.alternatives.map((f) => 'frame:' + f))
          .concat(method.facts.flatMap((f) => f.evidence.map((e) => 'source:' + e.source + '-' + e.edition)))
          .concat(componentLinks.map((c) => 'figure:' + c.method)),
      ),
    ];
    add(
      {
        id: 'method:' + method.id,
        kind: 'method',
        payload: componentLinks.length ? { ...method, componentLinks } : method,
        dependencies: deps,
        status: method.lifecycle,
      },
      {
        title: method.title,
        state: method.lifecycle,
        reason: method.holds.map((h) => h.field + ': ' + h.reason).join(' · '),
        owner: 'echo-sme',
        method: method.id,
      },
    );
    const figures = intake.draftFigures?.filter((f) => f.method === method.id) ?? [];
    const signals = intake.draftSignals?.filter((s) => s.method === method.id) ?? [];
    const colour = intake.draftColour?.filter((c) => c.method === method.id) ?? [];
    const conceptual = intake.draftAcquisitionSchematics?.filter((s) => s.method === method.id) ?? [];
    add(
      {
        id: 'figure:' + method.id,
        kind: 'figure',
        payload: {
          method: method.id,
          analysisRequired: method.analysisRequired,
          mark: null,
          ...(figures.length ? { figures } : {}),
          ...(signals.length ? { signals } : {}),
          ...(colour.length ? { colour } : {}),
          ...(conceptual.length ? { conceptual } : {}),
        },
        dependencies: [
          'method:' + method.id,
          ...new Set(
            method.requiredFrames
              .flatMap((group) => group.alternatives.map((f) => 'label:' + f))
              .concat(figures.map((f) => 'frame:' + f.frame)),
          ),
        ],
        status: 'held',
      },
      {
        title: method.title + ' · Overlay / analysis',
        state: 'held',
        reason:
          figures.length || signals.length || colour.length
            ? 'Actual source-specific candidate figures are available; placement, completeness and signal evidence still require review.'
            : 'No reviewed geometry or independent signal supplied. Do not copy synthetic selector coordinates.',
        owner: 'echo-sme',
        method: method.id,
      },
    );
    for (const [i, edge] of method.candidates.entries())
      add(
        {
          id: 'edge:' + method.id + '-' + String(i + 1),
          kind: 'edge',
          payload: edge,
          dependencies: ['method:' + method.id, 'figure:' + method.id],
          status: 'held',
        },
        {
          title: method.title + ' · Exact reference candidate',
          state: 'held',
          reason: 'Verify acquisition scope, source edition and exact occurrence; legacy pilot remains independent.',
          owner: 'echo-sme',
          method: method.id,
        },
      );
  }
  for (const p of intake.inventory.parameters)
    add(
      { id: 'parameter:' + p.id, kind: 'method', payload: p, dependencies: [], status: 'held' },
      { title: p.name, state: 'held', reason: p.reason, owner: 'echo-sme' },
    );
  const graph = indexReview(nodes);
  const items = pending.map((item) => ({ ...item, digest: digestRecord(item.id, graph) }));
  return { nodes, items };
}
