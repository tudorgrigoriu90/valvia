/**
 * Prosthetic valve catalogue (CH-80, decision PO-9): the ASE 2024 appendix values arranged as position →
 * bioprosthetic / mechanical / transcatheter → manufacturer (as printed) → model → size table. Lookup only: values are
 * shown exactly as published and nothing is computed for a patient.
 */
import type { Parameter } from '../../schema/generated/parameter';
import type { ProstheticValve } from '../../schema/generated/prosthetic';
import type { LoadedExpectedValue, LoadedProsthetic } from '../content/types';

export type CatalogueGroupId = 'bioprosthetic' | 'mechanical' | 'transcatheter';

const POSITIONS: readonly { id: ProstheticValve['position']; label: string }[] = [
  { id: 'aortic', label: 'Aortic' },
  { id: 'mitral', label: 'Mitral' },
  { id: 'tricuspid', label: 'Tricuspid' },
  { id: 'pulmonary', label: 'Pulmonary' },
];
const GROUPS: readonly { id: CatalogueGroupId; label: string }[] = [
  { id: 'bioprosthetic', label: 'Bioprosthetic' },
  { id: 'mechanical', label: 'Mechanical' },
  { id: 'transcatheter', label: 'Transcatheter' },
];
const OTHER = { id: 'other', label: 'Other or not specified' };

export function catalogueGroup(type: ProstheticValve['type']): CatalogueGroupId {
  if (type === 'mechanical') return 'mechanical';
  if (type === 'transcatheter') return 'transcatheter';
  return 'bioprosthetic';
}

export const slugify = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const modelSlug = (valve: LoadedProsthetic): string => slugify(valve.model ?? valve.name);

export interface CatalogueManufacturer {
  id: string;
  label: string;
  models: LoadedProsthetic[];
}
export interface CatalogueGroup {
  id: CatalogueGroupId;
  label: string;
  count: number;
  manufacturers: CatalogueManufacturer[];
}
export interface CataloguePosition {
  id: ProstheticValve['position'];
  label: string;
  count: number;
  groups: CatalogueGroup[];
}

const byLabel = (a: { label: string }, b: { label: string }): number =>
  a.label.localeCompare(b.label, 'en', { sensitivity: 'base' });

export function buildCatalogue(valves: readonly LoadedProsthetic[]): CataloguePosition[] {
  return POSITIONS.map((position) => {
    const inPosition = valves.filter((v) => v.position === position.id);
    const groups = GROUPS.flatMap((group) => {
      const inGroup = inPosition.filter((v) => catalogueGroup(v.type) === group.id);
      if (inGroup.length === 0) return [];
      const manufacturers = new Map<string, CatalogueManufacturer>();
      for (const valve of inGroup) {
        const label = valve.manufacturer ?? OTHER.label;
        const id = valve.manufacturer === undefined ? OTHER.id : slugify(valve.manufacturer);
        const entry = manufacturers.get(id) ?? { id, label, models: [] };
        entry.models.push(valve);
        manufacturers.set(id, entry);
      }
      const sorted = [...manufacturers.values()]
        .map((m) => ({
          ...m,
          models: [...m.models].sort((a, b) => (a.model ?? a.name).localeCompare(b.model ?? b.name)),
        }))
        .sort((a, b) => (a.id === OTHER.id ? 1 : b.id === OTHER.id ? -1 : byLabel(a, b)));
      return [{ ...group, count: inGroup.length, manufacturers: sorted }];
    });
    return { ...position, count: inPosition.length, groups };
  });
}

const OPERATORS = { '<': '<', '<=': '≤', '>': '>', '>=': '≥' } as const;

export function formatExpected(value: LoadedExpectedValue): string {
  const n = (field: 'mean' | 'sd' | 'median' | 'q1' | 'q3' | 'value'): string =>
    value.published[field] ?? String(value[field]);
  switch (value.statistic) {
    case 'mean-sd':
      return `${n('mean')} ± ${n('sd')}`;
    case 'mean': {
      const observation = value.studyObservation;
      if (observation?.measurementN === 1 || observation?.groupN === 1) return `Single observation: ${n('mean')}`;
      return observation === undefined ? n('mean') : `Sample mean: ${n('mean')}`;
    }
    case 'median-iqr':
      return `${n('median')} (${n('q1')}–${n('q3')})`;
    case 'model-estimate':
      return `Model estimate: ${n('value')}`;
    case 'threshold':
      return `${OPERATORS[value.operator ?? '<']} ${n('value')}`;
  }
}

