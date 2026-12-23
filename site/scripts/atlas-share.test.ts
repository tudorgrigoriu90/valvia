// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
it('copies a method path without query or fragment and offers a visible fallback', async () => {
  history.replaceState(null, '', '/valvia/measurement-atlas/test/?private=test#main');
  document.body.innerHTML =
    '<div data-method-share><button data-method-copy>Copy</button><span data-method-copy-status></span></div>';
  const write = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Denied'));
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
  await import('./atlas-share');
  document.querySelector<HTMLButtonElement>('[data-method-copy]')?.click();
  await Promise.resolve();
  expect(write).toHaveBeenCalledWith(location.origin + '/valvia/measurement-atlas/test/');
  document.querySelector<HTMLButtonElement>('[data-method-copy]')?.click();
  await Promise.resolve();
  expect(document.querySelector('[data-method-copy-status] a')?.getAttribute('href')).toBe(
    location.origin + '/valvia/measurement-atlas/test/',
  );
});
