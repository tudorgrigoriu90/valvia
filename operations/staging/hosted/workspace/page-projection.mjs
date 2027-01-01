// Engineering seam only. No imports, network, DOM, storage, decisions or publication.
// 'expected' is a trusted page descriptor from the independently pinned candidate census.
// Never build it from the packet being checked. No global completeness is implied.
const need = (condition) => {
  if (!condition) throw Error('Review context mismatch. Reload the verified page.');
};
const text = (v) => typeof v === 'string' && v.trim().length > 0;
const digest = (v) => text(v) && /^[a-f0-9]{64}$/.test(v);

export function projectPage(packet, expected) {
  need(packet && expected && packet.publicationEligible === false);
  for (const field of ['candidate', 'stage', 'graph']) need(text(expected[field]) && expected[field] === packet[field]);
  need(digest(expected.graph));
  const route = expected.route;
  need(
    text(route) &&
      route.startsWith('/') &&
      !route.startsWith('//') &&
      !route.startsWith('/internal-source/') &&
      !/[?#\\\s%]/.test(route) &&
      !route.split('/').some((part) => part === '.' || part === '..'),
  );
  need(
    Array.isArray(expected.targets) &&
      expected.targets.length > 0 &&
      Array.isArray(packet.targets) &&
      expected.targets.length === packet.targets.length,
  );
  const desired = new Map(expected.targets.map((t) => [t.id, t]));
  need(desired.size === expected.targets.length);
  const byId = new Map();
  for (const t of packet.targets) {
    const pin = desired.get(t.id);
    need(
      pin &&
        !byId.has(t.id) &&
        text(t.id) &&
        t.route === route &&
        pin.route === route &&
        text(t.kind) &&
        t.kind === pin.kind &&
        typeof t.anchor === 'string' &&
        t.anchor === pin.anchor &&
        digest(t.digest) &&
        t.digest === pin.digest &&
        Number.isSafeInteger(t.version) &&
        t.version >= 0,
    );
    // The pinned GET serializes SQLite integers. Re-check the contract before changing this restriction.
    need(t.blocked === 0 || t.blocked === 1);
    const negative = ['changes', 'investigate', 'rejected', 'quarantined'].includes(t.status);
    need(negative || t.status === 'pending' || t.status === 'reviewed');
    need(!negative || t.blocked === 1);
    const bucket = t.blocked === 1 ? 'hold' : t.status === 'reviewed' ? 'provisional' : 'pending';
    // Explicit projection discards session secrets, actor data and unknown fields.
    byId.set(t.id, {
      id: t.id,
      anchor: t.anchor,
      kind: t.kind,
      digest: t.digest,
      version: t.version,
      status: t.status,
      bucket,
    });
  }
  const rows = expected.targets.map((t) => byId.get(t.id));
  const counts = { hold: 0, pending: 0, provisional: 0 };
  for (const row of rows) counts[row.bucket]++;
  return {
    candidate: expected.candidate,
    stage: expected.stage,
    graph: expected.graph,
    route,
    rows,
    counts,
    coverage: 'one-page',
    publicationEligible: false,
  };
}
