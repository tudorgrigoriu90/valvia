/* global document, window */
// valvia-review-workspace. This client cannot publish or post implementation decisions.
const el = (id) => document.getElementById(id);
const esc = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const btn = (action, title, css = '', attr = '') =>
  `<button type="button" class="${css}" data-action="${esc(action)}" ${attr}>${esc(title)}</button>`;
const chip = (action, title, current) => btn(action, title, '', `aria-pressed="${current}"`);
const tabs = { designs: 'Prototypes', checks: 'Implemented changes', archive: 'Archive' };
const labels = {
  approved: 'Approved',
  pending: 'To review',
  changes: 'Changes requested',
  investigate: 'Investigate',
  rejected: 'Rejected',
  comment: 'Comment',
  provisional: 'Reviewed provisionally',
  hold: 'On hold',
};
const recorded = (value) =>
  Number.isSafeInteger(value) && Math.abs(value) <= 8640000000000000 ? new Date(value).toISOString() : 'Earlier record';
const phases = { ed: 'End-diastole', es: 'End-systole' };
const layers = { marks: 'Measurements', labels: 'Labels', clean: 'Clean' };
const drafts = new Map();
let model,
  images,
  section = 'designs',
  current,
  preview,
  route,
  packet,
  selection,
  query = '',
  filter = 'all';
let generation = 0,
  busy = false,
  state,
  history,
  halted = false;
const key = (r) => r.id + '/' + r.revision;
const active = () => model.states.find((t) => t.id === current.id);
const draft = () => drafts.get(key(current)) || { note: '', action: 'comment' };
const titleState = (s) =>
  `<span class="badge ${s === 'approved' || s === 'provisional' ? 'good' : ['changes', 'investigate', 'rejected', 'hold'].includes(s) ? 'hold' : ''}">${esc(labels[s] || s)}</span>`;
