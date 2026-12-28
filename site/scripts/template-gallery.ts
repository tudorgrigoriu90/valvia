import { addSectionJump, mountPager } from '../atlas/pager.mjs';
import type { MethodTarget } from '../lib/method-targets';
import { templatePicture } from './method-figure';

type Slot = MethodTarget['slot'];
type Update = (index: number, title: string, alternate: boolean, slot: Slot) => void;
type Pager = ReturnType<typeof mountPager>;
interface Series {
  titles: string[];
  controls: HTMLElement[];
}
const linear = (code: string) => ['M01', 'M08', 'M09'].includes(code);
const phase = ['End-diastole', 'End-systole'];
const inflow = ['peakEA', 'ratio', 'dtE', 'durA'];

// Drive the template's own radio buttons and strain controller. Their CSS and
// script own the matching tracings, overlays, segment map and instructions.
function series(doc: Document, code: string, slot: Slot): Series {
  const radios = (ids: string[], titles: string[]) => ({
    titles,
    controls: ids.flatMap((id) => doc.getElementById(id) ?? []),
  });
  if (code === 'S13')
    return { titles: ['A4C', 'A2C', 'A3C'], controls: [...doc.querySelectorAll<HTMLElement>('.picker [data-view]')] };
  if (slot === 'acquisition') {
    if (linear(code)) return radios(['centred', 'teaching'], ['Centred PLAX', 'Teaching PLAX']);
    if (code === 'M05' || code === 'M10') return radios(['ed', 'es'], phase);
  } else if (code === 'M06')
    return radios(
      inflow,
      inflow.map((id) => doc.querySelector('.instructions .' + id + ' h3')?.textContent.trim() ?? ''),
    );
  return { titles: [], controls: [] };
}

const selected = ({ controls }: Series) =>
  Math.max(
    0,
    controls.findIndex((el) => el.matches(':checked, [aria-pressed="true"]')),
  );
const complete = ({ titles, controls }: Series) => titles.length > 1 && controls.length === titles.length;
const valid = (i: number | undefined, length: number): i is number =>
  i !== undefined && Number.isInteger(i) && i >= 0 && i < length;

function alternate(doc: Document, target?: MethodTarget) {
  if (!target?.template) return false;
  const name =
    target.code === 'M10' && target.parameter !== 'lvef'
      ? 'phase'
      : target.code === 'M06' || linear(target.code)
        ? 'method'
        : undefined;
  const id = name && doc.querySelector('input[name="' + name + '"]:checked')?.id;
  return !!id && !target.template.includes(id);
}

// Keep the original sibling relationships that drive the reviewed template
// styles. Only wrap the drawing inside a strip, never the radio-controlled strip.
function group(first: Element) {
  const host = first.ownerDocument.createElement('div');
  first.before(host);
  host.append(first);
  return host;
}

// The two columns stack on phones. Give each its own phase controls so the
// arrows stay beside the visible tracing and keep focus as the phase changes.
function biplaneHosts(doc: Document) {
  const panel = doc.querySelector('.panel');
  const columns = [...(panel?.querySelectorAll(':scope > .for-ed, :scope > .for-es') ?? [])];
  const frames = columns.map((el) => [...el.querySelectorAll('.pair figure')]);
  if (columns.length !== 2 || frames.some((views) => views.length !== 2)) return [];
  const pair = doc.createElement('div');
  pair.className = 'pair';
  const panes = [0, 1].map((camera) => {
    const pane = doc.createElement('div');
    for (const [i, column] of columns.entries()) {
      const wrap = column.cloneNode(false);
      const figure = frames[i]?.[camera];
      if (figure) wrap.appendChild(figure);
      pane.append(wrap);
    }
    pair.append(pane);
    return pane;
  });
  panel?.prepend(pair);
  columns.forEach((el) => {
    el.remove();
  });
  return panes;
}

function hosts(doc: Document, code: string, slot: Slot) {
  if (linear(code) || code === 'M05') return [...doc.querySelectorAll('.anatomy')];
  if (code === 'S13' && slot === 'acquisition') return [...doc.querySelectorAll('.illustration')];
  if (code === 'M10') return biplaneHosts(doc);
  const svg = doc.querySelector(code === 'M06' ? '.plot svg' : 'svg#plot');
  if (!svg) return [];
  const host = group(svg);
  if (code === 'M06') {
    const plot = host.parentElement;
    host.dataset.templateScroll = '';
    for (const attr of ['role', 'tabindex', 'aria-label']) {
      const value = plot?.getAttribute(attr);
      if (value) {
        host.setAttribute(attr, value);
        plot?.removeAttribute(attr);
      }
    }
  }
  return [host];
}

