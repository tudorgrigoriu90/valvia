import { describe, expect, it } from 'vitest';
import { getFinderIndex } from '../lib/finder';
import { matchFinder, finderRowLabel } from './finder-model';

const { models } = getFinderIndex();
const match = (query: string) => matchFinder(models, query);
const links = (query: string) => match(query).flatMap(({ model, rows }) => rows.map((row) => [model.id, row.anchor]));

describe('dedicated prosthetic finder (U06–07)', () => {
  it('projects every model and row, with only explicit single-number size associations', () => {
    expect(models).toHaveLength(112);
    expect(models.flatMap((model) => model.rows)).toHaveLength(491);
    expect(models.flatMap((model) => model.rows).filter((row) => row.indexedSizeMm)).toHaveLength(448);
    for (const model of models) {
      expect(new Set(model.rows.map((row) => row.anchor)).size).toBe(model.rows.length);
      expect(model.rows.every((row) => row.evidenceRefs.length > 0)).toBe(true);
      expect(model.href).not.toContain('http');
    }
  });

  it('keeps three Mosaic positions unless explicitly qualified', () => {
    expect(links('Mosaic 25')).toEqual([
      ['aortic-medtronic-mosaic', 'size-25'],
      ['mitral-medtronic-mosaic', 'size-25'],
      ['tricuspid-medtronic-mosaic', 'size-25'],
    ]);
    expect(links('mitral Mosaic 25 mm')).toEqual([['mitral-medtronic-mosaic', 'size-25']]);
    expect(matchFinder(models, 'Mosaic 25', { position: 'mitral' }).map((row) => row.model.id)).toEqual([
      'mitral-medtronic-mosaic',
    ]);
  });

  it('matches full model generations and codes before reading residual size', () => {
    expect(links('SAPIEN 3 26')).toEqual([['aortic-sapien-3', 'size-26']]);
    expect(links('Sapien 3 26mm')).toEqual(links('SAPIEN 3 26'));
    expect(links('SAPIEN 3 Ultra RESILIA 26').every(([id]) => id === 'aortic-sapien-3-ultra-resilia')).toBe(true);
    expect(match('Harmony TPV22').map((m) => m.requestedSize)).toEqual([undefined]);
    expect(match('Harmony TPV22')[0]?.rows[0]?.indexedSizeMm).toBeUndefined();
    expect(match('2700').map((m) => m.model.id)).toEqual(['aortic-edwards-perimount-2700']);
  });

  it('offers the three distinct Magna Ease visits; never chooses one or an adjacent size', () => {
    expect(links('Magna Ease 23')).toEqual([
      ['aortic-edwards-magna-ease-3300tfx', 'size-23-tsui-2022-discharge'],
      ['aortic-edwards-magna-ease-3300tfx', 'size-23-tsui-2022-1-year'],
      ['aortic-edwards-magna-ease-3300tfx', 'size-23-mayr-2021-discharge'],
    ]);
    expect(links('3300TFX 23')).toEqual(links('Magna Ease 23'));
    expect(links('Perimount Magna Ease 23')).toEqual(links('Magna Ease 23'));
    expect(match('Magna Ease 23')[0]?.rows.map(finderRowLabel).join(' ')).toContain('Discharge');
    expect(match('Magna Ease 22')[0]?.missingSize).toBe(true);
    expect(links('Magna Ease 22')).toEqual([]);
  });

  it('does not interpret grouped, unspecified or device-designation rows as exact sizes', () => {
    expect(links('Perceval 23')).toEqual([['aortic-sorin-perceval', 'size-m-23']]);
    expect(match('Homograft 21').map((m) => m.model.id)).toEqual(['aortic-homograft', 'pulmonary-homograft']);
    expect(links('Homograft 21')).toEqual([]);
    expect(match('Homograft 21').every((m) => m.missingSize)).toBe(true);
    expect(links('onx 23')).toEqual(links('On-X 23'));
    expect(links('Harmony TPV22 22')).toEqual([]);
    expect(match('Melody')[0]?.rows.every((row) => row.indexedSizeMm === undefined)).toBe(true);
    expect(match('Valve-in-valve / valve-in-ring')[0]?.model.id).toBe(
      'tricuspid-transcatheter-valve-in-valve-valve-in-ring',
    );
  });

  it('refuses conflicting filters and does not infer a nearby model or arbitrary text match', () => {
    expect(matchFinder(models, 'Magna Ease 23', { size: '25' })[0]?.conflict).toBe(true);
    expect(matchFinder(models, 'mitral Mosaic 25', { position: 'aortic' })).toEqual([]);
    expect(match('mitral aortic Mosaic 25')).toEqual([]);
    expect(match('nonexistent device 25')).toEqual([]);
    expect(match('SJM').every((m) => m.model.manufacturer === 'St. Jude Medical')).toBe(true);
    expect(match('SJM').length).toBeGreaterThan(0);
    expect(match('SJM 23').every((m) => m.manufacturerMatch && m.model.manufacturer === 'St. Jude Medical')).toBe(true);
    expect(match('SJM 23').length).toBeGreaterThan(0);
    expect(match('23').every((m) => !m.manufacturerMatch)).toBe(true);
  });
});

it('does not repeat a complete visit label already in the setting', () => {
  expect(
    finderRowLabel({
      anchor: 'x',
      displaySize: '23 mm',
      setting: 'Tsui 2022: Discharge',
      visit: 'Discharge',
      evidenceRefs: [],
    }),
  ).toBe('23 mm · Tsui 2022: Discharge');
  expect(
    finderRowLabel({
      anchor: 'x',
      displaySize: '23 mm',
      setting: 'Pre-discharge',
      visit: 'Discharge',
      evidenceRefs: [],
    }),
  ).toBe('23 mm · Pre-discharge · Discharge');
});
