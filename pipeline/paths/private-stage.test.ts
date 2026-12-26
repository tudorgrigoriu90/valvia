import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { privateDirectory, privateInput, privateOutput } from './private-stage';

describe('private operator paths', () => {
  it('accepts files and creates output only inside the private staging tree', () => {
    const workspace = mkdtempSync(join(tmpdir(), 'valvia-stage-'));
    try {
      const dir = privateDirectory('.valvia-reports/intake', workspace);
      const file = join(dir, 'input.json');
      writeFileSync(file, '{}');
      expect(privateInput(file, 'file', workspace)).toBe(file);
      expect(privateOutput('.valvia-reports/results/out.json', workspace)).toBe(
        join(workspace, '.valvia-reports', 'results', 'out.json'),
      );
      expect(() => privateInput(join(workspace, 'secret.json'), 'file', workspace)).toThrow();
      expect(() => privateOutput('.valvia-reports/../outside/file', workspace)).toThrow();
      expect(existsSync(join(workspace, 'outside'))).toBe(false);
      expect(() => privateInput(dir, 'file', workspace)).toThrow();
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });

  it.skipIf(process.platform === 'win32')('rejects symlinks, including dangling ones, before creating anything', () => {
    const workspace = mkdtempSync(join(tmpdir(), 'valvia-stage-links-'));
    try {
      const dir = privateDirectory('.valvia-reports', workspace);
      const outside = join(workspace, 'outside');
      mkdirSync(outside);
      symlinkSync(outside, join(dir, 'linked'));
      symlinkSync(join(workspace, 'missing'), join(dir, 'dangling'));
      expect(() => privateOutput('.valvia-reports/linked/out.json', workspace)).toThrow(/Symbolic links/);
      expect(() => privateOutput('.valvia-reports/dangling', workspace)).toThrow(/Symbolic links/);
      expect(existsSync(join(outside, 'out.json'))).toBe(false);
    } finally {
      rmSync(workspace, { recursive: true, force: true });
    }
  });
});
