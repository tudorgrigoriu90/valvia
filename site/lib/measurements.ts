import { figureName, visibleMethods } from '../../core/measurements/atlas';
import { withBase } from '../../core/site/base-path';
import { getContent } from './content';
import type { LoadedMethod } from '../../core/measurements/atlas';

const order = ['lvedd-2d-plax-adult', 'lavi-biplane-adult', 'tapse-mmode-adult'];
const orderOf = (id: string) => {
  const i = order.indexOf(id);
  return i === -1 ? order.length : i;
};
const viewLabels = {
  plax: 'Parasternal long axis',
  'la-focused-a4c': 'LA-focused apical four-chamber',
  'la-focused-a2c': 'LA-focused apical two-chamber',
  'rv-focused-a4c': 'RV-focused apical four-chamber',
};
export const atlasPath = (base: string, id?: string) =>
  withBase(base, `measurement-atlas/${id === undefined ? '' : id + '/'}`);
export const atlasCardId = (id: string) => `atlas-card-${id}`;
export const atlasViews = ({ method }: LoadedMethod) =>
  method.requiredViews.map((view) => viewLabels[view]).join(' + ');
export function atlasLabel({ method }: LoadedMethod) {
  const p = getContent().bundle.parameters.get(method.parameter);
  return p?.abbreviation ? `${p.abbreviation} · ${p.name}` : (p?.name ?? method.parameter);
}
export function atlasEntries() {
  return visibleMethods(
    getContent().bundle.measurements.values(),
    process.env.VALVIA_ATLAS_PRIVATE_PREVIEW === '1',
  ).sort((a, b) => orderOf(a.method.id) - orderOf(b.method.id) || a.method.id.localeCompare(b.method.id));
}
export function atlasFigure(base: string, entry: LoadedMethod) {
  return withBase(base, `measurement-figures/${figureName(entry)}.svg`);
}
