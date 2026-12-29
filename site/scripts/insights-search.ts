import { normaliseBase } from '../../core/site/base-path';

export interface LookupDetail {
  topic: 'lavi' | 'lvot-vti' | 'unknown';
  zero: boolean;
}
export interface ResultDetail {
  destination: 'atlas' | 'reference';
}

/** Optional form hook. The ordinary search bundle imports this type only.
 * All completion state stays in memory. The search engine never passes words, URLs or counts. */
export interface SearchForm extends HTMLFormElement {
  valviaSearch?: {
    begin(): void;
    ready(zero: boolean): void;
    reset(): void;
  };
}

// A closed vocabulary independent of Pagefind. Only whole phrases are eligible.
// Additional words, numbers, unusual punctuation or partial input all map to the same bucket.
function topicOf(value: string): LookupDetail['topic'] {
  const phrase = value.trim().toLowerCase().replace(/\s+/g, ' ');
  switch (phrase) {
    case 'lavi':
    case 'la volume index':
    case 'left atrial volume index':
    case 'indexed left atrial volume':
      return 'lavi';
    case 'lvot vti':
    case 'lvot-vti':
    case 'lvot velocity time integral':
    case 'left ventricular outflow tract velocity time integral':
      return 'lvot-vti';
    default:
      return 'unknown';
  }
}

// Only indexed clinical topics, algorithms and model pages, or an Atlas measurement.
// Never use the full target, hash or parameters as a code. Unknown future sections are excluded.
const references = new Set([
  'adult-congenital-heart-disease',
  'aortic-disease',
  'cardiac-masses-and-embolic-sources',
  'cardio-oncology',
  'cardiomyopathies-and-heart-failure',
  'chamber-size-and-function',
  'congenital-heart-disease-paediatric-and-adult',
  'diastolic-function-and-filling-pressures',
  'paediatric-echocardiography',
  'pericardial-disease',
  'prosthetic-valves-and-valve-interventions',
  'pulmonary-hypertension-and-right-heart',
  'reference-and-methodology',
  'special-populations',
  'stress-echocardiography',
  'transoesophageal-echocardiography',
  'valvular-heart-disease',
]);
function destinationOf(link: HTMLAnchorElement): ResultDetail['destination'] | undefined {
  const base = normaliseBase(document.documentElement.dataset.base ?? '/');
  if (link.origin !== location.origin || !link.pathname.startsWith(base)) return;
  const [root] = link.pathname.slice(base.length).split('/');
  if (root === 'measurement-atlas') return 'atlas';
  return root && references.has(root) ? 'reference' : undefined;
}

const enabled = () => document.documentElement.dataset.insights !== undefined;
const ZERO_SETTLE_MS = 2000;
/** Called on choice changes, loss of connectivity, and when leaving the current document. */
export function resetSearchInsights(): void {
  for (const form of document.querySelectorAll<SearchForm>('form[data-search]')) {
    form.valviaSearch?.reset();
  }
}

interface MissConsent {
  // A local expiry guard ties the current search to the same grant, never to a user.
  grant: () => number | undefined;
  send: (value: string) => Promise<void>;
}

