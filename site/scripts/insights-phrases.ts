// Keep aligned with private-insights/phrase.py. This guard reduces accidental disclosures.
// It cannot identify every name or health detail. Never use raw text for logging.
const markers = new Set(
  (
    'address adress birth born chart contact dob email epicrisis epikris född födelsedatum hospitalnummer journal ' +
    'journalnummer mail mobil mrn name namn patient patienten patientid personnummer personnr phone pnr ' +
    'samordningsnummer ssn tel telefon telephone http https www'
  ).split(' '),
);

export function eligiblePhrase(value: string) {
  // Count Unicode code points to match Python len(), not UTF-16 code units.
  const size = Array.from(value).length;
  if (size < 2 || size > 80 || value !== value.trim()) return false;
  if (/[^\p{L}\p{M}\p{Nd} +&()/'’′‐‑–—-]/u.test(value)) return false;
  if ((value.match(/\p{Nd}/gu)?.length ?? 0) > 5 || /\p{Nd}{1,2}[-/]\p{Nd}{1,2}[-/]\p{Nd}/u.test(value)) return false;
  const words = value.toLowerCase().match(/\p{L}+/gu);
  return !!words && words.length <= 10 && !words.some((word) => markers.has(word));
}

export function phraseTransport(origin: string, version: string, permitted: () => boolean) {
  const active = new Set<AbortController>();
  function clear() {
    for (const controller of active) controller.abort();
    active.clear();
  }
  async function send(query: string) {
    if (!permitted() || !eligiblePhrase(query) || active.size >= 3) return;
    const controller = new AbortController();
    active.add(controller);
    const timeout = window.setTimeout(() => {
      controller.abort();
    }, 5000);
    try {
      await fetch(origin + '/v1/miss', {
        method: 'POST',
        mode: 'cors',
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ version, query }),
      });
    } catch {
      // Delivery is optional. No text logs, retries, history, offline queue or fallback URL.
    } finally {
      window.clearTimeout(timeout);
      active.delete(controller);
    }
  }
  return { send, clear };
}
