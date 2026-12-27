import './glossary-panel';
import type { Guide } from '../lib/method-guide';
import type { MethodTarget } from '../lib/method-targets';
import { mountFigures } from '../atlas/figures.mjs';
import { fetchFigures, selectFigures, selectTemplate, templatePicture } from './method-figure';
import { rememberReference } from './measurement-return';

type Part = 'signal' | 'acquisition' | 'rap' | 'ivc';
interface Reader {
  link: HTMLAnchorElement;
  dialog: HTMLDialogElement;
  scroll: number;
  controller: AbortController;
}
let active: Reader | undefined;
let leaving: string | undefined;
const compact = matchMedia('(max-width: 1039px)');
const plain = (event: MouseEvent) =>
  event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
function cell(reader: Reader, selector: '[data-define]' | '[data-open-method]'): HTMLAnchorElement;
function cell(reader: Reader, selector: string): HTMLElement;
function cell(reader: Reader, selector: string): HTMLElement {
  const result = reader.dialog.querySelector<HTMLElement>(selector);
  if (!result) throw new Error('Missing measurement control ' + selector);
  return result;
}
function text(reader: Reader, selector: string, value: string) {
  const el = cell(reader, selector);
  el.textContent = value;
  el.hidden = !value;
}
function button(title: string, action: () => void) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = title;
  b.addEventListener('click', action);
  return b;
}
function dispose() {
  const old = active;
  if (!old) return;
  active = undefined;
  old.controller.abort();
  old.dialog.close();
  old.dialog.remove();
  old.link.setAttribute('aria-expanded', 'false');
  old.link.closest('tr,li')?.removeAttribute('data-selected-method');
  document.body.removeAttribute('data-reader-open');
}
function resize() {
  if (!active) return;
  const { dialog } = active;
  if (dialog.open) dialog.close();
  if (compact.matches) dialog.showModal();
  else dialog.show();
  cell(active, 'h2').focus({ preventScroll: true });
}
function close() {
  if (!active) return;
  const old = active;
  if ((history.state as { valviaGuide?: string } | null)?.valviaGuide) {
    history.back();
    return;
  }
  dispose();
  old.link.focus({ preventScroll: true });
}
function enlarge(reader: Reader, on: boolean) {
  reader.dialog.classList.toggle('mr-large', on);
  const control = cell(reader, '[data-enlarge]');
  control.textContent = on ? 'Fit' : 'Enlarge';
  control.setAttribute('aria-pressed', String(on));
  if (on) {
    const block = cell(reader, '[data-picture]');
    block.scrollLeft = (block.scrollWidth - block.clientWidth) / 2;
    block.scrollTop = (block.scrollHeight - block.clientHeight) / 2;
    block.focus({ preventScroll: true });
  }
}

function parts(reader: Reader, guide: Guide, options: Map<Part, string>, show: (p: Part) => void) {
  const row = cell(reader, '[data-switch]');
  row.replaceChildren();
  const link = cell(reader, '[data-open-method]');
  const select = (part: Part) => {
    enlarge(reader, false);
    const slot = part === 'rap' ? 'signal' : part === 'ivc' ? 'acquisition' : part;
    cell(reader, '[data-picture]').dataset.kind = slot;
    text(reader, '.mr-caption [data-kind]', slot === 'signal' ? 'Simulated example' : 'Illustrative view');
    link.href = guide.url + (part === guide.target.slot ? '' : '&part=' + part);
    for (const b of row.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.part === part));
    show(part);
  };
  for (const [part, title] of options) {
    const b = button(title, () => {
      select(part);
    });
    b.dataset.part = part;
    row.append(b);
  }
  row.hidden = options.size < 2;
  select(guide.target.slot);
  text(reader, '[data-status]', '');
  cell(reader, '.mr-caption').hidden = false;
}

