import { rememberReference } from './measurement-return';
import type * as ReaderModule from './quick-guide';

// Reference tables remain fast to open. Fetch the full reader only for an intentional
// measurement interaction or restoration of a reader on a history entry.
const links = [...document.querySelectorAll<HTMLAnchorElement>('a[data-method-guides]')];
type Reader = typeof ReaderModule;
let loading: Promise<Reader> | undefined;
let loaded = false;
let pending: HTMLAnchorElement | undefined;

function loadReader() {
  loading ??= import('./quick-guide').then(
    (reader) => {
      loaded = true;
      return reader;
    },
    (error: unknown) => {
      loading = undefined;
      throw error;
    },
  );
  return loading;
}
function clearPending() {
  pending?.removeAttribute('aria-busy');
  pending = undefined;
}
function restore() {
  if (loaded) return;
  const state = history.state as { valviaGuide?: unknown } | null;
  if (!links.some((link) => link.dataset.measureReference === state?.valviaGuide)) return;
  void loadReader()
    .then((reader) => {
      reader.restoreMeasurement();
    })
    .catch(() => {
      // The reference table and native exact-method links remain available.
    });
}
if (links.length && typeof HTMLDialogElement !== 'undefined' && document.querySelector('#method-reader')) {
  for (const link of links) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.setAttribute('aria-expanded', 'false');
    link.addEventListener('click', (event) => {
      if (
        loaded ||
        event.defaultPrevented ||
        event.button !== 0 ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      event.preventDefault();
      clearPending();
      pending = link;
      link.setAttribute('aria-busy', 'true');
      void loadReader()
        .then((reader) => {
          if (pending !== link) return;
          clearPending();
          reader.activateMeasurement(link);
        })
        .catch(() => {
          if (pending !== link) return;
          clearPending();
          // If the reader code is unavailable, the original exact Atlas fallback is still valid.
          rememberReference(link);
          location.assign(link.href);
        });
    });
  }
  window.addEventListener('popstate', () => {
    if (!loaded) clearPending();
    restore();
  });
  window.addEventListener('pageshow', restore);
  restore();
}
