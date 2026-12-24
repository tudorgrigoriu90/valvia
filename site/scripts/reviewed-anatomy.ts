/** Exact frame label visibility and manual quiz reveal. No scoring from schematic pixels. */
export function initReviewedAnatomy(root: HTMLElement) {
  const labels = root.querySelector<HTMLElement>('[data-reviewed-anatomy]');
  const practice = root.querySelector<HTMLElement>('[data-reviewed-practice]');
  if (!labels || !practice) return;
  const frames = [...labels.querySelectorAll<HTMLElement>('[data-label-frame]')];
  const quizzes = [...practice.querySelectorAll<HTMLElement>('[data-quiz-frame]')];
  const level = labels.querySelector<HTMLSelectElement>('[data-label-level]');
  const status = labels.querySelector<HTMLElement>('[data-structure-status]');
  let frame: string | undefined, selected: string | undefined;
  const refresh = () => {
    for (const panel of frames) {
      panel.hidden = panel.dataset.labelFrame !== frame;
      for (const region of panel.querySelectorAll<SVGElement>('[data-region]')) {
        const active = region.dataset.region === selected;
        region.dataset.selected = String(active);
        region.toggleAttribute(
          'hidden',
          level?.value === 'off' ||
            (level?.value === 'essential' && region.dataset.level !== 'essential' && !active) ||
            (level?.value === 'custom' && !active),
        );
      }
    }
    if (status) status.textContent = selected ? 'Selected exact reviewed region.' : 'No structure selected.';
    for (const panel of quizzes) {
      panel.hidden = panel.dataset.quizFrame !== frame;
      const answer = panel.querySelector<HTMLElement>('[data-quiz-answer]');
      if (answer) answer.hidden = true;
    }
  };
  const switchFrame = (id?: string) => {
    frame = id;
    selected = undefined;
    refresh();
  };
  for (const button of labels.querySelectorAll<HTMLButtonElement>('[data-select-region]'))
    button.addEventListener('click', () => {
      selected = button.dataset.selectRegion;
      refresh();
    });
  for (const region of labels.querySelectorAll<SVGElement>('[data-region]')) {
    region.addEventListener('click', () => {
      selected = region.dataset.region;
      refresh();
    });
    region.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        selected = region.dataset.region;
        refresh();
      } else if (e.key === 'Escape') {
        selected = undefined;
        refresh();
      }
    });
  }
  labels.querySelector('[data-clear-structure]')?.addEventListener('click', () => {
    selected = undefined;
    refresh();
  });
  level?.addEventListener('change', () => {
    refresh();
  });
  for (const panel of quizzes) {
    panel.querySelector('[data-quiz-reveal]')?.addEventListener('click', () => {
      const answer = panel.querySelector<HTMLElement>('[data-quiz-answer]');
      if (answer) answer.hidden = false;
    });
    panel.querySelector('[data-quiz-retry]')?.addEventListener('click', () => {
      const answer = panel.querySelector<HTMLElement>('[data-quiz-answer]');
      if (answer) answer.hidden = true;
    });
  }
  root.addEventListener('imagingframechange', (e) => {
    if (e instanceof CustomEvent) switchFrame((e.detail as { id?: string }).id);
  });
  root.addEventListener('imagingmodechange', (e) => {
    if (e instanceof CustomEvent) {
      const mode = (e.detail as { mode?: string }).mode;
      practice.hidden = mode !== 'practice';
      labels.hidden = mode !== 'explore';
    }
  });
  switchFrame(root.querySelector<HTMLButtonElement>('[data-frame][aria-pressed=true]')?.dataset.frame);
  const mode = root.querySelector<HTMLButtonElement>('[data-mode][aria-pressed=true]')?.dataset.mode;
  practice.hidden = mode !== 'practice';
  labels.hidden = mode !== 'explore';
}
const viewer = document.querySelector<HTMLElement>('[data-viewer]');
if (viewer) initReviewedAnatomy(viewer);
