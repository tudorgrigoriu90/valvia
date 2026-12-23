import type { APIRoute } from 'astro';
import { getFinderIndex } from '../../lib/finder';

export function getStaticPaths() {
  const index = getFinderIndex();
  return [{ params: { version: index.version }, props: { body: index.json } }];
}

export const GET: APIRoute = ({ props }) =>
  new Response(String(props.body), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
