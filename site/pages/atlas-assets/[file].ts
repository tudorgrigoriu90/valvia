import type { APIRoute } from 'astro';
import { approvedAtlas, atlasFiles, atlasAsset } from '../../lib/tte-atlas';
export function getStaticPaths() {
  return approvedAtlas() ? atlasFiles().map((file) => ({ params: { file } })) : [];
}
const types: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  png: 'image/png',
  svg: 'image/svg+xml',
  json: 'application/json',
};
export const GET: APIRoute = ({ params }) => {
  const file = params.file ?? '';
  return new Response(atlasAsset(file, import.meta.env.BASE_URL), {
    headers: { 'Content-Type': types[file.split('.').pop() ?? ''] ?? 'application/octet-stream' },
  });
};
