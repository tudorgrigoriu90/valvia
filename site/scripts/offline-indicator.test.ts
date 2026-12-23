// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

function required<T>(value: T | null): T {
  if (value === null) throw new Error('Missing fixture element');
  return value;
}

it('reflects online state immediately and after an online/offline event', async () => {
  document.body.innerHTML = '<p data-offline-indicator hidden>Offline</p>';
  let online = false;
  const getter = vi.spyOn(navigator, 'onLine', 'get').mockImplementation(() => online);
  await import('./offline-indicator');
  const indicator = required(document.querySelector<HTMLElement>('[data-offline-indicator]'));
  expect(indicator.hidden).toBe(false);
  online = true;
  window.dispatchEvent(new Event('online'));
  expect(indicator.hidden).toBe(true);
  online = false;
  window.dispatchEvent(new Event('offline'));
  expect(indicator.hidden).toBe(false);
  getter.mockRestore();
});

it('does not require an offline indicator to be mounted', async () => {
  vi.resetModules();
  document.body.replaceChildren();
  await import('./offline-indicator');
  expect(document.querySelector('[data-offline-indicator]')).toBeNull();
});
