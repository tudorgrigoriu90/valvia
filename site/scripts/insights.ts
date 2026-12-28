import { CHOICE, createVisit, pendingConfirmation, readChoice, storeChoice } from './insights-choice';
import { makeCounters } from './insights-counts';
import { mountSearchInsights, resetSearchInsights, type LookupDetail, type ResultDetail } from './insights-search';

const find = (key: string) => document.querySelector<HTMLElement>('[data-ins-' + key + ']');
const button = (key: string) => document.querySelector<HTMLButtonElement>('[data-ins-' + key + ']');

export function startInsights() {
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
  function stop() {
    counters.clear();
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
    if (reminder) reminder.hidden = true;
  }
  function sync() {
    const choice = readChoice(version);
    if (previous?.allowed && (!choice?.allowed || previous.expires !== choice.expires)) stop();
    previous = choice;
    if (choice || blocked || choice === undefined) close();
    window.clearTimeout(expiry);
    if (choice) expiry = window.setTimeout(sync, Math.max(1, Math.min(86400000, choice.expires - Date.now() + 1)));
    if (!status || !yes || !no) return;
    const unavailable = choice === undefined;
    const on = !blocked && choice?.allowed === true;
    yes.disabled = unavailable || on;
    no.disabled = unavailable;
    no.textContent = on ? 'Turn statistics off' : 'Keep statistics off';
    status.textContent =
      unavailable || blocked
        ? 'Statistics are off here. We couldn’t verify your choice. Clear site data in your browser if you want to remove a previously saved choice.'
        : (on ? 'Statistics are on.' : 'Statistics are off.') +
          (choice
            ? ' Saved until ' + new Date(choice.expires).toLocaleDateString('en-GB', { dateStyle: 'long' }) + '.'
            : '');
  }
  function decide(allow: boolean, remind = false) {
    stop();
    const saved = storeChoice(version, allow, remind);
    blocked = !saved;
    if (!saved) visit.off();
    visit.mark(true);
    close();
    sync();
    announce(
      saved
        ? allow
          ? 'Statistics enabled for future actions.'
          : 'Statistics are off.'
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
    const anchor = document.querySelector<HTMLElement>('[data-search-status]');
    const panel = anchor?.closest<HTMLElement>('[data-search-panel]');
    if (!anchor || !panel || panel.hidden) return;
    const trigger = generation;
    visit.claim(
      () => generation === trigger && !blocked && readChoice(version) === null && !panel.hidden,
      () => {
        anchor.after(invite);
        invite.hidden = false;
        announce('You can choose whether to share optional statistics after the search status.');
      },
    );
  }
  button('yes')?.addEventListener('click', () => {
    decide(true);
  });
  button('no')?.addEventListener('click', () => {
    decide(false);
  });
  button('allow')?.addEventListener('click', () => {
    decide(true);
  });
  button('decline')?.addEventListener('click', () => {
    decide(false, true);
  });
  button('close')?.addEventListener('click', close);
  button('dismiss')?.addEventListener('click', close);
  input?.addEventListener('input', () => {
    generation++;
    invite.hidden = true;
  });
  // Closing the search flyout also closes the invitation for this visit.
  const flyout = document.querySelector<HTMLElement>('[data-search-panel]');
  if (flyout)
    new MutationObserver(() => {
      if (flyout.hidden) invite.hidden = true;
    }).observe(flyout, { attributes: true, attributeFilter: ['hidden'] });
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
    if (document.visibilityState === 'hidden') counters.flush();
    else {
      sync();
      offerReminder();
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
  mountSearchInsights(counters.permitted);
  if (document.visibilityState === 'visible') offerReminder();
  // Exclude restores, prerendering, background opens, and in-page rerenders.
  // Only the two broad content classes are exposed to the counter.
  const navigation = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  if (
    navigation?.type === 'navigate' &&
    !('activationStart' in navigation && navigation.activationStart) &&
    counters.permitted()
  ) {
    if (document.querySelector('article[data-atlas-code]')) counters.destination('open', 'atlas');
    else if (document.querySelector('article[data-recent-path],article[data-pagefind-body] [data-save-id]'))
      counters.destination('open', 'reference');
  }
}
