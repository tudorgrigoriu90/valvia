/** Pagefind runs in its own lazy worker. Its index loader deliberately tolerates some failed chunks;
 * remember such failures here so an incomplete index cannot masquerade as an empty search. */
import { withoutSize, type PagefindData } from './search-model';

export type SearchRequest =
  { kind: 'search'; ticket: number; query: string; base: string } | { kind: 'more'; ticket: number };
export type SearchResponse =
  { kind: 'page'; ticket: number; data: PagefindData[]; exhausted: boolean } | { kind: 'error'; ticket: number };

interface PagefindResult {
  id: string;
  data: () => Promise<PagefindData>;
}
interface Pagefind {
  search: (query: string) => Promise<{ results: PagefindResult[] }>;
}
interface PagefindModule {
  createInstance: (options: { basePath: string; noWorker: boolean }) => Pagefind;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<SearchRequest>) => void) | null;
  postMessage: (response: SearchResponse) => void;
};
// Only affects this isolated worker, never the application's network traffic.
let failedResource = false;
const resourceFailure = (): boolean => failedResource;
const originalFetch = self.fetch.bind(self);
self.fetch = async (...args: Parameters<typeof fetch>): Promise<Response> => {
  try {
    const response = await originalFetch(...args);
    if (!response.ok) failedResource = true;
    return response;
  } catch (error) {
    failedResource = true;
    throw error;
  }
};
// Pagefind 1.6 also catches malformed index and metadata payloads and reports them through console.error.
const originalError = console.error.bind(console);
console.error = (...args: unknown[]): void => {
  failedResource = true;
  originalError(...args);
};

let pagefind: Pagefind | undefined;
let candidates: PagefindResult[] = [];
let cursor = 0;
let queryTicket = -1;
const BATCH_SIZE = 12;

async function run(request: SearchRequest): Promise<void> {
  failedResource = false;
  try {
    if (request.kind === 'search') {
      const path = `${request.base}pagefind/`;
      if (pagefind === undefined) {
        const mod = (await import(/* @vite-ignore */ `${path}pagefind.js`)) as PagefindModule;
        pagefind = mod.createInstance({ basePath: path, noWorker: true });
      }
      const stripped = withoutSize(request.query);
      // Sequential calls keep Pagefind's own mutable fragment/search state isolated.
      const full = await pagefind.search(request.query);
      const model = stripped === undefined ? { results: [] } : await pagefind.search(stripped);
      const seen = new Set(full.results.map((r) => r.id));
      candidates = [...full.results, ...model.results.filter((r) => !seen.has(r.id))];
      queryTicket = request.ticket;
      cursor = 0;
    }
    if (queryTicket !== request.ticket) return;
    if (resourceFailure()) throw new Error('Search index unavailable');
    const data = await Promise.all(candidates.slice(cursor, cursor + BATCH_SIZE).map((r) => r.data()));
    if (resourceFailure()) throw new Error('Search fragment unavailable');
    cursor += data.length;
    scope.postMessage({ kind: 'page', ticket: request.ticket, data, exhausted: cursor >= candidates.length });
  } catch {
    scope.postMessage({ kind: 'error', ticket: request.ticket });
  }
}

// The UI only sends one request at a time; it terminates this worker when an outstanding request becomes stale.
scope.onmessage = (event) => void run(event.data);
