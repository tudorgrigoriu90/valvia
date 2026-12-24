import type { APIRoute } from 'astro';
import { privateManifest, privateArtwork } from '../../lib/private-imaging';
export function getStaticPaths() {
  const assets = new Set((privateManifest()?.views ?? []).flatMap((v) => v.frames.map((f) => f.asset)));
  return [...assets].map((asset) => ({ params: { asset: asset.replace(/\.svg$/, '') } }));
}
export const GET: APIRoute = ({ params }) =>
  new Response(new Uint8Array(privateArtwork((params.asset ?? '') + '.svg')), {
    headers: { 'Content-Type': 'image/svg+xml', 'X-Robots-Tag': 'noindex' },
  });
