/** Return only to a currently staged exact illustrated acquisition, never an arbitrary URL. */
const back = document.querySelector<HTMLAnchorElement>('[data-release-return-view]');
const requested = new URLSearchParams(location.search).getAll('fromview');
if (back && requested.length === 1) {
  const id = requested[0];
  const link = [...document.querySelectorAll<HTMLAnchorElement>('[data-release-origin]')].find(
    (l) => l.dataset.releaseOrigin === id,
  );
  if (id && link && back.dataset.releaseOriginFrames?.split(',').includes(id)) {
    back.href = link.href;
    back.hidden = false;
    back.addEventListener('click', (e) => {
      if (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      try {
        const prior = new URL(document.referrer),
          target = new URL(link.href);
        if (
          prior.origin === target.origin &&
          prior.pathname === target.pathname &&
          prior.searchParams.get('frame') === id &&
          prior.searchParams.get('mode') === 'measurement' &&
          history.length > 1
        ) {
          e.preventDefault();
          history.back();
        }
      } catch {
        /* stable exact view fallback */
      }
    });
  }
}
export {};
