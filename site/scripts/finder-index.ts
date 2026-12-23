import type { FinderModel } from './finder-model';

let pending: Promise<FinderModel[]> | undefined;

export const isAdultCatalogue = (): boolean => document.documentElement.dataset.ageGroup === 'adult';

export function loadFinderIndex(): Promise<FinderModel[]> {
  const url = document.documentElement.dataset.finderIndex;
  if (!url) return Promise.reject(new Error('Finder index unavailable'));
  pending ??= fetchIndex(url)
    .then(async (response) => {
      if (!response.ok) throw new Error('Finder index unavailable');
      const data: unknown = await response.json();
      if (typeof data !== 'object' || data === null || !('models' in data) || !Array.isArray(data.models)) {
        throw new Error('Invalid finder index');
      }
      return data.models as FinderModel[];
    })
    .catch((error: unknown) => {
      pending = undefined;
      throw error;
    });
  return pending;
}

async function fetchIndex(url: string): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, 15000);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}
