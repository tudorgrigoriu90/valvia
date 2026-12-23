// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const by = (selector: string, root: ParentNode = document): HTMLElement => {
  const match = root.querySelector<HTMLElement>(selector);
  if (match === null) throw new Error(`Fixture is missing ${selector}`);
  return match;
};
const button = (selector: string, root?: ParentNode): HTMLButtonElement => {
  const match = by(selector, root);
  if (!(match instanceof HTMLButtonElement)) throw new Error('Expected button');
  return match;
};
const details = (selector: string): HTMLDetailsElement => {
  const match = by(selector);
  if (!(match instanceof HTMLDetailsElement)) throw new Error('Expected details');
  return match;
};
const checkbox = (selector: string, root?: ParentNode): HTMLInputElement => {
  const match = by(selector, root);
  if (!(match instanceof HTMLInputElement)) throw new Error('Expected input');
  return match;
};

const panel = (id: string, label: string, endpoint: string, independent = false): string =>
  `<section data-parallel-panel="${id}" data-parallel-label="${label}" ${independent ? '' : 'hidden'}>
    <div data-decision-tree data-dt-embedded="true" data-dt-start="${id}" hidden>
      <ol data-dt-path></ol><button data-dt-reset disabled>Reset this pathway</button>
      <ol data-dt-pool hidden>
        <li class="dt-card" data-dt-node="${id}" data-dt-kind="decision" tabindex="-1">
          <p class="dt-text" id="${id}-question">Question for ${label}</p>
          <button data-dt-choice="0" data-dt-to="${endpoint}" data-dt-label="Yes">Yes</button>
          <button data-dt-choice="1" data-dt-to="${endpoint}-unresolved" data-dt-label="No">No</button>
          <p data-dt-guard-warning hidden>Consult the original source.</p>
        </li>
        <li class="dt-card" data-dt-node="${endpoint}" data-dt-kind="outcome" tabindex="-1">
          <p class="dt-text" id="${endpoint}-title">${endpoint}</p>
          ${id === 'a' ? '<span class="dt-badge">Class I</span><span class="dt-badge">Level C</span>' : ''}
        </li>
        <li class="dt-card" data-dt-node="${endpoint}-unresolved" data-dt-kind="outcome" tabindex="-1">
          <p class="dt-text" id="${endpoint}-unresolved-title">${endpoint}-unresolved</p>
        </li>
      </ol>
    </div>
  </section>`;

function fixture(): string {
  return `<figure>
    <div data-parallel-tree hidden data-exclusive="none" data-outcome-order="urgent check-cleared secondary surveillance"
      data-independent-target="check" data-gate-outcome="surveillance" data-gate-requires="check-cleared">
      <fieldset>
        <label><input type="checkbox" data-parallel-choice="a"> Feature A</label>
        <label><input type="checkbox" data-parallel-choice="b"> Feature B</label>
        <label><input type="checkbox" data-parallel-choice="none"> None</label>
      </fieldset>
      <button data-parallel-continue>Continue</button><button data-parallel-reset>Start again</button>
      <p data-parallel-status></p>
      <fieldset>
        <label><input type="radio" name="qualifier" data-parallel-qualifier-choice="Initial qualification" checked> Initial</label>
        <label><input type="radio" name="qualifier" data-parallel-qualifier-choice="Alternative qualification"> Alternative</label>
      </fieldset>
      <section data-parallel-summary hidden><ol data-parallel-results aria-live="polite"></ol></section>
      <p data-parallel-gate-warning hidden>Complete the independent check.</p>
      ${panel('check', 'Independent check', 'check-cleared', true)}
      ${panel('a', 'Feature A', 'urgent')}
      ${panel('b', 'Feature B', 'secondary')}
      ${panel('none', 'None', 'surveillance')}
    </div>
    <details data-dt-whole open><summary>Whole figure</summary></details>
  </figure>`;
}

const root = () => by('[data-parallel-tree]');
const input = (id: string) => checkbox(`[data-parallel-choice="${id}"]`);
const section = (id: string) => by(`[data-parallel-panel="${id}"]`);
const forward = (): void => {
  button('[data-parallel-continue]').click();
};
const answer = (id: string, index = 0): void => {
  button(`[data-dt-path] [data-dt-choice="${String(index)}"]`, section(id)).click();
};
const resultLinks = () => [...root().querySelectorAll('[data-parallel-results] a')].map((a) => a.textContent);
const summary = () => by('[data-parallel-summary]');
const status = () => by('[data-parallel-status]');
const gate = () => by('[data-parallel-gate-warning]');
const firstQualifier = () => checkbox('[data-parallel-qualifier-choice="Initial qualification"]');
const alternateQualifier = () => checkbox('[data-parallel-qualifier-choice="Alternative qualification"]');

