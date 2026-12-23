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

const option = (index: number, label: string, to: string, guard = ''): string =>
  `<button data-dt-choice="${String(index)}" data-dt-to="${to}" data-dt-label="${label}" ${guard} aria-pressed="false"><span>${label}</span></button>`;

const guard = (node: string, answer: string): string =>
  `data-dt-guarded data-dt-only-if='[{"node":"${node}","answer":"${answer}"}]'`;

const q = (id: string, text: string, options: string): string =>
  `<li data-dt-node="${id}" data-dt-kind="decision" tabindex="-1"><p class="dt-text">${text}</p><p data-dt-guard-warning hidden>Consult the original source.</p><div>${options}</div></li>`;

const end = (id: string): string =>
  `<li data-dt-node="${id}" data-dt-kind="outcome" tabindex="-1"><p class="dt-text">${id}</p></li>`;

function controls(): string {
  return `<button data-dt-previous disabled>Previous answer</button><button data-dt-reset disabled>Start again</button>
    <details data-dt-review hidden><summary>Review answers</summary><ol data-dt-history></ol></details>`;
}

function tree(nodes: string, start: string, revision = true): string {
  return `<div data-decision-tree data-dt-start="${start}" hidden>
    <ol data-dt-path></ol>${revision ? controls() : ''}
    <ol data-dt-pool hidden>${nodes}</ol></div>`;
}

const fixture = () =>
  `<figure>
    ${tree(
      `<li data-dt-node="start" data-dt-kind="step" data-dt-next="q1" tabindex="-1"><p class="dt-text">Starting point</p></li>` +
        q('q1', 'First question?', option(0, 'Confirmed', 'q2') + option(1, 'Unconfirmed', 'q2')) +
        q(
          'q2',
          'Second question?',
          option(0, 'Restricted', 'specific', guard('q1', 'Confirmed')) +
            option(1, 'Unrestricted', 'general') +
            option(2, 'Malformed JSON', 'specific', 'data-dt-guarded data-dt-only-if="{"') +
            option(3, 'Missing guard', 'specific', 'data-dt-guarded') +
            option(4, 'Self guard', 'specific', guard('q2', 'Unrestricted')) +
            option(5, 'Unknown choice', 'specific', guard('q1', 'Bogus')) +
            option(6, 'Unknown question', 'specific', guard('bogus', 'Confirmed')) +
            option(7, 'Not a question', 'specific', guard('start', 'Confirmed')),
        ) +
        end('specific') +
        end('general'),
      'start',
    )}
    <details data-dt-whole open><summary>Whole algorithm</summary></details>
  </figure>`;

const path = () => by('[data-dt-path]');
const active = () => by('[data-dt-path] [data-dt-state="active"]');
const pressed = () => [...document.querySelectorAll('[data-dt-choice][aria-pressed="true"]')];
const choice = (node: string, index: number, root = path()) =>
  button(`[data-dt-node="${node}"] [data-dt-choice="${String(index)}"]`, root);
const click = (node: string, index: number): void => {
  choice(node, index).click();
};
const prev = () => button('[data-dt-previous]');
const reset = () => button('[data-dt-reset]');
const history = () => by('[data-dt-history]');
const review = () => details('[data-dt-review]');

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

