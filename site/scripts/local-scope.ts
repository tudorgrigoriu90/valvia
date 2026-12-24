import { scopeAge } from '../../core/population/local-scope';
import type { AgeGroup } from '../../core/population/applicability';

const groups = new Map(
  [...document.querySelectorAll<HTMLElement>('[data-local-age-group]')].map((group) => [group.id, group]),
);
function state(): Record<string, unknown> {
  const value: unknown = history.state;
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
function choices(): Record<string, AgeGroup> {
  return Object.fromEntries([...groups].map(([id, group]) => [id, scopeAge(group.dataset.localAge) ?? 'adult']));
}
function save(): void {
  if (groups.size > 0) history.replaceState({ ...state(), valviaLocalScopes: choices() }, '');
}
function ageOf(target: HTMLElement): AgeGroup | undefined {
  return (
    scopeAge(target.closest<HTMLElement>('[data-age-content]')?.dataset.ageContent) ??
    scopeAge(target.closest<HTMLElement>('[data-age-scope]')?.dataset.ageScope)
  );
}
function apply(group: HTMLElement, age: AgeGroup): void {
  if (group.dataset.localAge !== undefined && group.dataset.localAge !== age) {
    for (const tree of group.querySelectorAll(
      '[data-parallel-tree], [data-decision-tree]:not([data-dt-embedded="true"])',
    ))
      tree.dispatchEvent(new Event('dt-reset'));
    for (const whole of group.querySelectorAll<HTMLDetailsElement>('[data-dt-whole]')) whole.open = false;
  }
  group.dataset.localAge = age;
  for (const input of group.querySelectorAll<HTMLInputElement>('[data-local-age-choice]'))
    input.checked = input.value === age;
}
function fragment(): HTMLElement | null {
  try {
    return document.getElementById(decodeURIComponent(location.hash.slice(1)));
  } catch {
    return null;
  }
}
/** Restore the independent section choice, then reveal a verified row before anchor recovery. */
export function revealLocalTarget(target: HTMLElement | null): boolean {
  const url = new URL(location.href);
  const sectionArgs = url.searchParams.getAll('section');
  const ageArgs = url.searchParams.getAll('age');
  // A retired diagnostic row is a neutral contextual destination, not a population selection.
  const retired = document.querySelector<HTMLElement>('[data-retired-scope-context]');
  if (
    retired &&
    (sectionArgs[0] === 'systemic-rv' ||
      target?.id === 'systemic-rv' ||
      target?.closest('[data-retired-scope-context]'))
  ) {
    retired.closest('section')?.removeAttribute('data-scope-unavailable');
    return true;
  }
  const group = target
    ? target.closest<HTMLElement>('[data-local-age-group]')
    : sectionArgs.length === 1
      ? groups.get(sectionArgs[0] ?? '')
      : undefined;
  const explicitAge = scopeAge(ageArgs[0]);
  const hasScope = sectionArgs.length > 0 || ageArgs.length > 0;
  const exactAge = target ? ageOf(target) : undefined;
  const explicitForTarget = !target || !sectionArgs.length || sectionArgs[0] === group?.id;
  // Do not reinterpret a malformed or unavailable explicit scope as adult values.
  const recovery = document.querySelector<HTMLElement>('[data-paediatric-lv-recovery]');
  if (recovery) recovery.hidden = !(sectionArgs[0] === 'normal-values-2d' && explicitAge === 'paediatric');
  const malformed =
    hasScope && (sectionArgs.length !== 1 || ageArgs.length !== 1 || !explicitAge || !groups.has(sectionArgs[0] ?? ''));
  const mismatched = hasScope && (!explicitForTarget || (exactAge !== undefined && explicitAge !== exactAge));
  for (const candidate of document.querySelectorAll('[data-scope-unavailable]'))
    candidate.removeAttribute('data-scope-unavailable');
  if (malformed || mismatched) {
    (group ?? target?.closest<HTMLElement>('[data-age-scope]'))?.setAttribute('data-scope-unavailable', '');
    return false;
  }
  if (group) {
    const age = exactAge ?? (explicitForTarget ? explicitAge : undefined);
    if (age) apply(group, age);
  }
  save();
  return true;
}
function restore(): void {
  const stored = state().valviaLocalScopes;
  const map = stored && typeof stored === 'object' ? (stored as Record<string, unknown>) : {};
  for (const [id, group] of groups) {
    apply(group, scopeAge(typeof map[id] === 'string' ? map[id] : undefined) ?? 'adult');
    const control = group.querySelector<HTMLElement>('[data-local-age-control]');
    if (control) control.hidden = false;
  }
  revealLocalTarget(fragment());
}
for (const group of groups.values()) {
  group.addEventListener('change', (event) => {
    const input = event.target;
    if (!(input instanceof HTMLInputElement) || !input.matches('[data-local-age-choice]') || !input.checked) return;
    const age = scopeAge(input.value);
    if (!age) return;
    save();
    apply(group, age);
    const url = new URL(location.href);
    url.searchParams.set('section', group.id);
    url.searchParams.set('age', age);
    url.hash = group.id;
    history.pushState({ ...state(), valviaLocalScopes: choices() }, '', url);
    group.removeAttribute('data-scope-unavailable');
    document.dispatchEvent(new Event('valvia:contextchange'));
  });
}
// A deliberate, native same-page link is a new destination, not an instruction to apply the old section's query scope.
document.addEventListener('click', (event) => {
  if (!(event.target instanceof Element)) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (!link || link.hash.length < 2) return;
  const url = new URL(location.href);
  if (!url.searchParams.has('section') && !url.searchParams.has('age')) return;
  let target: HTMLElement | null;
  try {
    target = document.getElementById(decodeURIComponent(link.hash.slice(1)));
  } catch {
    return;
  }
  const group = target?.closest<HTMLElement>('[data-local-age-group]');
  if (
    group?.id !== url.searchParams.get('section') ||
    (target && ageOf(target) && ageOf(target) !== scopeAge(url.searchParams.get('age')))
  ) {
    url.searchParams.delete('section');
    url.searchParams.delete('age');
    history.replaceState(history.state, '', url);
  }
});
restore();
if (groups.size > 0) document.dispatchEvent(new Event('valvia:contextchange'));
window.addEventListener('popstate', restore);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) restore();
});
