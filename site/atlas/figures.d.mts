import type { Figures } from '../lib/tte-atlas';
export interface Slide {
  view: number;
  panel: number;
}
export type Axis = 'view' | 'panel';
export function figureAt(entry: Figures['entry'], state: Slide, key: Axis, index: number): Slide;
export function illustrationTitles(entry: Figures['entry'], key: Axis): string[];
export function readIllustration(
  doc: Document,
  entry: Figures['entry'],
  images: Figures['images'],
  base: string,
  key: Axis,
  index: number,
): { svg: SVGSVGElement; value: Element | null; note: string; title: string };
interface Options {
  onFigure?: (selection: Slide, key: Axis) => void;
  base: string;
  id?: string;
  focused?: boolean;
  viewLinks?: boolean;
}
export function renderFigures(
  entry: Figures['entry'],
  images: Figures['images'],
  options: Options,
): { acquisition: string; signal: string };
export function mountFigures(
  root: HTMLElement,
  entry: Figures['entry'],
  images: Figures['images'],
  options: Options,
): () => void;
