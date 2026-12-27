/** Server-only, occurrence-specific joins for approved TTE guides. */
import type { ReferenceOccurrence } from '../../core/measurements/reference-join';
import { leafView } from '../../core/view/leaf';
import { buildThresholdList } from '../../core/values/table';
import { getContent } from './content';
import { occurrenceKey, measurementLinks } from './measurement-links';
import { methodBindings, gaps } from './method-bindings';
import { targetFor } from './method-targets';
import { approvedAtlas, atlasIndex } from './tte-atlas';

type Decision =
  'exact' | 'alternatives' | 'criterion' | 'other-modality' | 'tee' | 'protocol' | 'missing' | 'context' | 'review';

export interface MethodOccurrence extends ReferenceOccurrence {
  codes: string[];
  status: Decision;
  reason: string;
}

const constraint = (status: Decision, reason: string) => ({ status, reason, codes: [] as string[] });

/**
 * A repeated abbreviated label can describe different acquisition methods even inside a
 * single block. These source settings protect, for example, PW vs tissue Doppler MPI if
 * a source editor reorders two rows with the same parameter and anchor family.
 */
const requiredQualifier = new Map([
  ['rv-systolic-function/abnormality-thresholds/p-tricuspid-annular-s-prime', 'Pulsed-wave tissue Doppler.'],
  ['rv-systolic-function/abnormality-thresholds/p-rv-mpi', 'Pulsed Doppler.'],
  ['rv-systolic-function/abnormality-thresholds/abnormality-thresholds--rv-mpi--8', 'Tissue Doppler.'],
  ['exercise-echo-in-valvular-disease/valvular-cut-offs/p-mitral-mean-gradient', 'Mitral stenosis · exercise (ESE)'],
]);

function qualifiers(row: ReferenceOccurrence, index: number) {
  const { bundle } = getContent();
  const topic = bundle.topics.get(row.topic);
  const block = topic && leafView(topic, bundle).find((section) => section.block.id === row.block)?.block;
  if (block?.type !== 'threshold-list') return [];
  const item = buildThresholdList(block, bundle.parameters).items[index];
  if (item?.value.parameter !== row.parameter) return [];
  return [item.setting, ...(item.value.caveats ?? [])];
}

function scopeMatches(row: ReferenceOccurrence, code: string, population: string) {
  // Stress is a separate acquisition. ESC's dobutamine block omits its technique field.
  const stress = code.startsWith('X') || code === 'V04';
  if (row.techniques.length !== 1) return false;
  const [technique] = row.techniques;
  if (technique === 'stress' ? !stress : technique !== 'unspecified' && technique !== 'TTE') return false;
  if (
    stress &&
    technique !== 'stress' &&
    !(code === 'X06' && row.topic === 'classical-low-flow-low-gradient-as' && row.block === 'dobutamine-stress')
  )
    return false;
  if (row.ages.length !== 1) return false;
  const [age] = row.ages;
  switch (population) {
    case 'Adult TTE':
      return age === 'adult';
    case 'Paediatric TTE':
      return age === 'paediatric';
    case 'Neonatal TTE':
    case 'Congenital & neonatal TTE':
      return age === 'paediatric' && row.topic === 'neonatal-targeted-echocardiography';
    case 'Congenital TTE':
      return age === 'adult' || age === 'paediatric';
    default:
      return false;
  }
}

function decide(
  row: ReferenceOccurrence,
  index: number,
  populations: ReadonlyMap<string, string>,
): Pick<MethodOccurrence, 'status' | 'reason' | 'codes'> {
  if (!row.labelled) return constraint('criterion', 'Inline criterion without a standalone measurement label.');
  if (row.modalities.length !== 1 || row.modalities[0] !== 'Echo')
    return constraint('other-modality', row.modalities.join(' / ') + ' reference outside TTE.');
  if (row.techniques.includes('TEE')) return constraint('tee', 'TEE criterion outside TTE.');
  const binding = methodBindings[row.topic + '/' + row.block];
  const decision = binding?.routes[row.anchor];
  if (!decision || row.sources.length !== 1 || row.sources[0] !== binding.source)
    return constraint('review', 'Occurrence or source edition has no explicit decision.');
  if (Object.hasOwn(gaps, decision)) {
    return constraint(
      decision === 'protocol' ? 'protocol' : decision === 'missing' ? 'missing' : 'context',
      gaps[decision as keyof typeof gaps],
    );
  }
  const qualifier = requiredQualifier.get(row.key);
  if (qualifier && !qualifiers(row, index).includes(qualifier))
    return constraint('review', 'The acquisition qualifier has changed.');
  const codes = decision.split('+');
  for (const code of codes) {
    if (!scopeMatches(row, code, populations.get(code) ?? ''))
      return constraint('review', 'Age, modality or technique mismatch for ' + code);
    if (!targetFor(code, row.parameter, row.topic))
      return constraint('review', 'Missing exact illustrated target for ' + code);
  }
  return { status: codes.length > 1 ? 'alternatives' : 'exact', reason: '', codes };
}

function collect() {
  const populations = new Map(atlasIndex().map((e) => [e.code, e.population]));
  const nextIndex = new Map<string, number>();
  const byKey = new Map<string, MethodOccurrence>();
  for (const row of measurementLinks().occurrences) {
    const block = row.topic + '/' + row.block;
    const index = nextIndex.get(block) ?? 0;
    nextIndex.set(block, index + 1);
    byKey.set(row.key, { ...row, ...decide(row, index, populations) });
  }
  return { byKey, rows: [...byKey.values()] };
}
let cached: ReturnType<typeof collect> | undefined;
const current = () => (cached ??= collect());

export function methodOccurrences(): MethodOccurrence[] {
  return approvedAtlas() ? current().rows : [];
}
export function methodsForOccurrence(topic: string, block: string, anchor: string): string[] {
  if (!approvedAtlas()) return [];
  return current().byKey.get(occurrenceKey(topic, block, anchor))?.codes ?? [];
}
