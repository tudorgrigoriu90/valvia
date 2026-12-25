import {
  lesion,
  lesionName,
  parsePair,
  resolvePair,
  reversePair,
  selectCoexisting,
  selectTarget,
  type Pair,
  type Claim,
  type PublicPayload,
} from '../../core/interactions/model';
function safeSourceHref(source: { url?: string; doi?: string }): string | undefined {
  if (source.url) {
    try {
      const u = new URL(source.url);
      if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
    } catch {
      /* use DOI */
    }
  }
  if (source.doi && /^10\.\d{4,9}\/\S+$/.test(source.doi)) return 'https://doi.org/' + source.doi;
  return undefined;
}
function renderClaims(parent: HTMLElement, title: string, claims: Claim[], payload: PublicPayload): void {
  if (!claims.length) return;
  const header = document.createElement('h3');
  header.textContent = title;
  parent.append(header);
  for (const claim of claims) {
    const p = document.createElement('p');
    p.textContent = claim.text;
    parent.append(p);
    const ul = document.createElement('ul');
    for (const cite of claim.citations) {
      const source = payload.sources.find((s) => s.id === cite.sourceId);
      if (!source) continue;
      const li = document.createElement('li');
      const badge = document.createElement('span');
      badge.className = 'interaction-source-type';
      badge.textContent = source.type;
      li.append(badge, ' · ' + source.authors + ' · ' + String(source.year) + ' · ');
      const href = safeSourceHref(source);
      if (href) {
        const a = document.createElement('a');
        a.href = href;
        a.textContent = source.title;
        a.rel = 'noopener noreferrer';
        li.append(a);
      } else li.append(source.title);
      li.append(' · ' + cite.locator);
      ul.append(li);
    }
    parent.append(ul);
  }
}
for (const root of document.querySelectorAll<HTMLElement>('[data-valve-explorer]')) {
  const target = root.querySelector<HTMLSelectElement>('[data-explorer-target]'),
    coexisting = root.querySelector<HTMLSelectElement>('[data-explorer-coexisting]'),
    reverse = root.querySelector<HTMLButtonElement>('[data-explorer-reverse]'),
    reset = root.querySelector<HTMLButtonElement>('[data-explorer-reset]'),
    status = root.querySelector<HTMLElement>('[data-explorer-status]'),
    question = root.querySelector<HTMLElement>('[data-explorer-question]'),
    result = root.querySelector<HTMLElement>('[data-explorer-result]'),
    direct = root.querySelector<HTMLAnchorElement>('[data-explorer-direct]');
  if (!target || !coexisting || !reverse || !reset || !status || !question || !result) continue;
  let payload: PublicPayload;
  try {
    payload = JSON.parse(
      root.dataset.explorerRecords ?? '{"records":[],"sources":[],"parameters":{}}',
    ) as PublicPayload;
  } catch {
    payload = { records: [], sources: [], parameters: {} };
  }
  let pair: Pair = parsePair(new URL(location.href).searchParams);
  const render = () => {
    target.disabled = false;
    target.value = pair.target ?? '';
    coexisting.disabled = !pair.target;
    coexisting.value = pair.coexisting ?? '';
    for (const option of coexisting.options) option.disabled = option.value !== '' && option.value === pair.target;
    const complete = pair.target !== undefined && pair.coexisting !== undefined;
    reverse.disabled = !complete;
    reset.disabled = !pair.target && !pair.coexisting && !pair.error;
    question.hidden = !complete;
    result.replaceChildren();
    if (pair.target && pair.coexisting) {
      question.textContent =
        'How does ' + lesionName(pair.coexisting) + ' affect assessment of ' + lesionName(pair.target) + '?';
      const record = resolvePair(payload.records, pair);
      if (!record)
        status.textContent =
          root.dataset.educationalAvailable === 'true'
            ? 'Open the educational comparison. Clinical review is pending.'
            : 'This interaction has not yet been populated. Clinical review is pending.';
      else {
        status.textContent = 'Clinically reviewed entry. Verify the cited original sources.';
        renderClaims(result, 'Applicability', record.applicability, payload);
        renderClaims(result, 'Impact', [record.impact], payload);
        renderClaims(result, 'Mechanism', [record.mechanism], payload);
        for (const parameter of record.parameters) {
          renderClaims(
            result,
            (payload.parameters[parameter.parameterId] ?? parameter.parameterId) +
              ' · ' +
              parameter.effect.replaceAll('-', ' '),
            [parameter.effectEvidence, parameter.mechanism, parameter.reliability],
            payload,
          );
        }
        renderClaims(result, 'Misleading findings', record.misleadingFindings, payload);
        renderClaims(result, 'Alternative assessment methods', record.alternatives, payload);
        renderClaims(result, 'Conflicting evidence', record.conflictingEvidence, payload);
        renderClaims(result, 'Limitations', record.limitations, payload);
      }
    } else {
      question.textContent = '';
      status.textContent =
        pair.error ?? (pair.target ? 'Choose the coexisting lesion.' : 'Choose the target lesion first.');
    }
    if (direct) {
      const url = new URL(root.dataset.explorerRoute ?? '/valve-interaction-explorer/', location.origin);
      if (pair.target) url.searchParams.set('target', pair.target);
      if (pair.coexisting) url.searchParams.set('coexisting', pair.coexisting);
      direct.href = url.href;
    }
  };
  const change = (next: Pair) => {
    pair = next;
    const url = new URL(location.href);
    url.searchParams.delete('target');
    url.searchParams.delete('coexisting');
    if (pair.target) url.searchParams.set('target', pair.target);
    if (pair.coexisting) url.searchParams.set('coexisting', pair.coexisting);
    render();
    if (url.href !== location.href) {
      try {
        history.pushState(history.state, '', url);
      } catch {
        try {
          history.replaceState(history.state, '', url);
        } catch {
          /* Browser throttling must never leave a stale selection/result. */
        }
      }
    }
  };
  target.addEventListener('change', () => {
    change(selectTarget(pair, lesion(target.value)));
  });
  coexisting.addEventListener('change', () => {
    change(selectCoexisting(pair, lesion(coexisting.value)));
  });
  reverse.addEventListener('click', () => {
    change(reversePair(pair));
  });
  reset.addEventListener('click', () => {
    change({});
    target.focus();
  });
  window.addEventListener('popstate', () => {
    pair = parsePair(new URL(location.href).searchParams);
    render();
  });
  render();
}
