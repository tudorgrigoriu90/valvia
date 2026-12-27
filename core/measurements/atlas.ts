/** Independent clinical method gate. Never infer method applicability from a parameter ID alone. */
import { createHash } from 'node:crypto';
import type { MeasurementMethod } from '../../schema/generated/measurement';
import type { ContentBundle } from '../content/types';
import { loadedValuesOf } from '../content/walk';
import { blockAgeApplicability } from '../population/applicability';
import { valueCategory } from '../population/category';
import { ALLOWED_ISSUERS, isProstheticEvidence, isReferenceEvidence } from '../sources/registry-rules';

export interface LoadedMethod {
  method: MeasurementMethod;
  svg: string;
}
const FIELDS = ['scope', 'phase', 'timing', 'steps', 'qualityCheck', 'figure'] as const;
export const figureFingerprint = (svg: string) => createHash('sha256').update(svg).digest('hex');
export const figureName = (entry: LoadedMethod) =>
  `${entry.method.figure.asset}-${figureFingerprint(publishedFigure(entry))}`;

/** Hash all clinical and binding fields, then the exact candidate figure UTF-8 bytes. Review itself is excluded. */
export function methodDigest(method: MeasurementMethod, svg: string): string {
  const clinical = Object.fromEntries(Object.entries(method).filter(([key]) => key !== 'review'));
  return createHash('sha256').update(JSON.stringify(clinical)).update('\0').update(svg).digest('hex');
}

// Product-owner exception, 2026-12-23: exact initial pilot candidates may be public
// only as unreviewed previews. A changed record or figure loses preview eligibility.
const previewDigests = new Map([
  ['lvedd-2d-plax-adult', 'd074caa2099cd7550861cf44702658568b489c6b8f73eaa02621a81dd3e53303'],
  ['lavi-biplane-adult', 'd7c4b9645a6b9b58a7f101dbd06436e7333d0d6f116899becd8fbb5f232a28a5'],
  ['tapse-mmode-adult', '7b9386bae6ca0a52e494816bb943ba14855966d0a7d18748bf52cdc26b95357a'],
]);

export function publicPreviewMethod({ method, svg }: LoadedMethod): boolean {
  return method.review.status === 'draft' && previewDigests.get(method.id) === methodDigest(method, svg);
}

/** Label the standalone downloadable preview image too; the clinical candidate bytes remain unchanged. */
export function publishedFigure(entry: LoadedMethod): string {
  if (!publicPreviewMethod(entry)) return entry.svg;
  return entry.svg
    .replace('viewBox="0 0 840 526" width="840" height="526"', 'viewBox="0 -64 840 590" width="840" height="590"')
    .replace(
      '</svg>',
      '<rect x="0" y="-64" width="840" height="64" fill="#ffe698"/><text x="420" y="-38" font-family="Arial, sans-serif" font-size="24" font-weight="700" fill="#4a3400" text-anchor="middle">Not yet clinically reviewed</text><text x="420" y="-12" font-family="Arial, sans-serif" font-size="20" fill="#4a3400" text-anchor="middle">Educational preview · Not for clinical use</text></svg>',
    );
}