/** The biplane article presents both views side by side for each phase.
 * Preserve which of the pair the compact reader had selected on narrow screens. */
export function mountTemplateGallery(
  doc: Document,
  code: string,
  slot?: Slot,
  index?: number,
  update?: Update,
  target?: MethodTarget,
) {
  const choices = { acquisition: series(doc, code, 'acquisition'), signal: series(doc, code, 'signal') };
  const biplane = code === 'M10';
  let camera = biplane && valid(index, 4) ? index % 2 : 0;
  if (slot && complete(choices[slot]) && valid(index, choices[slot].titles.length * (biplane ? 2 : 1))) {
    choices[slot].controls[biplane ? Math.floor(index / 2) : index]?.click();
  }
  if (biplane && slot === 'acquisition') {
    const key = selected(choices.acquisition) === 1 ? 'es' : 'ed';
    doc
      .querySelectorAll('.panel .for-' + key + ' figure svg.for-whole')
      [camera]?.setAttribute('data-template-active', '');
  }
  if (code === 'M06' && slot === 'acquisition' && index === 1)
    doc.querySelector('.detail svg')?.setAttribute('data-template-active', '');
  if (code === 'M05' && slot === 'acquisition' && index === 1)
    doc.querySelector('.anatomy .es svg')?.setAttribute('data-template-active', '');

  const pagers: Pager[] = [];
  function sync(part: Slot) {
    const set = choices[part];
    if (!complete(set)) return;
    const i = selected(set);
    for (const pager of pagers) pager.set(i);
    const title = linear(code)
      ? doc.querySelector('label[for="' + (doc.querySelector('input[name="method"]:checked')?.id ?? '') + '"]')
          ?.textContent
      : undefined;
    update?.(biplane ? i * 2 + camera : i, title ?? set.titles[i] ?? '', alternate(doc, target), part);
  }
  let driving = false;
  function select(part: Slot, i: number, column = 0) {
    const set = choices[part];
    if (!complete(set)) {
      // The unpaged section has one primary drawing, e.g. the TAPSE trace.
      update?.(0, '', false, part);
      return;
    }
    if (code === 'M06') doc.getElementById('measure')?.click();
    if (biplane) camera = column;
    driving = true;
    set.controls[i]?.click();
    driving = false;
    sync(part);
  }
  for (const part of ['acquisition', 'signal'] as const) {
    const set = choices[part];
    if (!complete(set)) continue;
    for (const [column, host] of hosts(doc, code, part).entries())
      pagers.push(
        mountPager(host, {
          kind: part === 'signal' ? 'measurement' : 'acquisition',
          titles: set.titles,
          index: selected(set),
          onSelect: (i) => {
            select(part, i, column);
          },
        }),
      );
  }
  const art = doc.querySelector('.anatomy, .illustration')?.closest('section')?.querySelector('h2');
  const signal = doc.querySelector('.plot, .chart, svg#plot')?.closest('section')?.querySelector('h2');
  if (art && signal && pagers.length) {
    addSectionJump(art, 'signal', false, () => {
      select('signal', 0);
      return signal;
    });
    addSectionJump(signal, 'acquisition', true, () => {
      select('acquisition', 0);
      return art;
    });
  }
  // Only GLS has two pagers. Its selected anatomical view drives the curves too.
  if (code === 'S13') {
    doc.addEventListener('click', (event) => {
      const el = event.target as Element;
      if (!driving && el.closest('[data-view], [data-key], [data-segment], [data-seg], [data-polar], #example'))
        sync(el.closest('#workspace') ? 'signal' : 'acquisition');
    });
    doc.getElementById('segmentpick')?.addEventListener('change', () => {
      sync('signal');
    });
  } else {
    doc.addEventListener('change', (event) => {
      const control = event.target as HTMLElement;
      if (!driving && control.matches('input[name=method],input[name=phase],input[name=plax]'))
        sync(code === 'M06' ? 'signal' : 'acquisition');
    });
  }
  if (slot && index !== undefined && alternate(doc, target)) sync(slot);
}

