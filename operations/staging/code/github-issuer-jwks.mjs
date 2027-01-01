// Independent public issuer key read. Never sends a workflow credential,
// accepts a token-provided key URL, follows a redirect, or caches stale keys.
const endpoint = 'https://token.actions.githubusercontent.com/.well-known/jwks';
const maximum = 128 * 1024;
const need = (condition, message) => {
  if (!condition) throw new Error(message);
};

export async function readGithubIssuerJwks(fetchImpl = globalThis.fetch) {
  const response = await fetchImpl(endpoint, {
    method: 'GET',
    redirect: 'error',
    headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
    signal: AbortSignal.timeout(10000),
  });
  const declared = response.headers.get('content-length');
  need(response.ok && (declared === null || Number(declared) <= maximum), 'issuer key read failed or oversized');
  const reader = response.body?.getReader();
  need(reader, 'issuer key response missing');
  let size = 0;
  const blocks = [];
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      need(size <= maximum, 'issuer key response oversized');
      blocks.push(Buffer.from(value));
    }
  } finally {
    await reader.cancel();
  }
  const jwks = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(blocks)));
  need(
    Array.isArray(jwks?.keys) &&
      jwks.keys.length > 0 &&
      jwks.keys.length <= 64 &&
      jwks.keys.every((key) => key && typeof key.kid === 'string' && key.kid.length > 0 && key.kid.length <= 256) &&
      new Set(jwks.keys.map((key) => key.kid)).size === jwks.keys.length,
    'invalid or ambiguous issuer key response',
  );
  return jwks;
}
