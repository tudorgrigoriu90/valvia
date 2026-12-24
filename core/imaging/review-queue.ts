/** One private queue across views, frame annotations, methods and coverage dispositions. */
import type { ImagingManifest } from './views';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';
import type { buildCoverageInventory } from './coverage';
import { digestRecord, indexReview, type ReviewNode } from './review';
export interface AcquisitionNote {
  view: string;
  text: string;
  source: string;
  edition: string;
  locator: string;
  url: string;
  state: string;
  hold: string;
}
export interface Intake {
  methods: ImagingMethodV2[];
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
      add(
        {
          id: 'label:' + frame.id,
          kind: 'label',
          payload: { frame: frame.id, regions: [], reason: 'No independently reviewed label region supplied' },
          dependencies: ['frame:' + frame.id],
          status: 'held',
        },
        {
          title: frame.id + ' · ' + frame.title,
          state: 'held',
          reason:
            'Supply exact visible structures, landmarks and reviewed hit regions for this approved unlabelled anatomy.',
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
              .concat((view.sourceNotes ?? []).map((e) => 'source:ase-2019-comprehensive-tte-' + e.edition)),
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
      evidence.set('ase-2019-comprehensive-tte-' + e.edition, { source: e.source, edition: e.edition });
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
  for (const method of intake.methods) {
    const deps = [
      ...new Set(
        method.requiredFrames
          .flatMap((group) => group.alternatives.map((f) => 'frame:' + f))
          .concat(method.facts.flatMap((f) => f.evidence.map((e) => 'source:' + e.source + '-' + e.edition))),
      ),
    ];
    add(
      { id: 'method:' + method.id, kind: 'method', payload: method, dependencies: deps, status: method.lifecycle },
      {
        title: method.title,
        state: method.lifecycle,
        reason: method.holds.map((h) => h.field + ': ' + h.reason).join(' · '),
        owner: 'echo-sme',
        method: method.id,
      },
    );
    add(
      {
        id: 'figure:' + method.id,
        kind: 'figure',
        payload: { method: method.id, analysisRequired: method.analysisRequired, mark: null },
        dependencies: [
          'method:' + method.id,
          ...method.requiredFrames.flatMap((group) => group.alternatives.map((f) => 'label:' + f)),
        ],
        status: 'held',
      },
      {
        title: method.title + ' · Overlay / analysis',
        state: 'held',
        reason: 'No reviewed geometry or independent signal supplied. Do not copy synthetic selector coordinates.',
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
