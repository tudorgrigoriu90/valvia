/** Expand visible citations only, and restore their original disclosure state after printing. */
const opened = new Set<HTMLDetailsElement>();
window.addEventListener('beforeprint', () => {
  for (const source of document.querySelectorAll<HTMLDetailsElement>('details.source-chip')) {
    if (!source.open && source.getClientRects().length > 0) {
      source.open = true;
      opened.add(source);
    }
  }
});
window.addEventListener('afterprint', () => {
  for (const source of opened) source.open = false;
  opened.clear();
});

export {};
