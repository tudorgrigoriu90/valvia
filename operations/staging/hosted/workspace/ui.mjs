/* global document, window */
// valvia-review-workspace. This client cannot publish or post implementation decisions.
const el = (id) => document.getElementById(id);
// Dynamic response data is rendered as text and DOM nodes, never HTML.
function element(tag, css = '', text) {
  const node = document.createElement(tag);
  if (css) node.className = css;
  if (text !== undefined) node.textContent = String(text);
  return node;
}
function group(tag, css, ...children) {
  const node = element(tag, css);
  node.append(...children);
  return node;
}
function btn(action, title, css = '', options = {}) {
  const node = element('button', css, title);
  node.type = 'button';
  node.dataset.action = action;
  node.disabled = Boolean(options.disabled);
  if (options.label) node.setAttribute('aria-label', options.label);
  if (options.pressed !== undefined) node.setAttribute('aria-pressed', String(options.pressed));
  if (options.expanded !== undefined) node.setAttribute('aria-expanded', String(options.expanded));
  return node;
}
const chip = (action, title, current) => btn(action, title, '', { pressed: current });
const ART = Object.freeze({
  ed: '/_workspace/art/ed.svg',
  'ed-zoom': '/_workspace/art/ed-zoom.svg',
  'ed-clean': '/_workspace/art/ed-clean.svg',
  'ed-clean-zoom': '/_workspace/art/ed-clean-zoom.svg',
  'ed-labels': '/_workspace/art/ed-labels.svg',
  'ed-labels-zoom': '/_workspace/art/ed-labels-zoom.svg',
  es: '/_workspace/art/es.svg',
  'es-zoom': '/_workspace/art/es-zoom.svg',
  'es-clean': '/_workspace/art/es-clean.svg',
  'es-clean-zoom': '/_workspace/art/es-clean-zoom.svg',
  'es-labels': '/_workspace/art/es-labels.svg',
  'es-labels-zoom': '/_workspace/art/es-labels-zoom.svg',
});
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
function titleState(s) {
  let css = 'badge';
  if (s === 'approved' || s === 'provisional') css += ' good';
  else if (['changes', 'investigate', 'rejected', 'hold'].includes(s)) css += ' hold';
  return element('span', css, labels[s] || s);
}
function flash(message, error = false) {
  el('status').className = error ? 'error' : '';
  el('status').textContent = message;
}
function stop(message) {
  halted = true;
  model = current = packet = history = undefined;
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
    throw new Error('Access unavailable');
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.disposition || 'unavailable');
  if (halted) throw new Error('Closed');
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
  return rows.length
    ? rows.map((r) =>
        btn(
          'select:' + key(r),
          r.title +
            ' · v' +
            r.revision +
            ' · ' +
            (r.archived ? 'Archived' : labels[model.states.find((t) => t.id === r.id).status]) +
            (drafts.get(key(r))?.note ? ' · Draft' : ''),
          '',
          { pressed: current === r },
        ),
      )
    : [element('p', 'fine', 'No matching records.')];
}
function figure(big = false) {
  const k = state.phase + (state.layer === 'marks' ? '' : '-' + state.layer) + (state.zoom ? '-zoom' : '');
  const img = element('img');
  img.alt = 'RV FAC · ' + phases[state.phase] + ' · ' + layers[state.layer];
  if (!Object.hasOwn(ART, k)) throw new Error('Unverified artwork variant');
  img.src = ART[k];
  return [
    group(
      'div',
      'row',
      group('div', 'pair', ...Object.entries(phases).map(([v, n]) => chip('phase:' + v, n, v === state.phase))),
      element('small', '', (state.phase === 'ed' ? '1' : '2') + ' / 2'),
    ),
    group(
      'div',
      'picture',
      btn('phase:ed', '‹', 'prev', { label: 'Previous illustration', disabled: state.phase === 'ed' }),
      img,
      btn('phase:es', '›', 'next', { label: 'Next illustration', disabled: state.phase === 'es' }),
    ),
    group(
      'div',
      'pair',
      ...Object.entries(layers).map(([v, n]) => chip('layer:' + v, n, v === state.layer)),
      btn('zoom', state.zoom ? 'Full frame' : 'Detail'),
      btn(big ? 'close' : 'expand', big ? 'Close' : 'Enlarge'),
    ),
  ];
}
function display() {
  const nodes = [element('p', '', preview.body)];
  if (preview.renderer.startsWith('fac')) nodes.push(...figure());
  if (preview.renderer === 'library') {
    nodes.push(btn('toggle', 'Aortic stenosis assessment · 3 entry points', 'wide', { expanded: state.more }));
    if (state.more)
      nodes.push(
        group(
          'ol',
          '',
          ...['Severity assessment', 'Discordant findings', 'Further testing'].map((t) => element('li', '', t)),
        ),
      );
  }
  return nodes;
}
function label(forId, text) {
  const node = element('label', '', text);
  node.htmlFor = forId;
  return node;
}
function selectBox(id, accessible, values, selected) {
  const node = element('select');
  node.id = id;
  if (accessible) node.setAttribute('aria-label', accessible);
  for (const k of values) {
    const opt = element('option', '', labels[k] || 'All statuses');
    opt.value = k;
    opt.selected = k === selected;
    node.append(opt);
  }
  return node;
}
function notePanel() {
  const d = draft();
  const note = element('textarea');
  note.id = 'note';
  note.maxLength = 1000;
  note.placeholder = 'Omit patient information and personal identifiers.';
  note.value = d.note;
  const anchor = element('small', '', d.context || context());
  anchor.id = 'anchor';
  const problem = element('div');
  problem.setAttribute('role', 'alert');
  problem.id = 'problem';
  return group(
    'div',
    'card',
    element('h3', '', 'Feedback'),
    element(
      'p',
      'fine',
      'Approve applies to this design alone. Add suggestions as comments. Requests for changes, investigations and rejections place a persistent hold.',
    ),
    label('action', 'Action'),
    selectBox('action', '', ['comment', 'changes', 'investigate', 'rejected'], d.action),
    label('note', 'Note'),
    note,
    anchor,
    btn('repin', 'Use visible view', 'text'),
    btn('save', 'Save feedback', 'wide'),
    element('p', 'fine', 'Unsent drafts stay in memory until you leave this page.'),
    problem,
  );
}
function renderHistory() {
  const rows = active().history.filter((e) => !current.archived || e.revision === current.revision);
  const items = rows.map((e, i) =>
    group(
      'li',
      '',
      element('b', '', 'v' + e.revision + ' · ' + labels[e.action]),
      element('small', '', e.at + ' · ' + e.context),
      element('p', '', e.note),
      btn('locate:' + i, 'Show this view', 'text'),
    ),
  );
  return group(
    'section',
    'card',
    element('h3', '', 'Review history'),
    group('ol', '', ...(items.length ? items : [element('li', '', 'No feedback recorded.')])),
  );
}
function neighbours() {
  const rows = visible(),
    i = rows.indexOf(current);
  const control = (row, title) =>
    row ? btn('select:' + key(row), title, 'text') : btn('none', title, 'text', { disabled: true });
  if (i < 0) return [element('small', '', 'Selected design outside the current filter.')];
  return [
    control(rows[i - 1], '‹ Previous item'),
    element('small', '', i + 1 + ' / ' + rows.length),
    control(rows[i + 1], 'Next item ›'),
  ];
}
function detail() {
  if (!current) return [element('div', 'card', 'No proposals in this section.')];
  const s = active(),
    old = current !== preview || current.archived;
  const earlier = model.records.filter((r) => r.id === current.id && r.revision < current.revision);
  const allow = !old && !s.blocked && s.status === 'pending';
  const status = allow
    ? btn('approve', '✓ Approve', 'primary', { disabled: draft().action !== 'comment' })
    : titleState(old ? 'Archived' : s.status);
  const title = group(
    'div',
    'row title',
    group(
      'div',
      '',
      element('div', 'kicker', current.id + ' / Version ' + preview.revision),
      element('h2', '', preview.title),
    ),
    status,
  );
  const nav = group('div', 'row', ...neighbours());
  nav.id = 'neighbours';
  const view = group('div', '', ...display());
  view.id = 'view';
  const card = element('div', 'card');
  if (earlier.length)
    card.append(
      group(
        'div',
        'pair',
        ...[current, ...earlier].map((r) =>
          chip('compare:' + key(r), r === current ? 'Current' : 'Version ' + r.revision, r === preview),
        ),
      ),
    );
  card.append(view);
  const review = group(
    'div',
    'review',
    card,
    group('div', '', old ? element('div', 'card', 'Read-only revision') : notePanel(), renderHistory()),
  );
  const dialog = element('dialog');
  dialog.id = 'large';
  dialog.setAttribute('aria-label', 'Enlarged illustration');
  return [title, nav, element('p', '', preview.question), review, dialog];
}
function searchBox(placeholder) {
  const input = element('input');
  input.id = 'search';
  input.type = 'search';
  input.setAttribute('aria-label', placeholder);
  input.placeholder = placeholder;
  input.value = query;
  return input;
}
function render() {
  if (halted) return;
  el('tabs').replaceChildren(...Object.entries(tabs).map(([id, title]) => chip('tab:' + id, title, id === section)));
  if (section === 'checks') {
    renderChecks();
    return;
  }
  const aside = group(
    'aside',
    'card',
    element('h3', '', section === 'archive' ? 'Archive' : 'Review queue'),
    searchBox('Find a design'),
  );
  if (section !== 'archive')
    aside.append(
      selectBox('filter', 'Status', ['all', 'pending', 'approved', 'changes', 'investigate', 'rejected'], filter),
    );
  const list = group('div', '', ...sidebar());
  list.id = 'list';
  aside.append(list);
  const panel = group('div', '', ...detail());
  panel.id = 'detail';
  el('app').replaceChildren(group('div', 'layout', aside, panel));
}
function remember() {
  const prev = draft(),
    note = el('note').value,
    action = el('action').value;
  drafts.set(key(current), { note, action, context: prev.note.trim() ? prev.context : context() });
  const quick = el('app').querySelector('[data-action="approve"]');
  if (quick) quick.disabled = action !== 'comment';
  el('list').replaceChildren(...sidebar());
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
      throw new Error('stale');
    model = updated;
    const matched = model.records.find((r) => r.digest === s.digest);
    if (!matched || matched.archived) throw new Error('stale');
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
  const rows = model.routes.filter((r) => r.route.toLowerCase().includes(query.toLowerCase()));
  return rows.length
    ? rows.map((r) => btn('route:' + r.route, r.route + ' · ' + r.count, '', { pressed: route === r.route }))
    : [element('p', '', 'No matching pages.')];
}
function candidateLink(r) {
  // All actual routes are root-relative, verified by the server census. Refuse
  // schemes, traversal, encoded separators, and external destinations again.
  if (typeof r !== 'string' || !/^\/(?:[A-Za-z0-9_-]+\/)*(?:404\.html)?$/.test(r))
    throw new Error('Invalid candidate route');
  const url = new URL(r, window.location.origin);
  if (url.origin !== window.location.origin || url.pathname !== r) throw new Error('Invalid candidate origin');
  const link = element('a', '', 'Open actual candidate page ↗');
  link.href = url.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}
