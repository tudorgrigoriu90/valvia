/** Navigation-only metadata, joined to already-visible methods on the server. */
export type Browse = 'clinical' | 'technique';
export type Modality = 'all' | 'TTE' | 'TEE';
export const categories = {
  clinical: [
    ['lv-geometry', 'LV dimensions and geometry', 'chamber-size-and-function'],
    ['lv-systolic', 'LV systolic function', 'chamber-size-and-function'],
    ['diastolic', 'Diastolic function', 'diastolic-function-and-filling-pressures'],
    ['rv', 'RV size and function', 'pulmonary-hypertension-and-right-heart'],
    ['atria', 'Atrial assessment', 'chamber-size-and-function'],
    ['aortic-valve', 'Aortic valve', 'valvular-heart-disease'],
    ['mitral-valve', 'Mitral valve', 'valvular-heart-disease'],
    ['tricuspid-valve', 'Tricuspid valve', 'valvular-heart-disease'],
    ['pulmonary-valve', 'Pulmonary valve', 'valvular-heart-disease'],
    ['pulmonary-hypertension', 'Pulmonary hypertension', 'pulmonary-hypertension-and-right-heart'],
    ['aorta', 'Aorta', 'aortic-disease'],
    ['pericardium', 'Pericardium', 'pericardial-disease'],
    ['haemodynamics', 'Haemodynamics', 'diastolic-function-and-filling-pressures'],
    ['prosthetic-valves', 'Prosthetic valves', 'prosthetic-valves-and-valve-interventions'],
  ],
  technique: [
    ['linear', 'Linear measurements', 'atlas'],
    ['area', 'Areas and planimetry', 'atlas'],
    ['volume', 'Volumes', 'chamber-size-and-function'],
    ['m-mode', 'M-mode', 'atlas'],
    ['pw', 'PW Doppler', 'diastolic-function-and-filling-pressures'],
    ['cw', 'CW Doppler', 'diastolic-function-and-filling-pressures'],
    ['tdi', 'Tissue Doppler', 'diastolic-function-and-filling-pressures'],
    ['colour', 'Colour Doppler', 'atlas'],
    ['strain', 'Speckle tracking', 'chamber-size-and-function'],
    ['3d', '3D echocardiography', 'chamber-size-and-function'],
    ['derived', 'Derived parameters', 'reference-and-methodology'],
  ],
} as const;
const seed = [
  {
    methodId: 'lvedd-2d-plax-adult',
    clinicalTopicIds: ['lv-geometry'],
    techniqueIds: ['linear'],
    aliases: ['LVEDD', 'LVIDd'],
  },
  {
    methodId: 'aortic-dimensions-adult',
    clinicalTopicIds: ['aorta'],
    techniqueIds: ['linear'],
    aliases: ['aortic root', 'ascending aorta'],
  },
  {
    methodId: 'lavi-biplane-adult',
    clinicalTopicIds: ['atria', 'diastolic'],
    techniqueIds: ['volume', 'derived'],
    aliases: ['LAVI', 'LA volume index'],
  },
  {
    methodId: 'rv-fac-adult',
    clinicalTopicIds: ['rv'],
    techniqueIds: ['area', 'derived'],
    aliases: ['RV FAC', 'fractional area change'],
  },
  {
    methodId: 'tapse-mmode-adult',
    clinicalTopicIds: ['rv'],
    techniqueIds: ['m-mode'],
    aliases: ['TAPSE'],
  },
  {
    methodId: 'mitral-e-a-adult',
    clinicalTopicIds: ['diastolic', 'mitral-valve'],
    techniqueIds: ['pw'],
    aliases: ['mitral E/A', 'E wave', 'A wave', 'mitral inflow'],
  },
  {
    methodId: 'mitral-annular-e-prime-adult',
    clinicalTopicIds: ['diastolic'],
    techniqueIds: ['tdi'],
    aliases: ['e′', 'e prime', 'mitral annular velocity'],
  },
  {
    methodId: 'lvesd-2d-plax-adult',
    clinicalTopicIds: ['lv-geometry'],
    techniqueIds: ['linear'],
    aliases: ['LVESD', 'LVIDs'],
  },
  {
    methodId: 'lv-wall-thickness-2d-plax-adult',
    clinicalTopicIds: ['lv-geometry'],
    techniqueIds: ['linear', 'derived'],
    aliases: ['IVSd', 'LVPWd', 'RWT', 'LV mass'],
  },
  {
    methodId: 'lv-volumes-biplane-adult',
    clinicalTopicIds: ['lv-systolic', 'lv-geometry'],
    techniqueIds: ['volume', 'derived'],
    aliases: ['LVEDV', 'LVESV', 'LVEF', 'biplane EF'],
  },
  {
    methodId: 'rv-linear-dimensions-adult',
    clinicalTopicIds: ['rv'],
    techniqueIds: ['linear'],
    aliases: ['RV basal', 'RV mid', 'RV length'],
  },
  {
    methodId: 'ra-size-2d-adult',
    clinicalTopicIds: ['atria'],
    techniqueIds: ['linear', 'area', 'volume'],
    aliases: ['RA area', 'RA volume', 'right atrial size'],
  },
  {
    methodId: 'lv-eccentricity-2d-adult',
    clinicalTopicIds: ['lv-geometry', 'pulmonary-hypertension'],
    techniqueIds: ['linear', 'derived'],
    aliases: ['LV eccentricity index'],
  },
  {
    methodId: 'lv-linear-2d-psax-paediatric',
    clinicalTopicIds: ['lv-geometry'],
    techniqueIds: ['linear'],
    aliases: ['paediatric LVEDD', 'pediatric LVESD', 'LVEDD', 'LVESD', 'PSAX'],
  },
  {
    methodId: 'la-ap-diameter-2d-adult',
    clinicalTopicIds: ['atria'],
    techniqueIds: ['linear'],
    aliases: ['LA AP', 'LA diameter'],
  },
  {
    methodId: 'tricuspid-annulus-2d-adult',
    clinicalTopicIds: ['tricuspid-valve'],
    techniqueIds: ['linear', 'derived'],
    aliases: ['tricuspid annulus', 'TV annulus'],
  },
  {
    methodId: 'rv-lv-basal-diameter-adult',
    clinicalTopicIds: ['rv'],
    techniqueIds: ['linear', 'derived'],
    aliases: ['RV/LV ratio', 'basal diameter ratio'],
  },
  {
    methodId: 'rvot-plax-2d-adult',
    clinicalTopicIds: ['rv', 'pulmonary-valve'],
    techniqueIds: ['linear'],
    aliases: ['RVOT', 'proximal RV outflow'],
  },
  {
    methodId: 'rv-s-prime-tdi-adult',
    clinicalTopicIds: ['rv'],
    techniqueIds: ['tdi'],
    aliases: ['RV S′', 'S prime', 'tricuspid S′'],
  },
];
export interface VisibleAtlasEntry {
  id: string;
  title: string;
  context: string;
  href: string;
  draft: boolean;
  modalities: readonly Exclude<Modality, 'all'>[];
}
export interface BrowseEntry extends VisibleAtlasEntry {
  clinical: string[];
  technique: string[];
  aliases: string[];
}
export interface AtlasNavigation {
  categories: Record<Browse, readonly (readonly [string, string, string])[]>;
  seed: readonly {
    methodId: string;
    clinicalTopicIds: readonly string[];
    techniqueIds: readonly string[];
    aliases: readonly string[];
  }[];
}
const defaultNavigation: AtlasNavigation = { categories, seed };

