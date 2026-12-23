// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
it('matches pathway labels, never indexes answers, and uses the built version', async () => {
  document.documentElement.dataset.build = 'v';
  document.documentElement.dataset.base = '/valvia/';
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ version: 'old', entries: [] })))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            version: 'v',
            entries: [
              { title: 'AF pathway', parent: 'Diastolic', path: 'diastolic/#af', age: 'adult', source: 'ASE 2025' },
              { title: 'MAC pathway', parent: 'Diastolic', path: 'diastolic/#mac', age: 'adult', source: 'ASE 2025' },
            ],
          }),
        ),
      ),
  );
  const { findAlgorithms } = await import('./algorithm-search');
  await expect(findAlgorithms('AF')).rejects.toThrow('mismatch');
  expect(await findAlgorithms('AF')).toEqual([
    {
      title: 'AF pathway',
      context: 'Diastolic',
      url: '/valvia/diastolic/#af',
      sources: 'ASE 2025',
      size: '',
      algorithm: true,
      age: 'adult',
    },
  ]);
  expect(await findAlgorithms('MAC')).toHaveLength(1);
  expect(await findAlgorithms('unrelated')).toHaveLength(0);
  vi.unstubAllGlobals();
});
