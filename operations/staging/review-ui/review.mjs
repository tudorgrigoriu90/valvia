/* global document, location */
// Synthetic, local-only review shell. No publication or role-management API.
const banner = document.querySelector('[data-valvia-stage]');
if (banner) {
  const panel = document.createElement('section');
  panel.className = 'stage-review-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Synthetic review');
  const controls = document.createElement('div');
  controls.className = 'stage-review-controls';
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.textContent = 'Review mode';
  toggle.setAttribute('aria-expanded', 'false');
  const title = document.createElement('h2');
  title.textContent = 'Local review queue';
  const info = document.createElement('p');
  info.setAttribute('role', 'status');
  const list = document.createElement('ul');
  const form = document.createElement('form');
  form.hidden = true;
  const itemName = document.createElement('h3');
  const noteLabel = document.createElement('label');
  noteLabel.textContent = 'Synthetic review note';
  const note = document.createElement('textarea');
  note.maxLength = 1000;
  noteLabel.append(note);
  const buttons = document.createElement('div');
  buttons.className = 'stage-review-controls';
  const modeButtons = [
    ['approved', 'Approve'],
    ['changes', 'Request changes'],
    ['investigate', 'Investigate'],
    ['rejected', 'Reject'],
    ['comment', 'Comment'],
  ];
  const ctx = () => location.pathname;
  const visibleContexts = {
    '/about/': [['about.spelling', '#team']],
    '/chamber-size-and-function/right-ventricle/rv-systolic-function/': [
      ['reference.fac.link', '#ase-2025-grading--rv-fractional-area-change--5'],
    ],
    '/measurement-atlas/rv-fac-adult/': [['atlas.frame-selector', '[data-acquisition]']],
  };
  let state,
    selected = null;
  async function getState() {
    const response = await fetch('/_review/current', { cache: 'no-store' });
    if (!response.ok) throw new Error('Review session unavailable');
    state = await response.json();
    if (state.candidate !== banner.dataset.valviaStage) throw new Error('Candidate changed; reload before reviewing');
    info.textContent =
      'Synthetic only · ' +
      state.candidate +
      ' · ' +
      state.lane +
      ' regression · ' +
      state.items.filter((i) => i.status !== 'approved').length +
      ' pending';
    list.replaceChildren();
    for (const i of state.items) {
      const row = document.createElement('li');
      const link = document.createElement('a');
      link.href = i.route;
      link.textContent = i.title;
      row.append(link, document.createTextNode(' — ' + i.status));
      list.append(row);
    }
    return state;
  }
  function select(id) {
    const target = state.items.find((i) => i.id === id);
    if (!target) return;
    selected = { id: target.id, version: target.version, candidate: state.candidate };
    itemName.textContent = target.title + ' · ' + target.status;
    note.value = '';
    form.hidden = false;
    note.focus();
  }
  async function decide(action) {
    if (!selected) return;
    const response = await fetch('/_review/decisions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Review-CSRF': state.csrf },
      body: JSON.stringify({
        candidate: selected.candidate,
        target: selected.id,
        version: selected.version,
        action,
        note: note.value,
      }),
    });
    if (!response.ok) {
      info.textContent =
        response.status === 409
          ? 'Review changed; reopen the target before submitting.'
          : 'Decision not saved. Check the note and current review state.';
      if (response.status === 409) {
        selected = null;
        form.hidden = true;
      }
      return;
    }
    selected = null;
    form.hidden = true;
    await getState();
    info.textContent += ' · decision saved';
  }
  for (const [action, label] of modeButtons) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.addEventListener('click', () => {
      void decide(action).catch(() => {
        info.textContent = 'Review unavailable; no clearance.';
      });
    });
    buttons.append(b);
  }
  form.addEventListener('submit', (e) => e.preventDefault());
  form.append(itemName, noteLabel, buttons);
  panel.append(title, info, list, form);
  banner.after(panel);
  controls.append(toggle);
  banner.append(controls);
  toggle.addEventListener('click', async () => {
    panel.hidden = !panel.hidden;
    toggle.setAttribute('aria-expanded', String(!panel.hidden));
    if (panel.hidden) {
      for (const b of document.querySelectorAll('[data-stage-review-target]')) b.hidden = true;
      selected = null;
      form.hidden = true;
      return;
    }
    for (const b of document.querySelectorAll('[data-stage-review-target]')) b.hidden = false;
    try {
      await getState();
      for (const [id, selector] of visibleContexts[ctx()] ?? []) {
        const node = document.querySelector(selector);
        if (!node || document.querySelector('[data-stage-review-target="' + id + '"]')) continue;
        const b = document.createElement('button');
        b.type = 'button';
        b.dataset.stageReviewTarget = id;
        b.textContent = 'Review this element';
        b.addEventListener('click', () => {
          panel.hidden = false;
          toggle.setAttribute('aria-expanded', 'true');
          select(id);
          panel.scrollIntoView({ block: 'start' });
        });
        // A button immediately after the exact element, not in the live clinical controls.
        if (node.tagName === 'TR') node.querySelector('th')?.append(b);
        else node.after(b);
      }
    } catch {
      info.textContent = 'Review session unavailable. No decision can be recorded.';
    }
  });
}
