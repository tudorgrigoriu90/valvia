import type { ViewBox } from './artwork';
export interface ImagingFrame {
  id: string;
  view: string;
  title: string;
  state: string;
  variant: string;
  collection: string;
  baseFrame: string;
  sourceSha256: string;
  renderSha256: string;
  asset: string;
  viewBox: ViewBox;
  anatomyReview: { status: 'approved'; date: string; revision: 'v4' };
  annotationReview: 'unreviewed';
}
export interface ImagingView {
  id: string;
  title: string;
  window: string;
  frames: ImagingFrame[];
}
export interface ImagingManifest {
  schemaVersion: 1;
  views: ImagingView[];
  counts: { views: number; frames: number; drawings: number };
  clinicalReview: string;
}
const aliases: Readonly<Record<string, string>> = {
  plax: '01',
  'la-focused-a4c': '15',
  'la-focused-a2c': '16',
  'rv-focused-a4c': '13',
};
export const WINDOWS = ['Parasternal', 'Apical', 'Subcostal', 'Suprasternal', 'Additional'] as const;
export function viewId(raw: string): string | undefined {
  return /^(0[1-9]|[1-3][0-9]|4[0-6])$/.test(raw) ? raw : Object.hasOwn(aliases, raw) ? aliases[raw] : undefined;
}
export function defaultFrame(view: ImagingView): ImagingFrame | undefined {
  return view.frames.find((f) => f.variant === 'Teaching') ?? view.frames[0];
}
export function selectFrame(
  view: ImagingView,
  requested: string | undefined,
): { frame?: ImagingFrame; error?: string } {
  const frame = requested === undefined ? defaultFrame(view) : view.frames.find((f) => f.id === requested);
  return frame
    ? { frame }
    : { error: 'The requested frame is unavailable for this view. Select one of the listed frames.' };
}