const visible = (el: Element) => el.getClientRects().length > 0;
function instructions(doc: Document, phrase: string) {
  const heading = [...doc.querySelectorAll('h2')].find((el) => visible(el) && el.textContent.includes(phrase));
  const items = heading?.parentElement?.parentElement?.querySelectorAll('li,dd') ?? [];
  return [...items]
    .filter(visible)
    .slice(0, 2)
    .map((el) => el.textContent.trim())
    .join(' ');
}

function readerPicture(doc: Document, code: string, slot: Slot, i: number) {
  if (slot === 'acquisition') {
    if (code === 'M10')
      return doc.querySelectorAll('.panel .for-' + (i >= 2 ? 'es' : 'ed') + ' figure svg.for-whole')[i % 2];
    if (code === 'M05') return doc.querySelector(i === 1 ? '.anatomy .es svg' : '.anatomy .ed svg');
    if (code === 'M06' && i === 1) return doc.querySelector('.detail svg');
  }
  return templatePicture(doc, code, slot);
}

interface ReaderSelection {
  index: number;
  title: string;
  alternate: boolean;
  how: string;
  reading: string;
}

export function readerTemplateGallery(
  frame: HTMLIFrameElement,
  container: HTMLElement,
  target: MethodTarget,
  signal: AbortSignal,
  update: (selection: ReaderSelection) => void,
) {
  const doc = frame.contentDocument;
  if (!doc) throw new Error('Missing Atlas document');
  const { code } = target;
  let pager: Pager | undefined;
  signal.addEventListener(
    'abort',
    () => {
      pager?.destroy();
    },
    { once: true },
  );
  let previousSlot: Slot | undefined;
  return (slot: Slot) => {
    if (slot === previousSlot) return;
    const switching = previousSlot !== undefined;
    previousSlot = slot;
    pager?.destroy();
    pager = undefined;
    const set = series(doc, code, slot);
    const sample = code === 'M06' && slot === 'acquisition' && !!doc.querySelector('.detail svg');
    const biplane = code === 'M10';
    const titles = sample
      ? ['Apical four-chamber', 'Mitral leaflet tips']
      : biplane
        ? phase.flatMap((p) => ['A4C · ' + p, 'A2C · ' + p])
        : complete(set)
          ? set.titles
          : [];
    const show = (i: number) => {
      // Reveal the normal template first so that visibility checks see only
      // the newly selected drawing and its own acquisition and reading text.
      for (const node of doc.querySelectorAll('[data-guide-branch],[data-guide-picture]')) {
        node.removeAttribute('data-guide-branch');
        node.removeAttribute('data-guide-picture');
      }
      const choice = biplane ? Math.floor(i / 2) : i;
      if (complete(set) && selected(set) !== choice) set.controls[choice]?.click();
      const svg = readerPicture(doc, code, slot, i);
      if (!svg) throw new Error('Missing specialised picture');
      const acquiring = slot === 'acquisition' && target.slot === 'signal';
      const how = instructions(doc, acquiring ? 'How to acquire' : 'How to measure');
      const teaching =
        linear(code) && i === 1
          ? [...(doc.querySelector('.plane-note .v-teaching')?.childNodes ?? [])].map((el) => el.textContent).join('. ')
          : '';
      const id =
        doc.querySelector('input[name=method]:checked')?.id ?? target.template?.find((k) => inflow.includes(k));
      const reading =
        code === 'M06' && !acquiring && id
          ? doc.querySelector('.instructions .' + id + ' aside')?.textContent.trim()
          : '';
      svg.setAttribute('data-guide-picture', '');
      for (let n = svg.parentElement; n && n !== doc.documentElement; n = n.parentElement)
        n.setAttribute('data-guide-branch', '');
      frame.classList.remove('mr-loading');
      pager?.set(i);
      update({
        index: i,
        title: titles[i] ?? '',
        how: teaching ? teaching + ' ' + how : how,
        reading: reading ?? '',
        alternate: !acquiring && alternate(doc, target),
      });
    };
    const stride = biplane ? 2 : 1;
    const index = switching || sample ? 0 : selected(set) * stride;
    show(index);
    if (titles.length > 1)
      pager = mountPager(container, {
        kind: slot === 'signal' ? 'measurement' : 'acquisition',
        titles,
        index,
        onSelect: show,
      });
  };
}
