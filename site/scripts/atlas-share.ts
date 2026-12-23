/** Copy only the canonical method location; no filter, state, query, or fragment. */
for (const menu of document.querySelectorAll<HTMLElement>('[data-method-share]')) {
  const button = menu.querySelector<HTMLButtonElement>('[data-method-copy]');
  const status = menu.querySelector<HTMLElement>('[data-method-copy-status]');
  if (!button || !status) continue;
  button.addEventListener('click', () => {
    const url = new URL(location.pathname, location.origin);
    void (async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = 'Method link copied.';
      } catch {
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = url.href;
        status.replaceChildren(document.createTextNode('Copy this method link: '), link);
      }
    })();
  });
}
export {};
