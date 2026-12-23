export const foldGlossary = (text: string): string =>
  text.normalize('NFKC').replaceAll(/[’‘′]/g, "'").toLocaleLowerCase('en').trim();

export function glossaryMatch(
  query: string,
  label: string,
  name: string,
  aliases: string,
): { rank: number; reason: string } | undefined {
  const q = foldGlossary(query);
  const fields = [label, name, ...aliases.split('\n')].map(foldGlossary).filter(Boolean);
  if (!q) return { rank: 0, reason: '' };
  if (foldGlossary(label) === q) return { rank: 5, reason: 'Exact term' };
  if (fields.slice(1).includes(q)) return { rank: 4, reason: 'Exact registered name or alias' };
  if (fields.some((field) => field.split(/[^\p{L}\p{N}'/]+/u).includes(q))) return { rank: 3, reason: 'Whole word' };
  if (fields.some((field) => field.startsWith(q))) return { rank: 2, reason: 'Prefix' };
  if (fields.some((field) => field.includes(q)))
    return { rank: 1, reason: 'Other matches · within a registered term or alias' };
  return undefined;
}

const filter = document.querySelector<HTMLInputElement>('[data-glossary-filter]');
const status = document.querySelector<HTMLElement>('[data-glossary-count]');
const entries = [...document.querySelectorAll<HTMLElement>('.glossary__entry')];
const letters = [...document.querySelectorAll<HTMLAnchorElement>('[data-glossary-letter]')];
const tools = document.querySelector<HTMLElement>('[data-glossary-tools]');
function apply(): void {
  if (!filter || !status) return;
  const query = foldGlossary(filter.value);
  const scored = entries.map((entry) => ({
    entry,
    match: glossaryMatch(
      query,
      entry.dataset.glossaryLabel ?? '',
      entry.dataset.glossaryName ?? entry.dataset.glossarySearch ?? '',
      entry.dataset.glossaryAliases ?? '',
    ),
  }));
  const matches = scored
    .filter(({ match }) => match !== undefined)
    .sort((a, b) => (b.match?.rank ?? 0) - (a.match?.rank ?? 0))
    .map(({ entry }) => entry);
  for (const { entry, match } of scored) {
    entry.hidden = match === undefined;
    const hint = entry.querySelector<HTMLElement>('[data-glossary-match]');
    if (hint) {
      hint.hidden = !query || !match;
      hint.textContent = match?.reason ?? '';
    }
  }
  for (const entry of [...matches, ...entries.filter((entry) => entry.hidden)]) entry.parentElement?.append(entry);
  const fallback = document.querySelector<HTMLElement>('[data-glossary-fallback]');
  if (fallback) fallback.hidden = !query || matches.length > 0;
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
  document.querySelector('[data-glossary-global]')?.addEventListener('click', () => {
    document.querySelector<HTMLButtonElement>('[data-search-open]')?.click();
    const global = document.querySelector<HTMLInputElement>('[data-search] input[type="search"]');
    if (global) {
      global.value = filter.value;
      global.dispatchEvent(new Event('input'));
      global.focus();
    }
  });
  filter.addEventListener('input', apply);
  window.addEventListener('hashchange', revealHash);
  window.addEventListener('pageshow', revealHash);
  apply();
  revealHash();
}
