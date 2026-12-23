// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

function required<T>(value: T | null): T {
  if (value === null) throw new Error('Missing fixture element');
  return value;
}

it('opens visible closed source disclosures for print and restores exactly the original states', async () => {
  document.body.innerHTML = `
    <details class="source-chip" id="visible"><summary>Visible citation</summary><p>Source limitations</p></details>
    <details class="source-chip" id="already" open><summary>Open citation</summary></details>
    <section hidden><details class="source-chip" id="hidden"><summary>Other population</summary></details></section>
    <details id="algorithm"><summary>All branches</summary></details>`;
  const visible = required(document.querySelector<HTMLDetailsElement>('#visible'));
  const already = required(document.querySelector<HTMLDetailsElement>('#already'));
  const hidden = required(document.querySelector<HTMLDetailsElement>('#hidden'));
  const algorithm = required(document.querySelector<HTMLDetailsElement>('#algorithm'));
  const rects = { length: 1 } as DOMRectList;
  vi.spyOn(visible, 'getClientRects').mockReturnValue(rects);
  vi.spyOn(already, 'getClientRects').mockReturnValue(rects);
  await import('./print-context');
  window.dispatchEvent(new Event('beforeprint'));
  expect(visible.open).toBe(true);
  expect(already.open).toBe(true);
  expect(hidden.open).toBe(false);
  expect(algorithm.open).toBe(false);
  window.dispatchEvent(new Event('beforeprint'));
  window.dispatchEvent(new Event('afterprint'));
  expect(visible.open).toBe(false);
  expect(already.open).toBe(true);
  expect(hidden.open).toBe(false);
  expect(algorithm.open).toBe(false);
  // Repeated printing must not close a source opened manually in the meantime.
  visible.open = true;
  window.dispatchEvent(new Event('beforeprint'));
  window.dispatchEvent(new Event('afterprint'));
  expect(visible.open).toBe(true);
});
