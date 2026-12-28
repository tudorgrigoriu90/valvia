// @vitest-environment jsdom
import { afterEach, it, expect, vi } from 'vitest';
import { offlineControls } from './offline-controls';

const scope = location.origin + '/valvia/';
function harness(script?: string) {
  document.documentElement.dataset.base = '/valvia/';
  document.body.innerHTML =
    '<section data-update-prompt hidden><button>Refresh</button></section><button data-offline-enable disabled></button><button data-offline-disable disabled></button><p data-offline-status></p><footer class="site-footer"><div class="container"></div></footer>';
  const allKeys = new Set([
    'other',
    'valvia-analytics',
    'valvia-000000000001',
    'valvia-000000000002',
    'valvia-offline:/another/:afeafeafeafe',
  ]);
  if (script) allKeys.add('valvia-offline:/valvia/:000000000003');
  const update = vi.fn().mockResolvedValue(undefined);
  const unregister = vi.fn().mockResolvedValue(true);
  function registration(url: string) {
    return Object.assign(new EventTarget(), {
      scope,
      update,
      unregister,
      active: Object.assign(new EventTarget(), { scriptURL: url, state: 'activated' }),
    });
  }
  let current = script ? registration(script) : undefined;
  const register = vi.fn((url: string) => {
    current = registration(url);
    return Promise.resolve(current);
  });
  const serviceWorker = { controller: current?.active, getRegistration: () => Promise.resolve(current), register };
  vi.stubGlobal('navigator', { onLine: true, serviceWorker });
  vi.stubGlobal('caches', {
    keys: () => Promise.resolve([...allKeys]),
    match: (_url: string, opt: { cacheName: string }) => Promise.resolve(opt.cacheName === 'valvia-000000000001'),
    delete: (key: string) => Promise.resolve(allKeys.delete(key)),
  });
  const button = (selector: string) => {
    const target = document.querySelector<HTMLButtonElement>(selector);
    if (!target) throw new Error('Missing button');
    return target;
  };
  return {
    allKeys,
    update,
    unregister,
    register,
    enable: button('[data-offline-enable]'),
    remove: button('[data-offline-disable]'),
    button,
  };
}
afterEach(() => {
  localStorage.clear();
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

it('does not request a download until enabled independently of analytics', async () => {
  const { register, enable, remove } = harness();
  await offlineControls();
  expect(register).not.toHaveBeenCalled();
  expect(enable.disabled).toBe(false);
  expect(remove.disabled).toBe(true);
  enable.click();
  await vi.waitFor(() => {
    expect(remove.disabled).toBe(false);
  });
  expect(register).toHaveBeenCalledWith(scope + 'sw.js?offline=1', { scope, updateViaCache: 'none' });
  expect(localStorage.length).toBe(0);
});

it('preserves older copies and their safety updates, and records only a requested Keep choice', async () => {
  const { update, unregister, register, button } = harness(scope + 'sw.js');
  await offlineControls();
  expect(update).toHaveBeenCalledOnce();
  expect(unregister).not.toHaveBeenCalled();
  expect(register).not.toHaveBeenCalled();
  expect(localStorage.length).toBe(0);
  expect(document.querySelector('[data-offline-legacy] a')?.getAttribute('href')).toBe(scope + 'privacy/#offline');
  button('[data-offline-legacy] button').click();
  expect(localStorage.getItem('valvia.offline.keep:/valvia/')).toBe('yes');
  harness(scope + 'sw.js');
  await offlineControls();
  expect(document.querySelector('[data-offline-legacy]')).toBeNull();
});

it('removes only this registration and its owned releases, preserving all other choices', async () => {
  const { remove, unregister, allKeys } = harness(scope + 'sw.js?offline=1');
  localStorage.setItem('valvia.offline.keep:/valvia/', 'yes');
  localStorage.setItem('unrelated', 'stay');
  await offlineControls();
  expect(document.querySelector('[data-offline-legacy]')).toBeNull();
  remove.click();
  await vi.waitFor(() => {
    expect(document.querySelector('[data-offline-status]')?.textContent).toContain('removed');
  });
  expect(unregister).toHaveBeenCalledOnce();
  expect([...allKeys]).toEqual([
    'other',
    'valvia-analytics',
    'valvia-000000000002',
    'valvia-offline:/another/:afeafeafeafe',
  ]);
  expect(localStorage.length).toBe(1);
  expect(localStorage.getItem('unrelated')).toBe('stay');
});

it('never takes ownership of an unrelated worker and keeps settings disabled', async () => {
  const { register, enable, remove, unregister } = harness(scope + 'other.js');
  await expect(offlineControls()).rejects.toThrow('Different application');
  expect(register).not.toHaveBeenCalled();
  expect(unregister).not.toHaveBeenCalled();
  expect(enable.disabled).toBe(true);
  expect(remove.disabled).toBe(true);
});

it('displays an installation failure without treating that failure as success', async () => {
  const { register, enable } = harness();
  register.mockRejectedValueOnce(new Error('Storage unavailable'));
  await offlineControls();
  enable.click();
  await vi.waitFor(() => {
    expect(document.querySelector('[data-offline-status]')?.textContent).toContain('could not be installed');
  });
  expect(enable.disabled).toBe(false);
});

it('offers scoped removal of an interrupted download with no remaining registration', async () => {
  const { allKeys, remove, enable, unregister } = harness();
  allKeys.add('valvia-offline:/valvia/:000000000003');
  await offlineControls();
  expect(remove.disabled).toBe(false);
  expect(enable.disabled).toBe(true);
  remove.click();
  await vi.waitFor(() => {
    expect(enable.disabled).toBe(false);
  });
  expect(unregister).not.toHaveBeenCalled();
  expect(allKeys.has('valvia-offline:/valvia/:000000000003')).toBe(false);
});
it('does not claim removal on an unregister error', async () => {
  const { allKeys, remove, unregister } = harness(scope + 'sw.js?offline=1');
  unregister.mockResolvedValue(false);
  await offlineControls();
  remove.click();
  await vi.waitFor(() => {
    expect(document.querySelector('[data-offline-status]')?.textContent).toContain('could not be removed');
  });
  expect(allKeys.has('valvia-offline:/valvia/:000000000003')).toBe(true);
});
it('checks safety updates on reconnection without creating a registration', async () => {
  const { register, update } = harness(scope + 'sw.js?offline=1');
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
  await offlineControls();
  expect(update).not.toHaveBeenCalled();
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
  window.dispatchEvent(new Event('online'));
  await vi.waitFor(() => {
    expect(update).toHaveBeenCalledOnce();
  });
  expect(register).not.toHaveBeenCalled();
});
