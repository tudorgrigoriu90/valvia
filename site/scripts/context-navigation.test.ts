// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const header = `
  <button data-category-choice="adult">Adults</button>
  <button data-category-choice="paediatric">Children</button>
  <button data-category-choice="TEE">TEE</button>
  <button data-category-choice="stress">Stress echo</button>
  <button data-category-choice="bad">Invalid category</button>
  <div class="society-filter">
    <button data-society-choice="all">All</button>
    <button data-society-choice="esc">ESC</button>
    <button data-society-choice="ase">ASE</button>
  </div>
  <button data-society-choice="unexpected">Other</button>
`;
const clinical = `
  <main id="main"><div class="container">
    <h1>Clinical reference</h1>
    <nav id="on-this-page">Contents</nav>
    <section class="block" id="esc" data-age-scope="adult" data-societies="esc" data-categories="adult">
      <h2 tabindex="-1">ESC timing</h2><p data-age-notice data-no-rect>Age notice</p>
      <button data-category-switch="adult">Switch age</button>
      <button data-category-switch="invalid">Invalid switch</button>
      <details data-dt-whole open><summary>Whole tree</summary><p id="citation">Citation detail</p></details>
      <div id="tree" data-decision-tree></div>
      <div id="parallel" data-parallel-tree></div>
      <div id="embedded" data-decision-tree data-dt-embedded="true"></div>
    </section>
    <section class="block" id="tee" data-age-scope="adult" data-societies="esc" data-categories="TEE">
      <p data-age-notice>Explicit age notice</p><h2>TEE criterion</h2>
    </section>
    <section class="block" id="unknown" data-age-scope="unknown">
      <h2>Unconfirmed population</h2>
    </section>
    <section class="block" id="children" data-age-scope="paediatric" data-categories="paediatric">
      <h2>Children</h2>
    </section>
    <section class="block" id="both" data-age-scope="both" data-categories="stress">
      <h2>Shared stress reference</h2>
    </section>
    <section class="block" id="row-section" data-age-scope="both">
      <h2>Table</h2>
      <table><tbody><tr id="p-measure" data-age-content="both"><td>
        <span class="value" data-age-content="adult" data-value-category="adult" data-societies="esc">Value</span>
      </td></tr><tr id="p-nonsociety"><td><span class="value" data-age-content="adult">Other source</span></td></tr></tbody></table>
      <ul class="threshold-list"><li id="p-both"><span class="value" data-societies="esc ase">Both societies</span></li></ul>
    </section>
    <section class="block" id="no-heading">Fallback section</section>
    <section class="block" id="hidden-heading"><h2 data-no-rect>Hidden heading</h2></section>
    <p id="no-rect" data-no-rect>Not visible</p>
    <a href="#row-section">Same-page link</a>
  </div></main>
