// Real UpCloud preview entry point. Fixed private paths; no caller-supplied
// executables, filenames, fake identity provider, deploy keys, or release API.
import { readFileSync, lstatSync } from 'node:fs';
import { GoogleProvider } from './google.mjs';
import { gateway } from './gateway.mjs';
import { loadRoster, allowedMember } from './allowlist.mjs';
import { staticSnapshot } from '../code/static-fixture.mjs';
import { inspectStage } from '../code/inspect-stage.mjs';
import { baseline } from '../code/build-local.mjs';

const config = '/etc/valvia-staging';
const stage = '/srv/valvia-staging/site';
const roster = config + '/members.json';
function rootFile(path, maxBytes) {
  const s = lstatSync(path);
  if (!s.isFile() || s.nlink !== 1 || s.uid !== 0 || (s.mode & 0o027) !== 0 || s.size > maxBytes)
    throw new Error('Untrusted configuration file');
  return JSON.parse(readFileSync(path, 'utf8'));
}
function trustedDirectory(path) {
  const s = lstatSync(path);
  if (!s.isDirectory() || s.uid !== 0 || (s.mode & 0o022) !== 0) throw new Error('Untrusted private directory');
}
function start() {
  trustedDirectory(config);
  trustedDirectory(stage);
  if (process.argv.length !== 2) throw new Error('Unexpected arguments');
  const oauth = rootFile(config + '/oauth.json', 16384);
  const record = rootFile(config + '/candidate.json', 1048576);
  const report = inspectStage(stage);
  if (
    record.kind !== 'private-preview' ||
    record.simulation !== false ||
    record.published !== false ||
    record.publicationAuthorized !== false ||
    record.baseline !== baseline ||
    record.candidate !== 'baseline-' + baseline.slice(0, 8) ||
    !/^[a-f0-9]{64}$/.test(record.manifest?.digest ?? '') ||
    !report.ok ||
    report.candidate !== record.candidate ||
    report.files !== record.manifest.files.length
  )
    throw new Error('Real baseline candidate refused');
  const files = staticSnapshot(stage, record.manifest.digest);
  const provider = new GoogleProvider({ clientId: oauth.web?.client_id, clientSecret: oauth.web?.client_secret });
  if (
    oauth.web?.redirect_uris?.length !== 1 ||
    oauth.web.redirect_uris[0] !== 'https://staging.valvia-echo.se/auth/callback'
  )
    throw new Error('Wrong staging-only OAuth callback');
  const member = (identity) => {
    rootFile(roster, 16384); // ownership and mode fail closed on every request
    return allowedMember(loadRoster(roster), identity);
  };
  const mayEnroll = (email) => {
    const pending = rootFile(config + '/enrollment.json', 16384);
    if (
      !Array.isArray(pending) ||
      pending.length > 32 ||
      !pending.every((e) => typeof e === 'string' && e.endsWith('@gmail.com'))
    )
      return false;
    return pending.includes(email);
  };
  loadRoster(roster);
  const server = gateway({ provider, member, mayEnroll, files });
  server.on('error', () => {
    process.stderr.write('Staging listener failed\n');
    process.exitCode = 1;
  });
  server.listen(7402, '127.0.0.1', () =>
    process.stdout.write('Private baseline preview ready; publication disabled\n'),
  );
}
try {
  start();
} catch {
  process.stderr.write('Private staging refused unsafe configuration or candidate\n');
  process.exitCode = 1;
}