export function sizeLabel(size: string): string {
  return /^\d+(?:-\d+)?$/.test(size) ? `${size.replace('-', '–')} mm` : size;
}

export interface ModelColumn {
  parameter: string;
  label: string;
  name: string;
  unit: string;
}
export interface ModelCell {
  text: string;
  footnotes: number[];
  /** Keep original citation attached to cells on multi-source models (including copied or printed rows). */
  citation?: LoadedExpectedValue['citation'];
  studyObservation?: LoadedExpectedValue['studyObservation'];
}
export interface ModelRow {
  /** Stable row anchor, e.g. 'size-26' (audit 20); a size printed in several rows adds the setting. */
  id: string;
  /** Size as printed in the source, e.g. '26', 'M (23)', 'All'. */
  rawSize: string;
  size: string;
  setting: string | undefined;
  cells: (ModelCell | undefined)[];
  studyEvidence?: true;
  studyReviewed?: true;
}
export interface ModelTable {
  columns: ModelColumn[];
  rows: ModelRow[];
  footnotes: string[];
}

/**
 * One value per parameter, in the source table's column order: each size lists its values left to right, so a parameter
 * that comes after another in any size comes after it in the table (topological order, ties by first appearance).
 */
function orderedByColumn(valve: LoadedProsthetic): LoadedExpectedValue[] {
  const first = new Map<string, LoadedExpectedValue>();
  const after = new Map<string, Set<string>>();
  for (const size of valve.sizes) {
    size.values.forEach((value, index) => {
      if (!first.has(value.parameter)) first.set(value.parameter, value);
      const before = after.get(value.parameter) ?? new Set<string>();
      for (const earlier of size.values.slice(0, index))
        if (earlier.parameter !== value.parameter) before.add(earlier.parameter);
      after.set(value.parameter, before);
    });
  }
  const result: LoadedExpectedValue[] = [];
  const pending = [...first.keys()];
  while (pending.length > 0) {
    const index = pending.findIndex((p) => [...(after.get(p) ?? [])].every((q) => !pending.includes(q)));
    const [next] = pending.splice(index === -1 ? 0 : index, 1);
    const value = next === undefined ? undefined : first.get(next);
    if (value !== undefined) result.push(value);
  }
  return result;
}

export function modelTable(valve: LoadedProsthetic, parameters: ReadonlyMap<string, Parameter>): ModelTable {
  const columns: ModelColumn[] = [];
  const footnotes: string[] = [];
  for (const value of orderedByColumn(valve)) {
    if (columns.some((c) => c.parameter === value.parameter)) continue;
    const parameter = parameters.get(value.parameter);
    columns.push({
      parameter: value.parameter,
      label: parameter?.abbreviation ?? parameter?.name ?? value.parameter,
      name: parameter?.name ?? value.parameter,
      unit: value.unit,
    });
  }
  const rows: ModelRow[] = [];
  const mixedSources =
    new Set(valve.sizes.flatMap((size) => size.values.map((value) => value.citation.source))).size > 1;
  for (const size of valve.sizes) {
    const settings = [...new Set(size.values.map((v) => v.setting))];
    for (const setting of settings) {
      const cells = columns.map((column): ModelCell | undefined => {
        const value = size.values.find((v) => v.parameter === column.parameter && v.setting === setting);
        if (value === undefined) return undefined;
        const unit = value.unit === column.unit ? '' : ` ${value.unit}`;
        const notes = (value.caveats ?? []).map((caveat) => {
          const index = footnotes.indexOf(caveat);
          if (index >= 0) return index + 1;
          footnotes.push(caveat);
          return footnotes.length;
        });
        const observation = value.studyObservation;
        const counts = [
          observation?.measurementN === undefined ? undefined : `measurement n=${String(observation.measurementN)}`,
          observation?.groupN === undefined ? undefined : `group n=${String(observation.groupN)}`,
          observation?.implantedN === undefined ? undefined : `implants n=${String(observation.implantedN)}`,
          observation?.meanFollowupMonths === undefined
            ? undefined
            : `mean follow-up ${String(observation.meanFollowupMonths)} months`,
        ].filter((count) => count !== undefined);
        const countLabel = counts.length === 0 ? '' : ` (${counts.join('; ')})`;
        return {
          text: `${formatExpected(value)}${unit}${countLabel}`,
          footnotes: notes,
          ...(mixedSources ? { citation: value.citation } : {}),
          ...(observation === undefined ? {} : { studyObservation: observation }),
        };
      });
      const studyEvidence = size.values.some(
        (value) => value.setting === setting && value.studyObservation !== undefined,
      );
      const studyReviewed =
        studyEvidence &&
        size.values
          .filter((value) => value.setting === setting && value.studyObservation !== undefined)
          .every((value) => value.studyObservation?.reviewStatus === 'reviewed');
      rows.push({
        id: '',
        rawSize: size.size,
        size: sizeLabel(size.size),
        setting,
        cells,
        ...(studyEvidence ? { studyEvidence: true as const } : {}),
        ...(studyReviewed ? { studyReviewed: true as const } : {}),
      });
    }
  }
  return { columns, rows: withAnchors(rows), footnotes };
}

