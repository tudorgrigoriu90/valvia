import { withBase } from '../../core/site/base-path';

// Build the panel only on explicit intent. The linked full glossary remains the fallback.
// Fetch the current page rather than embedding a second copy of the glossary in each topic.
let active = 0;
document.addEventListener('click', (event) => {
  const link = (event.target as Element | null)?.closest<HTMLAnchorElement>('a[data-glossary-link]');
  if (
    !link ||
    event.defaultPrevented ||
    event.button !== 0 ||
    event.ctrlKey ||
    event.metaKey ||
    event.altKey ||
    event.shiftKey
  )
    return;
  if (typeof HTMLDialogElement === 'undefined') return;
  event.preventDefault();
  const generation = ++active;
  const dialog = document.createElement('dialog');
  dialog.className = 'glossary-panel';
  dialog.setAttribute('aria-label', 'Glossary definition');
  const heading = document.createElement('h2');
  heading.textContent = 'Glossary definition';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close glossary';
  close.className = 'ux-button';
  close.addEventListener('click', () => {
    dialog.close();
  });
  const status = document.createElement('p');
  status.role = 'status';
  status.textContent = 'Loading definition…';
  const fallback = document.createElement('a');
  fallback.href = link.href;
  fallback.textContent = 'Open full glossary';
  dialog.append(heading, close, status, fallback);
  document.body.append(dialog);
  dialog.addEventListener(
    'close',
    () => {
      ++active;
      dialog.remove();
      link.focus();
    },
    { once: true },
  );
  dialog.showModal();
  close.focus();
  const url = withBase(
    document.documentElement.dataset.base ?? '/',
    'reference-and-methodology/abbreviations-and-glossary/',
  );
  void fetch(url)
    .then(async (response) => {
      if (!response.ok) throw new Error('Glossary unavailable');
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (generation !== active || !dialog.open) return;
      if (page.documentElement.dataset.build !== document.documentElement.dataset.build)
        throw new Error('Glossary version mismatch');
      const entry = page.getElementById('g-' + (link.dataset.glossaryLink ?? ''));
      if (!entry?.matches('.glossary__entry')) throw new Error('Definition unavailable');
      // Text only: no imported scripts, IDs or remote markup. The local clinical row is unchanged.
      heading.textContent = entry.querySelector('dt')?.textContent ?? 'Glossary definition';
      const details = document.createElement('div');
      for (const line of entry.querySelectorAll('dd > span')) {
        const p = document.createElement('p');
        p.textContent = line.textContent;
        details.append(p);
      }
      const note = document.createElement('p');
      note.textContent = 'Use the units and context shown in the originating clinical row.';
      note.className = 'glossary__meta';
      details.append(note);
      status.replaceWith(details);
    })
    .catch(() => {
      if (generation === active && dialog.open)
        status.textContent = 'Could not load the definition. Open the full glossary or try again.';
    });
});
