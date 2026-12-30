// Local simulation of queued release safety and rollback. This module has
// no network capability; it never creates or operates on a real Pages target.
import { readFileSync, renameSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { fileManifest } from './manifest.mjs';

const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
export class DryPublisher {
  #root;
  #claim;
  #artifacts = new Map();
  #used = new Set();
  constructor(root) {
    this.#root = root;
  }
  add(id, directory, digest) {
    need(typeof id === 'string' && !this.#artifacts.has(id), 'Duplicate fixture identity');
    need(fileManifest(directory).digest === digest, 'Fixture digest mismatch');
    this.#artifacts.set(id, { directory, digest });
  }
  #validate(id) {
    const a = this.#artifacts.get(id);
    need(a && fileManifest(a.directory).digest === a.digest, 'Frozen artifact missing or changed');
    return a.digest;
  }
  #write(id) {
    const hash = this.#validate(id);
    const target = join(this.#root, 'simulated-active.json');
    const pending = join(this.#root, 'simulated-active-' + randomUUID() + '.tmp');
    writeFileSync(pending, JSON.stringify({ simulation: true, id, hash }) + '\n', { flag: 'wx', mode: 0o600 });
    renameSync(pending, target);
    return this.active();
  }
  active() {
    const p = join(this.#root, 'simulated-active.json');
    return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  }
  seed(id) {
    need(!this.active(), 'Fixture already initialized');
    return this.#write(id);
  }
  queue(desk) {
    const v = desk.current();
    need(v.canRelease && v.approvalKey, 'No exact owner clearance');
    const id = v.candidate;
    need(this.#validate(id) === v.build.artifact, 'Artifact does not match approval');
    this.#claim = Object.freeze({
      token: randomUUID(),
      id,
      epoch: v.epoch,
      key: v.approvalKey,
      artifact: v.build.artifact,
      expires: Date.now() + 60_000,
    });
    return this.#claim;
  }
  dispatch(desk, claim) {
    // There is no remote call in this simulation. Recheck the latest private
    // state, candidate, proof epoch and exact artifact just before switching.
    need(claim && claim === this.#claim && !this.#used.has(claim.token), 'Invalid or consumed claim');
    this.#used.add(claim.token);
    this.#claim = undefined;
    const v = desk.current();
    need(
      Date.now() <= claim.expires &&
        v.canRelease &&
        v.candidate === claim.id &&
        v.epoch === claim.epoch &&
        v.approvalKey === claim.key &&
        v.build.artifact === claim.artifact,
      'Release changed or was blocked before dispatch',
    );
    need(this.#validate(claim.id) === claim.artifact, 'Artifact not current');
    return this.#write(claim.id);
  }
  rollback(desk, { id, expectedCurrent, exactDigest, actor, simulation }) {
    // Explicit, separately scoped synthetic owner action, never an old approval.
    need(
      simulation === true && actor?.role === 'owner' && actor?.id === 'demo-owner',
      'Synthetic owner confirmation required',
    );
    need(
      this.active()?.id === expectedCurrent && this.#validate(id) === exactDigest,
      'Stale rollback or changed artifact',
    );
    const current = desk.current();
    desk.command(
      {
        type: 'revoke',
        candidate: current.candidate,
        epoch: current.epoch,
        note: 'Synthetic rollback invalidates release permission.',
      },
      actor,
    );
    this.#claim = undefined;
    return this.#write(id);
  }
}
