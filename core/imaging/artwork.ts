import { compareText } from '../compare-text';
/** Strict importer for the approved anatomy collection; not a general-purpose SVG sanitizer.
 * Isolate render bytes as img resources, never inject SVG markup into DOM.
 */
import { SaxesParser } from 'saxes';
const NS = 'http://www.w3.org/2000/svg';
const tags = new Set([
  'svg',
  'path',
  'stop',
  'g',
  'linearGradient',
  'clipPath',
  'defs',
  'ellipse',
  'title',
  'radialGradient',
  'mask',
  'rect',
]);
const number = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?$/;
const color = /^(?:none|#[0-9a-f]{3}|#[0-9a-f]{6})$/i;
const fragment = /^url\(#([A-Za-z][A-Za-z0-9_-]*)\)$/;
const idSyntax = /^[A-Za-z][A-Za-z0-9_-]*$/;
const dimension = /^[-+]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][-+]?\d+)?%?$/;
const simpleNumeric = new Set(['opacity', 'stroke-width', 'stop-opacity', 'cx', 'cy', 'rx', 'ry', 'width', 'height']);
const gradientNumeric = new Set(['x1', 'y1', 'x2', 'y2', 'offset']);
export type ViewBox = readonly [number, number, number, number];
export function parseViewBox(raw: string): ViewBox {
  const fields = raw.trim().split(/[ ,]+/);
  const vals = fields.map(Number);
  if (
    fields.length !== 4 ||
    !fields.every((v) => number.test(v)) ||
    !vals.every(Number.isFinite) ||
    (vals[2] ?? 0) <= 0 ||
    (vals[3] ?? 0) <= 0
  )
    throw new Error('Invalid artwork viewBox');
  return [Number(fields[0]), Number(fields[1]), Number(fields[2]), Number(fields[3])];
}
export function validateArtwork(svg: string): { viewBox: ViewBox; ids: string[] } {
  const fail = (why: string): never => {
    throw new Error('Invalid approved artwork: ' + why);
  };
  if (svg.length > 250_000 || svg.includes('&') || /<!|<\?/.test(svg)) fail('unsupported declaration, entity or size');
  const ids = new Map<string, string>();
  const refs: { value: string; allowed: string[] }[] = [];
  const stack: string[] = [];
  let viewBox: ViewBox | undefined;
  const parser = new SaxesParser({ xmlns: true });
  parser.on('error', () => fail('XML syntax'));
  parser.on('text', (value) => {
    if (value.trim() && stack.at(-1) !== 'title') fail('unexpected text');
  });
  parser.on('opentag', (tag) => {
    const name = tag.local;
    if (
      tag.uri !== NS ||
      tag.prefix ||
      !tags.has(name) ||
      (stack.length === 0 ? name !== 'svg' || viewBox !== undefined : name === 'svg' || stack.at(-1) === 'title')
    )
      fail('element ' + name);
    for (const attr of Object.values(tag.attributes)) {
      const { name: key, value } = attr;
      if (key === 'xmlns') {
        if (name !== 'svg' || value !== NS) fail('namespace');
        continue;
      }
      if (attr.prefix || attr.uri) fail('namespaced attribute');
      if (key === 'id') {
        if (!idSyntax.test(value) || ids.has(value)) fail('duplicate or invalid id');
        ids.set(value, name);
        continue;
      }
      if (key === 'viewBox') {
        if (name !== 'svg') fail('nested viewBox');
        viewBox = parseViewBox(value);
        continue;
      }
      if (simpleNumeric.has(key) && number.test(value) && Number.isFinite(Number(value))) continue;
      if (gradientNumeric.has(key) && dimension.test(value)) continue;
      if (key === 'd' && /^[MmZzLlHhVvCcSsQqTtAa0-9eE+.,\s-]+$/.test(value)) continue;
      if (key === 'transform' && /^(?:(?:matrix|translate|scale|rotate)\([-+\d.eE ,]+\)\s*)+$/.test(value)) continue;
      if ((key === 'stroke-linecap' || key === 'stroke-linejoin') && value === 'round') continue;
      if (key === 'fill-rule' && value === 'evenodd') continue;
      if (key === 'gradientUnits' && value === 'userSpaceOnUse') continue;
      if (['fill', 'stroke', 'stop-color'].includes(key) && color.test(value)) continue;
      const referenced = fragment.exec(value)?.[1];
      if (referenced && ['fill', 'stroke', 'clip-path', 'mask'].includes(key)) {
        refs.push({
          value: referenced,
          allowed:
            key === 'clip-path' ? ['clipPath'] : key === 'mask' ? ['mask'] : ['linearGradient', 'radialGradient'],
        });
        continue;
      }
      fail('attribute ' + key);
    }
    if (name === 'svg' && !viewBox) fail('missing viewBox');
    stack.push(name);
  });
  parser.on('closetag', () => {
    stack.pop();
  });
  parser.write(svg).close();
  for (const ref of refs)
    if (!ref.allowed.includes(ids.get(ref.value) ?? '')) fail('unresolved or incompatible fragment: ' + ref.value);
  if (!viewBox) return fail('missing root');
  return { viewBox, ids: [...ids.keys()].sort(compareText) };
}
