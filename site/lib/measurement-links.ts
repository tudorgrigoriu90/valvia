import { compareText } from '../../core/compare-text';
import { joinReferences, type Binding, type ReferenceOccurrence } from '../../core/measurements/reference-join';
import { blockHeading } from '../../core/navigation/block-heading';
import { parameterAnchorBlocks, rowAnchors } from '../../core/navigation/anchors';
import { leafView } from '../../core/view/leaf';
import { buildGradingTable, buildNormalRangeTable, buildThresholdList } from '../../core/values/table';
import type { LoadedValue } from '../../core/content/types';
import { getContent } from './content';

export const occurrenceKey = (topic: string, block: string, anchor: string) => [topic, block, anchor].join('/');
export const rowId = (block: string, parameter: string, index: number, legacy?: string) =>
  legacy ?? block + '--' + parameter + '--' + String(index + 1);
const baseBinding = { age: 'adult', modality: 'Echo', route: 'TTE' } as const;
/** Initial exact associations already established by the Atlas pilot. Other instances of the same
 * parameter have no verified method pairing yet; leave plain text and report them for review.
 */
const bindings = new Map<string, Binding>([
  [
    'lv-dimensions-and-volumes/normal-values-2d/p-lvedd',
    {
      ...baseBinding,
      parameter: 'lvedd',
      technique: '2D',
      views: ['plax'],
      phase: 'End-diastole',
      convention: 'endocardial-linear-inner-span',
      source: 'ase-eacvi-2015-chamber-quantification',
    },
  ],
  [
    'left-atrium/la-volume-grading/p-la-volume-index',
    {
      ...baseBinding,
      parameter: 'la-volume-index',
      technique: '2D',
      views: ['la-focused-a4c', 'la-focused-a2c'],
      phase: 'End of ventricular systole',
      convention: 'biplane-disk-summation',
      source: 'ase-eacvi-2015-chamber-quantification',
    },
  ],
  [
    'rv-systolic-function/ase-2025-grading/ase-2025-grading--tapse--1',
    {
      ...baseBinding,
      parameter: 'tapse',
      technique: 'M-mode',
      views: ['rv-focused-a4c'],
      phase: 'End-diastole to peak systole',
      convention: 'lateral-annular-longitudinal-excursion',
      source: 'ase-2025-right-heart',
    },
  ],
]);
const conventions = new Map([
  ['lvedd-2d-plax-adult', 'endocardial-linear-inner-span'],
  ['lavi-biplane-adult', 'biplane-disk-summation'],
  ['tapse-mmode-adult', 'lateral-annular-longitudinal-excursion'],
]);
const unique = (values: string[]) => [...new Set(values)].sort(compareText);
let cached: ReturnType<typeof build> | undefined;
function build() {
  const { bundle, navigation } = getContent();
  const occurrences: ReferenceOccurrence[] = [];
  for (const topic of navigation.visibleNodes()) {
    const sections = leafView(topic, bundle);
    const anchors = parameterAnchorBlocks(sections.filter((s) => !s.noCurrentValue).map((s) => s.block));
    for (const { block, noCurrentValue } of sections) {
      const add = (anchor: string, parameter: string, label: string, values: LoadedValue[], labelled = true) => {
        occurrences.push({
          key: occurrenceKey(topic.id, block.id, anchor),
          topic: topic.id,
          block: block.id,
          anchor,
          path: navigation.urlPath(topic.id),
          title: topic.title,
          heading: blockHeading(block),
          parameter,
          label,
          ages: unique(values.map((v) => v.population.ageGroup)),
          modalities: unique(values.map((v) => v.modality)),
          techniques: unique(values.map((v) => v.technique ?? 'unspecified')),
          sources: unique(values.map((v) => v.citation.source)),
          labelled,
          reviewed: topic.status === 'published',
        });
      };
      if (!noCurrentValue && (block.type === 'grading-table' || block.type === 'normal-range-table')) {
        const table =
          block.type === 'grading-table'
            ? buildGradingTable(block, bundle.parameters)
            : buildNormalRangeTable(block, bundle.parameters);
        const ids = rowAnchors(
          table.rows.map((row) => row.parameter.id),
          block.id,
          anchors,
        );
        table.rows.forEach((row, i) => {
          add(
            rowId(block.id, row.parameter.id, i, ids[i]),
            row.parameter.id,
            row.label,
            row.cells.flat().map((entry) => entry.value),
          );
        });
      } else if (!noCurrentValue && block.type === 'threshold-list') {
        const items = buildThresholdList(block, bundle.parameters).items;
        const ids = rowAnchors(
          items.map((item) => item.value.parameter),
          block.id,
          anchors,
        );
        items.forEach((item, i) => {
          add(rowId(block.id, item.value.parameter, i, ids[i]), item.value.parameter, item.label, [item.value]);
        });
      } else if (block.type === 'criteria-checklist') {
        block.criteria.forEach((c, i) => {
          (c.values ?? []).forEach((v, j) => {
            add(
              block.id + '--criterion--' + String(i + 1) + '--' + String(j + 1),
              v.parameter,
              bundle.parameters.get(v.parameter)?.name ?? v.parameter,
              [v],
              false,
            );
          });
        });
      }
    }
  }
  // The explicit sidecar establishes TTE only for the precise reviewed occurrence when legacy value
  // metadata simply lacks route. Do NOT treat an unspecified technique as a general wildcard.
  for (const occurrence of occurrences)
    if (bindings.has(occurrence.key) && occurrence.techniques.every((t) => t === 'unspecified'))
      occurrence.techniques = ['TTE'];
  const joined = joinReferences(occurrences, bindings, bundle.measurements.values(), conventions);
  return { occurrences, ...joined, registeredParameters: bundle.parameters.size };
}
export function measurementLinks() {
  return (cached ??= build());
}
