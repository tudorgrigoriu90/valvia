import { addSectionJump, mountPager } from './pager.mjs';
import { presentIllustrations } from './illustration-ready.mjs';

/**
 * Atlas figures, TTE expansion. Use only checked, release-owned SVG fragments.
 * The two slots can surround the acquisition instructions in the article.
 * options.base is the site root including any hosting prefix.
 */
const foundation = (entry) => /^[MS]\d+$/.test(entry.code);
const phasePartners = [1, 0, 4, 5, 2, 3];
const layers = [
  ['clean', 'Clean'],
  ['labels', 'Labels'],
  ['measure', 'Measurements'],
];
const quoted = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value).replace(/[&<>"']/g, (ch) => quoted[ch]);
const count = (index, list) => (list.length < 2 ? '' : `<small>${index + 1} / ${list.length}</small>`);
const button = (key, value, label, on) =>
  `<button type="button" data-vf="${key}" data-option="${value}" aria-pressed="${on}">${esc(label)}</button>`;
const toggle = (key, state, label, activeLabel = label) =>
  button(key, !state[key], state[key] ? activeLabel : label, state[key]);
const group = (name, buttons, style = '') =>
  buttons ? `<div class="vf-set ${style}" role="group" aria-label="${esc(name)}">${buttons}</div>` : '';
const choices = (key, rows, selected, title, skip = -1) =>
  rows.length < 2
    ? ''
    : group(
        title,
        rows.map((row, i) => (i === skip ? '' : button(key, i, row.title, i === selected))).join(''),
        'vf-views',
      );
const modes = (key, selected, title) =>
  group(title, layers.map(([value, name]) => button(key, value, name, selected === value)).join(''), 'vf-modes');

function initial(entry) {
  const v21 = entry.code === 'V21';
  const view = entry.firstView ?? (v21 ? 1 : 0);
  return {
    view,
    partner: entry.code === 'M14' ? phasePartners[view] : view === 0 ? 1 : 0,
    compare: !!entry.compareDefault,
    plane: 'rotated',
    shadow: v21,
    layer: 'measure',
    cursor: true,
    colour: true,
    zoom: false,
    wide: false,
    panel: entry.firstPanel ?? 0,
    signal: 'measure',
    large: false,
  };
}

/** Shared by the preview and the full article. Only authored pairs imply a change
 * to the other slot. A null pair or an independent panel keeps the other image. */
export function figureAt(entry, state, key, index) {
  let { view, panel } = state;
  if (key === 'view') {
    view = index;
    const pair = entry.code === 'M07' ? view : entry.pairs?.[view];
    if (Number.isInteger(pair)) panel = pair;
  } else {
    panel = index;
    if (entry.code === 'M07') view = panel;
    // A switch from acquisition image one (VC) to measurement one (width)
    // needs the downstream PLAX width view, even though both map to panel zero.
    else if (entry.code === 'V16' && panel === 0) view = 1;
    else if (entry.pairs && entry.pairs[view] !== panel) {
      const linked = entry.pairs.indexOf(panel);
      if (linked >= 0) view = linked;
    }
  }
  return { view, panel };
}
export function illustrationTitles(entry, key) {
  if (key === 'view' || entry.code === 'M07') return entry.art.map((a) => a.title);
  return entry.panels.map((p) => p.title);
}

function change(entry, state, key, value) {
  if (!Object.hasOwn(state, key)) throw new Error('Unknown figure control');
  if (key === 'view' || key === 'panel') {
    const next = figureAt(entry, state, key, Number(value));
    if (key === 'view' || next.view !== state.view) {
      if (entry.code === 'M14') state.partner = phasePartners[next.view];
      else if (state.partner === next.view) state.partner = state.view;
      state.zoom = false;
    }
    Object.assign(state, next);
  } else if (typeof state[key] === 'boolean') state[key] = value === 'true';
  else if (typeof state[key] === 'number') state[key] = Number(value);
  else state[key] = value;
}

function svg(vb, markup, alt, prefix, classes = '') {
  // Avoid collisions when comparison panes or additional articles reuse paint IDs.
  if (markup.includes(' id="')) {
    markup = markup
      .replace(/ id="([\w.-]+)"/g, ` id="${prefix}-$1"`)
      .replace(/url\(#([\w.-]+)\)/g, `url(#${prefix}-$1)`);
  }
  return `<svg role="img" aria-label="${esc(alt)}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="${esc(vb)}" preserveAspectRatio="xMidYMid meet" class="${classes}" fill="none" stroke-linecap="round" stroke-linejoin="round"><title>${esc(alt)}</title>${markup}</svg>`;
}

function picture(view, images) {
  if (view.base) return view.base;
  const image = images[view.use || view.frame];
  if (!image?.uri) throw new Error('Missing atlas asset for ' + view.title);
  const [x, y, w, h] = image.vb;
  return `<image x="${x}" y="${y}" width="${w}" height="${h}" xlink:href="${esc(image.uri)}"/>`;
}

function anatomy(view, index, ctx) {
  const { entry, images, state, prefix, base } = ctx;
  const labels = state.layer === 'labels',
    measured = state.layer === 'measure';
  const overlay = labels ? view.labels : measured ? view.marks : '';
  const shade = state.shadow && state.layer !== 'clean' ? view.shadow || '' : '';
  // The RV inflow plate has a separate sector outline above the shadow and
  // a labels layer that stays legible when the shadow is active.
  const body =
    picture(view, images) +
    (view.outline && labels ? shade + overlay : overlay + shade + (measured ? view.outline || '' : ''));
  const vb = state.zoom && view.zoom ? view.zoom : view.vb;
  const classes = [!state.colour && 'vf-no-colour', !state.cursor && 'vf-no-cursor'].filter(Boolean).join(' ');
  const alt = view.title + ' / ' + view.note;
  const frame = view.frame;
  const link =
    view.base || !ctx.viewLinks
      ? ''
      : `<a href="${esc(base)}echo-by-view/tte/${frame.slice(0, 2)}/?frame=${frame}&amp;mode=measurement">Echo by View · ${frame}</a>`;
  const kind = view.base ? 'Teaching schematic' : view.use ? 'Adapted teaching view' : 'Unscaled illustration';
  return `<figure>
    <div class="vf-window${state.wide ? ' vf-enlarged' : ''}"${state.wide ? ' tabindex="0"' : ''}>
      ${svg(vb, body, alt, prefix + '-view-' + index, classes)}
    </div>
    <figcaption>
      <div class="vf-title"><h3>${esc(view.title)}</h3>${count(index, entry.art)}</div>
      <p>${esc(view.note)}</p>
      <div class="vf-meta"><span>${kind}${view.marks.includes('class="flow"') ? ' · Illustrative colour' : ''}</span>${link}</div>
    </figcaption>
  </figure>`;
}

function acquisition(ctx) {
  const { entry, state: s } = ctx;
  const multi =
    entry.art.length > 1 && (!foundation(entry) || ['M03', 'M04', 'M13', 'M14', 'M17', 'S14'].includes(entry.code));
  const paired = multi && s.compare;
  const indices = paired ? [s.view, s.partner] : [s.view];
  const views = indices.map((i) => {
    const a = entry.art[i];
    return a.starting && s.plane === 'starting' ? a.starting : a;
  });
  const has = (name) => s.layer === 'measure' && views.some((a) => a.marks.includes(`class="${name}"`));
  const actions = [
    has('flow') && toggle('colour', s, 'Colour Doppler'),
    has('cursor') && toggle('cursor', s, 'Cursor'),
    s.layer !== 'clean' && views.some((a) => a.shadow) && toggle('shadow', s, 'Acoustic shadow'),
    multi && toggle('compare', s, 'Compare views', 'Single view'),
    views[0].zoom && toggle('zoom', s, 'Detail', 'Full view'),
    toggle('wide', s, 'Enlarge', 'Fit'),
  ]
    .filter(Boolean)
    .join('');
  const planes = indices.some((i) => entry.art[i].starting)
    ? group(
        'RV inflow plane',
        '<strong>RV inflow</strong>' +
          button('plane', 'starting', 'Starting plane', s.plane === 'starting') +
          button('plane', 'rotated', 'Rotated plane', s.plane === 'rotated'),
        'vf-planes',
      )
    : '';
  const partner =
    paired && entry.art.length > 2 && entry.code !== 'M14'
      ? '<div class="vf-with"><strong>Compare with</strong>' +
        choices('partner', entry.art, s.partner, 'Second view', s.view) +
        '</div>'
      : '';
  return `<div class="vf-figures">
    <h2>${entry.kind === 'structure' ? 'Where to measure' : entry.kind === 'atrial' ? 'Where to track' : 'Where to acquire'}</h2>
    ${choices('view', entry.art, s.view, 'Primary view or target')}
    <div class="vf-controls">${modes('layer', s.layer, 'Illustration layer')}${group('View tools', actions)}</div>
    ${planes}${partner}
    ${s.wide ? '<p class="vf-tip">Scroll to inspect the enlarged view.</p>' : ''}
    <div class="${paired ? 'vf-pair' : 'vf-single'}">${views.map((view, i) => anatomy(view, indices[i], ctx)).join('')}</div>
  </div>`;
}

function recording(ctx) {
  const { entry, state: s, prefix } = ctx;
  if (!entry.panels?.length) return '';
  const item = entry.panels[s.panel],
    signal = entry.signals[item.plot];
  const panel = signal.panels[item.panel],
    measured = s.signal === 'measure';
  const showNames = s.signal === 'labels' || (foundation(entry) && measured);
  const drawing =
    signal.bg +
    (showNames ? signal.labels : '') +
    (measured ? panel.marks : '') +
    (s.shadow && s.signal !== 'clean' ? signal.shadow || '' : '');
  const tools =
    (signal.shadow && s.signal !== 'clean' ? toggle('shadow', s, 'Acoustic shadow') : '') +
    toggle('large', s, 'Enlarge', 'Fit');
  const description = panel.title + (measured ? ' / ' + panel.value : '');
  const result = panel.timing
    ? `From ${esc(panel.timing[0])} m/s to ${esc(panel.timing[1])} m/s <b>→ PHT ${esc(panel.timing[2])} ms</b>` +
      (panel.estimate ? `<span class="vf-estimate">${esc(panel.estimate)}</span>` : '')
    : esc(panel.value);
  const reading = measured
    ? `<div class="vf-value"><span>Simulated example</span><strong>${result}</strong></div>
    <p>${esc(panel.note)}</p>${panel.guidance ? `<p class="vf-guidance">${esc(panel.guidance)}</p>` : ''}`
    : '';
  return `<div class="vf-figures">
    <h2>${entry.kind === 'atrial' ? 'Reservoir strain curve' : foundation(entry) ? 'Acquired signal' : 'Signal or worked example'}</h2>
    ${entry.code === 'M07' ? choices('view', entry.art, s.view, 'Annular site') : choices('panel', entry.panels, s.panel, 'Recording or measurement')}
    <div class="vf-controls">${modes('signal', s.signal, 'Recording layer')}${group('Recording tools', tools)}</div>
    ${s.large ? '<p class="vf-tip">Scroll sideways to inspect the example.</p>' : ''}
    <figure>
      <div class="vf-trace${s.large ? ' vf-enlarged' : ''}"${s.large ? ' tabindex="0"' : ''}>
        ${svg(signal.vb || '0 0 1180 630', drawing, description, prefix + '-signal')}
      </div>
      <figcaption>
        <div class="vf-title"><h3>${esc(panel.title)}</h3>${count(s.panel, entry.panels)}</div>
        ${reading}
        <p class="vf-tip">Teaching data · No reference limit implied</p>
      </figcaption>
    </figure>
  </div>`;
}

let instance = 0;
function context(entry, images, options) {
  const rawBase = options.base || '/';
  let end = rawBase.length;
  while (rawBase[end - 1] === '/') end--;
  const base = rawBase.slice(0, end) + '/';
  if (!/^(?:\/(?!\/)|https?:\/\/)/.test(base)) throw new Error('Use an absolute site base');
  const id = String(options.id ?? ++instance).replace(/[^a-zA-Z0-9_-]/g, '-');
  return {
    entry,
    images,
    state: initial(entry),
    prefix: 'vf-' + entry.code + '-' + id,
    base,
    viewLinks: options.viewLinks,
  };
}

/** Initial static markup. Hide inactive controls when scripting is unavailable. */
export function renderFigures(entry, images, options = {}) {
  const ctx = context(entry, images, options);
  return { acquisition: acquisition(ctx), signal: recording(ctx) };
}

// Only the approved renderer vocabulary may enter the active document. The fetched payload
// is independently digest-checked; this boundary rejects unexpected markup rather than silently
// stripping geometry or labels from any drawing. No HTML insertion sink is used.
const htmlTags = new Set([
  'div',
  'h2',
  'h3',
  'button',
  'strong',
  'span',
  'p',
  'small',
  'figure',
  'figcaption',
  'a',
  'b',
]);
const svgTags = new Set([
  'svg',
  'title',
  'path',
  'ellipse',
  'text',
  'rect',
  'g',
  'circle',
  'image',
  'stop',
  'linearGradient',
  'defs',
  'clipPath',
  'tspan',
]);
const commonAttrs = new Set([
  'class',
  'role',
  'aria-label',
  'aria-pressed',
  'data-vf',
  'data-option',
  'type',
  'tabindex',
]);
const svgAttrs = new Set([
  'xmlns',
  'xmlns:xlink',
  'viewBox',
  'preserveAspectRatio',
  'fill',
  'stroke',
  'stroke-linecap',
  'stroke-linejoin',
  'transform',
  'clip-path',
  'id',
  'opacity',
  'd',
  'stroke-width',
  'stroke-dasharray',
  'fill-opacity',
  'stroke-opacity',
  'data-seg',
  'x',
  'y',
  'width',
  'height',
  'rx',
  'ry',
  'cx',
  'cy',
  'r',
  'text-anchor',
  'font-family',
  'font-size',
  'font-weight',
  'x1',
  'x2',
  'y1',
  'y2',
  'offset',
  'stop-color',
]);
function safeAtlasUrl(value, base, image, doc) {
  const local = new URL(base, doc.URL);
  const target = new URL(value, local);
  if (target.origin !== new URL(doc.URL).origin || !target.pathname.startsWith(local.pathname)) return false;
  const path = target.pathname.slice(local.pathname.length);
  if (image) return /^atlas-assets\/[0-9a-f]{64}\.(?:svg|png)$/.test(path) && !target.search && !target.hash;
  return (
    /^echo-by-view\/tte\/\d{2}\/$/.test(path) &&
    !target.hash &&
    [...target.searchParams.keys()].every((key) => key === 'frame' || key === 'mode')
  );
}
function checkedFragment(markup, base, doc) {
  if (!doc.defaultView) throw new Error('Missing Atlas document');
  const parsed = new doc.defaultView.DOMParser().parseFromString(markup, 'text/html');
  if (parsed.head.children.length) throw new Error('Unexpected Atlas document markup');
  for (const element of parsed.body.querySelectorAll('*')) {
    const vector = element.namespaceURI === 'http://www.w3.org/2000/svg';
    if (
      !(vector ? svgTags : htmlTags).has(element.localName) ||
      (!vector && element.namespaceURI !== 'http://www.w3.org/1999/xhtml')
    )
      throw new Error('Unexpected Atlas element');
    for (const attribute of element.attributes) {
      const name = attribute.name,
        value = attribute.value;
      if (name === 'href' || name === 'xlink:href') {
        const image = vector && element.localName === 'image';
        if ((!image && (vector || element.localName !== 'a')) || !safeAtlasUrl(value, base, image, doc))
          throw new Error('Unexpected Atlas URL');
        continue;
      }
      if (!commonAttrs.has(name) && !(vector && svgAttrs.has(name))) throw new Error('Unexpected Atlas attribute');
      if (/url\s*\(/i.test(value) && !/^url\(#[a-zA-Z0-9_.-]+\)$/.test(value))
        throw new Error('Unexpected Atlas paint reference');
    }
  }
  const fragment = doc.createDocumentFragment();
  for (const child of parsed.body.childNodes) fragment.append(doc.importNode(child, true));
  return fragment;
}

/** One picture for the reference reader, using the same artwork and validation
 * as the article without building all of its interactive controls off screen. */
export function readIllustration(doc, entry, images, base, key, index) {
  const view = key === 'view';
  const ctx = context(entry, images, { base, id: 'guide' });
  ctx.state[key] = index;
  const markup = view ? anatomy(entry.art[index], index, ctx) : recording(ctx);
  const fragment = checkedFragment(markup, ctx.base, doc);
  const drawing = fragment.querySelector('figure svg');
  if (!drawing) throw new Error('Missing Atlas drawing');
  return {
    svg: drawing,
    value: fragment.querySelector('.vf-value strong'),
    note: fragment.querySelector('figcaption p')?.textContent ?? '',
    title: fragment.querySelector('figcaption h3')?.textContent ?? '',
  };
}

const mounted = new WeakMap();

/** Mount or replace figures in two separate slots. Returns an event disposer. */
export function mountFigures(root, entry, images, options = {}) {
  const art = root.querySelector('[data-acquisition]'),
    signal = root.querySelector('[data-signal]');
  if (!art) throw new Error('Missing [data-acquisition] slot');
  mounted.get(root)?.();
  const ctx = context(entry, images, options);
  // Keep the selected illustration and enlargement visible. Extra controls remain keyboard accessible.
  function tools(fragment, oldSlot) {
    if (!fragment) return;
    const controls = fragment.querySelector('.vf-controls');
    if (!controls) return;
    const expand = root.ownerDocument.createElement('button');
    expand.type = 'button';
    expand.dataset.openFullscreen = '';
    expand.textContent = 'Full screen';
    if (!options.focused) {
      controls.lastElementChild?.append(expand);
      return;
    }
    const details = root.ownerDocument.createElement('details');
    details.className = 'vf-tools';
    details.open = Boolean(oldSlot.querySelector('.vf-tools[open]'));
    const summary = root.ownerDocument.createElement('summary');
    summary.textContent = 'Illustration tools';
    details.append(summary);
    const size = controls.querySelector('[data-vf="large"],[data-vf="wide"]');
    const bar = root.ownerDocument.createElement('div');
    bar.className = 'vf-toolbar';
    controls.before(bar);
    bar.append(details);
    if (size) bar.append(size);
    bar.append(expand);
    // The focused layout uses the same in-place pager without a second row of tabs.
    for (const choice of fragment.querySelectorAll('.vf-figures > .vf-views')) choice.remove();
    details.append(controls);
  }

  function page(slot, element, key) {
    const partner = key === 'partner';
    const source = partner ? 'view' : key;
    const titles = illustrationTitles(entry, source);
    const which = partner ? 1 : 0;
    mountPager(element, {
      kind: source === 'view' ? 'acquisition' : 'measurement',
      titles,
      index: ctx.state[key],
      onSelect(index) {
        const active = root.ownerDocument.activeElement;
        const direction = active?.dataset?.pageStep;
        if (partner && entry.code === 'M14') update('view', phasePartners[index]);
        else if (partner && index === ctx.state.view) update('view', ctx.state.partner);
        else update(key, index);
        const track = slot.querySelectorAll('.ig-track')[which];
        const focused = track?.querySelector(
          direction === 'previous' ? '[data-page-step="previous"]' : '[data-page-step="next"]',
        );
        focused?.focus({ preventScroll: true });
      },
    });
  }
  function draw(key, refreshBoth = false) {
    const nextArt =
      refreshBoth || !['panel', 'signal', 'large'].includes(key)
        ? checkedFragment(acquisition(ctx), ctx.base, root.ownerDocument)
        : null;
    const nextSignal =
      signal && (!key || ['view', 'shadow', 'panel', 'signal', 'large'].includes(key))
        ? checkedFragment(recording(ctx), ctx.base, root.ownerDocument)
        : null;
    tools(nextArt, art);
    tools(nextSignal, signal);
    nextArt?.querySelectorAll('.vf-window').forEach((el, i) => page(art, el, i ? 'partner' : 'view'));
    const trace = nextSignal?.querySelector('.vf-trace');
    if (trace) page(signal, trace, 'panel');
    if (signal && !art.hidden && entry.panels?.length) {
      // A focused article may put the measurement before the acquisition.
      const measurementFirst = Boolean(art.compareDocumentPosition(signal) & 2);
      const fromArt = nextArt?.querySelector('h2');
      const fromSignal = nextSignal?.querySelector('h2');
      if (fromArt)
        addSectionJump(fromArt, 'signal', measurementFirst, () => {
          update('panel', 0);
          return signal.querySelector('h2');
        });
      if (fromSignal)
        addSectionJump(fromSignal, 'acquisition', !measurementFirst, () => {
          update('view', 0);
          return art.querySelector('h2');
        });
    }
    // Validate both slots before changing either one.
    if (nextArt) {
      art.replaceChildren(nextArt);
      presentIllustrations(art);
    }
    if (signal && nextSignal) {
      signal.replaceChildren(nextSignal);
      signal.hidden = !entry.panels?.length;
      presentIllustrations(signal);
    }
  }
  function update(key, value) {
    const oldView = ctx.state.view;
    change(entry, ctx.state, key, value);
    draw(key, oldView !== ctx.state.view);
    if (key === 'view' || key === 'panel') options.onFigure?.({ view: ctx.state.view, panel: ctx.state.panel }, key);
  }
  function click(event) {
    const slot = event.currentTarget;
    const action = event.target.closest('button[data-vf]');
    if (!action || !slot.contains(action)) return;
    const { vf: key, option } = action.dataset;
    update(key, option);
    const controls = Array.from(slot.querySelectorAll('button[data-vf]')).filter((b) => b.dataset.vf === key);
    const next = controls.find((b) => b.dataset.option === option) || controls[0];
    next?.focus({ preventScroll: true });
  }
  const slots = [art, signal].filter(Boolean);
  const dispose = () => {
    if (mounted.get(root) !== dispose) return;
    for (const slot of slots) {
      slot.removeEventListener('click', click);
      slot.removeAttribute('data-vf-active');
    }
    if (mounted.get(root) === dispose) mounted.delete(root);
  };
  draw();
  for (const slot of slots) {
    slot.setAttribute('data-vf-active', '');
    slot.addEventListener('click', click);
  }
  mounted.set(root, dispose);
  return dispose;
}
