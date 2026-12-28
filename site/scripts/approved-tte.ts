import { mountFigures, illustrationTitles, type Slide, type Axis } from '../atlas/figures.mjs';
import { mountTemplateGallery } from './template-gallery';
import { presentIllustrations } from '../atlas/illustration-ready.mjs';
import { mountAtlasFullscreen } from './atlas-fullscreen';
import { mountTemplateFullscreen } from './template-fullscreen';
import { firstSlide, readSlide, pageIndex, savePicture, slideUrl, templateUrl, facPhase } from './illustration';
import type { Figures } from '../lib/tte-atlas';
import type { MethodTarget } from '../lib/method-targets';
import { fetchFigures, requestedTarget, selectFigures, selectTemplate, templatePicture } from './method-figure';

const root = document.querySelector<HTMLElement>('[data-atlas-code]');
const slot = root?.querySelector<HTMLElement>('[data-payload]');
const payload = slot?.dataset.payload;
const params = new URLSearchParams(location.search);
const target = root ? requestedTarget(root, params) : undefined;
const requestedPart = params.getAll('part').length === 1 ? params.get('part') : undefined;
const ivc = target?.code === 'R09' && target.parameter !== 'rap' && ['ivc', 'rap'].includes(requestedPart ?? '');
const selected = target && ivc ? { ...target, view: 4, panel: 1 } : target;
const focusSlot =
  requestedPart === 'acquisition' || (ivc && requestedPart === 'ivc')
    ? 'acquisition'
    : requestedPart === 'signal' &&
        target &&
        (target.slot === 'signal' || target.panel !== undefined || ['V15', 'S13'].includes(target.code))
      ? 'signal'
      : target?.slot;

function prioritise(article: HTMLElement, t: MethodTarget) {
  const header = article.querySelector<HTMLElement>('[data-focus-header]');
  const name = header?.querySelector('strong');
  if (!header || !name) return;
  name.textContent = t.label;
  header.hidden = false;
  const note = article.querySelector<HTMLElement>('[data-method-note]');
  const context = params.getAll('from');
  const source =
    context.length === 1
      ? [...article.querySelectorAll<HTMLElement>('[data-related-reference]')].find(
          (l) => l.dataset.relatedReference === context[0],
        )
      : undefined;
  if (note && source?.dataset.referenceContext) {
    note.textContent = source.dataset.referenceContext;
    note.hidden = false;
  }
  const intro = article.querySelector<HTMLElement>('[data-intro]');
  if (intro) intro.hidden = true;
  const art = article.querySelector<HTMLElement>('[data-acquisition]');
  const signal = article.querySelector<HTMLElement>('[data-signal]');
  const instructions = article.querySelector<HTMLElement>('[data-measure-guide]');
  if (art && signal && instructions) {
    if (focusSlot === 'signal') art.before(signal, instructions);
    else art.after(instructions);
  }
  if (t.slot === 'acquisition' && t.panel === undefined && t.code !== 'V15') signal?.remove();
  if (t.noAcquisition && art) art.hidden = true;
}

const formula = root?.querySelector<HTMLElement>('[data-measure-guide] .formula');
const originalFormula = formula?.textContent;
// Return to the initially selected instructions when the reader returns to the
// original image. Never carry the previous measurement's formula to a new one.
function instructions(article: HTMLElement, t: MethodTarget | undefined, title: string) {
  const name = article.querySelector('[data-focus-header] strong');
  if (name) name.textContent = t?.label ?? title;
  if (formula && originalFormula) {
    if (!t || t.suppressFormula) formula.remove();
    else {
      formula.textContent =
        t.code === 'V16' ? (originalFormula.split('. ')[t.slot === 'signal' ? 1 : 0] ?? '') : originalFormula;
      if (!formula.isConnected) article.querySelector('[data-measure-guide] h2')?.after(formula);
    }
  }
  for (const [selector, ids] of [
    ['[data-measure-guide] ol > li', t?.measure],
    ['[data-measure-guide] ul > li', t?.checks],
    ['[data-acquire-guide] dl > div', t?.acquire],
  ] as const) {
    article.querySelectorAll<HTMLElement>(selector).forEach((el, i) => {
      el.hidden = !!ids && !ids.includes(i);
    });
  }
  const note = article.querySelector<HTMLElement>('[data-method-note]');
  if (note?.textContent) note.hidden = t?.id !== target?.id;
}

