/** Explicit private component links for derived methods; never infer links from units, names or parameters. */
import type { ImagingMethodV2 } from '../../schema/generated/imaging-method-v2';

export interface DraftComponent {
  derived: string;
  field: string;
  method: string;
  technique: '2D' | 'PW' | 'CW' | 'TDI' | 'M-mode' | '3D' | 'strain' | 'colour';
  source: string;
  edition: string;
}

const sameScope = (a: unknown, b: unknown): boolean => a === b;

export function validateDraftComponents(raw: unknown, methods: readonly ImagingMethodV2[]): DraftComponent[] {
  if (!Array.isArray(raw)) throw new Error('Invalid derived component links');
  const fields = new Set<string>();
  for (const value of raw as unknown[]) {
    if (!value || typeof value !== 'object') throw new Error('Invalid derived component link');
    const c = value as Partial<DraftComponent>;
    const derived = methods.find((m) => m.id === c.derived);
    const method = methods.find((m) => m.id === c.method);
    const key = String(c.derived) + ':' + String(c.field);
    const evidence = (m: ImagingMethodV2, field?: string) =>
      m.facts.some(
        (f) =>
          (!field || f.field === field) &&
          f.evidence.some((e) => e.source === c.source && e.edition === c.edition && e.state === 'candidate'),
      );
    if (
      !derived ||
      !method ||
      derived.technique !== 'derived' ||
      !c.field ||
      !c.source ||
      !c.edition ||
      fields.has(key) ||
      !c.technique ||
      !['2D', 'PW', 'CW', 'TDI', 'M-mode', '3D', 'strain', 'colour'].includes(c.technique) ||
      method.technique !== c.technique ||
      method.population !== derived.population ||
      !sameScope(method.route, derived.route) ||
      !sameScope(method.modality, derived.modality) ||
      !evidence(derived, c.field) ||
      !evidence(method)
    )
      throw new Error('Unscoped or unsourced derived component link: ' + key);
    fields.add(key);
  }
  return raw as DraftComponent[];
}