function flash(message, error = false) {
  el('status').className = error ? 'error' : '';
  el('status').textContent = message;
}
function stop(message) {
  halted = true;
  model = images = current = packet = history = undefined;
  drafts.clear();
  generation++;
  el('brand').hidden = true;
  el('brand').removeAttribute('src');
  el('app').textContent = '';
  el('tabs').textContent = '';
  el('binding').textContent = 'Private staging';
  flash(message, true);
}
async function request(path, body) {
  const res = await fetch(path, {
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error',
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json', 'X-Workspace-CSRF': model.csrf } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 || res.status === 403) {
    stop('Session or access changed. Sign in again to continue.');
    throw Error('Access unavailable');
  }
  const data = await res.json();
  if (!res.ok) throw Error(data.disposition || 'unavailable');
  if (halted) throw Error('Closed');
  return data;
}
function visible() {
  return model.records.filter(
    (r) =>
      r.archived === (section === 'archive') &&
      (filter === 'all' || model.states.find((s) => r.id === s.id).status === filter) &&
      (r.title + ' ' + r.id).toLowerCase().includes(query.toLowerCase()),
  );
}
function choose(record) {
  current = preview = record;
  state = { phase: 'ed', layer: 'marks', zoom: record?.renderer === 'fac-detail', more: false };
}
function locationText() {
  if (!preview) return '';
  return preview.renderer.startsWith('fac')
    ? [phases[state.phase], layers[state.layer], state.zoom ? 'Detail' : 'Full frame'].join(' · ')
    : 'Proposal';
}
function context() {
  return 'v' + preview.revision + ' · ' + locationText();
}
function sidebar() {
  const rows = visible();
  return (
    rows
      .map((r) =>
        btn(
          'select:' + key(r),
          r.title +
            ' · v' +
            r.revision +
            ' · ' +
            (r.archived ? 'Archived' : labels[model.states.find((t) => t.id === r.id).status]) +
            (drafts.get(key(r))?.note ? ' · Draft' : ''),
          '',
          `aria-pressed="${current === r}"`,
        ),
      )
      .join('') || '<p class="fine">No matching records.</p>'
  );
}
function figure(big = false) {
  const k = state.phase + (state.layer === 'marks' ? '' : '-' + state.layer) + (state.zoom ? '-zoom' : '');
  return `<div class="row"><div class="pair">${Object.entries(phases)
    .map(([v, n]) => chip('phase:' + v, n, v === state.phase))
    .join('')}</div>
    <small>${state.phase === 'ed' ? '1' : '2'} / 2</small></div>
    <div class="picture">${btn('phase:ed', '‹', 'prev', 'aria-label="Previous illustration" ' + (state.phase === 'ed' ? 'disabled' : ''))}
    <img alt="RV FAC · ${phases[state.phase]} · ${layers[state.layer]}" src="${esc(images[k])}">
    ${btn('phase:es', '›', 'next', 'aria-label="Next illustration" ' + (state.phase === 'es' ? 'disabled' : ''))}</div>
    <div class="pair">${Object.entries(layers)
      .map(([v, n]) => chip('layer:' + v, n, v === state.layer))
      .join('')}
    ${btn('zoom', state.zoom ? 'Full frame' : 'Detail')}${btn(big ? 'close' : 'expand', big ? 'Close' : 'Enlarge')}</div>`;
}
function display() {
  const p = preview;
  let content = '';
  if (p.renderer.startsWith('fac')) content = figure();
  if (p.renderer === 'library')
    content =
      btn('toggle', 'Aortic stenosis assessment · 3 entry points', 'wide', `aria-expanded="${state.more}"`) +
      (state.more ? '<ol><li>Severity assessment</li><li>Discordant findings</li><li>Further testing</li></ol>' : '');
  return `<p>${esc(p.body)}</p>${content}`;
}
function notePanel() {
  const d = draft();
  return `<div class="card"><h3>Feedback</h3><p class="fine">Approve applies to this design alone. Add suggestions as comments. Requests for changes, investigations and rejections place a persistent hold.</p>
    <label for="action">Action</label><select id="action">${['comment', 'changes', 'investigate', 'rejected']
      .map((k) => `<option value="${k}" ${d.action === k ? 'selected' : ''}>${esc(labels[k])}</option>`)
      .join('')}</select>
    <label for="note">Note</label><textarea maxlength="1000" id="note" placeholder="Omit patient information and personal identifiers.">${esc(d.note)}</textarea>
    <small id="anchor">${esc(d.context || context())}</small>
    ${btn('repin', 'Use visible view', 'text')}
    ${btn('save', 'Save feedback', 'wide')}<p class="fine">Unsent drafts stay in memory until you leave this page.</p>
    <div role="alert" id="problem"></div></div>`;
}
function renderHistory() {
  const rows = active().history.filter((e) => !current.archived || e.revision === current.revision);
  return `<section class="card"><h3>Review history</h3><ol>${
    rows
      .map(
        (e, i) =>
          `<li><b>v${e.revision} · ${esc(labels[e.action])}</b><small>${esc(e.at)} · ${esc(e.context)}</small><p>${esc(e.note)}</p>${btn('locate:' + i, 'Show this view', 'text')}</li>`,
      )
      .join('') || '<li>No feedback recorded.</li>'
  }</ol></section>`;
}
function neighbours() {
  const rows = visible(),
    i = rows.indexOf(current);
  const control = (row, label) =>
    row ? btn('select:' + key(row), label, 'text') : btn('none', label, 'text', 'disabled');
  if (i < 0) return '<small>Selected design outside the current filter.</small>';
  return (
    control(rows[i - 1], '‹ Previous item') +
    '<small>' +
    (i + 1) +
    ' / ' +
    rows.length +
    '</small>' +
    control(rows[i + 1], 'Next item ›')
  );
}
function detail() {
  if (!current) return '<div class="card">No proposals in this section.</div>';
  const s = active(),
    old = current !== preview || current.archived;
  const earlier = model.records.filter((r) => r.id === current.id && r.revision < current.revision);
  const allow = !old && !s.blocked && s.status === 'pending';
  return `<div class="row title"><div><div class="kicker">${esc(current.id)} / Version ${preview.revision}</div>
    <h2>${esc(preview.title)}</h2></div>
    ${allow ? btn('approve', '✓ Approve', 'primary', draft().action !== 'comment' ? 'disabled' : '') : titleState(old ? 'Archived' : s.status)}</div>
    <div class="row" id="neighbours">${neighbours()}</div>
    <p>${esc(preview.question)}</p>
    <div class="review"><div class="card">
    ${earlier.length ? `<div class="pair">${[current, ...earlier].map((r) => chip('compare:' + key(r), r === current ? 'Current' : 'Version ' + r.revision, r === preview)).join('')}</div>` : ''}
    <div id="view">${display()}</div></div>
    <div>${old ? '<div class="card">Read-only revision</div>' : notePanel()}${renderHistory()}</div></div>
    <dialog id="large" aria-label="Enlarged illustration"></dialog>`;
}
function render() {
  if (halted) return;
  el('tabs').innerHTML = Object.entries(tabs)
    .map(([id, title]) => chip('tab:' + id, title, id === section))
    .join('');
  if (section === 'checks') {
    renderChecks();
    return;
  }
  el('app').innerHTML =
    `<div class="layout"><aside class="card"><h3>${section === 'archive' ? 'Archive' : 'Review queue'}</h3>
    <input id="search" type="search" aria-label="Find a design" placeholder="Find a design" value="${esc(query)}">
    ${
      section === 'archive'
        ? ''
        : `<select aria-label="Status" id="filter">${[
            'all',
            'pending',
            'approved',
            'changes',
            'investigate',
            'rejected',
          ]
            .map(
              (k) => `<option value="${k}" ${k === filter ? 'selected' : ''}>${labels[k] || 'All statuses'}</option>`,
            )
            .join('')}</select>`
    }
    <div id="list">${sidebar()}</div></aside><div id="detail">${detail()}</div></div>`;
}
function remember() {
  const prev = draft(),
    note = el('note').value,
    action = el('action').value;
  drafts.set(key(current), { note, action, context: prev.note.trim() ? prev.context : context() });
  const quick = el('app').querySelector('[data-action="approve"]');
  if (quick) quick.disabled = action !== 'comment';
  el('list').innerHTML = sidebar();
  el('anchor').textContent = draft().context;
  el('problem').textContent =
    action !== 'comment' ? 'Switch to Comment to re-enable approval on a pending design.' : '';
}
async function submit(positive) {
  if (busy || current !== preview || current.archived || section === 'checks') return;
  const s = active(),
    d = draft();
  if (positive && (s.blocked || s.status !== 'pending' || d.action !== 'comment')) return;
  if (!positive && !d.note.trim()) {
    el('problem').textContent = 'Add a note first.';
    return;
  }
  const intent = {
    id: s.id,
    revision: s.revision,
    digest: s.digest,
    version: s.version,
    action: positive ? 'approved' : d.action,
    note: positive ? '' : d.note,
    context: positive ? context() : d.context,
  };
  const fingerprint = JSON.stringify(intent);
  const nonce =
    d.fingerprint === fingerprint
      ? d.nonce
      : Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('');
  drafts.set(key(current), { ...d, fingerprint, nonce });
  busy = true;
  const fields = Array.from(document.querySelectorAll('button,input,textarea,select')).filter((f) => !f.disabled);
  for (const field of fields) field.disabled = true;
  flash('Saving…');
  try {
    await request('/_workspace/decision', { ...intent, key: nonce });
    const updated = await request('/_workspace/data');
    if (
      updated.candidate !== model.candidate ||
      updated.graph !== model.graph ||
      updated.stage !== model.stage ||
      !updated.states.some(
        (t) =>
          t.id === s.id && t.digest === s.digest && t.revision === s.revision && !t.archived && t.version > s.version,
      )
    )
      throw Error('stale');
    model = updated;
    const matched = model.records.find((r) => r.digest === s.digest);
    if (!matched || matched.archived) throw Error('stale');
    if (!positive || !d.note.trim()) drafts.delete(key(current));
    current = preview = matched;
    filter = 'all';
    render();
    flash(
      active().blocked
        ? 'On hold. See the review history.'
        : positive
          ? 'Design approved. Implementation is checked separately.'
          : 'Feedback recorded.',
    );
  } catch {
    if (!halted) {
      for (const field of fields) field.disabled = false;
      flash('Save not confirmed. Preserve your note and check the history before trying again.', true);
    }
  } finally {
    busy = false;
  }
}

function routePicker() {
  return (
    model.routes
      .filter((r) => r.route.toLowerCase().includes(query.toLowerCase()))
      .map((r) => btn('route:' + r.route, r.route + ' · ' + r.count, '', `aria-pressed="${route === r.route}"`))
      .join('') || '<p>No matching pages.</p>'
  );
}
function renderChecks() {
  const rows = packet?.rows || [];
  const counts = packet?.counts;
  const target = rows.find((t) => t.id === selection);
  const links = packet
    ? `<h2>${esc(route)}</h2><p>${counts.pending} pending · ${counts.hold} on hold · ${counts.provisional} reviewed provisionally</p>
  <a href="${esc(route)}" target="_blank" rel="noopener noreferrer">Open actual candidate page ↗</a>
  ${btn('refresh', 'Refresh checks', 'text')}
  <p class="fine">Choose the exact item on the candidate page to record a review. Counts cover this page only. Neither completeness nor publication approval is implied.</p>
  <ol>${rows
    .map(
      (t) => `<li><div class="row"><b>${esc(t.kind)}</b>${titleState(t.bucket)}</div>
  <small>${esc(t.anchor || 'Page')} · Version ${t.version}</small>${btn('history:' + t.id, 'History', 'text')}
  ${target === t && history ? `<ol>${history.map((e) => `<li><strong>${esc(e.action)} · ${esc(e.disposition)}</strong><small>${esc(recorded(e.recordedAt))} · ${esc(e.candidate)}</small><p>${esc(e.note)}</p></li>`).join('') || '<li>No history</li>'}</ol>` : ''}</li>`,
    )
    .join('')}</ol>`
    : '<h2>Check an implementation</h2><p>Select a page from the verified candidate. The existing review tools remain on that page.</p>';
  el('app').innerHTML = `<div class="layout"><aside class="card"><h3>${model.routes.length} candidate pages</h3>
   <input type="search" aria-label="Find a page" id="search" value="${esc(query)}" placeholder="Find a route">
   <div id="list">${routePicker()}</div></aside><div class="card" id="detail">${links}</div></div>`;
}
async function inspect(r, target) {
  const n = ++generation;
  if (!model.routes.some((x) => x.route === r)) return;
  flash('Checking the verified candidate…');
  route = r;
  history = selection = packet = undefined;
  renderChecks();
  try {
    const view = await request('/_workspace/page?route=' + encodeURIComponent(r));
    if (n !== generation) return;
    if (
      view.route !== r ||
      view.candidate !== model.candidate ||
      view.graph !== model.graph ||
      view.stage !== model.stage ||
      view.publicationEligible !== false
    )
      throw Error('Changed context');
    if (target && view.rows.some((t) => t.id === target)) {
      const answer = await request('/_review/history?target=' + encodeURIComponent(target));
      if (n !== generation) return;
      if (answer.publicationEligible !== false || !Array.isArray(answer.entries)) throw Error('History unavailable');
      history = answer.entries;
      selection = target;
    }
    packet = view;
    renderChecks();
    flash('');
  } catch {
    if (n === generation) flash('Unable to verify this page. Reload the workspace.', true);
  }
}
function redraw() {
  el('view').innerHTML = display();
  if (el('large')?.open) el('large').innerHTML = figure(true);
  if (el('anchor')) el('anchor').textContent = draft().note.trim() ? draft().context : context();
}
function dispatch(cmd) {
  if (halted || busy || !model) return;
  const index = cmd.indexOf(':'),
    a = index < 0 ? cmd : cmd.slice(0, index),
    v = cmd.slice(index + 1);
  flash('');
  if (a === 'tab') {
    generation++;
    section = v;
    query = '';
    filter = 'all';
    route = packet = history = selection = undefined;
    if (section !== 'checks') choose(visible()[0]);
    render();
    return;
  }
  if (a === 'route') return void inspect(v);
  if (a === 'refresh') return void inspect(route);
  if (a === 'history') return void inspect(route, v);
  if (a === 'select' || a === 'compare') {
    const row = model.records.find((r) => key(r) === v);
    if (!row) return;
    if (a === 'compare') {
      if (current.id !== row.id || row.revision > current.revision) return;
      preview = row;
      state = { phase: 'ed', layer: 'marks', zoom: row.renderer === 'fac-detail', more: false };
    } else choose(row);
    render();
    if (a === 'select' && window.innerWidth < 741) el('detail').scrollIntoView({ block: 'start' });
    return;
  }
  if (a === 'locate') {
    const event = active().history.filter((e) => !current.archived || e.revision === current.revision)[Number(v)];
    const linked = model.records.find((r) => r.id === current.id && r.revision === event?.revision);
    if (!linked) {
      flash('This archived revision is unavailable.', true);
      return;
    }
    preview = linked;
    state = {
      phase: event.context.includes('End-systole') ? 'es' : 'ed',
      layer: event.context.includes('Labels') ? 'labels' : event.context.includes('Clean') ? 'clean' : 'marks',
      zoom: event.context.includes('Detail'),
      more: false,
    };
    render();
    el('detail').scrollIntoView({ block: 'start' });
    return;
  }
  if (a === 'repin') {
    const d = draft();
    drafts.set(key(current), { ...d, context: context() });
    el('anchor').textContent = context();
    return;
  }
  if (a === 'approve' || a === 'save') return void submit(a === 'approve');
  if (a === 'expand') {
    el('large').innerHTML = figure(true);
    el('large').showModal();
    return;
  }
  if (a === 'close') {
    el('large').close();
    return;
  }
  if (a === 'phase') state.phase = v;
  if (a === 'layer') state.layer = v;
  if (a === 'zoom') state.zoom = !state.zoom;
  if (a === 'toggle') state.more = !state.more;
  redraw();
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#view .picture img')) {
    dispatch('expand');
    return;
  }
  const button = e.target.closest('button[data-action]');
  if (button && !button.disabled) dispatch(button.dataset.action);
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'note') remember();
  if (e.target.id === 'search') {
    query = e.target.value;
    el('list').innerHTML = section === 'checks' ? routePicker() : sidebar();
    if (el('neighbours')) el('neighbours').innerHTML = neighbours();
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'action') remember();
  if (e.target.id === 'filter') {
    filter = e.target.value;
    el('list').innerHTML = sidebar();
    if (el('neighbours')) el('neighbours').innerHTML = neighbours();
  }
});
window.addEventListener('pagehide', () => stop('Reload to continue.'));
window.addEventListener('pageshow', (event) => {
  if (event.persisted) window.location.reload();
});
async function start() {
  try {
    [model, images] = await Promise.all([request('/_workspace/data'), request('/_workspace/art')]);
    if (model.publicationEligible !== false || !model.csrf) throw Error('Invalid binding');
    if (images.logo) {
      el('brand').src = images.logo;
      el('brand').hidden = false;
    }
    el('binding').textContent = 'Private staging · ' + model.candidate + ' · No publication controls';
    choose(visible()[0]);
    render();
  } catch {
    stop('Unable to open the private workspace. Check the active staging session.');
  }
}
void start();
