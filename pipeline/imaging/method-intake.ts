/** Build a private method authoring queue from the exact handoff, legacy records and reference inventory. */
import { createHash } from 'node:crypto';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import type { ImagingMethodV2, Hold, Fact } from '../../schema/generated/imaging-method-v2';
import { getContent } from '../../site/lib/content';
import { measurementLinks } from '../../site/lib/measurement-links';
import { buildCoverageInventory } from '../../core/imaging/coverage';
import type { ImagingManifest } from '../../core/imaging/views';
import { indexDraftMethods, parseMethodDraft } from '../../core/imaging/method-authoring';
import { legacyViewBindings } from '../../core/imaging/legacy-bindings';
const expected = '84d50e659c53679206927a8a83c7c109d06834d1e88c000852e999ce0d041865';
const hold = (field: string, reason: string, owner: Hold['owner'] = 'echo-sme'): Hold => ({
  field,
  reason,
  owner,
  nextAction: 'Supply and independently review exact evidence or placement before enabling this field.',
});
function createDraft(
  id: string,
  title: string,
  parameterIds: string[],
  technique: ImagingMethodV2['technique'],
  candidateViews: string[],
  analysisRequired: boolean,
  unmappedVariables: string[] = [],
): ImagingMethodV2 {
  return {
    schemaVersion: 2,
    id,
    title,
    parameterIds,
    unmappedVariables,
    population: 'adult',
    exclusions: ['No automatic transfer to paediatric, neonatal, preterm or other examination populations.'],
    modality: 'Echo',
    route: 'TTE',
    technique,
    requiredFrames: [],
    candidateViews,
    analysisRequired,
    facts: [],
    candidates: [],
    holds: [
      hold(
        'source',
        'The handoff specifies a method family, not independently verified acquisition facts.',
        'source-reviewer',
      ),
      hold('geometry', 'Anatomy approval is not approval of the measurement overlay.'),
      hold('reference-edge', 'Exact occurrence, evidence edition and technique require review.'),
    ],
    lifecycle: 'held',
    origin: 'handoff',
  };
}
export function methodIntake(
  briefPath: string,
  manifest: ImagingManifest,
  checkedFields?: {
    fields: Record<string, Fact[]>;
    acquisitions?: {
      view: string;
      text: string;
      source: string;
      edition: string;
      locator: string;
      url: string;
      state: string;
      hold: string;
    }[];
  },
) {
  const brief = readFileSync(briefPath);
  if (createHash('sha256').update(brief).digest('hex') !== expected) throw new Error('Unexpected handoff revision');
  const { bundle } = getContent();
  const join = measurementLinks();
  const editions = new Map([...bundle.sources].map(([id, source]) => [id, String(source.year)]));
  const inventory = buildCoverageInventory(bundle, join);
  const methods: ImagingMethodV2[] = [
    createDraft('lvedd-2d-plax-adult', 'LVEDD', ['lvedd'], '2D', ['01'], false),
    createDraft(
      'aortic-dimensions-adult',
      'Aortic root and ascending aorta dimensions',
      ['aortic-root-diameter', 'ascending-aorta-diameter'],
      '2D',
      ['01', '23'],
      false,
      ['Separate site-specific methods and edge conventions'],
    ),
    createDraft('lavi-biplane-adult', 'LAVI biplane', ['la-volume-index'], '2D', ['15', '16'], false),
    createDraft('rv-fac-adult', 'RV FAC', ['rv-fac-fraction'], '2D', ['13'], false),
    createDraft('tapse-mmode-adult', 'TAPSE', ['tapse'], 'M-mode', ['13'], true),
    createDraft(
      'mitral-e-a-adult',
      'Mitral inflow E/A',
      ['mitral-e-velocity', 'mitral-a-velocity', 'mitral-e-a-ratio'],
      'PW',
      ['09'],
      true,
    ),
    createDraft(
      'mitral-annular-e-prime-adult',
      'Mitral annular e′',
      ['e-prime-septal', 'e-prime-lateral', 'e-prime-average'],
      'TDI',
      ['09'],
      true,
    ),
    createDraft('pulmonary-venous-flow-adult', 'Pulmonary venous flow', [], 'PW', ['29'], true, [
      'S, D, S/D, Ar velocity, isolated Ar duration; Ar−A is a distinct derived parameter and not a substitute.',
    ]),
    createDraft('lvot-vti-adult', 'LVOT VTI', ['lvot-vti'], 'PW', ['10', '12'], true),
    createDraft('av-vmax-adult', 'Aortic Vmax', ['av-peak-velocity'], 'CW', ['10', '12', '24'], true),
    createDraft('tr-vmax-adult', 'TR Vmax', ['tr-velocity'], 'CW', ['02', '09', '13'], true),
    createDraft('pisa-radius-adult', 'PISA radius', ['pisa-radius'], 'colour', [], true, [
      'Lesion-specific colour figure and method; no anatomical substitute',
    ]),
  ];
  const map = indexDraftMethods(methods);
  for (const binding of legacyViewBindings) {
    const method = map.get(binding.method);
    const loaded = bundle.measurements.get(binding.method);
    const edge = join.forward.get(binding.occurrence)?.[0];
    if (!method || !loaded || edge?.method.method.id !== binding.method)
      throw new Error('Legacy link lost ' + binding.method);
    const original = loaded.method;
    const fact = (field: string, text: string, supports: string): Fact => {
      const references = original.evidence.filter((e) => e.supports.some((s) => s === supports));
      const first = references[0];
      if (!first) throw new Error('Legacy field evidence missing ' + field);
      const convert = (entry: typeof first) => ({
        source: entry.source,
        edition: editions.get(entry.source) ?? 'unresolved',
        locator: entry.locator,
        role: 'review' as const,
        state: 'candidate' as const,
        rights: 'not-checked' as const,
      });
      return {
        field,
        text,
        condition: 'Existing adult TTE pilot content; replacement still requires independent review.',
        evidence: [convert(first), ...references.slice(1).map(convert)],
      };
    };
    method.origin = 'legacy-pilot';
    method.lifecycle = 'draft';
    method.requiredFrames = binding.groups.map((group, i) => ({
      role: 'acquisition-' + String(i + 1),
      alternatives: [group[0], ...group.slice(1)],
    }));
    method.phase = original.phase;
    method.facts = [
      fact('timing', original.timing, 'timing'),
      ...original.steps.map((step, i) => fact('step-' + String(i + 1), step, 'steps')),
      fact('quality', original.qualityCheck, 'qualityCheck'),
    ];
    const row = edge.occurrence;
    const source = row.sources[0];
    if (!source) throw new Error('Legacy source lost');
    method.candidates = [
      {
        occurrence: row.key,
        source,
        edition: editions.get(source) ?? 'unresolved',
        parameter: row.parameter,
        population: 'adult',
        technique: method.technique,
        returnAnchor: row.anchor,
      },
    ];
  }
  const fac = map.get('rv-fac-adult');
  if (fac)
    fac.requiredFrames = [
      { role: 'end-diastolic', alternatives: ['13A'] },
      { role: 'end-systolic', alternatives: ['13C'] },
    ];
  const pv = map.get('pulmonary-venous-flow-adult');
  if (pv) {
    pv.requiredFrames = [{ role: 'localisation-candidate', alternatives: ['29A'] }];
    pv.holds.push(
      hold('filter-unit', 'The source frequency unit is unresolved. Do not silently substitute Hz.', 'source-reviewer'),
      hold(
        'ar-duration-reference',
        'No exact isolated Ar duration reference occurrence in registry; Ar−A and neonatal pulmonary vein velocity are not substitutes.',
      ),
      hold('signal', 'Independent original spectral trace and reviewed ECG/axes/baseline absent.'),
    );
    // Extract the editor-provided draft fixture as a private source-check task, not new verified advice.
    const text = brief.toString('utf8');
    const section = text.split('### Worked authoring fixture · pulmonary venous flow')[1]?.split('## 7.')[0];
    if (!section) throw new Error('Pulmonary venous draft fixture missing');
    const lines = section.split('\n').filter((line) => /^\| (Acquisition|Settings|Signal) \|/.test(line));
    for (const line of lines) {
      const parts = line.split('|');
      const field = parts[1]?.trim().toLowerCase();
      const description = parts[2]?.trim();
      if (field && description)
        pv.facts.push({
          field,
          text: description,
          condition: 'Handoff draft only; not verified and not transferable across editions.',
          evidence: [
            {
              source: 'ase-2025-diastolic-function',
              edition: '2025',
              locator: 'PV inflow, journal page 543 (handoff locator)',
              role: 'review',
              state: 'held',
              rights: 'not-checked',
            },
          ],
        });
    }
  }
  if (checkedFields)
    for (const [id, facts] of Object.entries(checkedFields.fields)) {
      const method = map.get(id);
      if (!method) throw new Error('Unknown source-check method ' + id);
      method.facts.push(...facts);
      if (id === 'mitral-e-a-adult')
        method.holds.push(
          hold(
            'filter-unit',
            'Numerical wall-filter unit is unresolved in the original publication. No numeric setting provided.',
            'source-reviewer',
          ),
        );
    }
  const notes = checkedFields?.acquisitions ?? [];
  const knownViews = new Set(manifest.views.map((v) => v.id));
  const seenNotes = new Set<string>();
  for (const note of notes) {
    if (
      !knownViews.has(note.view) ||
      seenNotes.has(note.view) ||
      note.url !== 'https://www.asecho.org/wp-content/uploads/2025/04/2019_Comprehensive-TTE.pdf' ||
      note.edition !== '2019' ||
      note.source !== 'ASE comprehensive adult TTE' ||
      note.state !== 'source-checked-draft' ||
      !note.text.trim() ||
      !note.locator.trim() ||
      !note.hold.trim()
    )
      throw new Error('Invalid source-checked acquisition note');
    seenNotes.add(note.view);
  }
  const context = { manifest, parameters: new Set(bundle.parameters.keys()), editions, occurrences: join.occurrences };
  const validated = methods.map((m) => parseMethodDraft(m, context));
  return {
    methods: validated,
    inventory,
    viewHolds: manifest.views.map((v) => ({
      sourceNotes: checkedFields?.acquisitions?.filter((note) => note.view === v.id) ?? [],
      view: v.id,
      title: v.title,
      frames: v.frames.map((f) => f.id),
      hold: 'No independently reviewed acquisition notes, exact structure regions or quiz records supplied.',
      owner: 'echo-sme',
    })),
  };
}
if (process.argv[2]) {
  const manifest = JSON.parse(
    readFileSync('.valvia-reports/private-imaging/artwork/manifest.json', 'utf8'),
  ) as ImagingManifest;
  const checked = process.argv[3]
    ? (JSON.parse(readFileSync(process.argv[3], 'utf8')) as {
        fields: Record<string, Fact[]>;
        acquisitions?: {
          view: string;
          text: string;
          source: string;
          edition: string;
          locator: string;
          url: string;
          state: string;
          hold: string;
        }[];
      })
    : undefined;
  const result = methodIntake(process.argv[2], manifest, checked);
  mkdirSync('.valvia-reports/private-imaging', { recursive: true });
  writeFileSync('.valvia-reports/private-imaging/method-authoring.json', JSON.stringify(result, null, 2) + '\n');
  process.stdout.write(
    JSON.stringify({
      methods: result.methods.length,
      parameters: result.inventory.registeredParameters,
      heldViews: result.viewHolds.length,
    }) + '\n',
  );
}
