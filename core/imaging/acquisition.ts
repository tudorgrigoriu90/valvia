export interface AcquisitionNote {
  population: 'adult' | 'paediatric';
  view: string;
  text: string;
  source: string;
  edition: string;
  locator: string;
  url: string;
  state: string;
  hold: string;
}
const sources = {
  adult: {
    id: 'ase-2019-comprehensive-tte',
    edition: '2019',
    source: 'ASE comprehensive adult TTE',
    url: 'https://www.asecho.org/wp-content/uploads/2025/04/2019_Comprehensive-TTE.pdf',
  },
  paediatric: {
    id: 'ase-2024-paediatric-tte',
    edition: '2024',
    source: 'ASE comprehensive paediatric TTE',
    url: 'https://www.asecho.org/wp-content/uploads/2024/02/2024-Peds-TTE_PIIS0894731723006223.pdf',
  },
} as const;
export function acquisitionSourceKey(note: AcquisitionNote) {
  return sources[note.population].id + '-' + note.edition;
}
/** Only the exact source, edition and population can enter private draft notes. No scope promotion. */
export function validateAcquisitionNotes(notes: readonly AcquisitionNote[], knownViews: ReadonlySet<string>) {
  const seen = new Set<string>();
  for (const note of notes) {
    if (!Object.hasOwn(sources, note.population)) throw new Error('Invalid acquisition population');
    const source = sources[note.population];
    if (
      !knownViews.has(note.view) ||
      seen.has(note.view) ||
      (note.view === '46' && note.population !== 'paediatric') ||
      source.url !== note.url ||
      source.source !== note.source ||
      source.edition !== note.edition ||
      note.state !== 'source-checked-draft' ||
      !note.text.trim() ||
      !note.locator.trim() ||
      !note.hold.trim()
    )
      throw new Error('Invalid source-checked acquisition note for ' + note.view);
    seen.add(note.view);
  }
  return notes;
}
