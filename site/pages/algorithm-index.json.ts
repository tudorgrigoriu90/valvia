import { pathwayIndex } from '../lib/reference-index';
import { contentVersion } from '../../core/site/version';
export const GET = () =>
  new Response(JSON.stringify({ version: contentVersion(process.env), entries: pathwayIndex() }), {
    headers: { 'Content-Type': 'application/json' },
  });