async function standard(reader: Reader, g: Guide, signal: AbortSignal) {
  const { entry, images } = await fetchFigures(g.file, g.target.code, g.digest, signal);
  if (signal.aborted) return;
  const container = cell(reader, '[data-picture]');
  const choices = new Map<Part, string>();
  const frames = new Map<Part, { svg: SVGSVGElement; value?: Element | null; note: string }>();
  function render(t: MethodTarget, ivc = false) {
    const stage = document.createElement('div');
    const art = document.createElement('section'),
      wave = document.createElement('section');
    art.dataset.acquisition = '';
    wave.dataset.signal = '';
    stage.append(art, wave);
    const unmount = mountFigures(stage, selectFigures(entry, t), images, {
      base: import.meta.env.BASE_URL,
      id: 'guide',
    });
    const svg = art.querySelector<SVGSVGElement>('figure svg'),
      plot = wave.querySelector<SVGSVGElement>('figure svg');
    if (svg)
      frames.set(ivc ? 'ivc' : 'acquisition', { svg, note: art.querySelector('figcaption p')?.textContent ?? '' });
    if (plot)
      frames.set(ivc ? 'rap' : 'signal', {
        svg: plot,
        value: wave.querySelector('.vf-value strong'),
        note: wave.querySelector('figcaption p')?.textContent ?? '',
      });
    unmount();
  }
  render(g.target);
  if (g.companion) render(g.companion, true);
  if (!frames.has(g.target.slot)) throw new Error('Missing target figure');
  const ar = g.target.code === 'V16',
    pressure =
      g.target.id === 'mitral-pressure-half-time' ||
      (g.target.code === 'S23' && g.target.parameter === 'pressure-half-time');
  const signalName = pressure
    ? 'PHT slope'
    : g.target.code === 'S15'
      ? 'Mean gradient'
      : ar
        ? 'Worked ratio'
        : 'Measurement';
  const viewName = ar ? (g.target.view === 2 ? 'PSAX level' : 'PLAX measurement') : 'Acquisition';
  if (g.companion) {
    choices.set('signal', 'TR velocity');
    choices.set('rap', 'IVC / RAP');
    choices.set('acquisition', 'CW beam');
    choices.set('ivc', 'IVC view');
  } else {
    if (g.target.slot === 'signal') choices.set('signal', signalName);
    if (!g.target.noAcquisition) choices.set('acquisition', viewName);
    // A secondary example must actually belong to this measurement.
    if (
      g.target.slot === 'acquisition' &&
      frames.has('signal') &&
      (g.target.panel !== undefined || g.target.code === 'V15')
    )
      choices.set('signal', g.target.code === 'V15' ? 'Cut levels' : signalName);
  }
  parts(reader, g, choices, (part) => {
    const f = frames.get(part);
    if (!f) throw new Error('Missing figure');
    container.replaceChildren(f.svg);
    const example = cell(reader, '[data-reading]');
    example.replaceChildren();
    const result = f.value ?? (g.target.id === 'ar-jet-width-lvot' ? frames.get('signal')?.value : null);
    if (result) example.append(result);
    const beam = part === 'acquisition' && g.target.slot === 'signal';
    const companion = part === 'ivc' || part === 'rap';
    text(reader, '[data-how]', companion ? f.note : beam ? g.acquire || f.note : g.measure || f.note);
    text(reader, '[data-check]', g.target.parameter === 'spap' ? g.check : beam ? f.note : pressure ? f.note : g.check);
    text(reader, '[data-type]', companion ? 'IVC · Estimated right atrial pressure' : g.type);
  });
}