function withAnchors(rows: ModelRow[]): ModelRow[] {
  const used = new Set<string>();
  return rows.map((row) => {
    const repeated = rows.filter((other) => other.rawSize === row.rawSize).length > 1;
    const base = `size-${slugify(repeated ? `${row.rawSize} ${row.setting ?? 'not specified'}` : row.rawSize)}`;
    let id = base;
    for (let n = 2; used.has(id); n += 1) id = `${base}-${String(n)}`;
    used.add(id);
    return { ...row, id };
  });
}

/** The number of a size printed as one number ('26') or a letter with one number ('M (23)'); never a range. */
const singleSize = (raw: string): string | undefined =>
  /^(\d+)$|^[A-Z]{1,3} \((\d+)\)$/.exec(raw)?.slice(1).find(Boolean);

/** Search index of single-number sizes and their row anchors (audit 20), e.g. '23=size-23;26=size-26'. */
export function sizeIndex(rows: readonly ModelRow[]): string {
  return rows
    .flatMap((row) => {
      const number = singleSize(row.rawSize);
      return number === undefined ? [] : [`${number}=${row.id}`];
    })
    .join(';');
}

export interface TableSection {
  setting: string | undefined;
  rows: ModelRow[];
}

/**
 * Cohort sections for a model table (native vs valve-in-valve, audit 20): consecutive rows with the same setting.
 * Undefined when the table has one setting, or when settings interleave (each row then keeps its own label).
 */
export function tableSections(rows: readonly ModelRow[]): TableSection[] | undefined {
  const sections: TableSection[] = [];
  for (const row of rows) {
    const last = sections.at(-1);
    if (last !== undefined && last.setting === row.setting) last.rows.push(row);
    else sections.push({ setting: row.setting, rows: [row] });
  }
  const settings = new Set(sections.map((section) => section.setting)).size;
  return settings > 1 && settings === sections.length ? sections : undefined;
}

export interface CataloguePage {
  kind: 'position' | 'group' | 'manufacturer' | 'model';
  /** URL segments below the catalogue topic, e.g. ['aortic', 'bioprosthetic', 'abbott', 'epic']. */
  segments: string[];
  position: CataloguePosition;
  group: CatalogueGroup | undefined;
  manufacturer: CatalogueManufacturer | undefined;
  valve: LoadedProsthetic | undefined;
}

/** Every catalogue page in browsing order; model slugs are made unique within their manufacturer. */
export function cataloguePages(catalogue: readonly CataloguePosition[]): CataloguePage[] {
  const pages: CataloguePage[] = [];
  const none = { group: undefined, manufacturer: undefined, valve: undefined };
  for (const position of catalogue) {
    pages.push({ kind: 'position', segments: [position.id], position, ...none });
    for (const group of position.groups) {
      pages.push({ kind: 'group', segments: [position.id, group.id], position, ...none, group });
      for (const manufacturer of group.manufacturers) {
        const base = [position.id, group.id, manufacturer.id];
        pages.push({ kind: 'manufacturer', segments: base, position, group, manufacturer, valve: undefined });
        const used = new Set<string>();
        for (const valve of manufacturer.models) {
          let slug = modelSlug(valve);
          for (let n = 2; used.has(slug); n += 1) slug = `${modelSlug(valve)}-${String(n)}`;
          used.add(slug);
          pages.push({ kind: 'model', segments: [...base, slug], position, group, manufacturer, valve });
        }
      }
    }
  }
  return pages;
}
