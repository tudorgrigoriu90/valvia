import { enterFullscreen } from './atlas-fullscreen';

/**
 * Keep each reviewed document alive. Its radio groups, strain script, and
 * pager own the selection. Only the visible section and camera change here.
 */
export function mountTemplateFullscreen(frame: HTMLIFrameElement, doc: Document, code: string): void {
  const host = frame.closest<HTMLElement>('[data-template-stage]');
  const win = doc.defaultView;
  const main = doc.querySelector('main');
  if (!host || !win || !main) return;

  const sections = [...main.querySelectorAll<HTMLElement>(':scope > section')].filter((s) => s.querySelector('svg'));
  const triggers = new Map<HTMLElement, HTMLButtonElement>();
  let exit: (() => void) | undefined;
  let active: HTMLElement | undefined;
  let observer: ResizeObserver | undefined;

  function pane(section: HTMLElement, second: boolean) {
    section.dataset.tfPane = second ? 'second' : 'first';
    section.querySelectorAll<HTMLButtonElement>('[data-tf-option]').forEach((el, i) => {
      el.setAttribute('aria-pressed', String(i === Number(second)));
    });
  }

  // Account for wrapping toolbar labels, short landscape viewports and text zoom.
  const fit = () => {
    const media = active?.querySelector<HTMLElement>('[data-tf-media]');
    if (!media || !active) return;
    const top = media.getBoundingClientRect().top + win.scrollY;
    const reserve = media.matches('.console') ? 104 : 56;
    active.style.setProperty('--tf-available', String(Math.max(175, win.innerHeight - top - reserve)) + 'px');
  };

  const show = (section: HTMLElement, second = false) => {
    if (active) delete active.dataset.tfActive;
    active = section;
    section.dataset.tfActive = '';
    pane(section, second);
    win.scrollTo(0, 0);
    observer?.disconnect();
    observer = new ResizeObserver(fit);
    for (const child of section.children) {
      if (!('dataset' in child) || (child as HTMLElement | SVGElement).dataset.tfMedia === undefined)
        observer.observe(child);
    }
    fit();
  };

  const expand = (section: HTMLElement, second: boolean) => {
    const trigger = triggers.get(section);
    if (!trigger || exit) return;
    const offset = win.scrollY;
    exit = enterFullscreen(host, trigger, () => {
      observer?.disconnect();
      win.removeEventListener('resize', fit);
      delete doc.body.dataset.tfFullscreen;
      for (const part of sections) {
        delete part.dataset.tfActive;
        delete part.dataset.tfPane;
        part.style.removeProperty('--tf-available');
      }
      active = undefined;
      exit = undefined;
      // The article's ResizeObserver is asynchronous. Restore its natural
      // height before the parent restores article scroll and focus.
      frame.height = String(Math.ceil(main.getBoundingClientRect().height + 40));
      win.scrollTo(0, offset);
    });
    doc.body.dataset.tfFullscreen = code;
    show(section, second);
    win.addEventListener('resize', fit);
  };

  for (const section of sections) {
    const media = section.querySelector<HTMLElement>(
      ':scope > :is(figure, .panel, .chart, .plot, .focusgrid, .console)',
    );
    const heading = section.querySelector<HTMLElement>('.ig-section-head, .row');
    if (!heading || !media) continue;
    media.dataset.tfMedia = '';
    const trigger = doc.createElement('button');
    trigger.type = 'button';
    trigger.dataset.openFullscreen = '';
    trigger.textContent = 'Full screen';
    trigger.setAttribute(
      'aria-label',
      'Full screen · ' + (heading.querySelector('h2')?.textContent.trim() ?? frame.title),
    );
    trigger.addEventListener('click', () => {
      expand(section, false);
    });
    heading.append(trigger);
    triggers.set(section, trigger);

    let labels: string[] | undefined;
    if (media.querySelector('.detail')) labels = ['Full view', 'Detail'];
    else if (code === 'M10') labels = ['A4C', 'A2C'];
    else if (media.querySelector('#map')) labels = ['Strain curves', 'Segment map'];
    if (labels) {
      const row = doc.createElement('div');
      row.className = 'ig-tf-options';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', 'Illustration');
      labels.forEach((text, i) => {
        const button = doc.createElement('button');
        button.type = 'button';
        button.dataset.tfOption = '';
        button.textContent = text;
        button.addEventListener('click', () => {
          pane(section, i === 1);
        });
        row.append(button);
      });
      media.before(row);
    }
    // Dragging the strain time guide must not launch the viewer on release.
    let start: PointerEvent | undefined;
    media.addEventListener('pointerdown', (event) => {
      start = event;
    });
    media.addEventListener('click', (event) => {
      const target = event.target as Element;
      if (exit || !target.closest('svg') || target.closest('[data-polar], [data-seg], a, button')) return;
      if (start && event.detail && Math.hypot(event.clientX - start.clientX, event.clientY - start.clientY) > 8) return;
      expand(section, !!target.closest('.detail, .pair > .ig-track:nth-child(2), svg#map'));
    });
  }

  // Reveal the destination before the existing section jump focuses it.
  doc.addEventListener(
    'click',
    (event) => {
      if (!exit) return;
      const target = event.target as Element;
      // These strain links follow one segment across panels. Keep their native
      // selection callbacks but prevent a hash jump into the hidden article.
      const link = target.closest<HTMLAnchorElement>('#toPlot, #toAnatomy');
      if (link) {
        event.preventDefault();
        const destination = sections.find((part) => part.id === link.hash.slice(1));
        if (destination) {
          show(destination);
          const title = destination.querySelector('h2');
          if (title) {
            title.tabIndex = -1;
            title.focus({ preventScroll: true });
          }
        }
        return;
      }
      const jump = target.closest<HTMLElement>('[data-jump-part]');
      if (!jump) return;
      const destination = sections[jump.dataset.jumpPart === 'signal' ? 1 : 0];
      if (destination) show(destination);
    },
    true,
  );
  doc.addEventListener('keydown', (event) => {
    if (!exit) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      exit();
      return;
    }
    if (event.key === 'Tab' && active) {
      const stops = [
        ...active.querySelectorAll<HTMLElement>(
          'button:enabled, a[href], input:enabled:not([type=radio]), input:checked, select:enabled, [tabindex]',
        ),
      ].filter((el) => el.tabIndex >= 0 && el.getClientRects().length > 0);
      if (doc.activeElement === (event.shiftKey ? stops[0] : stops.at(-1))) {
        event.preventDefault();
        host.querySelector<HTMLElement>('[data-exit-fullscreen]')?.focus({ preventScroll: true });
      }
    }
  });
}
