import type { Browse, Modality } from '../lib/atlas-navigation';
import { matchAtlasMethod, type AtlasMethodSlot, type AtlasMethodSearch } from '../lib/atlas-method-search';
export interface AtlasSnapshot {
  browse: Browse;
  modality: Modality;
  query: string;
  expanded: Record<Browse, string[]>;
}
const tabs = ['clinical', 'technique'] as const;
export const freshAtlas = (): AtlasSnapshot => ({
  browse: 'clinical',
  modality: 'all',
  query: '',
  expanded: { clinical: [], technique: [] },
});
const asObject = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
export function parseAtlas(value: unknown): AtlasSnapshot {
  const raw = asObject(value);
  const expanded = asObject(raw.expanded);
  const groups = (tab: Browse) =>
    Array.isArray(expanded[tab])
      ? [...new Set((expanded[tab] as unknown[]).filter((x): x is string => typeof x === 'string'))].slice(0, 100)
      : [];
  return {
    browse: raw.browse === 'technique' ? 'technique' : 'clinical',
    modality: raw.modality === 'TTE' || raw.modality === 'TEE' ? raw.modality : 'all',
    query: typeof raw.query === 'string' ? raw.query.slice(0, 200) : '',
    expanded: { clinical: groups('clinical'), technique: groups('technique') },
  };
}
interface SearchRecord {
  id: string;
  title: string;
  aliases: string[];
  modalities: Exclude<Modality, 'all'>[];
}
export function normalizeAtlas(value: string) {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[′’‘`]/g, "'")
    .replace(/[‐‑‒–—−]/g, '-')
    .replace(/\s+/g, ' ')
    .replaceAll(' /', '/')
    .replaceAll('/ ', '/')
    .trim();
}
export function searchRank(record: Pick<SearchRecord, 'title' | 'aliases'>, query: string) {
  const q = normalizeAtlas(query);
  if (!q) return 0;
  const terms = [record.title, ...record.aliases].map(normalizeAtlas);
  if (terms.some((t) => t === q)) return 0;
  // A single letter must match a standalone wave, not e-prime, S-prime or arbitrary words.
  if (q.length === 1)
    return terms.some((t) => t === q + ' wave' || (t.split(/[^a-z0-9']/).includes(q) && !t.includes(q + ' prime')))
      ? 2
      : Infinity;
  if (terms.some((t) => t.startsWith(q))) return 1;
  if (terms.some((t) => t.includes(q))) return 2;
  const tokens = q.split(' ');
  return tokens.every((token) => terms.some((t) => t.includes(token))) ? 3 : Infinity;
}
export interface AtlasController {
  snapshot(): AtlasSnapshot;
  restore(value: unknown): void;
  reveal(target: HTMLElement): boolean;
}
function required<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('Missing Atlas browser control');
  return value;
}
// Home ships just the 164 canonical links. Reuse those rows for additional groups and search,
// retaining unique occurrence IDs so Back can restore the exact link the visitor followed.
export function expandAtlasRows(root: HTMLElement, records: readonly Pick<SearchRecord, 'id'>[]) {
  const lists = root.querySelectorAll<HTMLElement>('[data-atlas-members]');
  if (!lists.length) return;
  const originals = new Map(
    [...root.querySelectorAll<HTMLElement>('[data-atlas-row]')].map((row) => [row.dataset.atlasRow, row]),
  );
  for (const list of lists) {
    const occurrence = list.closest('[data-atlas-group]')?.id ?? 'home-atlas-search';
    const rows = required(list.dataset.atlasMembers)
      .split(' ')
      .map((slot) => {
        const { id } = required(records[Number(slot)]);
        const original = required(originals.get(id));
        if (original.parentElement === list) return original;
        const copy = original.cloneNode(true) as HTMLElement;
        const link = required(copy.querySelector('a'));
        link.id = occurrence + '-' + id;
        return copy;
      });
    list.replaceChildren(...rows);
    delete list.dataset.atlasMembers;
  }
}
// The same result link and occurrence ID survive new queries and Back navigation.
// Never construct a destination from the query itself or change the canonical browse links.
const originalResults = new WeakMap<HTMLElement, { href: string; title: string; context: string }>();
function focusMethod(row: HTMLElement, target: AtlasMethodSlot | undefined, alternatives: AtlasMethodSlot[] = []) {
  for (const extra of row.querySelectorAll('[data-atlas-alternative]')) extra.remove();
  const link = required(row.querySelector('a'));
  const title = required(link.querySelector('strong, .atlas-method-title'));
  const context = required(link.querySelector('.atlas-method-context'));
  const original = originalResults.get(link) ?? {
    href: required(link.getAttribute('href')),
    title: title.textContent.trim(),
    context: context.textContent.trim(),
  };
  originalResults.set(link, original);
  if (!target) {
    link.setAttribute('href', original.href);
    title.textContent = original.title;
    context.textContent = original.context;
    return;
  }
  function describe(destination: HTMLAnchorElement, heading: Element, detail: Element, slot: AtlasMethodSlot) {
    const [id, label, abbreviation] = slot;
    destination.setAttribute('href', original.href + '?method=' + encodeURIComponent(id));
    heading.textContent =
      abbreviation && !normalizeAtlas(label).includes(normalizeAtlas(abbreviation))
        ? label + ' · ' + abbreviation
        : label;
    const technique = original.context.split(' · ').slice(0, 2);
    const article = original.title === label ? [] : original.title.split(' · ').filter((s) => !technique.includes(s));
    detail.textContent = [...article, ...technique].join(' · ');
  }
  describe(link, title, context, target);
  for (const method of alternatives) {
    // Preserve the single parent row and unique focus IDs even for two targets
    // of the same name, e.g. tricuspid versus mitral post-TEER vena contracta.
    const extra = document.createElement('a');
    extra.className = link.className;
    extra.id = link.id + '-' + method[0];
    extra.dataset.atlasAlternative = '';
    const heading = document.createElement('strong');
    const detail = document.createElement('span');
    detail.className = 'atlas-method-context';
    extra.append(heading, detail);
    describe(extra, heading, detail, method);
    row.append(extra);
  }
}

export function mountAtlas(root: HTMLElement, changed: () => void): AtlasController {
  const query = required(root.querySelector<HTMLInputElement>('[data-atlas-query]'));
  const panels = new Map(
    tabs.map((tab) => [tab, required(root.querySelector<HTMLElement>('[data-atlas-panel="' + tab + '"]'))]),
  );
  const tabButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-atlas-tab]')];
  const radio = [...root.querySelectorAll<HTMLInputElement>('[data-atlas-modality]')];
  const defaultModality = radio.some((input) => input.value === 'TEE' && input.disabled) ? 'TTE' : 'all';
  const search = required(root.querySelector<HTMLElement>('[data-atlas-search-results]'));
  const empty = required(root.querySelector<HTMLElement>('[data-atlas-empty]'));
  const status = required(root.querySelector<HTMLElement>('[data-atlas-status]'));
  const records = JSON.parse(root.getAttribute('data-atlas-data') ?? '[]') as SearchRecord[];
  // Decode the optional method slots on the first search, never on a closed Home section.
  let targets: AtlasMethodSearch | undefined;
  const indexed = root.hasAttribute('data-atlas-methods');
  const options = root.querySelector<HTMLElement>('[data-atlas-options]');
  const standalone = indexed && root.dataset.atlasBrowser === 'atlas';
  // Keep the compact Home payload searchable without a second copy of every title or route.
  const home = root.closest<HTMLDetailsElement>('[data-atlas-home]');
  let compact = !root.hasAttribute('data-atlas-data') && !!home;
  function expandHome() {
    if (!compact) return;
    for (const row of root.querySelectorAll<HTMLElement>('[data-slot]')) {
      const terms = required(row.dataset.terms).split('|');
      records[Number(row.dataset.slot)] = {
        id: required(row.dataset.atlasRow),
        title: required(row.querySelector('strong')).textContent,
        aliases: [...terms, required(row.querySelector('span')).textContent],
        modalities: ['TTE'],
      };
      delete row.dataset.slot;
      delete row.dataset.terms;
    }
    expandAtlasRows(root, records);
    compact = false;
  }
  let state = freshAtlas();
  const allGroups = (tab: Browse) => [
    ...required(panels.get(tab)).querySelectorAll<HTMLDetailsElement>('[data-atlas-group]'),
  ];
  const snapshot = (): AtlasSnapshot => ({
    ...state,
    expanded: {
      clinical: allGroups('clinical')
        .filter((g) => g.open)
        .map((g) => required(g.dataset.atlasGroup)),
      technique: allGroups('technique')
        .filter((g) => g.open)
        .map((g) => required(g.dataset.atlasGroup)),
    },
  });
  function render() {
    if (compact && !home?.open) return;
    expandHome();
    const eligible = new Set(
      records.filter((r) => state.modality === 'all' || r.modalities.includes(state.modality)).map((r) => r.id),
    );
    const searching = normalizeAtlas(state.query) !== '';
    if (standalone && options) options.hidden = searching;
    if (searching && indexed) targets ??= JSON.parse(required(root.dataset.atlasMethods)) as AtlasMethodSearch;
    for (const [tab, panel] of panels) {
      panel.hidden = tab !== state.browse || searching || !eligible.size;
      for (const group of allGroups(tab)) {
        const rows = [...group.querySelectorAll<HTMLElement>('[data-atlas-row]')];
        for (const row of rows) row.hidden = !eligible.has(required(row.dataset.atlasRow));
        group.hidden = rows.every((r) => r.hidden);
      }
    }
    for (const button of tabButtons) {
      const selected = button.dataset.atlasTab === state.browse;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    for (const input of radio) input.checked = input.value === state.modality;
    const matches = searching
      ? records
          .map((record, index) => {
            const rank = searchRank(record, state.query);
            const methods = targets?.[index];
            const hit = methods ? matchAtlasMethod(methods, record.title, state.query, rank) : { rank };
            return { record, index, ...hit };
          })
          .filter((x) => eligible.has(x.record.id) && Number.isFinite(x.rank))
          .sort((a, b) => a.rank - b.rank || a.index - b.index)
      : [];
    // Exact selectors outrank loose combinations of unrelated article aliases.
    const direct = matches.some((m) => m.method && m.rank === 0);
    const visible = direct ? matches.filter((m) => m.method !== undefined || m.rank < 3) : matches;
    const count = visible.reduce((n, hit) => n + 1 + (hit.alternatives?.length ?? 0), 0);
    if (searching) {
      const results = [...search.querySelectorAll<HTMLElement>('[data-atlas-row]')];
      const byId = new Map(results.map((row) => [row.dataset.atlasRow, row]));
      for (const row of results) row.hidden = true;
      for (const { record, method, alternatives } of visible) {
        const row = byId.get(record.id);
        if (row) {
          if (indexed) focusMethod(row, method, alternatives);
          row.hidden = false;
          row.parentElement?.append(row);
        }
      }
    }
    search.hidden = !searching || !count;
    empty.hidden = eligible.size > 0 && (!searching || count > 0);
    required(empty.querySelector<HTMLElement>('[data-atlas-empty-text]')).textContent = eligible.size
      ? 'No matching measurements'
      : 'No TEE measurements are available in this collection.';
    required(empty.querySelector<HTMLElement>('[data-atlas-reset-modality]')).hidden = !!eligible.size;
    required(empty.querySelector<HTMLElement>('[data-atlas-reset-search]')).hidden = !eligible.size;
    status.textContent =
      searching && eligible.size ? String(count) + ' matching measurement' + (count === 1 ? '' : 's') : '';
  }
  function restore(value: unknown) {
    state = parseAtlas(value);
    // History saved before the TEE lock can request an unavailable filter.
    if (defaultModality === 'TTE' || (standalone && root.querySelector('.atlas-modality[hidden]')))
      state.modality = defaultModality;
    query.value = state.query;
    for (const tab of tabs)
      for (const group of allGroups(tab)) group.open = state.expanded[tab].includes(required(group.dataset.atlasGroup));
    state = snapshot();
    render();
  }
  function update(patch: Partial<AtlasSnapshot>) {
    state = { ...snapshot(), ...patch };
    render();
    changed();
  }
  query.addEventListener('input', () => {
    update({ query: query.value.slice(0, 200) });
  });
  for (const button of tabButtons) {
    button.addEventListener('click', () => {
      update({ browse: button.dataset.atlasTab as Browse });
    });
    button.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next =
        event.key === 'Home'
          ? 'clinical'
          : event.key === 'End'
            ? 'technique'
            : state.browse === 'clinical'
              ? 'technique'
              : 'clinical';
      update({ browse: next });
      tabButtons.find((b) => b.dataset.atlasTab === next)?.focus();
    });
  }
  for (const input of radio)
    input.addEventListener('change', () => {
      if (input.checked && !input.disabled) update({ modality: input.value as Modality });
    });
  const clear = () => {
    query.value = '';
    update({ query: '' });
    query.focus();
  };
  root.querySelector('[data-atlas-clear]')?.addEventListener('click', clear);
  root.querySelector('[data-atlas-reset-search]')?.addEventListener('click', clear);
  root.querySelector('[data-atlas-reset-modality]')?.addEventListener('click', () => {
    update({ modality: defaultModality });
    radio[0]?.focus();
  });
  for (const tab of tabs) {
    const panel = required(panels.get(tab));
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', required(tabButtons.find((b) => b.dataset.atlasTab === tab)).id);
    required(panel.querySelector<HTMLElement>('[data-atlas-fallback-heading]')).hidden = true;
    for (const group of allGroups(tab))
      group.addEventListener('toggle', () => {
        const next = snapshot();
        if (JSON.stringify(next.expanded) !== JSON.stringify(state.expanded)) {
          state = next;
          changed();
        }
      });
  }
  if (compact)
    home?.addEventListener('toggle', () => {
      if (compact && home.open) render();
    });
  restore(null);
  required(root.querySelector<HTMLElement>('[data-atlas-controls]')).hidden = false;
  return {
    snapshot,
    restore,
    reveal(target) {
      if (!root.contains(target)) return false;
      const panel = target.closest<HTMLElement>('[data-atlas-panel]');
      if (panel) {
        state = { ...snapshot(), browse: panel.dataset.atlasPanel as Browse, modality: defaultModality, query: '' };
        query.value = '';
        const group = target.closest<HTMLDetailsElement>('[data-atlas-group]');
        if (group) group.open = true;
        state = snapshot();
        render();
        return true;
      }
      return false;
    },
  };
}
/** Home and the standalone Atlas own scroll only for their own history entry. */
export function ownScrollRestoration() {
  try {
    history.scrollRestoration = 'manual';
  } catch {
    /* restricted browser */
  }
}
/** The browser may restore scroll after deferred scripts; protect real user interaction. */
export function resetFreshScroll() {
  let interacted = false;
  const note = (event: Event) => {
    if (event.isTrusted) interacted = true;
  };
  for (const name of ['pointerdown', 'keydown', 'wheel', 'touchstart']) {
    window.addEventListener(name, note, { once: true, passive: true, capture: true });
  }
  const reset = () => {
    if (!interacted && !location.hash) window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  };
  reset();
  window.addEventListener(
    'pageshow',
    (event) => {
      if (!event.persisted) requestAnimationFrame(reset);
    },
    { once: true },
  );
}
export function historyObject(): Record<string, unknown> {
  return asObject(history.state);
}
export function readEntry(key: string): Record<string, unknown> {
  return asObject(historyObject()[key]);
}
export function writeEntry(key: string, value: unknown) {
  try {
    history.replaceState({ ...historyObject(), [key]: value }, '');
  } catch {
    /* restricted history */
  }
}
export function fragmentId() {
  try {
    return decodeURIComponent(location.hash.slice(1));
  } catch {
    return location.hash.slice(1);
  }
}
export function revealAncestors(target: HTMLElement) {
  for (let parent = target.parentElement; parent; parent = parent.parentElement)
    if (parent instanceof HTMLDetailsElement) parent.open = true;
}
export function focusVisible(target: HTMLElement, scroll = false) {
  if (!target.matches('a,button,summary,input,[tabindex]')) target.tabIndex = -1;
  target.focus({ preventScroll: true });
  if (scroll) target.scrollIntoView({ block: 'start', inline: 'nearest', behavior: 'instant' });
}
export function restorePosition(scroll: unknown, card: unknown, fallback: HTMLElement | null) {
  requestAnimationFrame(() => {
    if (typeof scroll === 'number' && Number.isFinite(scroll))
      window.scrollTo(0, Math.max(0, Math.min(scroll, document.documentElement.scrollHeight - window.innerHeight)));
    const element = typeof card === 'string' ? document.getElementById(card) : null;
    let target: HTMLElement | null = element?.getClientRects().length ? element : null;
    if (!target && element) {
      // A filter can hide a former occurrence; climb to the first visible disclosure.
      for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement) {
        if (ancestor instanceof HTMLDetailsElement) {
          const summary = ancestor.querySelector<HTMLElement>(':scope > summary');
          if (summary?.getClientRects().length) {
            target = summary;
            break;
          }
        }
      }
    }
    target ??= fallback;
    if (target?.getClientRects().length) {
      focusVisible(target);
      const header = document.querySelector<HTMLElement>('.site-header--home:not([data-header-unfixed])');
      const box = target.getBoundingClientRect();
      const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
      // Correct only the obscured pixels; do not jump to the beginning of a long group.
      const delta =
        box.top < top ? box.top - top : box.bottom > window.innerHeight ? box.bottom - window.innerHeight : 0;
      if (delta) window.scrollBy({ top: delta, left: 0, behavior: 'instant' });
    }
  });
}
if (!document.documentElement.hasAttribute('data-home')) {
  const root = document.querySelector<HTMLElement>('[data-atlas-browser="atlas"]');
  if (root) {
    ownScrollRestoration();
    const key = 'valviaAtlas';
    let card: string | undefined;
    let pendingWrite: ReturnType<typeof setTimeout> | undefined;
    const remember = () => {
      if (pendingWrite !== undefined) clearTimeout(pendingWrite);
      pendingWrite = undefined;
      writeEntry(key, { atlas: controller.snapshot(), card, scroll: window.scrollY });
    };
    const queueRemember = () => {
      if (pendingWrite !== undefined) clearTimeout(pendingWrite);
      pendingWrite = setTimeout(remember, 80);
    };
    const controller = mountAtlas(root, () => {
      card = undefined;
      queueRemember();
    });
    const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
    const deepLink = () => {
      const target = document.getElementById(fragmentId());
      if (target && controller.reveal(target)) {
        revealAncestors(target);
        requestAnimationFrame(() => {
          focusVisible(target, true);
        });
        return true;
      }
      return false;
    };
    const restore = () => {
      const entry = readEntry(key);
      controller.restore(entry.atlas);
      card = typeof entry.card === 'string' ? entry.card : undefined;
      if (entry.atlas) restorePosition(entry.scroll, card, root.querySelector('summary'));
      else deepLink();
    };
    if (nav?.type === 'back_forward') restore();
    else {
      controller.restore(null);
      if (!deepLink()) resetFreshScroll();
    }
    root.addEventListener('click', (event) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>('a[id]') : null;
      if (target && !event.defaultPrevented) {
        card = target.id;
        remember();
      }
    });
    window.addEventListener('scroll', queueRemember, { passive: true });
    window.addEventListener('pagehide', remember);
    let traversed = false;
    window.addEventListener('popstate', () => {
      traversed = true;
      if (pendingWrite !== undefined) clearTimeout(pendingWrite);
      pendingWrite = undefined;
      restore();
      setTimeout(() => {
        traversed = false;
      }, 0);
    });
    window.addEventListener('hashchange', () => {
      if (!traversed) {
        card = undefined;
        deepLink();
        remember();
      }
    });
    window.addEventListener('pageshow', (event) => {
      if (event.persisted && document.activeElement === document.body && card) {
        const target = document.getElementById(card);
        if (target?.getClientRects().length) focusVisible(target);
      }
    });
    remember();
  }
}
