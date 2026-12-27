import type { Figures } from '../lib/tte-atlas';
interface Options {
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
