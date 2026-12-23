/** A same-tab handoff contains public catalogue identifiers only; never raw lookup text. */
const KEY = 'valvia.finder-return';
interface Visit {
  from: string;
  to: string;
  view: unknown;
  returning: boolean;
}
function read(): Visit | undefined {
  try {
    const value = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Visit | null;
    if (
      !value ||
      typeof value.from !== 'string' ||
      typeof value.to !== 'string' ||
      typeof value.returning !== 'boolean'
    )
      return undefined;
    if (new URL(value.from).origin !== location.origin || new URL(value.to).origin !== location.origin)
      return undefined;
    return value;
  } catch {
    return undefined;
  }
}
function write(visit?: Visit): boolean {
  try {
    if (visit) sessionStorage.setItem(KEY, JSON.stringify(visit));
    else sessionStorage.removeItem(KEY);
    return true;
  } catch {
    return false;
  }
}
export function clearFinderVisit(): void {
  write();
}
export function rememberFinderVisit(to: string, view: unknown): void {
  write({ from: location.origin + location.pathname, to, view, returning: false });
}
export function claimFinderVisit(finderHref: string): Visit | undefined {
  const visit = read();
  if (
    !visit ||
    visit.returning ||
    !new URL(visit.from).pathname.startsWith(new URL(finderHref).pathname) ||
    visit.from !== document.referrer ||
    visit.to !== location.origin + location.pathname + location.hash
  )
    return undefined;
  write();
  return visit;
}
export function returnToFinder(visit: Visit): boolean {
  return write({ ...visit, returning: true });
}
export function takeFinderReturn(): unknown {
  const visit = read();
  if (
    !visit?.returning ||
    visit.from !== location.origin + location.pathname ||
    !document.referrer ||
    new URL(visit.to).origin !== new URL(document.referrer).origin ||
    new URL(visit.to).pathname !== new URL(document.referrer).pathname
  )
    return undefined;
  write();
  return visit.view;
}
