// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
it('copies a canonical section URL without query or current hash, and falls back visibly', async () => {
  history.replaceState(null, '', '/valvia/topic/?query=private#unrelated');
  document.body.innerHTML =
    '<details data-section-share="section"><button data-section-copy>Copy</button><span data-section-copy-status></span></details>';
  const write = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('Denied'));
  Object.defineProperty(navigator, 'clipboard', { value: { writeText: write }, configurable: true });
  await import('./section-share');
  document.querySelector<HTMLButtonElement>('[data-section-copy]')?.click();
  await Promise.resolve();
  expect(write).toHaveBeenCalledWith(location.origin + '/valvia/topic/#section');
  document.querySelector<HTMLButtonElement>('[data-section-copy]')?.click();
  await Promise.resolve();
  expect(document.querySelector('[data-section-copy-status] a')?.getAttribute('href')).toBe(
    location.origin + '/valvia/topic/#section',
  );
});
