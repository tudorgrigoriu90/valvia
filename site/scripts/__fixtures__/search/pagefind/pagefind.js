// Real import destination for worker-isolation tests; Vitest replaces its exports.
export function createInstance() {
  throw new Error('Unmocked Pagefind test fixture');
}