// A deliberately small XML grammar for original teaching plates, not an arbitrary SVG sanitizer.
// No declarations, entities, namespaces except the SVG root, CSS, resources, links, animation or scripts.
const tags = new Set([
  'svg',
  'g',
  'title',
  'desc',
  'rect',
  'path',
  'circle',
  'text',
  'line',
  'ellipse',
  'polyline',
  'polygon',
]);
const numeric = /^[-+\d.eE ,]+$/;
const color = /^(?:none|#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6})$/;
const allowedAttributes: Record<string, RegExp> = {
  xmlns: /^http:\/\/www\.w3\.org\/2000\/svg$/,
  viewBox: numeric,
  width: numeric,
  height: numeric,
  x: numeric,
  y: numeric,
  x1: numeric,
  x2: numeric,
  y1: numeric,
  y2: numeric,
  cx: numeric,
  cy: numeric,
  r: numeric,
  rx: numeric,
  ry: numeric,
  points: numeric,
  d: /^[MmZzLlHhVvCcSsQqTtAa0-9eE+.,\s-]+$/,
  fill: color,
  stroke: color,
  'stroke-width': numeric,
  'stroke-dasharray': numeric,
  'stroke-linecap': /^(round|butt|square)$/,
  'stroke-linejoin': /^(round|miter|bevel)$/,
  'font-family': /^(Arial, sans-serif|sans-serif|serif|monospace)$/,
  'font-size': numeric,
  'font-weight': /^(normal|bold|[1-9]00)$/,
  'text-anchor': /^(start|middle|end)$/,
  transform: /^(?:translate|scale|rotate)\([-+\d.eE ,]+\)$/,
  id: /^[a-zA-Z][a-zA-Z0-9_-]*$/,
  role: /^img$/,
  'aria-labelledby': /^[a-zA-Z0-9 _-]+$/,
};
export function safeFigure(svg: string): boolean {
  if (svg.length > 200_000 || svg.includes('&') || svg.includes(']]>')) return false;
  for (const char of svg) {
    const code = char.codePointAt(0) ?? 0;
    if (code < 32 && ![9, 10, 13].includes(code)) return false;
  }
  const tokens = svg.match(/<[^<>]*>|[^<>]+/g) ?? [];
  if (tokens.join('') !== svg) return false;
  const stack: string[] = [];
  let root = false;
  const ids = new Set<string>();
  for (const token of tokens) {
    if (!token.startsWith('<')) {
      if (token.trim() !== '' && !['text', 'title', 'desc'].includes(stack.at(-1) ?? '')) return false;
      continue;
    }
    const closing = /^<\/([a-z]+)>$/.exec(token);
    if (closing) {
      if (stack.pop() !== closing[1]) return false;
      continue;
    }
    const opening = /^<([a-z]+)((?:\s+[a-zA-Z][a-zA-Z-]*="[^"<>]*")*)\s*(\/?)>$/.exec(token);
    const tag = opening?.[1];
    if (!tag || !tags.has(tag)) return false;
    if (stack.length === 0) {
      if (root || tag !== 'svg' || opening[3] === '/') return false;
      root = true;
    } else if (tag === 'svg' || ['text', 'title', 'desc'].includes(stack.at(-1) ?? '')) return false;
    const attrs = new Map<string, string>();
    const attributeText = opening[2] ?? '';
    const pattern = /\s+([a-zA-Z][a-zA-Z-]*)="([^"<>]*)"/y;
    while (pattern.lastIndex < attributeText.length) {
      const match = pattern.exec(attributeText);
      if (!match) return false;
      const name = match[1] ?? '';
      const value = match[2] ?? '';
      if (attrs.has(name) || !Object.hasOwn(allowedAttributes, name) || !allowedAttributes[name]?.test(value))
        return false;
      if (name === 'xmlns' && tag !== 'svg') return false;
      if (name === 'id') {
        if (ids.has(value)) return false;
        ids.add(value);
      }
      attrs.set(name, value);
    }
    if (tag === 'svg' && (attrs.get('xmlns') !== 'http://www.w3.org/2000/svg' || !attrs.has('viewBox'))) return false;
    if (opening[3] !== '/') stack.push(tag);
  }
  return root && stack.length === 0;
}

function hostValues(method: MeasurementMethod, bundle: ContentBundle) {
  const topic = bundle.topics.get(method.referenceAssociation.topic);
  const block = topic?.blocks?.find(({ id }) => id === method.referenceAssociation.block);
  if (
    !topic ||
    !block ||
    topic.status !== 'published' ||
    !['adult', 'both'].includes(blockAgeApplicability(topic, block)) ||
    !['normal-range-table', 'grading-table', 'threshold-list'].includes(block.type)
  )
    return [];
  return loadedValuesOf(block, 0)
    .map(({ value }) => value)
    .filter(
      (value) =>
        value.parameter === method.parameter &&
        value.modality === method.modality &&
        valueCategory(value) === method.age &&
        bundle.sources.get(value.citation.source)?.status === 'current',
    );
}

