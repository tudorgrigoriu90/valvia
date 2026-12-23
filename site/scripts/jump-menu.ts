const menu = document.querySelector<HTMLElement>('.jump-menu--long');
const disclosure =
  menu?.querySelector<HTMLDetailsElement>('[data-jump-contents]') ?? menu?.querySelector<HTMLDetailsElement>('details');
if (menu !== null && disclosure !== null && disclosure !== undefined) {
  const links = Array.from(disclosure.querySelectorAll<HTMLAnchorElement>('li > a'));
  const desktop = window.matchMedia('(min-width: 84rem)');
  let lastSection: string | undefined;
  function fit(): void {
    if (disclosure !== undefined && disclosure !== null) disclosure.open = desktop.matches;
  }
  function updateCount(): void {
    if (menu === null) return;
    // The society filter is synchronous CSS; count the surviving links even while details is closed.
    const visible = links.filter((link) => getComputedStyle(link.parentElement ?? link).display !== 'none');
    const count = menu.querySelector('[data-jump-count]');
    if (count !== null) count.textContent = String(visible.length);
    const algorithmLinks = visible.filter((link) => link.parentElement?.hasAttribute('data-jump-algorithm'));
    const shortcut = menu.querySelector<HTMLAnchorElement>('[data-jump-shortcut]');
    const first = algorithmLinks[0];
    const choices = menu.querySelector<HTMLDetailsElement>('[data-jump-algorithms]');
    if (choices) {
      choices.hidden = algorithmLinks.length < 2;
      const title = choices.querySelector('[data-jump-algorithm-count]');
      if (title) title.textContent = 'Algorithms (' + String(algorithmLinks.length) + ')';
    }
    if (shortcut !== null) {
      shortcut.hidden = first === undefined || (choices !== null && algorithmLinks.length > 1);
      if (first !== undefined) {
        shortcut.href = first.href;
        shortcut.textContent = `Algorithms (${String(algorithmLinks.length)})`;
      }
    }
  }
  fit();
  if (location.hash === '#on-this-page') disclosure.open = true;
  updateCount();
  desktop.addEventListener('change', fit);
  document.addEventListener('valvia:contextchange', updateCount);
  for (const link of menu.querySelectorAll<HTMLAnchorElement>('li > a')) {
    link.addEventListener('click', () => {
      lastSection = link.hash;
      if (!desktop.matches) disclosure.open = false;
      const choices = link.closest<HTMLDetailsElement>('[data-jump-algorithms]');
      if (choices) choices.open = false;
    });
  }
  for (const back of document.querySelectorAll<HTMLAnchorElement>('[data-return-section]')) {
    back.addEventListener('click', () => {
      lastSection = '#' + (back.dataset.returnSection ?? '');
    });
  }
  window.addEventListener('hashchange', () => {
    if (location.hash === '#on-this-page') {
      disclosure.open = true;
      requestAnimationFrame(() => links.find((link) => link.hash === lastSection)?.focus({ preventScroll: true }));
    }
  });
  let pending = false;
  function highlight(): void {
    pending = false;
    let active: HTMLAnchorElement | undefined;
    for (const link of links) {
      const section = document.getElementById(link.hash.slice(1));
      if (section !== null && section.getClientRects().length > 0 && section.getBoundingClientRect().top <= 160)
        active = link;
    }
    for (const link of links) {
      if (link === active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }
  window.addEventListener(
    'scroll',
    () => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(highlight);
    },
    { passive: true },
  );
  document.addEventListener('valvia:contextchange', highlight);
  highlight();
}

// An explicit module boundary also makes the browser entry point importable in DOM unit tests.
export {};
