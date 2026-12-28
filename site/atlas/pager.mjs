/** Attach only after loading a verified article. A live iframe must never be reparented. */
export function mountPager(element, { kind, titles, index, onSelect }) {
  if (titles.length < 2) return { set: () => undefined, destroy: () => undefined };
  const doc = element.ownerDocument;
  const fixed = element.parentElement?.hasAttribute('data-picture-wrap');
  const track = fixed ? element.parentElement : doc.createElement('div');
  if (!fixed) {
    element.before(track);
    track.append(element);
  }
  track.classList.add('ig-track');
  track.setAttribute('role', 'group');
  track.setAttribute('aria-label', kind === 'acquisition' ? 'Acquisition illustrations' : 'Measurement illustrations');

  // Keep the focused control available to arrow keys at a boundary. Click, Space,
  // Enter and key navigation all pass through this same non-wrapping check.
  function move(direction) {
    const next = index + direction;
    if (next >= 0 && next < titles.length) onSelect(next);
  }
  function arrow(name, direction) {
    const control = doc.createElement('button');
    control.type = 'button';
    control.dataset.pageStep = name;
    control.addEventListener('click', () => move(direction));
    return control;
  }
  const back = arrow('previous', -1);
  const ahead = arrow('next', 1);
  const caption = doc.createElement('div');
  caption.className = 'ig-caption';
  caption.setAttribute('role', 'status');
  caption.setAttribute('aria-atomic', 'true');
  const title = doc.createElement('span');
  const count = doc.createElement('span');
  caption.append(title, count);
  track.prepend(back);
  track.append(ahead, caption);

  function set(current) {
    index = current;
    title.textContent = titles[current];
    count.textContent = current + 1 + ' / ' + titles.length;
    for (const [control, prefix, direction] of [
      [back, 'Previous', -1],
      [ahead, 'Next', 1],
    ]) {
      const destination = current + direction;
      const disabled = destination < 0 || destination >= titles.length;
      const label = prefix + ' ' + kind + ' illustration' + (disabled ? '' : ': ' + titles[destination]);
      control.setAttribute('aria-disabled', String(disabled));
      control.setAttribute('aria-label', label);
      control.title = label;
    }
  }
  function navigate(event) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    // Keep native horizontal panning and form controls working inside enlarged pictures.
    const source = event.target;
    if (source !== back && source !== ahead && (source !== element || element.scrollWidth > element.clientWidth))
      return;
    event.preventDefault();
    move(event.key === 'ArrowLeft' ? -1 : 1);
  }
  set(index);
  track.addEventListener('keydown', navigate);
  return {
    set,
    destroy() {
      track.removeEventListener('keydown', navigate);
      back.remove();
      ahead.remove();
      caption.remove();
      if (fixed) {
        track.classList.remove('ig-track');
        track.removeAttribute('role');
        track.removeAttribute('aria-label');
      } else track.replaceWith(element);
    },
  };
}

/** The full article has two visible sections. Only an explicit switch restarts a
 * series. Reading, focusing, zooming and scrolling never change its selection. */
export function addSectionJump(heading, part, upward, jump) {
  const doc = heading.ownerDocument;
  const row = doc.createElement('div');
  row.className = 'ig-section-head';
  heading.before(row);
  const control = doc.createElement('button');
  control.type = 'button';
  control.dataset.jumpPart = part;
  if (upward) control.className = 'ig-up';
  const name = part === 'signal' ? 'Measurement' : 'Acquisition';
  control.textContent = name;
  control.title = 'Go to the first ' + name.toLowerCase() + ' illustration';
  control.setAttribute('aria-label', name + ' · Go to first illustration');
  control.addEventListener('click', () => {
    // A standard article redraws the destination, so resolve it after selection.
    const target = jump();
    if (!target) return;
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView?.({ block: 'start' });
  });
  row.append(heading, control);
}
