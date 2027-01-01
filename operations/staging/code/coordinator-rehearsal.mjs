// A private, independently operated orchestration seam. No endpoint, network
// download, deployment grant, credentials or Pages operation is implemented.
// Adapters are installed by a trusted operator, never from candidate inputs.
import { rehearseFinalPublication } from './final-publication-rehearsal.mjs';
import { verifyPublisherIdentity } from './publisher-identity.mjs';

const need = (condition, message) => {
  if (!condition) throw new Error(message);
};
const hash = (value) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
const maxObservationMs = 120000;

function validRequest(request) {
  return (
    request &&
    Object.keys(request).length === 2 &&
    Object.hasOwn(request, 'snapshot') &&
    Object.hasOwn(request, 'jwt') &&
    hash(request.snapshot) &&
    typeof request.jwt === 'string' &&
    request.jwt.length > 0 &&
    request.jwt.length <= 32768
  );
}

// Each adapter must obtain independent current evidence within its own
// bounded timeout. In this draft the actual operator wiring is absent.
// A coordinator is single-instance; SQLite's atomic confirmation consumption
// is also enforced across independently running processes. Real publication
// would require a coordinated final commit-to-publish lock, not this seam.
export class PublicationCoordinatorRehearsal {
  #registry;
  #observer;
  #inspectArchives;
  #observeReview;
  #observeDenial;
  #readIssuerJwks;
  #policy;
  #clock;
  #busy = false;

  constructor({ registry, observer, inspectArchives, observeReview, observeDenial, readIssuerJwks, policies, clock }) {
    need(
      registry &&
        typeof registry.rehearsalContext === 'function' &&
        ['observeSource', 'observeProtection', 'observeTransport'].every(
          (name) => typeof observer?.[name] === 'function',
        ) &&
        [inspectArchives, observeReview, observeDenial, readIssuerJwks].every(
          (adapter) => typeof adapter === 'function',
        ) &&
        typeof clock === 'function' &&
        policies,
      'trusted independent rehearsal adapters required',
    );
    this.#registry = registry;
    this.#observer = observer;
    this.#inspectArchives = inspectArchives;
    this.#observeReview = observeReview;
    this.#observeDenial = observeDenial;
    this.#readIssuerJwks = readIssuerJwks;
    this.#policy = structuredClone(policies);
    this.#clock = clock;
  }

  async #observe(context) {
    const { candidate, transport } = context;
    // These are exact independently selected artifact IDs and checksums from
    // the signed registry, not a request path, URL, run ID or candidate claim.
    const byteProof = await this.#inspectArchives(structuredClone(context));
    const [source, protection, transfer, denial] = await Promise.all([
      this.#observer.observeSource(candidate, byteProof.source),
      this.#observer.observeProtection(candidate, structuredClone(this.#policy.protection)),
      this.#observer.observeTransport(candidate, transport.publisherRun, transport.publisherAttempt, byteProof),
      this.#observeDenial(structuredClone(context)),
    ]);
    // Re-read the approved clinical scope and review snapshot last. A new
    // clinical concern, revocation or rotation must not be hidden by an old
    // positive receipt. Compare the entire fresh review proof atomically.
    const review = await this.#observeReview(structuredClone(context));
    return { source, protection: { ...protection, denialRehearsed: denial === true }, transport: transfer, review };
  }

  async rehearse(request) {
    need(validRequest(request), 'only exact owner snapshot and publisher identity accepted');
    need(!this.#busy, 'independent rehearsal is already in progress');
    // Copy primitive values before awaiting anything; no mutable caller inputs.
    const { snapshot, jwt } = request;
    this.#busy = true;
    try {
      const start = this.#clock();
      need(Number.isSafeInteger(start) && start > 0, 'trusted coordinator clock required');
      const context = this.#registry.rehearsalContext(snapshot);
      const trustedJwks = structuredClone(await this.#readIssuerJwks());
      verifyPublisherIdentity(
        jwt,
        trustedJwks,
        this.#policy.identity,
        {
          revision: context.candidate.revision,
          run: context.transport.publisherRun,
          attempt: context.transport.publisherAttempt,
          checkRunId: context.transport.publisherJobId,
        },
        this.#clock(),
      );
      const observations = await this.#observe(context);
      const now = this.#clock();
      need(
        Number.isSafeInteger(now) && now >= start && now - start <= maxObservationMs,
        'independent observation window expired',
      );
      // Fresh registry state is checked again inside the final transaction.
      // Retrying a consumed run or changed confirmation cannot be permitted.
      return rehearseFinalPublication({
        registry: this.#registry,
        request: { snapshot, reviewSnapshot: context.review.snapshot },
        observations,
        policies: this.#policy,
        jwt,
        trustedJwks,
        now,
      });
    } finally {
      this.#busy = false;
    }
  }
}
