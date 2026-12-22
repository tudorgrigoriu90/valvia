/** Independent branch panels for an explicitly multi-selection opening. */
import { chooseParallelStart, rankParallelOutcomes } from '../../core/content/parallel-start';

function init(root: HTMLElement): void {
  const inputs = [...root.querySelectorAll<HTMLInputElement>('[data-parallel-choice]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[data-parallel-panel]')];
  const status = root.querySelector<HTMLElement>('[data-parallel-status]');
  const summary = root.querySelector<HTMLElement>('[data-parallel-summary]');
  const resultList = root.querySelector<HTMLOListElement>('[data-parallel-results]');
  const proceed = root.querySelector<HTMLButtonElement>('[data-parallel-continue]');
  const reset = root.querySelector<HTMLButtonElement>('[data-parallel-reset]');
  const exclusive = root.dataset.exclusive ?? '';
  const priority = (root.dataset.outcomeOrder ?? '').split(' ');
  const independentTarget = root.dataset.independentTarget;
  const independentPanel = panels.find((panel) => panel.dataset.parallelPanel === independentTarget);
  const gateOutcome = root.dataset.gateOutcome;
  const gateRequires = root.dataset.gateRequires;
  const gateWarning = root.querySelector<HTMLElement>('[data-parallel-gate-warning]');
  let selected: string[] = [];
  const qualifierChoices = [...root.querySelectorAll<HTMLInputElement>('[data-parallel-qualifier-choice]')];
  const qualifierText = (): string | undefined =>
    (qualifierChoices.find((choice) => choice.checked) ?? qualifierChoices[0])?.dataset.parallelQualifierChoice;
  const qualifierNote = (detail: string): HTMLParagraphElement => {
    const note = document.createElement('p');
    note.className = 'dt-detail';
    note.dataset.parallelQualifierNote = '';
    note.textContent = detail;
    return note;
  };

  const outcomeOf = (panel: HTMLElement): HTMLElement | null =>
    panel.querySelector('[data-dt-path] > [data-dt-kind="outcome"][data-dt-state="end"]');
  const summarize = (): void => {
    if (summary === null || resultList === null) return;
    const qualifier = qualifierText();
    // Remove old contextual text from both active cards and pooled cards before recomputing.
    for (const note of root.querySelectorAll('[data-parallel-qualifier-note]')) note.remove();
    const prerequisiteMet =
      independentPanel !== undefined && outcomeOf(independentPanel)?.dataset.dtNode === gateRequires;
    let blocked = false;
    const results = panels.flatMap((panel) => {
      const card = panel.hidden ? null : outcomeOf(panel);
      if (card === null) return [];
      if (gateOutcome !== undefined && card.dataset.dtNode === gateOutcome) {
        card.hidden = !prerequisiteMet;
        blocked ||= card.hidden;
        if (card.hidden) return [];
      }
      if (qualifier !== undefined) card.append(qualifierNote(qualifier));
      return [{ outcome: card.dataset.dtNode ?? '', panel, card }];
    });
    resultList.replaceChildren(
      ...rankParallelOutcomes(results, priority).map(({ panel, card }) => {
        const li = document.createElement('li');
        const title = card.querySelector<HTMLElement>('.dt-text');
        const badges = [...card.querySelectorAll<HTMLElement>('.dt-badge')]
          .map((badge) => badge.textContent.trim())
          .join(' · ');
        const link = document.createElement('a');
        link.href = `#${title?.id ?? ''}`;
        link.textContent = `${panel.dataset.parallelLabel ?? ''}: ${title?.textContent.trim() ?? ''}${badges === '' ? '' : ` (${badges})`}`;
        link.addEventListener('click', (event) => {
          event.preventDefault();
          card.focus();
        });
        li.append(link);
        if (qualifier !== undefined) li.append(qualifierNote(qualifier));
        return li;
      }),
    );
    summary.hidden = results.length === 0;
    if (gateWarning !== null) gateWarning.hidden = !blocked;
  };
  const hideAndClear = (panel: HTMLElement): void => {
    panel.hidden = true;
    panel.querySelector('[data-decision-tree]')?.dispatchEvent(new Event('dt-reset'));
  };
  const syncInputs = (): void => {
    for (const input of inputs) input.checked = selected.includes(input.dataset.parallelChoice ?? '');
  };

  for (const input of inputs) {
    input.addEventListener('change', () => {
      const target = input.dataset.parallelChoice ?? '';
      const hadOther = selected.some((entry) => entry !== exclusive);
      selected = chooseParallelStart(selected, target, input.checked, exclusive);
      syncInputs();
      for (const panel of panels) {
        if (panel !== independentPanel && !selected.includes(panel.dataset.parallelPanel ?? '') && !panel.hidden)
          hideAndClear(panel);
      }
      if (status !== null) {
        status.textContent =
          target === exclusive && input.checked && hadOther
            ? 'Earlier positive features and their answers were cleared. If any still apply, select the relevant feature instead.'
            : '';
      }
      summarize();
    });
  }
  proceed?.addEventListener('click', () => {
    if (selected.length === 0) {
      if (status !== null)
        status.textContent = 'Select at least one feature or the explicit alternative before continuing.';
      inputs[0]?.focus();
      return;
    }
    if (status !== null) status.textContent = '';
    const newlyOpened = panels.filter((panel) => panel.hidden && selected.includes(panel.dataset.parallelPanel ?? ''));
    for (const panel of newlyOpened) panel.hidden = false;
    summarize();
    newlyOpened[0]?.querySelector<HTMLElement>('[data-dt-path] > .dt-card')?.focus();
  });
  const resetAll = (): void => {
    selected = [];
    if (qualifierChoices[0] !== undefined) qualifierChoices[0].checked = true;
    syncInputs();
    for (const panel of panels) {
      if (panel === independentPanel) {
        panel.querySelector('[data-decision-tree]')?.dispatchEvent(new Event('dt-reset'));
      } else {
        hideAndClear(panel);
      }
    }
    if (status !== null) status.textContent = '';
    summarize();
  };
  reset?.addEventListener('click', () => {
    resetAll();
    inputs[0]?.focus();
  });
  root.addEventListener('dt-reset', (event) => {
    if (event.target === root) resetAll();
  });
  for (const choice of qualifierChoices) choice.addEventListener('change', summarize);
  root.addEventListener('dt-change', summarize);
  syncInputs();
  root.hidden = false;
  const whole = root.closest('figure')?.querySelector<HTMLDetailsElement>('[data-dt-whole]');
  if (whole !== undefined && whole !== null) whole.open = false;
}

for (const root of document.querySelectorAll<HTMLElement>('[data-parallel-tree]')) init(root);
