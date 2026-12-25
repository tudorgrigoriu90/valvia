/** Source-specific candidate placements, never a clinical approval or release flag. */
import { drawing, MARKS, type Mark } from './geometry';
import type { ImagingManifest } from './views';
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';

export interface DraftFigure {
  id: string;
  method: string;
  frame: string;
  renderSha256: string;
  title: string;
  caption: string;
  evidenceField: string;
  mark: Mark;
  status: 'draft';
}

export function validateDraftFigures(
  input: unknown,
  manifest: ImagingManifest,
  methods: readonly ImagingMethodV2[],
): DraftFigure[] {
  if (!Array.isArray(input)) throw new Error('Invalid candidate figure list');
  const frames = new Map(manifest.views.flatMap((v) => v.frames.map((f) => [f.id, f] as const)));
  const ids = new Set<string>();
  for (const value of input as unknown[]) {
    if (!value || typeof value !== 'object') throw new Error('Invalid candidate figure record');
    const raw = value as Partial<DraftFigure>;
    const frame = frames.get(raw.frame ?? '');
    const method = methods.find((m) => m.id === raw.method);
    if (
      !raw.id ||
      !/^[a-z0-9-]+$/.test(raw.id) ||
      ids.has(raw.id) ||
      raw.status !== 'draft' ||
      !frame ||
      !method ||
      frame.renderSha256 !== raw.renderSha256 ||
      !method.candidateViews.includes(frame.view) ||
      !raw.title?.trim() ||
      !raw.caption?.trim() ||
      !method.facts.some((f) => f.field === raw.evidenceField && f.evidence.some((e) => e.state === 'candidate')) ||
      !raw.mark ||
      !Object.hasOwn(MARKS, raw.mark.kind)
    )
      throw new Error('Invalid or stale candidate figure: ' + String(raw.id));
    // Geometry validation in original viewBox; render never resizes the base artwork itself.
    drawing(raw.mark, frame.viewBox);
    ids.add(raw.id);
  }
  return input as DraftFigure[];
}
