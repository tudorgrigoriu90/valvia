import { mountFigures } from '../atlas/figures.mjs';
import type { Figures } from '../lib/tte-atlas';

const root = document.querySelector<HTMLElement>('[data-atlas-code]');
const slot = root?.querySelector<HTMLElement>('[data-payload]');
const payload = slot?.dataset.payload;
if (root && slot && payload) {
  void fetch(payload)
    .then(async (response) => {
      if (!response.ok) throw new Error('Missing Atlas illustration');
      const bytes = await response.arrayBuffer();
      const expected = slot.dataset.payloadSha;
      if (!expected) throw new Error('Missing Atlas payload integrity check');
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      const actual = Array.from(hash, (byte) => byte.toString(16).padStart(2, '0')).join('');
      if (actual !== expected) throw new Error('Atlas illustration integrity mismatch');
      const { entry, images } = JSON.parse(new TextDecoder().decode(bytes)) as Figures;
      if (entry.code !== root.dataset.atlasCode) throw new Error('Atlas illustration mismatch');
      mountFigures(root, entry, images, { base: import.meta.env.BASE_URL });
      const from = new URLSearchParams(location.search).getAll('fromview');
      if (from.length === 1) {
        const index = entry.art.findIndex((a) => a.frame === from[0]);
        if (index >= 0)
          slot.querySelector<HTMLButtonElement>('[data-vf="view"][data-option="' + String(index) + '"]')?.click();
      }
    })
    .catch(() => {
      const note = document.createElement('p');
      note.textContent = 'Showing the initial illustration. Reload to restore interactive controls.';
      slot.append(note);
    });
}
const frame = root?.querySelector('iframe');
if (frame) {
  let watch: ResizeObserver | undefined;
  let previous: Document | undefined;
  function resizeFrame(el: HTMLIFrameElement) {
    const doc = el.contentDocument;
    const main = doc?.querySelector('main');
    if (!doc || !main || previous === doc) return;
    previous = doc;
    function fit() {
      if (main) el.height = String(Math.ceil(main.getBoundingClientRect().height + 40));
    }
    watch?.disconnect();
    watch = new ResizeObserver(fit);
    watch.observe(main);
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
