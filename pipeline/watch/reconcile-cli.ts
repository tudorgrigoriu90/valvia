import { readFileSync, writeFileSync } from 'node:fs';
import { type Issue } from './issue';
import { type ExistingIssue, unreportedIssues } from './reconcile-issues';

const [candidatesFile, existingFile, outputFile] = process.argv.slice(2);
if (candidatesFile === undefined || existingFile === undefined || outputFile === undefined) {
  throw new Error('usage: reconcile-cli.ts <candidates> <existing> <output>');
}
const candidates = JSON.parse(readFileSync(candidatesFile, 'utf8')) as Issue[];
const existing = JSON.parse(readFileSync(existingFile, 'utf8')) as ExistingIssue[];
writeFileSync(outputFile, JSON.stringify(unreportedIssues(candidates, existing)));
