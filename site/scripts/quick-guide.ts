import './glossary-panel';
import type { Guide } from '../lib/method-guide';
import { figureAt, illustrationTitles, readIllustration } from '../atlas/figures.mjs';
import { mountPager, type Pager } from '../atlas/pager.mjs';
import { presentIllustrations } from '../atlas/illustration-ready.mjs';
import { enterFullscreen } from './atlas-fullscreen';
import { readerTemplateGallery } from './template-gallery';
import { differentExample, facPhase, firstSlide, slideUrl, templateUrl } from './illustration';
import { fetchFigures, selectFigures, selectTemplate } from './method-figure';
import { rememberReference } from './measurement-return';

type Part = 'signal' | 'acquisition' | 'rap' | 'ivc';
interface Reader {
  link: HTMLAnchorElement;
  dialog: HTMLDialogElement;
  scroll: number;
  controller: AbortController;
  exitFullscreen?: () => void;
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
  old.exitFullscreen?.();
  old.controller.abort();
  old.dialog.close();
  old.dialog.remove();
  old.link.setAttribute('aria-expanded', 'false');
  old.link.closest('tr,li')?.removeAttribute('data-selected-method');
  document.body.removeAttribute('data-reader-open');
}
function resize() {
  // Keep the live iframe and keyboard focus intact while rotating in fullscreen.
  if (!active || active.exitFullscreen) return;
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

function fullscreen(reader: Reader, trigger: HTMLElement) {
  const picture = cell(reader, '[data-picture]');
  if (reader.exitFullscreen || !picture.querySelector('svg, iframe')) return;
  const body = cell(reader, '.mr-body');
  const scroll = body.scrollTop;
  const modal = compact.matches;
  const title = cell(reader, '#reader-title').textContent;
  reader.exitFullscreen = enterFullscreen(
    reader.dialog,
    trigger,
    () => {
      delete reader.exitFullscreen;
      picture.setAttribute('aria-label', 'Illustration. Press Enter for fullscreen.');
      if (active !== reader) return;
      if (modal !== compact.matches) resize();
      body.scrollTop = scroll;
    },
    title,
  );
  picture.setAttribute('aria-label', 'Illustration. Press Enter to change magnification.');
  body.scrollTop = 0;
}

function parts(reader: Reader, guide: Guide, options: Map<Part, string>, show: (p: Part, switching: boolean) => void) {
  const row = cell(reader, '[data-switch]');
  row.replaceChildren();
  const link = cell(reader, '[data-open-method]');
  const select = (part: Part) => {
    // The active button can also change when paging between TR and IVC examples.
    const active = row.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.dataset.part;
    if (active === part) return;
    enlarge(reader, false);
    const slot = part === 'rap' ? 'signal' : part === 'ivc' ? 'acquisition' : part;
    cell(reader, '[data-picture]').dataset.kind = slot;
    text(reader, '.mr-caption [data-kind]', slot === 'signal' ? 'Simulated example' : 'Illustrative view');
    link.href = guide.url + (part === guide.target.slot ? '' : '&part=' + part);
    for (const b of row.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.part === part));
    show(part, active !== undefined);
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

function caption(reader: Reader, g: Guide, alternate: boolean, title: string) {
  const heading = alternate ? (g.articleTitle ?? title) : g.title;
  text(reader, '#reader-title', heading);
  if (reader.exitFullscreen) text(reader, '[data-fullscreen-title]', heading);
  text(
    reader,
    '[data-kicker]',
    'Measurement Atlas · ' + (alternate ? 'Related illustration' : reader.link.textContent.trim()),
  );
  text(reader, '[data-formula]', alternate ? '' : g.formula);
  text(reader, '[data-context]', alternate ? '' : g.context);
  cell(reader, '.mr-glossary').hidden = alternate;
}

async function standard(reader: Reader, g: Guide, signal: AbortSignal) {
  const { entry, images } = await fetchFigures(g.file, g.target.code, g.digest, signal);
  if (signal.aborted) return;
  const container = cell(reader, '[data-picture]');
  const choices = new Map<Part, string>();
  const start = firstSlide(selectFigures(entry, g.target));
  const other = g.companion && firstSlide(selectFigures(entry, g.companion));
  let slide = start;
  let pager: Pager | undefined;
  signal.addEventListener('abort', () => pager?.destroy(), { once: true });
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
      entry.panels.length > 0 &&
      (g.target.panel !== undefined || g.target.code === 'V15')
    )
      choices.set('signal', g.target.code === 'V15' ? 'Cut levels' : signalName);
  }

  const link = cell(reader, '[data-open-method]');
  parts(reader, g, choices, (part, switching) => {
    pager?.destroy();
    const beam = part === 'acquisition' || part === 'ivc';
    const key = beam ? 'view' : 'panel';
    // A named companion opens its own illustration. Ordinary switches always
    // enter at image one, including articles whose authored opening is later.
    if (other && (part === 'ivc' || part === 'rap')) slide = other;
    else if (switching) slide = figureAt(entry, slide, key, 0);
    const titles = illustrationTitles(entry, key);
    function show(index: number) {
      if (index !== slide[key]) slide = figureAt(entry, slide, key, index);
      let current = part;
      if (other) {
        const ivc = slide.panel === other.panel;
        current = beam ? (ivc ? 'ivc' : 'acquisition') : ivc ? 'rap' : 'signal';
      }
      const f = readIllustration(document, entry, images, import.meta.env.BASE_URL, key, index);
      const alternate = differentExample(g.target, start, slide, key);
      const companion = current === 'ivc' || current === 'rap';
      const acquiring = beam && g.target.slot === 'signal';
      const phase = facPhase(g.target, slide.view);
      caption(reader, g, alternate, f.title);
      for (const b of cell(reader, '[data-switch]').querySelectorAll('button')) {
        b.setAttribute('aria-pressed', String(b.dataset.part === current));
        const name = choices.get(b.dataset.part as Part);
        if (name && !other) {
          const forSignal = b.dataset.part === 'signal';
          const axis = forSignal ? 'panel' : 'view';
          const destination = b.dataset.part === current ? slide : figureAt(entry, slide, axis, 0);
          const changed = differentExample(g.target, start, destination, axis);
          b.textContent = changed ? (forSignal ? 'Measurement' : 'Acquisition') : name;
        }
      }
      const url = g.url + (current === g.target.slot ? '' : '&part=' + current);
      link.href = slideUrl(url, start, slide).href;
      container.replaceChildren(f.svg);
      presentIllustrations(container);
      pager?.set(index);
      const example = cell(reader, '[data-reading]');
      example.replaceChildren();
      const result =
        f.value ??
        (g.target.id === 'ar-jet-width-lvot' && !alternate
          ? readIllustration(document, entry, images, import.meta.env.BASE_URL, 'panel', start.panel).value
          : null);
      if (result) example.append(result);
      const note = companion || alternate || phase;
      const how = note ? f.note : acquiring ? g.acquire || f.note : g.measure || f.note;
      text(reader, '[data-how]', phase ? [how, g.measure].filter(Boolean).join(' ') : how);
      text(
        reader,
        '[data-check]',
        g.target.parameter === 'spap' ? g.check : alternate ? '' : (acquiring || pressure) && !note ? f.note : g.check,
      );
      const location = entry.art[slide.view]?.title;
      const type = companion
        ? 'IVC · Estimated right atrial pressure'
        : g.target.noAcquisition
          ? g.type
          : beam && titles.length > 1
            ? entry.tech
            : [entry.tech, location].filter(Boolean).join(' · ');
      text(reader, '[data-type]', type);
    }
    pager = mountPager(container, {
      kind: beam ? 'acquisition' : 'measurement',
      titles,
      index: slide[key],
      onSelect: show,
    });
    show(slide[key]);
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

  let slot = g.target.slot;
  const show = readerTemplateGallery(
    frame,
    container,
    g.target,
    signal,
    ({ index, title, alternate, how, reading }) => {
      caption(reader, g, alternate, title);
      text(reader, '[data-how]', how || (alternate ? '' : g.measure));
      text(reader, '[data-reading]', reading);
      text(reader, '[data-check]', alternate ? '' : g.check);
      if (code === 'M06') text(reader, '[data-type]', 'PW Doppler · Apical four-chamber');
      cell(reader, '[data-open-method]').href = templateUrl(g.url, index, slot).href;
      const label = cell(reader, '[data-switch]').querySelector('button[data-part=signal]');
      if (label)
        label.textContent =
          alternate || (code === 'M06' && slot === 'acquisition')
            ? 'Measurement'
            : (choices.get('signal') ?? 'Measurement');
    },
  );
  parts(reader, g, choices, (part) => {
    slot = part === 'signal' ? 'signal' : 'acquisition';
    show(slot);
  });
}

function display(reader: Reader, g: Guide) {
  reader.controller.abort();
  reader.controller = new AbortController();
  const signal = reader.controller.signal;
  const a = cell(reader, '[data-open-method]');
  a.href = g.url;
  cell(reader, '.mr-glossary').hidden = false;
  const term = cell(reader, '[data-define]');
  term.href = g.glossary;
  term.dataset.glossaryLink = g.glossary.split('#g-')[1] ?? '';
  term.setAttribute('aria-label', 'Glossary: ' + reader.link.textContent.trim());
  text(reader, '#reader-title', g.title);
  if (reader.exitFullscreen) text(reader, '[data-fullscreen-title]', g.title);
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
    reader.controller.abort();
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
    if (reader.exitFullscreen) reader.exitFullscreen();
    else if (reader.dialog.classList.contains('mr-large')) enlarge(reader, false);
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
  const expand = cell(reader, '[data-open-fullscreen]');
  expand.addEventListener('click', () => {
    fullscreen(reader, expand);
  });
  const picture = cell(reader, '[data-picture]');
  picture.tabIndex = 0;
  picture.setAttribute('role', 'group');
  picture.setAttribute('aria-label', 'Illustration. Press Enter for fullscreen.');
  const activatePicture = () => {
    if (reader.exitFullscreen) toggle();
    else fullscreen(reader, picture);
  };
  picture.addEventListener('click', activatePicture);
  picture.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (!e.repeat) activatePicture();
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
