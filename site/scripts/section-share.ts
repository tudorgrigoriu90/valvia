for (const menu of document.querySelectorAll<HTMLElement>('[data-section-share]')) {
  const button = menu.querySelector<HTMLButtonElement>('[data-section-copy]');
  const status = menu.querySelector<HTMLElement>('[data-section-copy-status]');
  const anchor = menu.dataset.sectionShare;
  if (!button || !status || !anchor || !/^[a-z0-9-]+$/.test(anchor)) continue;
  button.addEventListener('click', () => {
    const url = new URL(location.pathname, location.origin);
    const group = menu.closest<HTMLElement>('[data-local-age-group]');
    if (group?.id === anchor && (group.dataset.localAge === 'adult' || group.dataset.localAge === 'paediatric')) {
      url.searchParams.set('section', anchor);
      url.searchParams.set('age', group.dataset.localAge);
    }
    url.hash = anchor;
    void (async () => {
      try {
        await navigator.clipboard.writeText(url.href);
        status.textContent = 'Section link copied.';
      } catch {
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = url.href;
        status.replaceChildren(document.createTextNode('Copy this section link: '), link);
      }
    })();
  });
}
export {};