async function specialised(reader: Reader, g: Guide, signal: AbortSignal) {
  const frame = document.createElement('iframe');
  const container = cell(reader, '[data-picture]');
  frame.title = g.title;
  frame.tabIndex = -1;
  const loaded = new Promise<void>((resolve, reject) => {
    frame.onload = () => {
      resolve();
    };
    frame.onerror = () => {
      reject(new Error('Template unavailable'));
    };
    signal.addEventListener(
      'abort',
      () => {
        reject(new Error('Closed guide'));
      },
      { once: true },
    );
  });
  frame.src = g.file;
  frame.className = 'mr-loading';
  container.replaceChildren(frame);
  await loaded;
  if (signal.aborted) return;
  const doc = frame.contentDocument;
  if (!doc?.querySelector('main')) throw new Error('Missing Atlas document');
  const code = g.target.code;
  selectTemplate(doc, g.target);
  const choices = new Map<Part, string>();
  if (g.target.slot === 'signal')
    choices.set('signal', g.target.id === 'mitral-e-deceleration' ? 'E downslope' : 'Measurement');
  choices.set('acquisition', code === 'M06' ? 'Gate position' : code === 'M05' ? 'Cursor position' : 'Acquisition');
  if (code === 'S13') choices.set('signal', 'Strain curves');
  const visible = (el: Element) => el.getClientRects().length > 0;
  const info = (phrase: string) => {
    const header = [...doc.querySelectorAll('h2')].find((h) => visible(h) && h.textContent.includes(phrase));
    if (!header) return '';
    const section = header.parentElement?.parentElement;
    const items = [...(section?.querySelectorAll('li,dd') ?? [])].filter(visible).slice(0, 2);
    return items.map((x) => x.textContent.trim()).join(' ');
  };
  const how = info('How to measure'),
    where = info('How to acquire');
  const figures = new Map(
    [...choices.keys()].map((part) => [part, templatePicture(doc, code, part === 'signal' ? 'signal' : 'acquisition')]),
  );
  const result = doc.querySelector('.instructions .dtE aside')?.textContent ?? '';
  if (g.target.id === 'mitral-e-deceleration') text(reader, '[data-reading]', result);
  parts(reader, g, choices, (part) => {
    const svg = figures.get(part);
    if (!svg) throw new Error('Missing specialised picture');
    for (const node of doc.querySelectorAll('[data-guide-branch],[data-guide-picture]')) {
      node.removeAttribute('data-guide-branch');
      node.removeAttribute('data-guide-picture');
    }
    svg.setAttribute('data-guide-picture', '');
    for (let n = svg.parentElement; n && n !== doc.documentElement; n = n.parentElement)
      n.setAttribute('data-guide-branch', '');
    frame.classList.remove('mr-loading');
    text(
      reader,
      '[data-how]',
      (part === 'acquisition' && g.target.slot === 'signal' ? where : how) || g.measure || where,
    );
    if (code === 'M06') text(reader, '[data-type]', 'PW Doppler · Apical four-chamber');
  });
}

function display(reader: Reader, g: Guide) {
  reader.controller.abort();
  reader.controller = new AbortController();
  const signal = reader.controller.signal;
  const a = cell(reader, '[data-open-method]');
  a.href = g.url;
  const term = cell(reader, '[data-define]');
  term.href = g.glossary;
  term.dataset.glossaryLink = g.glossary.split('#g-')[1] ?? '';
  term.setAttribute('aria-label', 'Glossary: ' + reader.link.textContent.trim());
  text(reader, 'h2', g.title);
  text(reader, '[data-kicker]', 'Measurement Atlas · ' + reader.link.textContent.trim());
  text(reader, '[data-type]', g.type);
  text(reader, '[data-alias]', g.synonyms);
  text(reader, '[data-context]', g.context);
  text(reader, '[data-how]', g.measure);
  text(reader, '[data-check]', g.check);
  text(reader, '[data-formula]', g.formula);
  text(reader, '[data-status]', 'Loading the illustration…');
  cell(reader, '[data-switch]').hidden = true;
  cell(reader, '[data-picture]').replaceChildren();
  cell(reader, '[data-reading]').replaceChildren();
  cell(reader, '.mr-caption').hidden = true;
  cell(reader, '.mr-body').scrollTop = 0;
  void (g.target.template ? specialised(reader, g, signal) : standard(reader, g, signal)).catch(() => {
    if (signal.aborted) return;
    cell(reader, '[data-picture]').replaceChildren();
    cell(reader, '[data-switch]').hidden = true;
    text(reader, '[data-status]', 'The illustration could not be loaded. Open the Atlas to view the complete method.');
  });
}