export function mountSearchInsights(mayCount: () => boolean = () => true, misses?: MissConsent): void {
  if (!enabled()) return;
  for (const form of document.querySelectorAll<SearchForm>('form[data-search]')) {
    const input = form.querySelector<HTMLInputElement>('input[type=search]');
    if (!input || form.valviaSearch) continue;
    let state: 'idle' | 'pending' | 'submitted' | 'invitation' | 'matches' | 'empty' | 'complete' = 'idle';
    let composing = false;
    let grant: number | undefined;
    let original: string | undefined;
    let submitted = false;
    let settleTimer: number | undefined;
    const cancelSettle = () => {
      window.clearTimeout(settleTimer);
    };
    // The local callback is independent of analytics events. Never dispatch raw text.
    const finishMiss = (zero: boolean) => {
      const initial = grant;
      const sameInput = original === input.value;
      grant = undefined;
      original = undefined;
      if (!zero || !sameInput || !submitted || composing || initial === undefined || !misses) return;
      if (initial === misses.grant()) void misses.send(input.value.trim());
    };
    const allowed = () => {
      try {
        return mayCount();
      } catch {
        return false;
      }
    };
    const complete = (zero: boolean, count: boolean) => {
      cancelSettle();
      finishMiss(zero);
      // Without aggregate permission emit only a constant invitation trigger. No topic matching, no count,
      // and the clicked destination cannot later be attributed to this search.
      state = count && !zero ? 'complete' : 'idle';
      if (!count) {
        document.dispatchEvent(new CustomEvent('valvia:invite-search'));
        return;
      }
      const detail: LookupDetail = { topic: topicOf(input.value), zero };
      document.dispatchEvent(new CustomEvent<LookupDetail>('valvia:lookup', { detail }));
    };
    const commit = () => {
      if (!enabled() || composing || !input.value.trim()) return;
      if (state === 'pending') state = allowed() ? 'submitted' : 'invitation';
      else if (state === 'matches' || state === 'empty') complete(state === 'empty', allowed());
    };
    form.valviaSearch = {
      begin() {
        cancelSettle();
        grant = composing ? undefined : misses?.grant();
        original = grant === undefined ? undefined : input.value;
        submitted = false;
        state = 'pending';
      },
      reset() {
        cancelSettle();
        grant = undefined;
        original = undefined;
        submitted = false;
        state = 'idle';
      },
      ready(zero) {
        if (!zero) {
          grant = undefined;
          original = undefined;
        }
        if (state === 'pending') {
          state = zero ? 'empty' : 'matches';
          // A stable empty result is a completed search after two seconds, even
          // without Enter. Changing input cancels; no failed result or pre-consent replay.
          if (zero && (allowed() || grant !== undefined)) {
            const count = allowed();
            settleTimer = window.setTimeout(() => {
              if (
                state !== 'empty' ||
                composing ||
                document.visibilityState !== 'visible' ||
                !navigator.onLine ||
                count !== allowed()
              )
                return;
              if (!count && (grant === undefined || grant !== misses?.grant())) return;
              submitted = true;
              complete(true, count);
            }, ZERO_SETTLE_MS);
          }
        } else if (state === 'submitted' || state === 'invitation') {
          // A permission change during debounce or asynchronous loading invalidates the intent.
          const count = state === 'submitted';
          state = 'idle';
          if (enabled() && !composing && count === allowed()) complete(zero, count);
        }
      },
    };
    input.addEventListener('compositionstart', () => {
      cancelSettle();
      composing = true;
      original = undefined;
      grant = undefined;
    });
    input.addEventListener('compositionend', () => {
      composing = false;
    });
    form.addEventListener('submit', () => {
      if (composing || state === 'idle' || !input.value.trim()) return;
      submitted = true;
      commit();
    });
    const select = (event: MouseEvent) => {
      if (!enabled() || composing || !(event.target instanceof Element)) return;
      if (state !== 'matches' && state !== 'complete') return;
      const link = event.target.closest<HTMLAnchorElement>(
        ':is([data-search-results],[data-search-other-results],[data-search-model-results],[data-search-algorithm-results]) a[href]',
      );
      if (!link || link.closest('[hidden]')) return;
      const destination = destinationOf(link);
      if (!destination) return;
      commit();
      // A synchronous change of choice in the lookup listener can also reset this generation.
      if (state !== 'complete') return;
      state = 'idle';
      if (!allowed()) return;
      document.dispatchEvent(new CustomEvent<ResultDetail>('valvia:result', { detail: { destination } }));
    };
    form.addEventListener('click', select);
    form.addEventListener('auxclick', (event) => {
      if (event.button === 1) select(event);
    });
  }
}
