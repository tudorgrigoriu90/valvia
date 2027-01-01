/**
 * A watcher issue can be created before the reviewed state PR is accepted.
 * Match exact stable key fingerprints, not titles or mutable labels. Include
 * closed issues and accept only the GitHub Actions bot's own records.
 */
import type { Issue } from './issue';

const BOT_ID = 41898282;
const markers = (body: string): Set<string> =>
  new Set([...body.matchAll(/^<!-- valvia-source-key-v1:([a-f0-9]{64}) -->$/gm)].map((match) => String(match[1])));

export interface ExistingIssue {
  number: number;
  body: string | null;
  user: { id: number } | null;
  pull_request?: unknown;
}

export function unreportedIssues(candidates: readonly Issue[], existing: readonly ExistingIssue[]): Issue[] {
  const reported = new Map<string, number>();
  for (const issue of existing) {
    if (issue.pull_request !== undefined || issue.user?.id !== BOT_ID || issue.body === null) continue;
    for (const key of markers(issue.body)) {
      if (reported.has(key) && reported.get(key) !== issue.number)
        throw new Error('Duplicate watcher key needs review');
      reported.set(key, issue.number);
    }
  }
  const unseen: Issue[] = [];
  for (const issue of candidates) {
    const keys = markers(issue.body);
    if (keys.size === 0) throw new Error('Watcher candidate lacks a stable key');
    const matches = new Set([...keys].flatMap((key) => (reported.has(key) ? [reported.get(key)] : [])));
    if (matches.size > 1) throw new Error('Watcher candidate matches multiple prior issues');
    if (matches.size === 0) unseen.push(issue);
  }
  return unseen;
}
