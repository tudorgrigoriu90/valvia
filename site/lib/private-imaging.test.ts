import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { REGRESSION_METHOD_IDS } from '../../core/imaging/method-authoring';
import type * as Fs from 'node:fs';
const mockRead = vi.hoisted(() => vi.fn());
const mockExists = vi.hoisted(() => vi.fn(() => false));
vi.mock('node:fs', async (importOriginal) => ({
  ...(await importOriginal<typeof Fs>()),
  readFileSync: mockRead,
  existsSync: mockExists,
}));
import {
  isPrivateImaging,
  privateManifest,
  privateArtwork,
  privateInteractionDraft,
  privateAuthoring,
} from './private-imaging';
const image = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0L10 10" fill="none"/></svg>',
);
const hash = createHash('sha256').update(image).digest('hex') + '.svg';
const manifest = {
  schemaVersion: 1,
  views: Array.from({ length: 46 }, () => ({})),
  counts: { frames: 90, drawings: 87 },
};
const interactions = {
  schemaVersion: 2,
  publication: 'withheld',
  records: Array.from({ length: 28 }, () => ({})),
  counts: { directions: 56, diagrams: 29 },
  fixtures: Array.from({ length: 30 }, () => ({})),
};
const authoring = { methods: REGRESSION_METHOD_IDS.map((id) => ({ id })), inventory: {}, viewHolds: [] };
beforeEach(() => {
  mockRead.mockReset();
  mockExists.mockReset();
  mockExists.mockReturnValue(false);
  vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '1');
  vi.stubEnv('GITHUB_ACTIONS', 'false');
});
afterEach(() => vi.unstubAllEnvs());
describe('private build is disabled by default and in CI', () => {
  it('never accesses private input without the explicit build flag', () => {
    vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '0');
    expect(isPrivateImaging()).toBe(false);
    expect(privateManifest()).toBeUndefined();
    expect(privateInteractionDraft()).toBeUndefined();
    expect(privateAuthoring()).toBeUndefined();
    expect(() => privateArtwork(hash)).toThrow();
    expect(mockRead).not.toHaveBeenCalled();
    vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '1');
    vi.stubEnv('GITHUB_ACTIONS', 'true');
    expect(isPrivateImaging()).toBe(false);
  });
  it('validates private manifest shape and counts', () => {
    mockRead.mockReturnValue(JSON.stringify(manifest));
    expect(privateManifest()).toEqual(manifest);
    for (const wrong of [
      null,
      1,
      {},
      { ...manifest, schemaVersion: 9 },
      { ...manifest, views: [] },
      { ...manifest, counts: { frames: 89, drawings: 87 } },
      { ...manifest, counts: { frames: 90, drawings: 86 } },
    ]) {
      mockRead.mockReturnValue(JSON.stringify(wrong));
      expect(() => privateManifest()).toThrow();
    }
  });
  it('enforces hash-addressed safe SVG bytes', () => {
    mockRead.mockReturnValue(image);
    expect(privateArtwork(hash)).toEqual(image);
    expect(() => privateArtwork('../test.svg')).toThrow();
    mockRead.mockReturnValue(Buffer.from('changed'));
    expect(() => privateArtwork(hash)).toThrow('changed');
  });
  it('holds draft interactions and validates counts', () => {
    mockRead.mockReturnValue(JSON.stringify(interactions));
    expect(privateInteractionDraft()).toEqual(interactions);
    for (const wrong of [
      null,
      2,
      {},
      { ...interactions, schemaVersion: 1 },
      { ...interactions, publication: 'published' },
      { ...interactions, records: [] },
      { ...interactions, counts: { directions: 55, diagrams: 29 } },
      { ...interactions, counts: { directions: 56, diagrams: 28 } },
      { ...interactions, fixtures: [] },
    ]) {
      mockRead.mockReturnValue(JSON.stringify(wrong));
      expect(() => privateInteractionDraft()).toThrow();
    }
  });
  it('validates authoring queue shape', () => {
    mockRead.mockReturnValue(JSON.stringify(authoring));
    expect(privateAuthoring()).toEqual(authoring);
    const expanded = { ...authoring, methods: [...authoring.methods, { id: 'additional-adult' }] };
    mockRead.mockReturnValue(JSON.stringify(expanded));
    expect(privateAuthoring()).toEqual(expanded);
    for (const wrong of [
      null,
      1,
      {},
      { ...authoring, methods: 'wrong' },
      { ...authoring, methods: [] },
      { ...authoring, methods: [...authoring.methods, authoring.methods[0]] },
      { ...authoring, methods: [...authoring.methods.slice(1), { id: 'unrelated' }] },
      { methods: authoring.methods, viewHolds: [] },
      { methods: authoring.methods, inventory: {} },
    ]) {
      mockRead.mockReturnValue(JSON.stringify(wrong));
      expect(() => privateAuthoring()).toThrow();
    }
  });
});
