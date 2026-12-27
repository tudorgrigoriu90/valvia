import { compareText } from '../compare-text';
/** Private authoring inventory. No new acquisition associations are inferred from names or units. */
import type { ContentBundle } from '../content/types';
import { loadedValuesOf } from '../content/walk';
import { publicPreviewMethod } from '../measurements/atlas';
import { publicMethod, type Join, type ReferenceOccurrence } from '../measurements/reference-join';

interface Cell {
  key: string;
  kind: 'topic' | 'prosthetic';
  parameter: string;
  modality: string;
  age: string;
  source: string;
  locator: { table?: string; figure?: string; section?: string; page?: string };
}
interface ManualMapping {
  key: string;
  kind: 'algorithm' | 'note' | 'reference-table' | 'criteria' | 'parameter-method';
  reason: string;
}

export function buildCoverageInventory(
  bundle: ContentBundle,
  join: Join & { occurrences: readonly ReferenceOccurrence[] },
) {
  const cells: Cell[] = [];
  const manualMappings: ManualMapping[] = [];
  const addManual = (key: string, kind: ManualMapping['kind']) =>
    manualMappings.push({ key, kind, reason: 'Explicit clinician mapping and acquisition scope required' });
  for (const topic of bundle.topics.values()) {
    for (const [index, block] of (topic.blocks ?? []).entries()) {
      const key = `${topic.id}/${block.id}`;
      for (const { value, path } of loadedValuesOf(block, index)) {
        cells.push({
          key: `${topic.id}/${path.join('/')}`,
          kind: 'topic',
          parameter: value.parameter,
          modality: value.modality,
          age: value.population.ageGroup,
          source: value.citation.source,
          locator: value.citation.locator,
        });
      }
      if (block.type === 'note' || block.type === 'reference-note') addManual(key, 'note');
      if (block.type === 'algorithm-reference') addManual(key, 'algorithm');
      if (block.type === 'criteria-checklist') addManual(key, 'criteria');
      if (block.type === 'reference-table')
        for (const row of block.rows) addManual(`${key}/${row.id}`, 'reference-table');
    }
  }
  for (const model of bundle.prosthetics.values()) {
    for (const [sizeIndex, size] of model.sizes.entries()) {
      for (const [valueIndex, value] of size.values.entries()) {
        cells.push({
          key: `prosthetic/${model.id}/${String(sizeIndex)}/${String(valueIndex)}`,
          kind: 'prosthetic',
          parameter: value.parameter,
          modality: value.modality,
          age: value.population.ageGroup,
          source: value.citation.source,
          locator: value.citation.locator,
        });
      }
    }
  }
  const referenceOccurrences = join.occurrences.map((o) => o.key).sort(compareText);
  const linkedOccurrenceKeys = [...join.forward.keys()].sort(compareText);
  const observed = new Set(cells.map((c) => c.parameter));
  const invalidEdges = linkedOccurrenceKeys.filter((key) => !referenceOccurrences.includes(key));
  const parameters = [...bundle.parameters.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((parameter) => {
      if (parameter.method) addManual(parameter.id, 'parameter-method');
      const methods = [...bundle.measurements.values()].filter((entry) => entry.method.parameter === parameter.id);
      const linked = join.occurrences.filter((o) => o.parameter === parameter.id && join.forward.has(o.key));
      const approved = methods.filter((entry) => publicMethod(entry) && !publicPreviewMethod(entry));
      const preview = methods.filter(publicPreviewMethod);
      const occurrences = cells.filter((c) => c.parameter === parameter.id);
      const echo = parameter.modalities.includes('Echo');
      const disposition = approved.length
        ? 'reviewed-method'
        : preview.length
          ? 'legacy-preview'
          : echo
            ? 'held'
            : 'outside-echo';
      const reason = approved.length
        ? 'Independently reviewed eligible method; other occurrences still require exact matching'
        : preview.length
          ? 'Existing digest-bound pilot only; replacement requires separate clinical review'
          : !echo
            ? 'Registry specifies only non-echo modality; no TTE association permitted'
            : occurrences.length
              ? 'Method, scope, source and geometry have not been independently reviewed'
              : 'No structured observation; narrative/unused ID requires clinician inventory mapping';
      return {
        id: parameter.id,
        name: parameter.name,
        unit: parameter.unit,
        quantity: parameter.quantity,
        registryMethodNote: parameter.method ?? '',
        modalities: parameter.modalities,
        disposition,
        reason,
        cellCount: occurrences.length,
        referenceOccurrenceCount: join.occurrences.filter((o) => o.parameter === parameter.id).length,
        linkedOccurrenceCount: linked.length,
        methodIds: methods.map((entry) => entry.method.id).sort(compareText),
      };
    });
  return {
    registeredParameters: parameters.length,
    distinctObservedParameters: observed.size,
    parameters,
    cells: cells.sort((a, b) => a.key.localeCompare(b.key)),
    referenceOccurrences,
    occurrenceDetails: [...join.occurrences].sort((a, b) => a.key.localeCompare(b.key)),
    linkedOccurrenceKeys,
    unclassifiedParameters: [...observed].filter((id) => !bundle.parameters.has(id)).sort(compareText),
    invalidEdges,
    manualMappings: manualMappings.sort((a, b) => a.key.localeCompare(b.key)),
    unlinkedReferenceOccurrences: join.gaps,
    orphanMethods: [...bundle.measurements.values()]
      .filter(publicMethod)
      .filter((entry) => !join.reverse.has(entry.method.id))
      .map((entry) => entry.method.id)
      .sort(compareText),
  };
}
