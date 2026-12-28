// Enlarge the live controls without moving them. Reparenting an iframe reloads
// its document and would lose the selected phase, view and illustration tools.
let current: (() => void) | undefined;

export function enterFullscreen(host: HTMLElement, trigger: HTMLElement, onExit?: () => void, title?: string) {
  current?.();
  const doc = host.ownerDocument;
  const scroll = { left: window.scrollX, top: window.scrollY, behavior: 'instant' as const };
  const hostScroll = host.scrollTop;
  const origin = trigger.closest('.plate') ?? host;
  const restore = ['role', 'aria-modal', 'aria-label'].map((name) => [name, host.getAttribute(name)] as const);
  const background: HTMLElement[] = [];
  const events = new AbortController();
  const bar = doc.createElement('div');
  bar.className = 'ig-fullscreen-bar';
  const heading = doc.createElement('strong');
  heading.dataset.fullscreenTitle = '';
  heading.textContent = title ?? host.querySelector('iframe')?.title ?? 'Measurement Atlas';
  const exit = doc.createElement('button');
  exit.type = 'button';
  exit.dataset.exitFullscreen = '';
  exit.textContent = 'Exit full screen';
  bar.append(heading, exit);

  // The compact reader is already a dialog. Its current modal state is owned
  // by the reader, including when a rotation crosses its width breakpoint.
  if (host.localName !== 'dialog') {
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-label', heading.textContent);
  }
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('data-atlas-fullscreen', '');
  doc.documentElement.setAttribute('data-ig-expanded', '');
  host.prepend(bar);
  for (let node: Element = host; node.parentElement; node = node.parentElement) {
    for (const other of node.parentElement.children) {
      if (other !== node && other instanceof HTMLElement && !other.inert && !other.matches('script,style,template')) {
        background.push(other);
        other.inert = true;
      }
    }
    if (node.parentElement === doc.body) break;
  }
  host.scrollTop = 0;
  exit.focus({ preventScroll: true });

  function leave() {
    if (events.signal.aborted) return;
    events.abort();
    current = undefined;
    bar.remove();
    host.removeAttribute('data-atlas-fullscreen');
    doc.documentElement.removeAttribute('data-ig-expanded');
    for (const [name, value] of restore) {
      if (value === null) host.removeAttribute(name);
      else host.setAttribute(name, value);
    }
    for (const sibling of background) sibling.inert = false;
    host.scrollTop = hostScroll;
    onExit?.();
    const back = trigger.isConnected ? trigger : origin.querySelector<HTMLElement>('[data-open-fullscreen]');
    back?.focus({ preventScroll: true });
    if (window.scrollY !== scroll.top || window.scrollX !== scroll.left) window.scrollTo(scroll);
  }
  current = leave;
  const options = { signal: events.signal, capture: true };
  exit.addEventListener('click', leave, options);
  host.addEventListener('cancel', dismiss, options);
  function dismiss(event: Event) {
    event.preventDefault();
    event.stopImmediatePropagation();
    leave();
  }
  doc.addEventListener(
    'keydown',
    (event) => {
      if (event.key === 'Escape') dismiss(event);
      if (event.key !== 'Tab') return;
      const focusable = [
        ...host.querySelectorAll<HTMLElement>('button:enabled, a[href], summary, input:enabled, iframe, [tabindex]'),
      ].filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
      const last = focusable.at(-1) ?? exit;
      if (event.shiftKey && doc.activeElement === exit) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && doc.activeElement === last) {
        event.preventDefault();
        exit.focus();
      }
    },
    options,
  );
  window.addEventListener('pagehide', leave, options);
  window.addEventListener('popstate', leave, options);
  return leave;
}

// The two plates are stable, but their buttons and SVGs are replaced whenever
// the selected view changes. Delegate once to the article, including jumps.
export function mountAtlasFullscreen(root: HTMLElement) {
  const panel = (id: string) => root.querySelector<HTMLElement>('[data-' + id + ']');
  const plates = [...root.querySelectorAll<HTMLElement>('.plate')];
  let selected: HTMLElement | undefined;
  let previous: Map<HTMLElement, boolean>;

  function activate(plate: HTMLElement) {
    selected?.removeAttribute('data-fullscreen-plate');
    selected = plate;
    plate.setAttribute('data-fullscreen-plate', '');
    const tools = plate.querySelector<HTMLDetailsElement>('.vf-tools');
    if (tools) tools.open = true;
    plate.scrollTop = 0;
  }
  function restore() {
    selected?.removeAttribute('data-fullscreen-plate');
    selected = undefined;
    for (const [plate, open] of previous) {
      const tools = plate.querySelector<HTMLDetailsElement>('.vf-tools');
      if (tools) tools.open = open;
      plate.scrollTop = 0;
    }
  }
  root.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const jump = event.target.closest<HTMLElement>('[data-jump-part]')?.dataset.jumpPart;
    if (selected && (jump === 'signal' || jump === 'acquisition')) {
      // The existing jump handler has already selected the first image.
      const next = panel(jump);
      if (next) {
        activate(next);
        const heading = next.querySelector('h2');
        const target = heading?.getClientRects().length ? heading : next.querySelector<HTMLElement>('[data-jump-part]');
        target?.focus({ preventScroll: true });
      }
      return;
    }
    const plate = event.target.closest<HTMLElement>('.plate');
    const drawing = event.target.closest('.vf-window > svg, .vf-trace > svg');
    if (!plate || !(drawing || event.target.closest('[data-open-fullscreen]'))) return;
    const trigger = plate.querySelector<HTMLButtonElement>('[data-open-fullscreen]');
    if (!trigger) return;
    if (selected) {
      if (drawing) plate.querySelector<HTMLButtonElement>('[data-vf="wide"], [data-vf="large"]')?.click();
      return;
    }
    previous = new Map(plates.map((p) => [p, !!p.querySelector('.vf-tools[open]')]));
    activate(plate);
    const title = root.querySelector('h1')?.textContent.trim();
    enterFullscreen(root, trigger, restore, title);
  });
}
