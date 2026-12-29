import { CHOICE, createVisit, pendingConfirmation, readChoice, storeChoice } from './insights-choice';
import { phraseTransport } from './insights-phrases';
import { makeCounters } from './insights-counts';
import { mountSearchInsights, resetSearchInsights, type LookupDetail, type ResultDetail } from './insights-search';

const find = (key: string) => document.querySelector<HTMLElement>('[data-ins-' + key + ']');
const button = (key: string) => document.querySelector<HTMLButtonElement>('[data-ins-' + key + ']');

export function startInsights(initialChoice: string | null | true = true) {
  const { insights: origin, insightsRevision: version = '', insightsSite: site } = document.documentElement.dataset;
  if (!origin || !version || !/^v1-[a-f0-9]{20}$/.test(version) || !site) return;
  const fixture =
    site === 'https://fixture.invalid' &&
    origin === 'https://insights.invalid' &&
    ['localhost', '127.0.0.1'].includes(location.hostname);
  if (!fixture && (location.origin !== site || navigator.webdriver)) return;
  if (window.top !== window) return;
  const invite = find('invite');
  const reminder = find('reminder');
  if (!invite || !reminder || invite.dataset.mounted !== undefined) return;
  invite.dataset.mounted = '';
  let generation = 0;
  const status = find('status');
  const yes = button('yes');
  const no = button('no');
  const input = document.querySelector<HTMLInputElement>('[data-search] input[type="search"]');
  const announce = (message: string) => {
    const area = find('message');
    if (area) area.textContent = message;
  };
  let blocked = false;
  let expiry: number | undefined;
  let previous = readChoice(version);
  function allowed() {
    return !blocked && readChoice(version)?.allowed === true;
  }
  const counters = makeCounters(origin, version, allowed);
  const wording =
    document.documentElement.dataset.insightsMisses === 'reviewed-v1' &&
    (fixture || (site === 'https://valvia-echo.se' && origin === 'https://counts.valvia-echo.se'));
  const combined = button('share-misses');
  if (combined) combined.disabled = !wording;
  const allOff = button('stop-all');
  const wordsOn = button('miss-yes');
  const wordsOff = button('miss-no');
  const wordsStatus = find('miss-status');
  const grant = () => {
    if (!wording || blocked || document.visibilityState !== 'visible' || !navigator.onLine) return;
    const choice = readChoice(version);
    return choice?.misses === true ? choice.expires : undefined;
  };
  const phrases = phraseTransport(origin, version, () => grant() !== undefined);
  function stop() {
    counters.clear();
    phrases.clear();
    resetSearchInsights();
  }
  const visit = createVisit(() => {
    blocked = true;
    stop();
    sync();
  });
  function close() {
    generation++;
    if (invite?.contains(document.activeElement)) input?.focus({ preventScroll: true });
    if (invite) invite.hidden = true;
    document.documentElement.removeAttribute('data-ins-invitation-visible');
    if (reminder) reminder.hidden = true;
  }
  function sync() {
    const choice = readChoice(version);
    if (
      previous &&
      (previous.allowed !== choice?.allowed || previous.misses !== choice.misses || previous.expires !== choice.expires)
    )
      stop();
    previous = choice;
    if (choice || blocked || choice === undefined) close();
    window.clearTimeout(expiry);
    if (choice) expiry = window.setTimeout(sync, Math.max(1, Math.min(86400000, choice.expires - Date.now() + 1)));
    if (!status || !yes || !no) return;
    const unavailable = choice === undefined;
    const on = !blocked && choice?.allowed === true;
    if (wording && wordsStatus && wordsOn && wordsOff) {
      const shared = !blocked && choice?.misses === true;
      wordsOn.disabled = unavailable || shared;
      wordsOff.disabled = unavailable || !shared;
      wordsStatus.textContent = shared
        ? 'Sharing unsuccessful search wording is on.'
        : 'Sharing unsuccessful search wording is off.';
    }
    yes.disabled = unavailable || on;
    no.disabled = unavailable;
    no.textContent = on ? 'Turn statistics off' : 'Keep statistics off';
    if (allOff) allOff.disabled = unavailable || !(on || choice?.misses);
    status.textContent =
      unavailable || blocked
        ? 'Statistics are off here. We couldn’t verify your choice. Clear site data in your browser if you want to remove a previously saved choice.'
        : (on ? 'Statistics are on.' : 'Statistics are off.') +
          (choice
            ? ' Saved until ' + new Date(choice.expires).toLocaleDateString('en-GB', { dateStyle: 'long' }) + '.'
            : '');
  }
  function decide(allow: boolean, remind = false, share = false) {
    stop();
    const saved = storeChoice(version, allow, remind, Date.now(), wording && share);
    blocked = !saved;
    if (!saved) visit.off();
    visit.mark(true);
    close();
    sync();
    announce(
      saved
        ? (allow ? 'Statistics enabled for future actions.' : 'Statistics are off.') +
            (wording && share ? ' Sharing unsuccessful search wording is on.' : '')
        : 'Choice unavailable. Statistics are off on this page.',
    );
  }
  function offerReminder() {
    if (!reminder || status || !pendingConfirmation(version)) return;
    visit.claim(
      () => pendingConfirmation(version),
      () => {
        if (!pendingConfirmation(version, true)) return;
        reminder.hidden = false;
        announce('Usage statistics are off. We’ve saved your choice.');
      },
    );
  }
  function offerInvitation() {
    if (!invite || blocked || readChoice(version) !== null) return;
    const trigger = generation;
    visit.claim(
      () => generation === trigger && !blocked && readChoice(version) === null,
      () => {
        invite.hidden = false;
        document.documentElement.setAttribute('data-ins-invitation-visible', '');
        announce('Choose whether to allow optional analytics.');
      },
    );
  }
  const currentSharing = () => !blocked && readChoice(version)?.misses === true;
  wordsOn?.addEventListener('click', () => {
    decide(allowed(), false, true);
  });
  wordsOff?.addEventListener('click', () => {
    decide(allowed());
  });
  button('yes')?.addEventListener('click', () => {
    decide(true, false, currentSharing());
  });
  button('no')?.addEventListener('click', () => {
    decide(false, false, currentSharing());
  });
  allOff?.addEventListener('click', () => {
    decide(false);
  });
  combined?.addEventListener('click', () => {
    if (wording && !combined.disabled) decide(true, false, true);
  });
  button('allow')?.addEventListener('click', () => {
    decide(true);
  });
  button('decline')?.addEventListener('click', () => {
    decide(false, true);
  });
  button('close')?.addEventListener('click', close);
  button('dismiss')?.addEventListener('click', close);
  // Some browser engines scroll focused controls into the viewport but ignore
  // scroll-padding if they already appeared visible behind a fixed notice.
  document.addEventListener('focusin', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || invite.hidden || invite.contains(target)) return;
    window.requestAnimationFrame(() => {
      if (invite.hidden || document.activeElement !== target || getComputedStyle(invite).position !== 'fixed') return;
      const rect = target.getBoundingClientRect();
      const overlay = invite.getBoundingClientRect();
      if (rect.right < overlay.left || rect.left > overlay.right) return;
      if (rect.bottom > overlay.top - 8 && rect.top < overlay.bottom) {
        const offset = rect.height < overlay.top - 16 ? rect.bottom - overlay.top + 8 : rect.top - 8;
        window.scrollBy({ top: offset, behavior: 'instant' });
      }
    });
  });
  window.addEventListener('storage', (event) => {
    if (event.key !== CHOICE && event.key !== null) return;
    stop();
    blocked = false;
    close();
    if (event.newValue) visit.mark();
    sync();
  });
  window.addEventListener('offline', stop);
  window.addEventListener('pagehide', () => {
    counters.flush();
    phrases.clear();
    resetSearchInsights();
    visit.leave();
    window.clearTimeout(expiry);
    close();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      visit.enter();
      sync();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      counters.flush();
      phrases.clear();
      if (wording) resetSearchInsights();
    } else {
      sync();
      offerReminder();
      offerInvitation();
    }
  });
  document.addEventListener('valvia:invite-search', () => {
    if (document.visibilityState === 'visible') offerInvitation();
  });
  document.addEventListener('valvia:lookup', (event) => {
    if (!counters.permitted()) return;
    if (event instanceof CustomEvent) counters.lookup((event as CustomEvent<LookupDetail>).detail);
  });
  document.addEventListener('valvia:result', (event) => {
    if (event instanceof CustomEvent) {
      counters.destination('selected', (event as CustomEvent<ResultDetail | undefined>).detail?.destination);
      // A regular same-tab navigation may tear the document down before pagehide delivery.
      counters.flush();
    }
  });
  visit.enter();
  sync();
  mountSearchInsights(counters.permitted, wording ? { grant, send: phrases.send } : undefined);
  if (document.visibilityState === 'visible') {
    offerReminder();
    offerInvitation();
  }
  // Exclude restores, prerendering, background opens, and in-page rerenders.
  // Only the two broad content classes are exposed to the counter.
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  let countOpen = initialChoice === true;
  if (typeof initialChoice === 'string') {
    try {
      countOpen = localStorage.getItem(CHOICE) === initialChoice;
    } catch {
      countOpen = false;
    }
  }
  if (
    countOpen &&
    navigation?.type === 'navigate' &&
    !('activationStart' in navigation && navigation.activationStart) &&
    counters.permitted()
  ) {
    if (document.querySelector('article[data-atlas-code]')) counters.destination('open', 'atlas');
    else if (document.querySelector('article[data-recent-path],article[data-pagefind-body] [data-save-id]'))
      counters.destination('open', 'reference');
  }
}