/** The three named pilot IDs have explicit acquisition conventions in the engineering brief. */
const pilotBindings = new Map([
  [
    'lvedd-2d-plax-adult',
    {
      topic: 'lv-dimensions-and-volumes',
      block: 'normal-values-2d',
      parameter: 'lvedd',
      technique: '2D',
      views: ['plax'],
      sources: ['ase-eacvi-2015-chamber-quantification'],
    },
  ],
  [
    'lavi-biplane-adult',
    {
      topic: 'left-atrium',
      block: 'la-volume-grading',
      parameter: 'la-volume-index',
      technique: '2D',
      views: ['la-focused-a4c', 'la-focused-a2c'],
      sources: ['ase-eacvi-2015-chamber-quantification'],
    },
  ],
  [
    'tapse-mmode-adult',
    {
      topic: 'rv-systolic-function',
      block: 'ase-2025-grading',
      parameter: 'tapse',
      technique: 'M-mode',
      views: ['rv-focused-a4c'],
      sources: ['ase-2025-right-heart', 'ase-eacvi-2015-chamber-quantification'],
    },
  ],
]);

export function checkMethod(method: MeasurementMethod, svg: string | undefined, bundle: ContentBundle): string[] {
  const errors: string[] = [];
  const pilot = pilotBindings.get(method.id);
  if (
    pilot !== undefined &&
    (method.referenceAssociation.topic !== pilot.topic ||
      method.referenceAssociation.block !== pilot.block ||
      method.parameter !== pilot.parameter ||
      method.technique !== pilot.technique ||
      method.requiredViews.length !== pilot.views.length ||
      !pilot.views.every((view) => method.requiredViews.some((required) => required === view)) ||
      !pilot.sources.every((source) => method.evidence.some((citation) => citation.source === source)))
  ) {
    errors.push(
      'Pilot method does not match its specified host, parameter, technique, required views and evidence sources',
    );
  }
  if (!bundle.parameters.get(method.parameter)?.modalities.includes(method.modality))
    errors.push('Unknown or incompatible parameter');
  if (!hostValues(method, bundle).length) errors.push('Host must contain the exact current adult TTE Echo parameter');
  // Reserved independent URLs must not collide with any clinical category, even an unpublished root.
  if (
    [...bundle.topics.values()].some(
      (topic) => topic.parent === null && ['measurement-atlas', 'measurement-figures'].includes(topic.slug),
    )
  )
    errors.push('Measurement Atlas route collides with existing topic');
  for (const evidence of method.evidence) {
    const source = bundle.sources.get(evidence.source);
    if (
      source?.status !== 'current' ||
      source.type === 'z-score-dataset' ||
      isProstheticEvidence(source) ||
      isReferenceEvidence(source) ||
      !source.issuers.some((issuer) => ALLOWED_ISSUERS.has(issuer)) ||
      (source.doi === undefined && source.url === undefined)
    ) {
      errors.push(`Evidence source is not an allowed current linked guideline: ${evidence.source}`);
    }
  }
  for (const field of FIELDS)
    if (!method.evidence.some(({ supports }) => supports.includes(field))) errors.push(`Missing evidence for ${field}`);
  if (svg === undefined || !safeFigure(svg)) errors.push('Missing or unsafe local SVG');
  else if (method.review.status === 'approved' && method.review.digest !== methodDigest(method, svg))
    errors.push('Review digest does not match clinical record and exact figure');
  return errors;
}

export function visibleMethods(entries: Iterable<LoadedMethod>, privatePreview: boolean): LoadedMethod[] {
  return [...entries].filter(
    (entry) => entry.method.review.status === 'approved' || publicPreviewMethod(entry) || privatePreview,
  );
}

/** Both directory and methods derive from one approval-filtered collection. Undefined is the directory root. */
export function atlasRoutes(entries: Iterable<LoadedMethod>, privatePreview: boolean): (string | undefined)[] {
  const visible = visibleMethods(entries, privatePreview);
  return visible.length ? [undefined, ...visible.map(({ method }) => method.id)] : [];
}

/** Stable lookup helpers do not infer technique from a parameter and do not filter on society. */
export function methodsForParameter(entries: Iterable<LoadedMethod>, parameter: string): LoadedMethod[] {
  return [...entries].filter(({ method }) => method.parameter === parameter);
}
export function methodsForView(entries: Iterable<LoadedMethod>, view: string): LoadedMethod[] {
  return [...entries].filter(({ method }) => method.requiredViews.some((v) => v === view));
}