let removePagehide = (): void => {
  // Replaced before each test.
};
beforeEach(() => {
  vi.resetModules();
  const spy = vi.spyOn(window, 'addEventListener');
  removePagehide = () => {
    for (const [type, listener] of spy.mock.calls) {
      if (type === 'pagehide') window.removeEventListener(type, listener);
    }
  };
});
afterEach(() => {
  removePagehide();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('parallel decision-tree browser binding', () => {
  it('handles independent paths, qualification, changing selections, prerequisite gating and global/local resets', async () => {
    document.body.innerHTML = fixture();
    await import('./decision-tree');
    await import('./parallel-decision-tree');
    expect(root().hidden).toBe(false);
    expect(details('[data-dt-whole]').open).toBe(false);
    expect(section('check').hidden).toBe(false);
    expect(section('a').hidden).toBe(true);
    forward();
    expect(status().textContent).toContain('Select at least one feature');
    expect(document.activeElement).toBe(input('a'));
    input('b').click();
    input('a').click();
    forward();
    expect(status().textContent).toBe('');
    expect(section('a').hidden).toBe(false);
    expect(section('b').hidden).toBe(false);
    expect(document.activeElement).toBe(by('[data-dt-path] > .dt-card', section('a')));
    answer('b');
    answer('a');
    expect(summary().hidden).toBe(false);
    expect(resultLinks()).toEqual(['Feature A: urgent (Class I · Level C)', 'Feature B: secondary']);
    expect(by('[data-parallel-results] [data-parallel-qualifier-note]').textContent).toBe('Initial qualification');
    alternateQualifier().click();
    expect([...document.querySelectorAll('[data-parallel-qualifier-note]')].map((note) => note.textContent)).toEqual([
      'Alternative qualification',
      'Alternative qualification',
      'Alternative qualification',
      'Alternative qualification',
    ]);
    by('[data-parallel-results] a').click();
    expect(document.activeElement).toBe(by('[data-dt-path] [data-dt-node="urgent"]', section('a')));

    // Clearing one panel is independent, and re-opening it starts without the old answer.
    input('a').click();
    expect(section('a').hidden).toBe(true);
    expect(resultLinks()).toEqual(['Feature B: secondary']);
    expect(section('a').querySelector('[data-dt-choice][aria-pressed="true"]')).toBeNull();
    input('a').click();
    forward();
    expect(resultLinks()).toEqual(['Feature B: secondary']);
    answer('a');
    button('[data-dt-reset]', section('a')).click();
    expect(section('a').hidden).toBe(false);
    expect(resultLinks()).toEqual(['Feature B: secondary']);

    // Exclusive alternative clears earlier panes but leaves independent assessment untouched.
    answer('check', 1);
    input('none').click();
    expect(status().textContent).toContain('Earlier positive features');
    expect(input('a').checked).toBe(false);
    expect(input('b').checked).toBe(false);
    expect(section('a').hidden).toBe(true);
    expect(section('b').hidden).toBe(true);
    expect(resultLinks()).toEqual(['Independent check: check-cleared-unresolved']);
    forward();
    answer('none');
    expect(resultLinks()).toEqual(['Independent check: check-cleared-unresolved']);
    expect(gate().hidden).toBe(false);
    expect(by('[data-dt-node="surveillance"]', section('none')).hidden).toBe(true);
    answer('check');
    expect(resultLinks()).toEqual(['Independent check: check-cleared', 'None: surveillance']);
    expect(gate().hidden).toBe(true);
    expect(by('[data-dt-node="surveillance"]', section('none')).hidden).toBe(false);
    button('[data-dt-reset]', section('check')).click();
    expect(resultLinks()).toEqual([]);
    expect(gate().hidden).toBe(false);
    expect(summary().hidden).toBe(true);

    // A bubbled local reset must not clear global selections.
    section('none').dispatchEvent(new Event('dt-reset', { bubbles: true }));
    expect(input('none').checked).toBe(true);
    button('[data-parallel-reset]').click();
    expect(gate().hidden).toBe(true);
    expect(firstQualifier().checked).toBe(true);
    expect(input('none').checked).toBe(false);
    expect(section('check').hidden).toBe(false);
    expect(section('none').hidden).toBe(true);
    expect(document.activeElement).toBe(input('a'));
    expect(root().querySelector('[data-dt-choice][aria-pressed="true"]')).toBeNull();

    answer('check');
    expect(resultLinks()).toHaveLength(1);
    window.dispatchEvent(new Event('pagehide'));
    expect(resultLinks()).toHaveLength(0);
    expect(root().querySelector('[data-dt-choice][aria-pressed="true"]')).toBeNull();
  });

  it('handles a tree without qualification or independent panel, and missing optional output markup', async () => {
    document.body.innerHTML = `<div data-parallel-tree hidden>
      <input type="checkbox" data-parallel-choice="a">
      <button data-parallel-continue>Continue</button>
      <button data-parallel-reset>Reset</button>
      <section data-parallel-summary hidden><ol data-parallel-results></ol></section>
      ${panel('a', 'Feature A', 'urgent')}
    </div>
    <div data-parallel-tree hidden><input type="checkbox" data-parallel-choice="a"><button data-parallel-continue>Continue</button>
      <button data-parallel-reset>Reset</button></div>`;
    await import('./decision-tree');
    await import('./parallel-decision-tree');
    expect(root().hidden).toBe(false);
    input('a').click();
    forward();
    answer('a');
    expect(resultLinks()).toEqual(['Feature A: urgent (Class I · Level C)']);
    expect(root().querySelector('[data-parallel-qualifier-note]')).toBeNull();
    root().dispatchEvent(new Event('dt-reset'));
    expect(summary().hidden).toBe(true);
    const second = [...document.querySelectorAll<HTMLElement>('[data-parallel-tree]')].at(1);
    if (second === undefined) throw new Error('Second tree missing');
    expect(second.hidden).toBe(false);
    button('[data-parallel-continue]', second).click();
    checkbox('[data-parallel-choice]', second).click();
    button('[data-parallel-continue]', second).click();
    button('[data-parallel-reset]', second).click();
    expect(checkbox('[data-parallel-choice]', second).checked).toBe(false);
  });
});