function openReader(link: HTMLAnchorElement, push: boolean) {
  const template = document.querySelector<HTMLTemplateElement>('#method-reader');
  const guides = JSON.parse(link.dataset.methodGuides ?? '[]') as Guide[];
  const first = guides[0];
  const source = template?.content.querySelector('dialog');
  if (!source || !first) return;
  const scroll = active?.scroll ?? scrollY;
  if (active) dispose();
  const reader: Reader = {
    link,
    dialog: source.cloneNode(true) as HTMLDialogElement,
    scroll,
    controller: new AbortController(),
  };
  active = reader;
  document.body.append(reader.dialog);
  document.body.setAttribute('data-reader-open', '');
  link.setAttribute('aria-expanded', 'true');
  link.closest('tr,li')?.setAttribute('data-selected-method', '');
  if (push) {
    const state = history.state as { valviaGuide?: string } | null;
    const update = { ...state, valviaGuide: link.dataset.measureReference };
    if (state?.valviaGuide) history.replaceState(update, '');
    else history.pushState(update, '');
  }
  reader.dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    if (reader.dialog.classList.contains('mr-large')) enlarge(reader, false);
    else close();
  });
  reader.dialog.addEventListener('click', (e) => {
    if (e.target !== reader.dialog || !compact.matches) return;
    const r = reader.dialog.getBoundingClientRect();
    if (e.clientY < r.top || e.clientX < r.left || e.clientX > r.right) close();
  });
  for (const b of reader.dialog.querySelectorAll('button[data-close-reader]')) b.addEventListener('click', close);
  const toggle = () => {
    enlarge(reader, !reader.dialog.classList.contains('mr-large'));
  };
  cell(reader, '[data-enlarge]').addEventListener('click', toggle);
  const picture = cell(reader, '[data-picture]');
  picture.tabIndex = 0;
  picture.setAttribute('aria-label', 'Illustration. Press Enter to change magnification.');
  picture.addEventListener('click', toggle);
  picture.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggle();
    }
  });
  const full = cell(reader, '[data-open-method]');
  full.addEventListener('click', (e) => {
    if (!plain(e)) return;
    e.preventDefault();
    leaving = full.href;
    if ((history.state as { valviaGuide?: string } | null)?.valviaGuide) {
      history.back();
      return;
    }
    rememberReference(link, scroll);
    dispose();
    location.assign(full.href);
  });
  if (guides.length > 1) {
    const row = cell(reader, '[data-options]');
    row.hidden = false;
    const controls = guides.map((guide, i) =>
      button(guide.title + ' · ' + guide.type, () => {
        controls.forEach((b, j) => {
          b.setAttribute('aria-pressed', String(i === j));
        });
        display(reader, guide);
      }),
    );
    controls.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(i === 0));
    });
    row.append(...controls);
  }
  resize();
  display(reader, first);
}

export function activateMeasurement(link: HTMLAnchorElement) {
  if (active?.link === link) close();
  else openReader(link, true);
}

const links = [...document.querySelectorAll<HTMLAnchorElement>('a[data-method-guides]')];
if (links.length && typeof HTMLDialogElement !== 'undefined' && document.querySelector('#method-reader')) {
  for (const link of links) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-expanded', 'false');
    link.addEventListener('click', (e) => {
      if (!plain(e) || e.defaultPrevented) return;
      e.preventDefault();
      activateMeasurement(link);
    });
  }
  compact.addEventListener('change', resize);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && active && !compact.matches && !document.querySelector('dialog:modal')) {
      e.preventDefault();
      if (active.dialog.classList.contains('mr-large')) enlarge(active, false);
      else close();
    }
  });
  window.addEventListener('popstate', restoreMeasurement);
  window.addEventListener('pageshow', restoreMeasurement);
}

export function restoreMeasurement() {
  const state = history.state as { valviaGuide?: unknown } | null;
  const trigger = links.find((l) => l.dataset.measureReference === state?.valviaGuide);
  if (trigger) {
    if (trigger !== active?.link) openReader(trigger, false);
    return;
  }
  const previous = active;
  if (!previous) return;
  dispose();
  const { link, scroll } = previous;
  if (leaving) {
    const dest = leaving;
    leaving = undefined;
    rememberReference(link, scroll);
    location.assign(dest);
    return;
  }
  // The topic's fragment recovery also runs on history traversal. Restore the exact
  // initiating control after the row anchor has been processed.
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      if (active) return;
      window.scrollTo(0, scroll);
      link.focus({ preventScroll: true });
    });
  });
}
