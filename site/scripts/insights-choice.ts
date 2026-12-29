export const CHOICE = 'valvia.insights.choice';
export const REMINDER = 'valvia.insights.reminder';
const VISIT = 'valvia.insights.seen';
const LOCK = 'valvia.insights.notice';
export interface Decision {
  allowed: boolean;
  misses?: true;
  version: string;
  expires: number;
}

export function expiresAfterSixMonths(now: number) {
  const d = new Date(now);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + 7, 0);
  d.setUTCDate(Math.min(day, d.getUTCDate()));
  return d.getTime();
}

// null indicates no current answer. undefined means storage is unavailable.
export function readChoice(version: string, now = Date.now()): Decision | null | undefined {
  try {
    const raw = localStorage.getItem(CHOICE);
    if (!raw) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
    if (
      typeof parsed !== 'object' ||
      !parsed ||
      !('allowed' in parsed) ||
      !('version' in parsed) ||
      !('expires' in parsed) ||
      ('misses' in parsed
        ? parsed.misses !== true || Object.keys(parsed).length !== 4
        : Object.keys(parsed).length !== 3)
    )
      return null;
    const { allowed, version: saved, expires } = parsed;
    if (
      typeof allowed !== 'boolean' ||
      typeof saved !== 'string' ||
      typeof expires !== 'number' ||
      !Number.isSafeInteger(expires) ||
      expires <= now ||
      expires > expiresAfterSixMonths(now)
    )
      return null;
    const share = 'misses' in parsed;
    if ((allowed || share) && saved !== version) return null;
    const result: Decision = { allowed, version: saved, expires };
    if (share) result.misses = true;
    return result;
  } catch {
    return;
  }
}

export function storeChoice(
  version: string,
  allowed: boolean,
  remind: boolean,
  now = Date.now(),
  share = false,
): boolean {
  // Editing one permission must never extend the other.
  const current = readChoice(version, now);
  const record: Decision = { allowed, version, expires: current?.expires ?? expiresAfterSixMonths(now) };
  if (share) record.misses = true;
  try {
    // Cancel an older display instruction before writing any new decision.
    localStorage.removeItem(REMINDER);
    localStorage.setItem(CHOICE, JSON.stringify(record));
    if (localStorage.getItem(CHOICE) !== JSON.stringify(record)) return false;
  } catch {
    // Failed withdrawal must not leave the old opt-in usable when removal works.
    if (!allowed || !share)
      try {
        localStorage.removeItem(CHOICE);
      } catch {
        /* User can clear the origin in browser settings. */
      }
    return false;
  }
  if (remind && !allowed && !share) {
    try {
      localStorage.setItem(REMINDER, 'once');
    } catch {
      /* Refusal remains valid without a reminder. */
    }
  }
  return true;
}

export function pendingConfirmation(version: string, consume = false) {
  try {
    const current = readChoice(version);
    if (
      !current ||
      current.allowed ||
      current.misses ||
      current.version !== version ||
      localStorage.getItem(REMINDER) !== 'once'
    )
      return false;
    if (consume) {
      localStorage.removeItem(REMINDER);
      return localStorage.getItem(REMINDER) === null;
    }
    return true;
  } catch {
    return false;
  }
}

// No date of last access, visit history or identifiers. A boolean in this tab
// survives reloads. A shared lock keeps other open tabs in the same visit.
// An exclusive lock serializes a one-time display across simultaneous opens.
export function createVisit(stop: () => void) {
  let seen = false;
  let channel: BroadcastChannel | undefined;
  let release: (() => void) | undefined;
  let live = true;
  function mark(announce = false) {
    if (seen) return true;
    try {
      sessionStorage.setItem(VISIT, 'yes');
      if (sessionStorage.getItem(VISIT) !== 'yes') return false;
      seen = true;
      const held = new Promise<void>((done) => {
        release = done;
      });
      void navigator.locks.request(LOCK, { mode: 'shared' }, () => held).catch(() => undefined);
      if (announce) channel?.postMessage('seen');
      return true;
    } catch {
      return false;
    }
  }
  function enter() {
    live = true;
    try {
      if (!Reflect.has(navigator, 'locks') || typeof BroadcastChannel === 'undefined') return;
      channel = new BroadcastChannel(LOCK);
      channel.onmessage = ({ data }: MessageEvent<unknown>) => {
        if (data === 'here' && seen) channel?.postMessage('seen');
        if (data === 'seen') mark();
        if (data === 'off') stop();
      };
      if (sessionStorage.getItem(VISIT) === 'yes') mark();
      channel.postMessage('here');
    } catch {
      channel?.close();
      channel = undefined;
    }
  }
  function claim(eligible: () => boolean, show: () => void) {
    if (!live || seen || !channel) return;
    void navigator.locks
      .request(LOCK, { ifAvailable: true }, (lock) => {
        if (!live || seen || document.visibilityState !== 'visible') return;
        if (!lock) {
          mark();
          return;
        }
        if (eligible() && mark(true)) show();
      })
      .catch(() => undefined);
  }
  function leave() {
    live = false;
    channel?.close();
    channel = undefined;
    release?.();
    release = undefined;
    seen = false;
  }
  return { claim, leave, enter, mark, off: () => channel?.postMessage('off') };
}