describe('decision-tree browser binding', () => {
  it('walks actual cards, rejects restricted and malformed choices, revises answers and resets', async () => {
    document.body.innerHTML = fixture();
    await import('./decision-tree');
    expect(by('[data-decision-tree]').hidden).toBe(false);
    expect(details('[data-dt-whole]').open).toBe(false);
    expect(by('[data-dt-node="start"]').dataset.dtState).toBe('info');
    expect(active().dataset.dtNode).toBe('q1');
    expect(reset().disabled).toBe(true);
    expect(prev().disabled).toBe(true);
    expect(review().hidden).toBe(true);
    // A non-path choice or irrelevant event cannot advance the tree.
    choice('q2', 1, by('[data-dt-pool]')).click();
    by('[data-dt-path]').click();
    by('[data-dt-path]').append(document.createTextNode(''));
    path().lastChild?.dispatchEvent(new Event('click', { bubbles: true }));
    expect(active().dataset.dtNode).toBe('q1');

    click('q1', 1);
    expect(active().dataset.dtNode).toBe('q2');
    expect(document.activeElement).toBe(active());
    expect(by('[data-dt-path] [data-dt-guard-warning]:not([hidden])').textContent).toBe('Consult the original source.');
    expect(choice('q2', 0).hidden).toBe(true);
    for (const index of [0, 2, 3, 4, 5, 6, 7]) {
      expect(choice('q2', index).hidden).toBe(true);
      click('q2', index);
      expect(active().dataset.dtNode).toBe('q2');
    }
    expect(choice('q2', 1).hidden).toBe(false);
    click('q2', 1);
    expect(by('[data-dt-path] [data-dt-state="end"]').dataset.dtNode).toBe('general');
    expect(reset().disabled).toBe(false);
    expect(prev().disabled).toBe(false);
    expect(review().hidden).toBe(false);
    expect(
      [...history().querySelectorAll('button')].map((button) => [...button.children].map((s) => s.textContent)),
    ).toEqual([
      ['First question?', 'Unconfirmed'],
      ['Second question?', 'Unrestricted'],
    ]);
    // Re-clicking the chosen answer retains the downstream outcome.
    click('q1', 1);
    expect(by('[data-dt-path] [data-dt-state="end"]').dataset.dtNode).toBe('general');
    review().open = true;
    prev().click();
    expect(review().open).toBe(false);
    expect(active().dataset.dtNode).toBe('q2');
    expect(document.activeElement).toBe(active());
    expect(path().querySelector('[data-dt-kind="outcome"]')).toBeNull();
    expect(pressed()).toEqual([choice('q1', 1)]);
    click('q1', 0);
    expect(choice('q2', 0).hidden).toBe(false);
    click('q2', 0);
    expect(by('[data-dt-path] [data-dt-state="end"]').dataset.dtNode).toBe('specific');
    expect(path().querySelector('[data-dt-node="general"]')).toBeNull();

    // Malformed history selections fail closed; an irrelevant click does nothing.
    history().click();
    history().append(document.createTextNode(''));
    history().lastChild?.dispatchEvent(new Event('click', { bubbles: true }));
    const first = button('[data-dt-revise="0"]');
    for (const index of ['-1', '1.5', '20', 'bogus']) {
      first.dataset.dtRevise = index;
      first.click();
      expect(by('[data-dt-path] [data-dt-state="end"]').dataset.dtNode).toBe('specific');
    }
    first.dataset.dtRevise = '0';
    by('span', first).click();
    expect(active().dataset.dtNode).toBe('q1');
    expect(pressed()).toHaveLength(0);
    expect(history().children).toHaveLength(0);

    click('q1', 0);
    reset().click();
    expect(active().dataset.dtNode).toBe('q1');
    expect(document.activeElement).toBe(active());
    click('q1', 0);
    click('q2', 0);
    window.dispatchEvent(new Event('pagehide'));
    expect(active().dataset.dtNode).toBe('q1');
    expect(pressed()).toHaveLength(0);
    expect(history().children).toHaveLength(0);
  });

  it('handles a step-only figure with no controls, and ignores incomplete renderer markup', async () => {
    document.body.innerHTML = `<div data-decision-tree hidden></div>
      <div data-decision-tree hidden><ol data-dt-path></ol></div>
      ${tree('<li data-dt-node="only" tabindex="-1">Single step</li>', 'only', false)}`;
    await import('./decision-tree');
    const incomplete = [...document.querySelectorAll<HTMLElement>('[data-decision-tree]')].slice(0, 2);
    expect(incomplete.every((node) => node.hidden)).toBe(true);
    expect(by('[data-dt-node="only"]').dataset.dtState).toBe('end');
    expect(by('[data-dt-node="only"]').closest<HTMLElement>('[data-decision-tree]')?.hidden).toBe(false);
    window.dispatchEvent(new Event('pagehide'));
    expect(by('[data-dt-node="only"]').dataset.dtState).toBe('end');
  });
});
