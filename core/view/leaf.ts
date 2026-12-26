import { compareText } from '../compare-text';
/** View model of a leaf page (TS-04.7.2): per block, current values and "Previous recommendations". */
import type { AgeGroup } from '../population/applicability';
import type { ContentBundle, LoadedBlock, LoadedTopic, LoadedValue } from '../content/types';
import { detectDiscrepancies, valueKey } from '../discrepancy/discrepancy';
import { loadedValuesOf } from '../content/walk';
import { previousRecommendations, withoutHistory } from '../history/history';
import { formatValue } from '../values/format';
import { populationLabel } from '../values/population-label';
import { sortCategories, valueCategory, type Category } from '../population/category';

export interface HistoryItem {
  ageGroup: AgeGroup;
  label: string;
  text: string;
  qualifier?: string;
  caveats?: string[];
  /** e.g. 'ASE/EACVI diastolic function 2016 (2016)'. */
  source: string;
  sourceUrl?: string;
  status: 'superseded' | 'withdrawn';
  supersededBy: string | undefined;
}

export interface LeafSection {
  block: LoadedBlock;
  history: HistoryItem[];
  /** True when the block had values but none from a current source remain. */
  noCurrentValue: boolean;
  /** Categories (PO-5) among the current values (empty for blocks without values), in switch order. */
  categories: Category[];
  /** Per current value (in block order): true when another current source differs (TS-04.3.4). */
  differs: boolean[];
  /** Side-by-side comparisons for the discrepancies in this block. */
  comparisons: Comparison[];
}

export interface Comparison {
  ageGroup: AgeGroup;
  label: string;
  entries: { source: string; display: string }[];
}

/** The current values of a section that differ between sources, for value markers. */
export function differingValues(section: LeafSection): ReadonlySet<LoadedValue> {
  const values = loadedValuesOf(section.block, 0).map(({ value }) => value);
  return new Set(values.filter((_value, index) => section.differs[index] === true));
}

/** One entry per source and displayed value; never collapse different numeric values or societies. */
export function uniqueComparisonEntries(entries: Comparison['entries']): Comparison['entries'] {
  const unique = new Map<string, Comparison['entries'][number]>();
  for (const entry of entries) unique.set(JSON.stringify([entry.source, entry.display]), entry);
  return [...unique.values()];
}

/** A discrepancy occurs in each source block; summarize it exactly once at the top. */
export function pageComparisons(sections: readonly LeafSection[]): Comparison[] {
  const unique = new Map<string, Comparison>();
  for (const section of sections)
    for (const comparison of section.comparisons) {
      const entries = uniqueComparisonEntries(comparison.entries);
      const key = JSON.stringify([
        comparison.label,
        comparison.ageGroup,
        entries.map((entry) => JSON.stringify([entry.source, entry.display])).sort(compareText),
      ]);
      unique.set(key, { ...comparison, entries });
    }
  return [...unique.values()];
}

export function leafView(topic: LoadedTopic, bundle: ContentBundle): LeafSection[] {
  const discrepancies = detectDiscrepancies({ ...bundle, topics: new Map([[topic.id, topic]]) });
  const differingKeys = new Set(discrepancies.flatMap((d) => d.entries.map((e) => valueKey(e.topicId, e.path))));
  const sourceLabel = (id: string): string => {
    const source = bundle.sources.get(id);
    return source === undefined ? id : `${source.shortTitle ?? source.title} (${String(source.year)})`;
  };
  return (topic.blocks ?? []).map((original, blockIndex) => {
    const block = withoutHistory(original, bundle.sources);
    const history: HistoryItem[] = [];
    for (const item of previousRecommendations(original, bundle.sources)) {
      const parameter = bundle.parameters.get(item.value.parameter);
      const text = parameter === undefined ? undefined : formatValue(item.value, parameter);
      if (parameter === undefined || text === undefined) continue;
      const qualifier = [item.value.grade, populationLabel(item.value.population)].filter(Boolean).join(' · ');
      history.push({
        ...(qualifier === '' ? {} : { qualifier }),
        ...(item.source.url === undefined ? {} : { sourceUrl: item.source.url }),
        ...(item.value.caveats === undefined || item.value.caveats.length === 0 ? {} : { caveats: item.value.caveats }),
        label: parameter.abbreviation ?? parameter.name,
        ageGroup: item.value.population.ageGroup,
        text,
        source: `${item.source.shortTitle ?? item.source.title} (${String(item.source.year)})`,
        status: item.status,
        supersededBy:
          item.supersededBy === undefined
            ? undefined
            : `${item.supersededBy.shortTitle ?? item.supersededBy.title} (${String(item.supersededBy.year)})`,
      });
    }
    const hadValues = loadedValuesOf(original, 0).length > 0;
    const current = loadedValuesOf(block, 0);
    const noCurrentValue = hadValues && current.length === 0;
    const categories = sortCategories(current.map(({ value }) => valueCategory(value)));
    const currentSet = new Set(current.map(({ value }) => value));
    const originalCurrent = loadedValuesOf(original, blockIndex).filter(({ value }) => currentSet.has(value));
    const differs = originalCurrent.map(({ path }) => differingKeys.has(valueKey(topic.id, path)));
    const comparisons: Comparison[] = discrepancies
      .filter((d) => d.entries.some((e) => e.path[1] === blockIndex))
      .map((d) => {
        const parameter = bundle.parameters.get(d.parameter);
        return {
          label: parameter?.abbreviation ?? parameter?.name ?? d.parameter,
          ageGroup: d.population.ageGroup,
          entries: uniqueComparisonEntries(
            d.entries.map((e) => ({ source: sourceLabel(e.source), display: e.display })),
          ),
        };
      });
    return { block, history, noCurrentValue, categories, differs, comparisons };
  });
}