export function navigationEntries(
  visible: readonly VisibleAtlasEntry[],
  navigation: AtlasNavigation = defaultNavigation,
): BrowseEntry[] {
  const members = new Map(navigation.seed.map((record) => [record.methodId, record]));
  if (members.size !== navigation.seed.length) throw new Error('Duplicate Atlas navigation key');
  const ids = new Set<string>();
  return visible.map((entry) => {
    if (ids.has(entry.id)) throw new Error('Duplicate visible Atlas method: ' + entry.id);
    ids.add(entry.id);
    const match = members.get(entry.id);
    if (!match || !entry.modalities.length || entry.modalities.some((m: unknown) => m !== 'TTE' && m !== 'TEE'))
      throw new Error('Unmapped visible Atlas method: ' + entry.id);
    for (const [tab, memberships] of [
      ['clinical', match.clinicalTopicIds],
      ['technique', match.techniqueIds],
    ] as const) {
      if (
        !memberships.length ||
        new Set(memberships).size !== memberships.length ||
        memberships.some((k) => !navigation.categories[tab].some((c) => c[0] === k))
      )
        throw new Error('Invalid Atlas membership: ' + entry.id);
    }
    return {
      ...entry,
      clinical: [...match.clinicalTopicIds],
      technique: [...match.techniqueIds],
      aliases: [...match.aliases],
    };
  });
}
