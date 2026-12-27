import { mountFigures } from '../atlas/figures.mjs';
import type { MethodTarget } from '../lib/method-targets';
import { fetchFigures, requestedTarget, selectFigures, selectTemplate, templatePicture } from './method-figure';

const root = document.querySelector<HTMLElement>('[data-atlas-code]');
const slot = root?.querySelector<HTMLElement>('[data-payload]');
const payload = slot?.dataset.payload;
const params = new URLSearchParams(location.search);
const target = root ? requestedTarget(root, params) : undefined;
const requestedPart = params.getAll('part').length === 1 ? params.get('part') : undefined;
const ivc =
  target?.code === 'R09' && ['spap', 'rvsp'].includes(target.parameter) && ['ivc', 'rap'].includes(requestedPart ?? '');
const selected = target && ivc ? { ...target, view: 4, panel: 1 } : target;
const focusSlot =
  requestedPart === 'acquisition' || (ivc && requestedPart === 'ivc')
    ? 'acquisition'
    : requestedPart === 'signal' && target && (target.panel !== undefined || ['V15', 'S13'].includes(target.code))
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
  if (t.code === 'V16') {
    const formula = instructions?.querySelector('.formula');
    if (formula) formula.textContent = formula.textContent.split('. ')[t.slot === 'signal' ? 1 : 0] ?? '';
  }
  if (t.suppressFormula) instructions?.querySelector('.formula')?.remove();
  // Show the requested instructions first. Other measurements stay reachable through the complete article.
  for (const [selector, ids] of [
    ['[data-measure-guide] ol > li', t.measure],
    ['[data-measure-guide] ul > li', t.checks],
    ['[data-acquire-guide] dl > div', t.acquire],
  ] as const) {
    if (!ids) continue;
    article.querySelectorAll<HTMLElement>(selector).forEach((el, i) => {
      el.hidden = !ids.includes(i);
    });
  }
}
if (root && target) {
  prioritise(root, target);
  // An article's static fallback may be a different example from the requested one.
  for (const plate of root.querySelectorAll<HTMLElement>('.plate')) plate.classList.add('loading-method');
}

if (root && slot && payload) {
  void fetchFigures(payload, root.dataset.atlasCode, slot.dataset.payloadSha)
    .then(({ entry, images }) => {
      const choice = selected ? selectFigures(entry, selected) : entry;
      mountFigures(root, choice, images, {
        base: import.meta.env.BASE_URL,
        focused: !!selected,
        viewLinks: !!root.querySelector('[data-release-origin]'),
      });
      for (const plate of root.querySelectorAll<HTMLElement>('.plate')) plate.classList.remove('loading-method');
      const from = params.getAll('fromview');
      if (!selected && from.length === 1) {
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
        note.textContent = 'Showing the initial illustration. Reload to restore interactive controls.';
        slot.append(note);
      }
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
    if (!doc || doc.readyState === 'loading' || !main || previous === doc) return;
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
    previous = doc;
    function fit() {
      if (main) el.height = String(Math.ceil(main.getBoundingClientRect().height + 40));
    }
    watch?.disconnect();
    watch = new ResizeObserver(fit);
    watch.observe(main);
    if (target?.template && !location.hash) {
      requestAnimationFrame(() => {
        const svg = templatePicture(doc, target.code, focusSlot ?? target.slot);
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
