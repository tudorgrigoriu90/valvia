// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

function required<T>(value: T | null): T {
  if (value === null) throw new Error('Missing fixture element');
  return value;
}

describe('catalogue row view DOM', () => {
  it('uses the existing rows, preserves the exact association and clears on age and navigation changes', async () => {
    document.documentElement.dataset.ageGroup = 'adult';
    history.replaceState({ returnToFinder: 'known-id' }, '', '/valvia/model/');
    document.body.innerHTML = `
      <div data-catalogue-row-view></div>
      <div data-catalogue-row-view id="model">
        <div data-row-view-controls hidden><label for="size">Selected row</label>
          <select id="size" data-row-view-select><option value="">All</option><option value="size-23">23 mm · discharge</option><option value="size-25">25 mm · 1 year</option><option value="missing">Stale fixture</option></select>
          <button data-row-view-all hidden>Show all sizes</button><span data-row-view-status></span>
        </div>
        <div class="table-scroll"><table class="catalogue-table"><thead><tr><th>Size</th><th>MG</th><th>EOA</th></tr></thead>
          <tbody id="native"><tr id="size-23"><th>23 mm</th><td>12.2<span id="source-1">Study · Table 4</span></td><td data-provenance-ref="source-1">1.6</td></tr></tbody>
          <tbody id="viv"><tr id="size-25"><th>25 mm</th><td>8.6</td><td data-provenance-ref="source-2">2.2</td></tr></tbody>
        </table></div>
      </div>`;
    await import('./catalogue-row-view');
    const model = required(document.querySelector<HTMLElement>('#model'));
    const select = required(model.querySelector<HTMLSelectElement>('select'));
    const all = required(model.querySelector<HTMLButtonElement>('[data-row-view-all]'));
    const status = required(model.querySelector<HTMLElement>('[data-row-view-status]'));
    const controls = required(model.querySelector<HTMLElement>('[data-row-view-controls]'));
    const scroller = required(model.querySelector<HTMLElement>('.table-scroll'));
    const row = required(model.querySelector<HTMLElement>('#size-23'));
    const other = required(model.querySelector<HTMLElement>('#size-25'));
    const scroll = vi.fn();
    other.scrollIntoView = scroll;
    const received = vi.fn();
    document.addEventListener('valvia:row-selection', received);
    const choose = (value: string): void => {
      select.value = value;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    };
    expect(controls.hidden).toBe(false);
    const original = row.textContent;
    scroller.scrollLeft = 100;
    choose('size-23');
    expect(location.hash).toBe('#size-23');
    expect(history.state).toEqual({ returnToFinder: 'known-id' });
    expect(received).toHaveBeenCalledWith(expect.objectContaining({ detail: 'size-23' }));
    expect(model.hasAttribute('data-selected-row-view')).toBe(true);
    expect(other.hasAttribute('data-row-view-hidden')).toBe(true);
    expect(other.parentElement?.hasAttribute('data-row-view-hidden')).toBe(true);
    expect(row.querySelector('[data-provenance-ref]')?.getAttribute('aria-describedby')).toBe('source-1');
    expect(other.querySelector('[data-provenance-ref]')?.hasAttribute('aria-describedby')).toBe(false);
    expect(row.textContent).toBe(original);
    expect(scroller.scrollLeft).toBe(0);
    expect(status.textContent).toBe('Showing 23 mm · discharge.');
    expect(all.hidden).toBe(false);
    // Selecting the same row doesn't add a spurious history entry.
    const push = vi.spyOn(history, 'pushState');
    choose('size-23');
    expect(push).not.toHaveBeenCalled();
    history.pushState(history.state, '', '#size-25');
    window.dispatchEvent(new Event('hashchange'));
    expect(scroll).toHaveBeenCalledOnce();
    expect(select.value).toBe('');
    expect(model.querySelectorAll('[data-row-view-hidden]')).toHaveLength(0);
    expect(model.querySelectorAll('[aria-describedby]')).toHaveLength(0);
    choose('size-25');
    all.click();
    expect(location.hash).toBe('');
    expect(document.activeElement).toBe(select);
    expect(all.hidden).toBe(true);
    expect(status.textContent).toBe('Showing all sizes and settings.');
    choose('missing');
    expect(select.value).toBe('');
    expect(location.hash).toBe('');
    window.dispatchEvent(new Event('pageshow'));
    choose('size-23');
    history.pushState(history.state, '', '#stale');
    window.dispatchEvent(new Event('popstate'));
    expect(model.hasAttribute('data-selected-row-view')).toBe(false);
    choose('size-23');
    document.documentElement.dataset.ageGroup = 'paediatric';
    await Promise.resolve();
    expect(model.hasAttribute('data-selected-row-view')).toBe(false);
    choose('size-25');
    expect(model.hasAttribute('data-selected-row-view')).toBe(false);
    document.documentElement.dataset.ageGroup = 'unknown';
    choose('size-25');
    expect(model.hasAttribute('data-selected-row-view')).toBe(false);
    document.documentElement.dataset.ageGroup = 'adult';
    choose('size-23');
    expect(model.hasAttribute('data-selected-row-view')).toBe(true);
    document.documentElement.dataset.ageGroup = 'paediatric';
    history.pushState(history.state, '', '#size-25');
    window.dispatchEvent(new Event('hashchange'));
    expect(scroll).toHaveBeenCalledOnce();
    expect(model.hasAttribute('data-selected-row-view')).toBe(false);
    document.removeEventListener('valvia:row-selection', received);
    push.mockRestore();
  });
});
