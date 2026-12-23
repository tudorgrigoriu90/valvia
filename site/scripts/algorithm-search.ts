import { withBase } from '../../core/site/base-path';
import type { ResultItem } from './search-model';

interface Entry {
  title: string;
  parent: string;
  path: string;
  age: string;
  source: string;
}
let pending: Promise<Entry[]> | undefined;
export async function findAlgorithms(query: string): Promise<ResultItem[]> {
  const base = document.documentElement.dataset.base ?? '/';
  pending ??= fetch(withBase(base, 'algorithm-index.json'))
    .then(async (response) => {
      if (!response.ok) throw new Error('Algorithm index unavailable');
      const data = (await response.json()) as { version: string; entries: Entry[] };
      if (data.version !== document.documentElement.dataset.build || !Array.isArray(data.entries))
        throw new Error('Algorithm index mismatch');
      return data.entries;
    })
    .catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
  const entries = await pending;
  const terms = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  return entries
    .filter((entry) => {
      const words = (entry.title + ' ' + entry.parent).toLowerCase().split(/[^\p{L}\p{N}]+/u);
      return (
        terms.length > 0 &&
        terms.every((term) => words.some((word) => word === term || (term.length >= 4 && word.startsWith(term))))
      );
    })
    .map((entry) => ({
      title: entry.title,
      context: entry.parent,
      sources: entry.source,
      url: withBase(base, entry.path),
      size: '',
      algorithm: true,
      age: entry.age,
    }));
}
