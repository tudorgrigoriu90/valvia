// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SAVED_KEY, type SavedLink } from './saved';

const mount = (links: SavedLink[] = []) => {
  document.documentElement.dataset.base = '/valvia/';
  document.documentElement.dataset.build = 'test';
  document.body.innerHTML = `<div><button hidden data-save-id="topic:a" data-save-anchor="x" data-save-label="section"></button><span data-save-status></span></div>
    <div><button hidden data-save-id="model:b" data-save-label="model"></button><span data-save-status></span></div>
    <button data-save-id="invalid"></button><section data-saved-links hidden><p data-saved-status></p><ol></ol><button data-saved-clear>Clear</button><div data-saved-confirm hidden><p data-saved-confirm-text></p><button data-saved-cancel>Cancel</button><button data-saved-confirm-clear>Clear</button></div></section>`;
  localStorage.setItem(SAVED_KEY, JSON.stringify(links));
};
const destinations = [
  { id: 'topic:a', title: 'Topic A', path: 'a/', sections: { x: 'Section X' } },
  { id: 'model:b', title: 'Mitral B', path: 'mitral/b/', sections: {} },
];
const get = (selector: string) => {
  const match = document.querySelector<HTMLElement>(selector);
  if (!match) throw new Error('Missing fixture ' + selector);
  return match;
};
const click = (selector: string) => {
  get(selector).click();
};
const wait = async () => {
  await vi.waitFor(() => {
    expect(get('[data-saved-status]').textContent).toBe('Stored on this device only.');
  });
};
beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.replaceChildren();
});
describe('saved reference UI', () => {
  it('saves and removes canonical links without fetching anything on a fresh page', async () => {
    mount();
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await import('./saved-ui');
    expect(get('[data-save-id="topic:a"]').hidden).toBe(false);
    click('[data-save-id="topic:a"]');
    expect(JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]')).toEqual([{ id: 'topic:a', anchor: 'x' }]);
    expect(get('[data-save-id="topic:a"]').getAttribute('aria-pressed')).toBe('true');
    click('[data-save-id="topic:a"]');
    expect(localStorage.getItem(SAVED_KEY)).toBe('[]');
    click('[data-save-id="invalid"]');
    expect(localStorage.getItem(SAVED_KEY)).toBe('[]');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('adds without discarding references saved in another tab and does not resurrect removed ones', async () => {
    mount();
    await import('./saved-ui');
    localStorage.setItem(SAVED_KEY, JSON.stringify([{ id: 'model:b' }]));
    click('[data-save-id="topic:a"]');
    expect(JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]')).toEqual([
      { id: 'model:b' },
      { id: 'topic:a', anchor: 'x' },
    ]);
    localStorage.setItem(SAVED_KEY, '[]');
    window.dispatchEvent(new StorageEvent('storage', { key: SAVED_KEY }));
    expect(get('[data-save-id="topic:a"]').getAttribute('aria-pressed')).toBe('false');
  });
  it('resolves model and section labels, handles outdated/deleted entries, reorders and clears', async () => {
    mount([
      { id: 'topic:a', anchor: 'x' },
      { id: 'model:b' },
      { id: 'topic:a', anchor: 'missing' },
      { id: 'model:retired' },
    ]);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ version: 'test', destinations }))));
    await import('./saved-ui');
    await wait();
    const list = get('[data-saved-links] ol');
    expect(list.querySelectorAll('a')).toHaveLength(3);
    expect(list.textContent).toContain('Original section no longer exists');
    expect(list.textContent).toContain('Reference unavailable in this build');
    expect(list.querySelector('a')?.getAttribute('href')).toBe('/valvia/a/#x');
    click('[aria-label="Up Mitral B"]');
    expect(list.querySelector('a')?.textContent).toBe('Mitral B');
    click('[aria-label="Down Mitral B"]');
    expect(list.querySelector('a')?.textContent).toContain('Section X');
    click('[aria-label="Remove Mitral B"]');
    expect(list.querySelectorAll('a')).toHaveLength(2);
    click('[data-saved-clear]');
    expect(get('[data-saved-cancel]')).toBe(document.activeElement);
    click('[data-saved-confirm-clear]');
    expect(get('[data-saved-links]').hidden).toBe(true);
    expect(localStorage.getItem(SAVED_KEY)).toBe('[]');
  });
  it('handles blocked writes, size caps and version mismatch without stale destinations', async () => {
    mount(Array.from({ length: 100 }, (_, i) => ({ id: `topic:ref-${String(i)}` })));
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ version: 'old', destinations }))));
    await import('./saved-ui');
    await vi.waitFor(() => {
      expect(get('[data-saved-status]').textContent).toContain('Cannot resolve');
    });
    click('[data-save-id="topic:a"]');
    expect(get('[data-save-status]').textContent).toContain('Remove a saved link');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Denied');
    });
    click('[data-saved-clear]');
    expect(get('[data-saved-cancel]')).toBe(document.activeElement);
    click('[data-saved-confirm-clear]');
    expect(get('[data-saved-status]').textContent).toContain('storage is unavailable');
    expect(get('[data-saved-links]').hidden).toBe(false);
  });
  it('shows recovery when index request fails, without exposing arbitrary title or route', async () => {
    mount([{ id: 'topic:a', anchor: 'x' }]);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 404 })));
    await import('./saved-ui');
    await vi.waitFor(() => {
      expect(get('[data-saved-status]').textContent).toContain('Cannot resolve');
    });
    expect(get('[data-saved-links] ol').querySelectorAll('a')).toHaveLength(0);
  });
});
