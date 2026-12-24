import type { PreviewKey } from '../../core/site/home-registry';
import type { DevelopmentIcon } from './development-icons';
interface Card {
  id: string;
  title: string;
  icon: DevelopmentIcon;
  first: [string, string];
  second: [string, string];
  method?: { id: string; view: string };
  editions?: { sourceId: string | null; year: number | null; edition: string | null }[];
}
const pendingEdition = () => ({ sourceId: null, year: null, edition: null });
export const PREVIEWS: Record<PreviewKey, [Card, Card]> = {
  'minimum-dataset': [
    {
      id: 'as',
      title: 'Aortic stenosis',
      icon: 'as-list',
      first: ['Acquisition', 'Views and recordings'],
      second: ['Documentation', 'Measurement fields'],
    },
    {
      id: 'mr',
      title: 'Mitral regurgitation',
      icon: 'mr-list',
      first: ['Acquisition', 'Image set'],
      second: ['Documentation', 'Reporting fields'],
    },
  ],
  'echo-pitfalls': [
    {
      id: 'foreshortening',
      title: 'LV foreshortening',
      icon: 'apex',
      first: ['Error', 'Truncated apex'],
      second: ['Consequence and correction', 'Pending review'],
    },
    {
      id: 'doppler',
      title: 'Doppler misalignment',
      icon: 'beam',
      first: ['Error', 'Beam and flow direction'],
      second: ['Consequence and correction', 'Pending review'],
    },
  ],
  'discordance-navigator': [
    {
      id: 'as',
      title: 'Discordant aortic stenosis grading',
      icon: 'split',
      first: ['Step 1', 'Compare findings'],
      second: ['Step 2', 'Review acquisition'],
    },
    {
      id: 'mr',
      title: 'Discordant mitral regurgitation grading',
      icon: 'scales',
      first: ['Step 1', 'Identify disagreement'],
      second: ['Step 2', 'Review methods'],
    },
  ],
  'guideline-time-machine': [
    {
      id: 'diastolic',
      title: 'Diastolic dysfunction assessment',
      icon: 'clock-wave',
      first: ['Earlier edition', 'Source pending'],
      second: ['Later edition', 'Comparison pending'],
      editions: [pendingEdition(), pendingEdition()],
    },
    {
      id: 'rv',
      title: 'Right ventricular assessment',
      icon: 'clock-rv',
      first: ['Earlier edition', 'Source pending'],
      second: ['Later edition', 'Comparison pending'],
      editions: [pendingEdition(), pendingEdition()],
    },
  ],
  'echo-by-view': [
    {
      id: 'plax',
      title: 'Parasternal long-axis',
      icon: 'plax',
      first: ['View', 'PLAX'],
      second: ['Atlas', 'LVEDD, 2D adult method'],
      method: { id: 'lvedd-2d-plax-adult', view: 'plax' },
    },
    {
      id: 'a4c',
      title: 'Apical four-chamber',
      icon: 'a4c',
      first: ['View', 'A4C'],
      second: ['Related method', 'Adult biplane LAVI'],
      method: { id: 'lavi-biplane-adult', view: 'la-focused-a4c' },
    },
  ],
  'multimodality-imaging': [
    {
      id: 'ar',
      title: 'Aortic regurgitation',
      icon: 'ar-modes',
      first: ['Subject', 'Valve imaging'],
      second: ['Comparison', 'Modality roles pending'],
    },
    {
      id: 'amyloid',
      title: 'Cardiac amyloidosis',
      icon: 'layers',
      first: ['Subject', 'Myocardial imaging'],
      second: ['Comparison', 'Modality roles pending'],
    },
  ],
};
export const FUTURE_MODALITIES = ['TTE', 'TEE', 'CMR', 'CT', 'Nuclear imaging'] as const;
