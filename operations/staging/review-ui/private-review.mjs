/* global document, location */
import { currentContext } from './context.mjs';

// No UI on the production build. This module is included only by the private
// review-enabled staging adapter, never by the normal or existing baseline.
const actions = [
  ['reviewed', 'Mark provisionally reviewed'],
  ['changes', 'Request changes'],
  ['investigate', 'Investigate'],
  ['rejected', 'Reject'],
  ['comment', 'Comment'],
];
function node(tag, text) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}
function button(text, handler) {
  const el = node('button', text);
  el.type = 'button';
  el.addEventListener('click', handler);
  return el;
}
async function request(path, init) {
  const res = await fetch(path, { cache: 'no-store', ...init });
  if (!res.ok) {
    if (res.status === 409) return { status: 409, ...(await res.json()) };
    throw new Error('Review request unavailable');
  }
  return res.json();
}
function mount(banner, initial) {
  let state = initial;
  let selected;
  let pending = false;
  let attempt;
  const panel = node('section');
  panel.className = 'stage-private-review';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Provisional staging review');
  const summary = node(
    'p',
    'Private, provisional review only. Publication remains disabled. No patient information in notes.',
  );
  const feedback = node('p');
  feedback.setAttribute('role', 'status');
  const list = node('ul');
  const detail = node('section');
  detail.hidden = true;
  const title = node('h3');
  const history = node('ul');
  const label = node('label', 'Private note');
  const note = node('textarea');
  note.maxLength = 1000;
  label.append(note);
  const controls = node('div');
  const clear = () => {
    selected = undefined;
    attempt = undefined;
    detail.hidden = true;
    note.value = '';
    history.replaceChildren();
  };
  function render() {
    list.replaceChildren();
    for (const target of state.targets) {
      const element = currentContext(document, target);
      if (!element) continue;
      const row = node('li');
      const name = target.kind + ' · ' + target.anchor + ' · ' + target.status + (target.blocked ? ' (blocked)' : '');
      row.append(button(name, () => void select(target)));
      list.append(row);
    }
  }
  async function refresh() {
    const data = await request('/_review/page?route=' + encodeURIComponent(location.pathname));
    if (
      data.candidate !== banner.dataset.valviaStage ||
      data.graph !== state.graph ||
      data.publicationEligible !== false
    )
      throw new Error('Candidate changed');
    state = data;
    render();
  }
  async function select(target) {
    if (pending) return;
    const element = currentContext(document, target);
    if (!element) return;
    clear();
    const selection = { target, element };
    selected = selection;
    detail.hidden = false;
    title.textContent = target.kind + ' · ' + target.anchor;
    element.scrollIntoView({ block: 'center' });
    note.focus({ preventScroll: true });
    try {
      const data = await request('/_review/history?target=' + encodeURIComponent(target.id));
      if (selected !== selection) return;
      for (const row of data.entries)
        history.append(node('li', row.action + ' · ' + row.disposition + ': ' + row.note));
    } catch {
      feedback.textContent = 'History unavailable; refresh before reviewing.';
      clear();
    }
  }
  async function submit(action) {
    if (!selected || pending) return;
    const { element, target } = selected;
    if (currentContext(document, target) !== element || banner.dataset.valviaStage !== state.candidate) {
      feedback.textContent = 'Visible context changed. Refresh and select the target again.';
      clear();
      return;
    }
    if (['changes', 'investigate', 'rejected'].includes(action) && !note.value.trim()) {
      feedback.textContent = 'Add a short explanation for the requested change.';
      note.focus();
      return;
    }
    pending = true;
    const fingerprint = JSON.stringify([state.candidate, state.graph, target.id, target.version, action, note.value]);
    if (attempt?.fingerprint !== fingerprint) attempt = { fingerprint, key: crypto.randomUUID() };
    try {
      const result = await request('/_review/decision', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Review-CSRF': state.csrf },
        body: JSON.stringify({
          candidate: state.candidate,
          graph: state.graph,
          digest: target.digest,
          target: target.id,
          version: target.version,
          key: attempt.key,
          action,
          note: note.value,
        }),
      });
      if (result.status === 409)
        feedback.textContent =
          result.disposition === 'quarantined'
            ? 'Late concern saved privately and blocked.'
            : 'Review changed; select again.';
      else feedback.textContent = 'Provisional review saved' + (result.blocked ? '; blocker remains.' : '.');
      clear();
      await refresh();
    } catch {
      feedback.textContent = 'Could not confirm receipt. Refresh and inspect target history before retrying.';
    } finally {
      pending = false;
    }
  }
  for (const [action, text] of actions) controls.append(button(text, () => void submit(action)));
  detail.append(title, history, label, controls);
  const reload = button('Refresh visible targets', async () => {
    clear();
    try {
      await refresh();
    } catch {
      feedback.textContent = 'Review unavailable. Reload the page.';
    }
  });
  const toggle = button('Review mode', async () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    if (!panel.hidden) {
      try {
        await refresh();
      } catch {
        feedback.textContent = 'Review unavailable. Reload the page.';
      }
    }
  });
  toggle.setAttribute('aria-expanded', 'false');
  panel.append(summary, feedback, reload, list, detail);
  banner.append(toggle);
  banner.after(panel);
}
const banner = document.querySelector('[data-valvia-stage]');
if (banner) {
  try {
    const data = await request('/_review/page?route=' + encodeURIComponent(location.pathname));
    if (data.candidate === banner.dataset.valviaStage && data.publicationEligible === false) mount(banner, data);
  } catch {
    // Viewer or unavailable review: retain baseline browse-only.
  }
}