function implementationHistory() {
  const rows = history.map((e) =>
    group(
      'li',
      '',
      element('strong', '', e.action + ' · ' + e.disposition),
      element('small', '', recorded(e.recordedAt) + ' · ' + e.candidate),
      element('p', '', e.note),
    ),
  );
  return group('ol', '', ...(rows.length ? rows : [element('li', '', 'No history')]));
}
function implementationRow(t) {
  const row = group(
    'li',
    '',
    group('div', 'row', element('b', '', t.kind), titleState(t.bucket)),
    element('small', '', (t.anchor || 'Page') + ' · Version ' + t.version),
    btn('history:' + t.id, 'History', 'text'),
  );
  if (t.id === selection && history) row.append(implementationHistory());
  return row;
}
function renderChecks() {
  const list = group('div', '', ...routePicker());
  list.id = 'list';
  const aside = group(
    'aside',
    'card',
    element('h3', '', model.routes.length + ' candidate pages'),
    searchBox('Find a page'),
    list,
  );
  const panel = element('div', 'card');
  panel.id = 'detail';
  if (packet) {
    const c = packet.counts;
    panel.append(
      element('h2', '', route),
      element('p', '', c.pending + ' pending · ' + c.hold + ' on hold · ' + c.provisional + ' reviewed provisionally'),
      candidateLink(route),
      btn('refresh', 'Refresh checks', 'text'),
      element(
        'p',
        'fine',
        'Choose the exact item on the candidate page to record a review. Counts cover this page only. Neither completeness nor publication approval is implied.',
      ),
      group('ol', '', ...packet.rows.map(implementationRow)),
    );
  } else {
    panel.append(
      element('h2', '', 'Check an implementation'),
      element('p', '', 'Select a page from the verified candidate. The existing review tools remain on that page.'),
    );
  }
  el('app').replaceChildren(group('div', 'layout', aside, panel));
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
      throw new Error('Changed context');
    if (target && view.rows.some((t) => t.id === target)) {
      const answer = await request('/_review/history?target=' + encodeURIComponent(target));
      if (n !== generation) return;
      if (answer.publicationEligible !== false || !Array.isArray(answer.entries))
        throw new Error('History unavailable');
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
  el('view').replaceChildren(...display());
  if (el('large')?.open) el('large').replaceChildren(...figure(true));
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
    el('large').replaceChildren(...figure(true));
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
    el('list').replaceChildren(...(section === 'checks' ? routePicker() : sidebar()));
    if (el('neighbours')) el('neighbours').replaceChildren(...neighbours());
  }
});
document.addEventListener('change', (e) => {
  if (e.target.id === 'action') remember();
  if (e.target.id === 'filter') {
    filter = e.target.value;
    el('list').replaceChildren(...sidebar());
    if (el('neighbours')) el('neighbours').replaceChildren(...neighbours());
  }
});
window.addEventListener('pagehide', () => stop('Reload to continue.'));
window.addEventListener('pageshow', (event) => {
  if (event.persisted) window.location.reload();
});
async function start() {
  try {
    model = await request('/_workspace/data');
    if (model.publicationEligible !== false || !model.csrf) throw new Error('Invalid binding');
    el('brand').src = '/_workspace/art/logo.svg';
    el('brand').hidden = false;
    el('binding').textContent = 'Private staging · ' + model.candidate + ' · No publication controls';
    choose(visible()[0]);
    render();
  } catch {
    stop('Unable to open the private workspace. Check the active staging session.');
  }
}
await start();
