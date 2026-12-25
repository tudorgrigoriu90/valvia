import type { APIRoute } from 'astro';
import { isReleaseRehearsal } from '../../lib/release-rehearsal';
import { atlasEntries } from '../../lib/measurements';
import { figureName, publishedFigure } from '../../../core/measurements/atlas';

export function getStaticPaths() {
  if (isReleaseRehearsal()) return [];
  const figures = new Map(atlasEntries().map((entry) => [figureName(entry), publishedFigure(entry)]));
  return [...figures].map(([asset, svg]) => ({ params: { asset }, props: { svg } }));
}
export const GET: APIRoute<{ svg: string }> = ({ props }) =>
  new Response(props.svg, { headers: { 'Content-Type': 'image/svg+xml; charset=utf-8' } });
