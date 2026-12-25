import type * as Fs from 'node:fs';
import { expect, it, vi } from 'vitest';
const read = vi.hoisted(() => vi.fn());
const fileExists = vi.hoisted(() => vi.fn(() => false));
vi.mock('node:fs', async (importOriginal) => ({
  ...(await importOriginal<typeof Fs>()),
  existsSync: fileExists,
  readFileSync: read,
}));
const actual = await vi.importActual<typeof Fs>('node:fs');
for (const kind of ['interaction', 'analysis'] as const) {
  it(kind + ' draft reads only explicit publication, rejects mismatches and memoizes exact seal', async () => {
    vi.resetModules();
    read.mockReset();
    fileExists.mockReturnValue(false);
    vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '0');
    const mod =
      kind === 'interaction' ? await import('./educational-interactions') : await import('./analysis-education');
    const load = 'educationalInteractions' in mod ? mod.educationalInteractions : mod.analysisEducation;
    expect(load()).toBeUndefined();
    expect(read).not.toHaveBeenCalled();
    fileExists.mockReturnValue(true);
    vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '1');
    expect(load()).toBeUndefined();
    expect(read).not.toHaveBeenCalled();
    vi.stubEnv('VALVIA_ATLAS_PRIVATE_PREVIEW', '0');
    const path = 'release/' + kind + '-draft/';
    const decision = actual.readFileSync(path + 'publication.json', 'utf8'),
      manifest = actual.readFileSync(path + 'manifest.json', 'utf8');
    read.mockReturnValueOnce('null');
    expect(() => load()).toThrow();
    read.mockReturnValueOnce('{}');
    expect(() => load()).toThrow();
    read.mockReturnValueOnce(decision).mockReturnValueOnce('{}');
    expect(() => load()).toThrow();
    read.mockReturnValueOnce(decision).mockReturnValueOnce(manifest);
    expect(load()).toBeDefined();
    const calls = read.mock.calls.length;
    expect(load()).toBeDefined();
    expect(read.mock.calls.length).toBe(calls);
    vi.unstubAllEnvs();
  });
}