`;

let callbacks: FrameRequestCallback[] = [];
const scroll = vi.fn();
let listeners: {
  win: ReturnType<typeof vi.spyOn<typeof window, 'addEventListener'>>;
  doc: ReturnType<typeof vi.spyOn<typeof document, 'addEventListener'>>;
};
const get = (selector: string): HTMLElement => {
  const match = document.querySelector<HTMLElement>(selector);
  if (match === null) throw new Error('Missing fixture ' + selector);
  return match;
};
const button = (label: string): HTMLButtonElement => {
  const match = [...document.querySelectorAll<HTMLButtonElement>('button')].find((item) => item.textContent === label);
  if (match === undefined) throw new Error('Missing action ' + label);
  return match;
};
const context = (): HTMLElement => get('.anchor-recovery');
function flush(): void {
  for (let i = 0; callbacks.length > 0 && i < 10; i++) {
    const next = callbacks.splice(0);
    for (const callback of next) callback(performance.now());
  }
  expect(callbacks).toHaveLength(0);
}
function hash(id: string, type = 'hashchange'): void {
  history.replaceState(null, '', id === '' ? location.pathname : '#' + id);
  window.dispatchEvent(new Event(type));
  flush();
}
function click(label: string): void {
  button(label).click();
  flush();
}
function pageshow(persisted: boolean): void {
  window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted }));
  flush();
}

beforeEach(() => {
  vi.resetModules();
  window.localStorage.clear();
  history.replaceState(null, '', '/valvia/');
  document.documentElement.removeAttribute('data-category');
  document.documentElement.removeAttribute('data-age-group');
  document.documentElement.removeAttribute('data-society');
  document.body.innerHTML = header + clinical;
  callbacks = [];
  scroll.mockClear();
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback): number => {
    callbacks.push(callback);
    return callbacks.length;
  });
  // jsdom has no layout engine. Mock geometry only, not the tested classification or persistence logic.
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    const rects = this.hasAttribute('data-no-rect') ? [] : [new DOMRect(0, 0, 100, 25)];
    return Object.assign(rects, { item: (i: number) => rects[i] ?? null }) as unknown as DOMRectList;
  });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    return new DOMRect(0, Number(this.getAttribute('data-top') ?? '0'), 100, 25);
  });
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', { configurable: true, value: scroll });
  listeners = { win: vi.spyOn(window, 'addEventListener'), doc: vi.spyOn(document, 'addEventListener') };
});
afterEach(() => {
  for (const args of listeners.win.mock.calls) window.removeEventListener(...args);
  for (const args of listeners.doc.mock.calls) document.removeEventListener(...args);
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollIntoView');
  document.body.innerHTML = '';
});

describe('linked source and population recovery', () => {
  it('initial deep link restores saved source, allows only a temporary override, and restores it', async () => {
    localStorage.setItem('valvia.society', 'ase');
    history.replaceState(null, '', '#esc');
    const { societyContext } = await import('./society-filter');
    await import('./anchor-recovery');
    flush();
    expect(context().textContent).toContain('ESC/EACVI content');
    expect(context().hidden).toBe(false);
    expect(document.activeElement).toBe(context().querySelector('[role=status]'));
    click('Show this section');
    expect(societyContext()).toEqual({ saved: 'ase', current: 'esc' });
    expect(document.activeElement).toBe(get('#esc h2'));
    expect(get('#esc').hasAttribute('data-shared-link-target')).toBe(true);
    expect(localStorage.getItem('valvia.society')).toBe('ase');
    hash('main');
    expect(context().textContent).toContain('temporarily');
    expect(get('#esc').hasAttribute('data-shared-link-target')).toBe(false);
    click('Restore ASE');
    expect(context().hidden).toBe(true);
    expect(document.documentElement.dataset.society).toBe('ase');
    hash('esc', 'popstate');
    click('Show this section');
    click('Restore ASE');
    expect(context().textContent).toContain('ESC/EACVI content');
    hash('');
    expect(context().hidden).toBe(true);
  });

  it('uses explicit context selection before allowing a distinct source override and drops answers', async () => {
    localStorage.setItem('valvia.category', 'TEE');
    localStorage.setItem('valvia.age-group', 'paediatric');
    localStorage.setItem('valvia.society', 'ase');
    const reset = vi.fn();
    const embeddedReset = vi.fn();
    get('#tree').addEventListener('dt-reset', reset);
    get('#parallel').addEventListener('dt-reset', reset);
    get('#embedded').addEventListener('dt-reset', embeddedReset);
    await import('./anchor-recovery');
    hash('tee');
    expect(context().textContent).toContain('outside the selected population or view');
    expect(document.documentElement.dataset.ageGroup).toBe('paediatric');
    expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    click('Use Adults · TEE for this link');
    expect(reset).toHaveBeenCalledTimes(2);
    expect(embeddedReset).not.toHaveBeenCalled();
    expect(get('[data-dt-whole]').hasAttribute('open')).toBe(false);
    expect(localStorage.getItem('valvia.age-group')).toBe('adult');
    expect(document.documentElement.dataset.category).toBe('TEE');
    expect(context().textContent).toContain('ESC/EACVI content');
    expect(localStorage.getItem('valvia.society')).toBe('ase');
    click('Show this section');
    expect(document.activeElement).toBe(get('#tee h2'));
    click('Children');
    expect(get('#tee').hasAttribute('data-shared-link-target')).toBe(false);
    expect(context().textContent).toContain('outside the selected population');
    click('Restore ASE');
    expect(document.documentElement.dataset.ageGroup).toBe('paediatric');
  });

  it('never offers an unestablished population and labels only supported age/view choices', async () => {
    await import('./anchor-recovery');
    hash('unknown');
    expect(context().textContent).toContain('no established applicable population and view');
    expect(context().querySelectorAll('button')).toHaveLength(0);
    hash('children');
    expect(context().textContent).toContain('Use Children for this link');
    click('Use Children for this link');
    hash('both');
    expect(context().textContent).toContain('Use Children · Stress echo for this link');
    expect(context().textContent).not.toContain('Use Adults');
    click('Use Children · Stress echo for this link');
    expect(document.documentElement.dataset.ageGroup).toBe('paediatric');
    expect(document.documentElement.dataset.category).toBe('stress');
    // Simulate malformed/unknown view state; the link cannot quietly select a clinical population.
    document.documentElement.dataset.category = 'not-a-category';
    document.documentElement.dataset.ageGroup = 'unknown';
    hash('both');
    expect(context().textContent).toContain('Use Adults · Stress echo');
    expect(context().textContent).toContain('Use Children · Stress echo');
  });

  it('recovers exact parameter rows, including values excluded by source and non-society measurements', async () => {
    localStorage.setItem('valvia.society', 'ase');
    await import('./anchor-recovery');
    hash('p-measure');
    expect(context().textContent).toContain('ESC/EACVI content');
    click('Show this section');
    expect(document.activeElement).toBe(get('#p-measure'));
    hash('p-both');
    expect(document.activeElement).toBe(get('#p-both'));
    expect(get('#p-measure').hasAttribute('data-shared-link-target')).toBe(false);
    click('Restore ASE');
    hash('p-nonsociety');
    expect(context().textContent).toContain('outside your current source filter');
    click('Show this section');
    expect(document.documentElement.dataset.society).toBe('all');
    expect(localStorage.getItem('valvia.society')).toBe('ase');
    expect(document.activeElement).toBe(get('#p-nonsociety'));
    pageshow(false);
    pageshow(true);
    expect(context().textContent).toContain('Viewing All sources temporarily');
  });

  it('offers the surviving exact footnote owner or contents, without substituting a clinical row', async () => {
    await import('./anchor-recovery');
    hash('row-section-fn-77');
    expect(context().textContent).toContain('no replacement has been assumed');
    expect(context().querySelector('a')?.getAttribute('href')).toBe('#row-section');
    expect(context().textContent).toContain('Open surviving section: Table');
    hash('no-heading-fn-1');
    expect(context().textContent).toContain('Open surviving section: no-heading');
    hash('missing-row');
    expect(context().querySelector('a')?.getAttribute('href')).toBe('#on-this-page');
    hash('%invalid');
    expect(context().textContent).toContain('no longer available');
    get('#on-this-page').remove();
    hash('unavailable-size');
    expect(context().querySelector('a')?.getAttribute('href')).toBe('#page-top');
    hash('page-top');
    expect(document.activeElement).toBe(get('h1'));
    get('h1').remove();
    hash('page-top');
    expect(context().hidden).toBe(true);
  });

  it('opens a genuine source disclosure, handles hidden destinations, and coalesces same-page events', async () => {
    await import('./anchor-recovery');
    hash('citation');
    expect(get('[data-dt-whole]').hasAttribute('open')).toBe(true);
    expect(document.activeElement).toBe(get('#citation'));
    hash('no-heading');
    expect(document.activeElement).toBe(get('#no-heading'));
    hash('hidden-heading');
    expect(get('#hidden-heading').hasAttribute('data-shared-link-target')).toBe(false);
    hash('no-rect');
    expect(get('#no-rect').hasAttribute('data-shared-link-target')).toBe(false);
    hash('row-section');
    const link = get('a[href="#row-section"]');
    scroll.mockClear();
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    link.addEventListener(
      'click',
      (e) => {
        e.preventDefault();
      },
      { once: true },
    );
    link.dispatchEvent(event);
    document.dispatchEvent(new Event('valvia:contextchange'));
    window.dispatchEvent(new Event('popstate'));
    expect(callbacks).toHaveLength(1);
    flush();
    expect(document.activeElement).toBe(get('#row-section h2'));
    expect(scroll).toHaveBeenCalledTimes(1);
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    document.dispatchEvent(new Event('click'));
    flush();
    expect(scroll).toHaveBeenCalledTimes(1);
  });
});

describe('source and category preferences', () => {
  it('wires explicit choices, local switches, invalid buttons and history restoration', async () => {
    const { selectContext } = await import('./category-switch');
    const { societyContext } = await import('./society-filter');
    click('TEE');
    expect(button('TEE').getAttribute('aria-pressed')).toBe('true');
    click('Stress echo');
    expect(document.documentElement.dataset.ageGroup).toBe('adult');
    click('Invalid category');
    click('Invalid switch');
    expect(document.documentElement.dataset.category).toBe('stress');
    click('Switch age');
    expect(document.activeElement).toBe(get('#esc h2'));
    hash('esc');
    click('Switch age');
    expect(scroll).toHaveBeenCalled();
    selectContext('TEE', 'paediatric');
    expect(document.documentElement.dataset.ageGroup).toBe('paediatric');
    for (const label of ['ESC', 'ASE', 'Other']) click(label);
    expect(societyContext()).toEqual({ saved: 'all', current: 'all' });
    expect(button('All').getAttribute('aria-pressed')).toBe('true');
    localStorage.setItem('valvia.category', 'adult');
    localStorage.setItem('valvia.age-group', 'adult');
    localStorage.setItem('valvia.society', 'ase');
    pageshow(false);
    expect(document.documentElement.dataset.ageGroup).toBe('paediatric');
    pageshow(true);
    expect(document.documentElement.dataset.ageGroup).toBe('adult');
    expect(societyContext()).toEqual({ saved: 'ase', current: 'ase' });
    pageshow(true);
    const read = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    pageshow(true);
    expect(document.documentElement.dataset.ageGroup).toBe('adult');
    expect(societyContext().current).toBe('ase');
    read.mockRestore();
  });

  it('blocked storage never enables an assumed age, but an explicit current-page selection remains valid', async () => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('denied');
    });
    const { selectContext } = await import('./category-switch');
    const { societyContext, showSocietyTemporarily, restoreSociety } = await import('./society-filter');
    expect(document.documentElement.dataset.ageGroup).toBe('unknown');
    expect(button('Adults').getAttribute('aria-pressed')).toBe('false');
    selectContext('TEE');
    expect(document.documentElement.dataset.ageGroup).toBe('unknown');
    click('Children');
    click('TEE');
    expect(document.documentElement.dataset.ageGroup).toBe('paediatric');
    click('ESC');
    showSocietyTemporarily('ase');
    expect(societyContext()).toEqual({ saved: 'esc', current: 'ase' });
    restoreSociety();
    pageshow(true);
    expect(societyContext()).toEqual({ saved: 'esc', current: 'esc' });
    expect(document.documentElement.dataset.ageGroup).toBe('paediatric');
  });
});

describe('responsive contents menu', () => {
  function menuFixture(): MediaQueryList {
    document.body.innerHTML = `
      <nav class="jump-menu--long" id="on-this-page">
      <a data-jump-shortcut href="#a">Algorithms</a><details open>
      <summary>On this page (<span data-jump-count>3</span>)</summary>
      <ul><li data-jump-algorithm><a href="#a">A</a></li><li data-jump-algorithm><a href="#b">B</a></li>
      <li><a href="#c">C</a></li><li><a href="#missing">Missing</a></li></ul>
      </details></nav><section id="a" data-top="20">A</section><section id="b" data-top="220">B</section>
      <section id="c" data-no-rect>C</section><a data-return-section="b" href="#on-this-page">Return</a>
    `;
    const media = Object.assign(new EventTarget(), { matches: false, media: '(min-width: 84rem)' }) as MediaQueryList;
    vi.spyOn(window, 'matchMedia').mockReturnValue(media);
    return media;
  }
  it('collapses mobile, counts surviving source links, expands desktop, and returns focus', async () => {
    const media = menuFixture();
    await import('./jump-menu');
    const details = get('details') as HTMLDetailsElement;
    const a = get('li a[href="#a"]');
    const b = get('li a[href="#b"]');
    expect(details.open).toBe(false);
    expect(get('[data-jump-count]').textContent).toBe('4');
    expect(get('[data-jump-shortcut]').textContent).toBe('Algorithms (2)');
    expect(a.getAttribute('aria-current')).toBe('location');
    const aItem = a.parentElement;
    const bItem = b.parentElement;
    if (aItem === null || bItem === null) throw new Error('Missing menu items');
    aItem.style.display = 'none';
    document.dispatchEvent(new Event('valvia:contextchange'));
    expect(get('[data-jump-count]').textContent).toBe('3');
    expect(get('[data-jump-shortcut]').getAttribute('href')).toContain('#b');
    bItem.style.display = 'none';
    document.dispatchEvent(new Event('valvia:contextchange'));
    expect(get('[data-jump-shortcut]').hidden).toBe(true);
    aItem.style.display = '';
    bItem.style.display = '';
    Object.defineProperty(media, 'matches', { value: true, configurable: true });
    media.dispatchEvent(new Event('change'));
    expect(details.open).toBe(true);
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(details.open).toBe(true);
    Object.defineProperty(media, 'matches', { value: false, configurable: true });
    media.dispatchEvent(new Event('change'));
    expect(details.open).toBe(false);
    details.open = true;
    b.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(details.open).toBe(false);
    history.replaceState(null, '', '#b');
    get('[data-return-section]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    hash('on-this-page');
    expect(details.open).toBe(true);
    expect(document.activeElement).toBe(b);
    get('#a').setAttribute('data-top', '-300');
    get('#b').setAttribute('data-top', '30');
    window.dispatchEvent(new Event('scroll'));
    window.dispatchEvent(new Event('scroll'));
    expect(callbacks).toHaveLength(1);
    flush();
    expect(b.getAttribute('aria-current')).toBe('location');
    expect(a.hasAttribute('aria-current')).toBe(false);
    hash('c');
  });
  it('keeps an initial link to contents open and tolerates missing optional count and shortcut', async () => {
    menuFixture();
    history.replaceState(null, '', '#on-this-page');
    get('[data-jump-count]').remove();
    get('[data-jump-shortcut]').remove();
    await import('./jump-menu');
    expect(get('details').hasAttribute('open')).toBe(true);
    document.dispatchEvent(new Event('valvia:contextchange'));
    hash('on-this-page');
    expect(get('details').hasAttribute('open')).toBe(true);
  });
  it('does nothing on a short topic with no long menu', async () => {
    await import('./jump-menu');
    expect(document.querySelector('.jump-menu--long')).toBeNull();
    expect(callbacks).toHaveLength(0);
  });
});
