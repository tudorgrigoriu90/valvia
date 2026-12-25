import { expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { sealRehearsal } from '../../core/imaging/release-projection';
import type * as Fs from 'node:fs';
const read = vi.hoisted(() => vi.fn());
vi.mock('node:fs', async (importOriginal) => ({
  ...(await importOriginal<typeof Fs>()),
  readFileSync: read,
}));
import { isReleaseRehearsal, releaseRehearsal, rehearsalArtwork } from './release-rehearsal';
it('normal and CI profiles never read the local draft projection or artwork', () => {
  read.mockReset();
  vi.stubEnv('VALVIA_DRAFT_RELEASE_REHEARSAL', '0');
  expect(releaseRehearsal()).toBeUndefined();
  expect(() => rehearsalArtwork('sample.svg')).toThrow();
  expect(read).not.toHaveBeenCalled();
  vi.stubEnv('VALVIA_DRAFT_RELEASE_REHEARSAL', '1');
  vi.stubEnv('GITHUB_ACTIONS', 'true');
  expect(releaseRehearsal()).toBeUndefined();
  expect(read).not.toHaveBeenCalled();
  vi.unstubAllEnvs();
  expect(isReleaseRehearsal({ VALVIA_DRAFT_RELEASE_REHEARSAL: '1', CI: 'true' })).toBe(false);
  expect(isReleaseRehearsal({ VALVIA_DRAFT_RELEASE_REHEARSAL: '1', VALVIA_ATLAS_PRIVATE_PREVIEW: '1' })).toBe(false);
  expect(isReleaseRehearsal({ VALVIA_DRAFT_RELEASE_REHEARSAL: '1' })).toBe(true);
});

it('verifies the isolated rehearsal seal and exact listed artwork bytes, rejecting unknown asset and tampering', async () => {
  vi.resetModules();
  read.mockReset();
  vi.stubEnv('VALVIA_DRAFT_RELEASE_REHEARSAL', '1');
  vi.stubEnv('GITHUB_ACTIONS', 'false');
  vi.stubEnv('CI', 'false');
  vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '0');
  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><path d="M0 0L10 10" fill="none"/></svg>',
  );
  const sha = createHash('sha256').update(svg).digest('hex');
  const asset = sha + '.svg';
  const sealed = sealRehearsal({
    schemaVersion: 1,
    mode: 'local-rehearsal-only',
    baseline: 'a'.repeat(40),
    methods: [],
    views: [
      {
        id: '01',
        title: 'Synthetic',
        window: 'Parasternal',
        frames: [
          {
            id: '01A',
            view: '01',
            title: 'Synthetic',
            state: 'test',
            variant: 'Centred',
            renderSha256: sha,
            asset,
            viewBox: [0, 0, 10, 10],
          },
        ],
        labels: [],
        acquisition: [],
      },
    ],
  });
  read.mockReturnValueOnce(JSON.stringify(sealed));
  const mod = await import('./release-rehearsal');
  expect(mod.releaseRehearsal()).toEqual(sealed.payload);
  expect(mod.releaseRehearsal()).toEqual(sealed.payload);
  expect(read).toHaveBeenCalledTimes(1);
  expect(() => mod.rehearsalArtwork('../' + asset)).toThrow();
  expect(() => mod.rehearsalArtwork('a'.repeat(64) + '.svg')).toThrow();
  read.mockReturnValueOnce(svg);
  expect(mod.rehearsalArtwork(asset)).toEqual(svg);
  read.mockReturnValueOnce(Buffer.from('tampered'));
  expect(() => mod.rehearsalArtwork(asset)).toThrow('changed');
  vi.unstubAllEnvs();
});
