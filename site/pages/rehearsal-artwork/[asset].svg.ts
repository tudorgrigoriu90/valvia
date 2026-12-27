import { MVP_LOCKED } from '../../../core/site/mvp';
import type { APIRoute } from 'astro';
import { releaseRehearsal, rehearsalArtwork } from '../../lib/release-rehearsal';
export function getStaticPaths() {
  if (MVP_LOCKED) return [];
  const assets = new Set((releaseRehearsal()?.views ?? []).flatMap((v) => v.frames.map((f) => f.asset)));
  return [...assets].map((asset) => ({ params: { asset: asset.replace(/\.svg$/, '') } }));
}
export const GET: APIRoute = ({ params }) =>
  new Response(new Uint8Array(rehearsalArtwork((params.asset ?? '') + '.svg')), {
    headers: { 'Content-Type': 'image/svg+xml', 'X-Robots-Tag': 'noindex' },
  });