function guideForSlide(
  article: HTMLElement,
  entry: Figures['entry'],
  origin: MethodTarget,
  start: Slide,
  slide: Slide,
  key: Axis,
) {
  // A location can contain multiple different measurements. Only apply the
  // narrower instructions if an authored selection is unambiguous.
  const list = JSON.parse(article.dataset.methodTargets ?? '[]') as MethodTarget[];
  const pressure = origin.code === 'R09' && ['spap', 'rvsp'].includes(origin.parameter);
  const title = illustrationTitles(entry, key)[slide[key]] ?? '';
  const direct = list.filter((t) => {
    if (t.code !== entry.code) return false;
    if (key === 'panel') return t.panel === slide.panel;
    return t.view === slide.view && (t.panel === undefined || t.panel === slide.panel);
  });
  // A shared acquisition may not have its own method ID. Resolve the visible
  // tracing before choosing the instructions on a direct arrival or reload.
  const matches =
    key === 'view' && !direct.length && slide.panel !== start.panel
      ? list.filter((t) => t.code === entry.code && t.panel === slide.panel && t.view === undefined)
      : direct;
  const primary =
    pressure ||
    facPhase(origin, slide.view) ||
    (slide.view === start.view && slide.panel === start.panel) ||
    (key === 'panel' && slide.panel === start.panel && origin.slot === 'signal') ||
    (key === 'view' && !matches.length && origin.slot === 'signal' && slide.panel === start.panel);
  const current = primary ? origin : matches.length === 1 ? matches[0] : undefined;
  instructions(article, current, title);
}
if (root && target) {
  prioritise(root, target);
  instructions(root, target, target.label);
  // An article's static fallback may be a different example from the requested one.
  for (const plate of root.querySelectorAll<HTMLElement>('.plate')) plate.classList.add('loading-method');
}

