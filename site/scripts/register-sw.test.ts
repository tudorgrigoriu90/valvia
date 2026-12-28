// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

function required<T>(value: T | null): T {
  if (value === null) throw new Error('Missing fixture element');
  return value;
}

function fakeWorker() {
  const scope = new URL(document.documentElement.dataset.base ?? '/', location.origin).href;
  const scriptURL = scope + 'sw.js?offline=1';
  const waiting = Object.assign(new EventTarget(), { postMessage: vi.fn(), scriptURL });
  const installing = Object.assign(new EventTarget(), { scriptURL });
  const registration = Object.assign(new EventTarget(), {
    active: { scriptURL },
    scope,
    update: vi.fn().mockResolvedValue(undefined),
    waiting: null as typeof waiting | null,
    installing: null as EventTarget | null,
  });
  const container = Object.assign(new EventTarget(), {
    controller: null as EventTarget | null,
    register: vi.fn().mockResolvedValue(registration),
    getRegistration: vi.fn().mockResolvedValue(registration),
  });
  Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: container });
  return { waiting, installing, registration, container };
}

describe('registration and update prompt', () => {
  it('never registers a worker for a private Atlas review', async () => {
    vi.resetModules();
    document.documentElement.dataset.privateAtlasPreview = 'true';
    const { container } = fakeWorker();
    await import('./register-sw');
    expect(container.register).not.toHaveBeenCalled();
    delete document.documentElement.dataset.privateAtlasPreview;
  });
  it('does not require service-worker support', async () => {
    vi.resetModules();
    Reflect.deleteProperty(navigator, 'serviceWorker');
    await import('./register-sw');
    expect('serviceWorker' in navigator).toBe(false);
  });
  it('does not install a worker on a first visit', async () => {
    vi.resetModules();
    document.body.replaceChildren();
    const { container } = fakeWorker();
    await import('./register-sw');
    expect(container.getRegistration).not.toHaveBeenCalled();
    expect(container.register).not.toHaveBeenCalled();
  });
  it('updates existing installations against the deployed base and prompts only for a waiting update', async () => {
    vi.resetModules();
    document.documentElement.dataset.base = '/valvia/preview/';
    document.body.innerHTML = '<div data-update-prompt hidden><button>Refresh</button></div>';
    const { waiting, installing, registration, container } = fakeWorker();
    container.controller = new EventTarget();
    await import('./register-sw');
    await vi.waitFor(() => {
      expect(registration.update).toHaveBeenCalledOnce();
    });
    expect(container.getRegistration).toHaveBeenCalledWith(location.origin + '/valvia/preview/');
    expect(container.register).not.toHaveBeenCalled();
    container.controller = null;
    const prompt = required(document.querySelector<HTMLElement>('[data-update-prompt]'));
    expect(prompt.hidden).toBe(true);
    // First install may claim the page, but must not reload before the user requests it.
    container.dispatchEvent(new Event('controllerchange'));
    registration.dispatchEvent(new Event('updatefound'));
    registration.installing = installing;
    registration.dispatchEvent(new Event('updatefound'));
    registration.waiting = waiting;
    installing.dispatchEvent(new Event('statechange'));
    expect(prompt.hidden).toBe(true);
    container.controller = new EventTarget();
    installing.dispatchEvent(new Event('statechange'));
    expect(prompt.hidden).toBe(false);
    const button = required(prompt.querySelector('button'));
    // A worker might activate between prompt and click; the optional waiting worker is safe.
    registration.waiting = null;
    button.click();
    expect(waiting.postMessage).not.toHaveBeenCalled();
    registration.waiting = waiting;
    button.click();
    expect(waiting.postMessage).toHaveBeenCalledWith('skip-waiting');
    // jsdom cannot actually reload; the callback's attempted navigation is harmless in this emulated browser.
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    container.dispatchEvent(new Event('controllerchange'));
    container.dispatchEvent(new Event('controllerchange'));
    log.mockRestore();
  });
  it('tolerates pages without a prompt and checks only the deployed root scope', async () => {
    vi.resetModules();
    delete document.documentElement.dataset.base;
    document.body.replaceChildren();
    const { waiting, installing, registration, container } = fakeWorker();
    registration.waiting = waiting;
    container.controller = new EventTarget();
    await import('./register-sw');
    await vi.waitFor(() => {
      expect(container.getRegistration).toHaveBeenCalledWith(location.origin + '/');
    });
    expect(container.register).not.toHaveBeenCalled();
    document.body.innerHTML = '<div data-update-prompt hidden></div>';
    registration.installing = installing;
    registration.dispatchEvent(new Event('updatefound'));
    installing.dispatchEvent(new Event('statechange'));
    expect(document.querySelector<HTMLElement>('[data-update-prompt]')?.hidden).toBe(true);
  });
});

it('keeps settings disabled when the browser denies registration access', async () => {
  vi.resetModules();
  document.body.innerHTML =
    '<button data-offline-enable disabled></button><button data-offline-disable disabled></button><p data-offline-status></p>';
  const { container } = fakeWorker();
  container.getRegistration.mockRejectedValue(new Error('Unavailable'));
  await import('./register-sw');
  await vi.waitFor(() => {
    expect(document.querySelector('[data-offline-status]')?.textContent).toContain('unavailable');
  });
  expect(container.register).not.toHaveBeenCalled();
  expect(document.querySelector('button:enabled')).toBeNull();
});
