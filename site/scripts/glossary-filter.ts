export const foldGlossary = (text: string): string =>
  text.normalize('NFKC').replaceAll(/[’‘′]/g, "'").toLocaleLowerCase('en').trim();

const filter = document.querySelector<HTMLInputElement>('[data-glossary-filter]');
const status = document.querySelector<HTMLElement>('[data-glossary-count]');
const entries = [...document.querySelectorAll<HTMLElement>('.glossary__entry')];
const letters = [...document.querySelectorAll<HTMLAnchorElement>('[data-glossary-letter]')];
const tools = document.querySelector<HTMLElement>('[data-glossary-tools]');
function apply(): void {
  if (!filter || !status) return;
  const query = foldGlossary(filter.value);
  const matches = entries.filter((entry) => {
    const found = foldGlossary(entry.dataset.glossarySearch ?? '').includes(query);
    entry.hidden = !found;
    return found;
  });
  status.textContent = `${String(matches.length)} of ${String(entries.length)} terms`;
  for (const letter of letters) {
    const target = matches.find((entry) => entry.dataset.glossaryGroup === letter.dataset.glossaryLetter);
    letter.hidden = target === undefined;
    if (target) letter.href = '#' + target.id;
  }
}
function revealHash(): void {
  const target = entries.find((entry) => '#' + entry.id === location.hash);
  if (target?.hidden && filter) {
    filter.value = '';
    apply();
    target.scrollIntoView({ block: 'start' });
  }
}
if (filter && tools) {
  tools.hidden = false;
  filter.addEventListener('input', apply);
  window.addEventListener('hashchange', revealHash);
  window.addEventListener('pageshow', revealHash);
  apply();
  revealHash();
}