if (root && slot && payload) {
  void fetchFigures(payload, root.dataset.atlasCode, slot.dataset.payloadSha)
    .then(({ entry, images }) => {
      const choice = selected ? selectFigures(entry, selected) : entry;
      const start = firstSlide(choice);
      const slide = readSlide(choice, params);
      const initial = { ...choice, firstView: slide.view, firstPanel: slide.panel };
      const update = (current: Slide, axis: Axis) => {
        if (target) guideForSlide(root, entry, target, start, current, axis);
      };
      if (slide.view !== start.view || slide.panel !== start.panel)
        update(slide, focusSlot === 'signal' ? 'panel' : 'view');
      mountFigures(root, initial, images, {
        onFigure: (current, axis) => {
          update(current, axis);
          const url = slideUrl(location.href, start, current);
          url.searchParams.delete('fromview');
          savePicture(url);
        },
        base: import.meta.env.BASE_URL,
        focused: !!selected,
        viewLinks: !!root.querySelector('[data-release-origin]'),
      });
      mountAtlasFullscreen(root);
      root.removeAttribute('data-atlas-initial');
      for (const plate of root.querySelectorAll<HTMLElement>('.plate')) plate.classList.remove('loading-method');
      const from = params.getAll('fromview');
      if (!selected && from.length === 1 && !params.has('view')) {
        const index = entry.art.findIndex((a) => a.frame === from[0]);
        if (index >= 0)
          slot.querySelector<HTMLButtonElement>('[data-vf="view"][data-option="' + String(index) + '"]')?.click();
      }
    })
    .catch(() => {
      for (const plate of root.querySelectorAll<HTMLElement>('.plate')) plate.classList.remove('loading-method');
      const note = document.createElement('p');
      note.setAttribute('role', 'status');
      if (selected) {
        // A group default may teach another measurement. Never present it as the requested example.
        slot.replaceChildren();
        const signal = root.querySelector<HTMLElement>('[data-signal]');
        signal?.replaceChildren();
        note.textContent = 'This measurement illustration could not be loaded. Reload to try again.';
        (focusSlot === 'signal' && signal ? signal : slot).append(note);
      } else {
        presentIllustrations(root);
        note.textContent = 'Showing the initial illustration. Reload to restore interactive controls.';
        slot.append(note);
      }
      root.removeAttribute('data-atlas-initial');
    });
}
const frame = root?.querySelector('iframe');
if (frame) {
  // A large illustrated document can expose <main> long before its radio controls arrive.
  // Keep the default example out of view until we can select the exact method.
  if (target?.template) frame.style.visibility = 'hidden';
  let watch: ResizeObserver | undefined;
  let previous: Document | undefined;
  function resizeFrame(el: HTMLIFrameElement) {
    const doc = el.contentDocument;
    const main = doc?.querySelector('main');
    if (doc?.readyState !== 'complete' || !main || previous === doc) return;
    if (target?.template) {
      try {
        selectTemplate(doc, target);
      } catch {
        const failure = document.createElement('p');
        failure.setAttribute('role', 'status');
        failure.textContent = 'This measurement illustration could not be loaded. Reload to try again.';
        el.replaceWith(failure);
        return;
      }
      el.style.removeProperty('visibility');
    }
    if (root) {
      const code = root.dataset.atlasCode ?? '';
      const part = requestedPart === 'signal' || requestedPart === 'acquisition' ? requestedPart : focusSlot;
      mountTemplateGallery(
        doc,
        code,
        part,
        pageIndex(params, 'picture'),
        (index, title, alternate, kind) => {
          if (target) instructions(root, alternate ? undefined : target, title);
          savePicture(templateUrl(location.href, index, kind));
        },
        target,
      );
      mountTemplateFullscreen(el, doc, code);
    }
    previous = doc;
    root?.removeAttribute('data-atlas-initial');
    function fit() {
      if (main) el.height = String(Math.ceil(main.getBoundingClientRect().height + 40));
    }
    watch?.disconnect();
    watch = new ResizeObserver(fit);
    watch.observe(main);
    if (target?.template && !location.hash) {
      requestAnimationFrame(() => {
        const svg =
          doc.querySelector<SVGSVGElement>('svg[data-template-active]') ??
          templatePicture(doc, target.code, focusSlot ?? target.slot);
        if (!svg) return;
        const top = el.getBoundingClientRect().top + svg.getBoundingClientRect().top;
        const sticky = root?.querySelector<HTMLElement>('[data-focus-header]')?.offsetHeight ?? 0;
        const note = root?.querySelector<HTMLElement>('[data-method-note]');
        if (note && !note.hidden) note.classList.add('sticky-context');
        window.scrollBy(0, top - sticky - (note?.offsetHeight ?? 0) - 36);
      });
    }
    fit();
    doc.addEventListener('click', (ev) => {
      if (ev.defaultPrevented) return;
      const a = (ev.target as Element | null)?.closest<HTMLAnchorElement>('a[href^="#"]');
      const to = a && doc.getElementById(a.hash.slice(1));
      if (!to) return;
      ev.preventDefault();
      if (to.tagName === 'DETAILS') to.setAttribute('open', '');
      requestAnimationFrame(() => {
        fit();
        window.scrollBy(0, el.getBoundingClientRect().top + to.getBoundingClientRect().top - 20);
      });
    });
  }
  frame.addEventListener('load', () => {
    resizeFrame(frame);
  });
  resizeFrame(frame);
}
