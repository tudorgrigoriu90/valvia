import { pointInPolygon, applyMatrix, inverseMatrix } from '../../core/imaging/geometry';

export function initReviewedAnatomy(root: HTMLElement) {
  const labels = root.querySelector<HTMLElement>('[data-reviewed-anatomy]');
  const practice = root.querySelector<HTMLElement>('[data-reviewed-practice]');
  if (!labels || !practice) return;
  const canvas = root.querySelector<SVGSVGElement>('[data-art-canvas]');
  const frames = [...labels.querySelectorAll<HTMLElement>('[data-label-frame]')];
  const overlays = [...root.querySelectorAll<SVGElement>('[data-overlay-frame]')];
  const allRegions = [...root.querySelectorAll<SVGElement>('[data-region]')];
  const quizzes = [...practice.querySelectorAll<HTMLElement>('[data-quiz-frame]')];
  const level = labels.querySelector<HTMLSelectElement>('[data-label-level]');
  const status = labels.querySelector<HTMLElement>('[data-structure-status]');
  let frame: string | undefined,
    selected: string | undefined,
    mode = 'explore';
  function regionsOn(id: string | undefined) {
    return allRegions.filter((r) => r.closest<SVGElement>('[data-overlay-frame]')?.dataset.overlayFrame === id);
  }
  const refresh = (reason?: string) => {
    for (const panel of frames) panel.hidden = panel.dataset.labelFrame !== frame;
    for (const layer of overlays)
      layer.toggleAttribute('data-hidden', layer.dataset.overlayFrame !== frame || mode !== 'explore');
    for (const region of allRegions) {
      const current = regionsOn(frame).includes(region);
      const active = current && region.dataset.region === selected;
      region.dataset.selected = String(active);
      region.setAttribute('aria-pressed', String(active));
      region.toggleAttribute(
        'data-hidden',
        !current ||
          mode !== 'explore' ||
          level?.value === 'off' ||
          (level?.value === 'essential' && region.dataset.level !== 'essential' && !active) ||
          (level?.value === 'custom' && !active),
      );
    }
    for (const button of labels.querySelectorAll<HTMLButtonElement>('[data-select-region]'))
      button.setAttribute('aria-pressed', String(button.dataset.selectRegion === selected));
    if (status) {
      const visible = regionsOn(frame).find((r) => r.dataset.region === selected);
      status.textContent =
        reason ?? (visible ? 'Selected: ' + (visible.getAttribute('aria-label') ?? '') : 'No structure selected.');
    }
  };
  const highlight = canvas?.querySelector<SVGPolygonElement>('[data-practice-highlight]');
  const practiceCount = practice.querySelector<HTMLElement>('[data-practice-count]');
  const marked = new Set<HTMLElement>();
  let session: HTMLElement[] = [],
    questionIndex = 0;
  const activeQuestion = () => session[questionIndex];
  const feedback = (panel: HTMLElement, message: string) => {
    const target = panel.querySelector<HTMLElement>('[data-quiz-feedback]');
    if (target) target.textContent = message;
  };
  const reveal = (panel: HTMLElement) => {
    const answer = panel.querySelector<HTMLElement>('[data-quiz-answer]');
    if (answer) answer.hidden = false;
  };
  const refreshPractice = () => {
    const active = activeQuestion();
    for (const panel of quizzes) {
      panel.hidden = panel !== active || panel.dataset.quizFrame !== frame || mode !== 'practice';
      const answer = panel.querySelector<HTMLElement>('[data-quiz-answer]');
      if (answer) answer.hidden = true;
      feedback(panel, '');
    }
    const points =
      mode === 'practice' && active?.dataset.quizTask === 'name-highlighted'
        ? regionsOn(frame)
            .find((r) => r.dataset.region === active.dataset.quizRegion)
            ?.querySelector('polygon')
            ?.getAttribute('points')
        : undefined;
    if (highlight) {
      highlight.toggleAttribute('data-hidden', !points);
      highlight.setAttribute('points', points ?? '');
    }
    if (practiceCount)
      practiceCount.textContent = active
        ? `Question ${String(questionIndex + 1)} of ${String(session.length)} · this exact frame`
        : 'No reviewed questions for this frame.';
  };
  const resetPractice = () => {
    session = quizzes.filter((panel) => panel.dataset.quizFrame === frame);
    questionIndex = 0;
    refreshPractice();
  };
  const switchFrame = (id?: string) => {
    const old = regionsOn(frame).find((r) => r.dataset.region === selected);
    frame = id;
    const matches = old?.dataset.structure
      ? regionsOn(id).filter((r) => r.dataset.structure === old.dataset.structure)
      : [];
    selected = matches.length === 1 ? matches[0]?.dataset.region : undefined;
    refresh(
      old && !selected ? 'Selected structure is not uniquely reviewed on this frame. Selection cleared.' : undefined,
    );
    resetPractice();
  };
  const choose = (regionId?: string) => {
    if (mode !== 'explore') return;
    selected = regionsOn(frame).find((r) => r.dataset.region === regionId)?.dataset.region;
    refresh();
  };
  for (const button of labels.querySelectorAll<HTMLButtonElement>('[data-select-region]'))
    button.addEventListener('click', () => {
      choose(button.dataset.selectRegion);
    });
  for (const region of allRegions) {
    region.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        choose(region.dataset.region);
      } else if (e.key === 'Escape') {
        choose();
      }
    });
  }
  // Compute hit testing in the identical original SVG coordinates used for the image and overlays.
  // Never pick one intersecting region arbitrarily; the accessible list supplies an explicit choice.
  canvas?.addEventListener('click', (e) => {
    const question = mode === 'practice' ? activeQuestion() : undefined;
    const spatial = question?.dataset.quizTask === 'find-structure';
    if (!spatial && (mode !== 'explore' || level?.value === 'off' || root.hasAttribute('data-draft-teaching-active')))
      return;
    const m = canvas.getScreenCTM();
    if (!m) return;
    try {
      const p = applyMatrix(inverseMatrix([m.a, m.b, m.c, m.d, m.e, m.f]), { x: e.clientX, y: e.clientY });
      const hits = regionsOn(frame).filter((r) => {
        if (!spatial && r.hasAttribute('data-hidden')) return false;
        const text = r.querySelector('polygon')?.getAttribute('points') ?? '';
        const polygon = text
          .trim()
          .split(/\s+/)
          .map((pair) => {
            const [x, y] = pair.split(',').map(Number);
            return { x: x ?? Number.NaN, y: y ?? Number.NaN };
          });
        return polygon.length >= 3 && pointInPolygon(p, polygon);
      });
      if (spatial) {
        const hit = hits[0];
        if (hits.length > 1) feedback(question, 'Overlapping reviewed regions. Zoom or use manual reveal; no penalty.');
        else if (hit?.dataset.visibility !== 'visible' || hit.dataset.confidence !== 'high')
          feedback(question, 'No unambiguous reviewed target at this location. Try again or reveal the answer.');
        else if (hit.dataset.region === question.dataset.quizRegion) {
          feedback(question, 'Matches the reviewed target.');
          marked.delete(question);
          reveal(question);
        } else {
          feedback(question, 'This is a different confidently reviewed region. Try again or reveal the answer.');
          marked.add(question);
        }
        return;
      }
      if (hits.length > 1) {
        selected = undefined;
        refresh('Regions overlap here. Choose a structure in the labelled list.');
      } else choose(hits[0]?.dataset.region);
    } catch {
      if (spatial) feedback(question, 'Display position unavailable. Use manual reveal.');
      else refresh('Unable to resolve this display position. Use the labelled anatomy list.');
    }
  });
  labels.querySelector('[data-clear-structure]')?.addEventListener('click', () => {
    choose();
  });
  level?.addEventListener('change', () => {
    refresh();
  });
  for (const panel of quizzes) {
    panel.querySelector('[data-quiz-reveal]')?.addEventListener('click', () => {
      reveal(panel);
    });
    panel.querySelector('[data-quiz-retry]')?.addEventListener('click', () => {
      refreshPractice();
    });
    panel.querySelector('[data-quiz-again]')?.addEventListener('click', () => {
      marked.add(panel);
      feedback(panel, 'Marked for another attempt in this session.');
    });
    panel.querySelector('[data-quiz-next]')?.addEventListener('click', () => {
      questionIndex = (questionIndex + 1) % Math.max(1, session.length);
      refreshPractice();
    });
    for (const button of panel.querySelectorAll<HTMLButtonElement>('[data-quiz-choice]'))
      button.addEventListener('click', () => {
        if (panel !== activeQuestion() || mode !== 'practice') return;
        const expected = panel.querySelector('[data-quiz-expected]')?.textContent.trim();
        if (button.dataset.quizChoice === expected && expected) {
          feedback(panel, 'Matches reviewed answer.');
          marked.delete(panel);
          reveal(panel);
        } else if (expected) {
          feedback(panel, 'Different from reviewed answer. Try again or reveal.');
          marked.add(panel);
        }
      });
  }
  practice.querySelector('[data-quiz-retry-marked]')?.addEventListener('click', () => {
    const retry = quizzes.filter((panel) => panel.dataset.quizFrame === frame && marked.has(panel));
    if (retry.length) {
      session = retry;
      questionIndex = 0;
      refreshPractice();
    } else if (practiceCount) practiceCount.textContent = 'No marked questions for this frame.';
  });
  root.addEventListener('imagingframechange', (e) => {
    if (e instanceof CustomEvent) switchFrame((e.detail as { id?: string }).id);
  });
  root.addEventListener('imagingmodechange', (e) => {
    if (e instanceof CustomEvent) {
      mode = (e.detail as { mode?: string }).mode ?? 'explore';
      practice.hidden = mode !== 'practice';
      labels.hidden = mode !== 'explore';
      refresh();
      resetPractice();
    }
  });
  mode = root.querySelector<HTMLButtonElement>('[data-mode][aria-pressed=true]')?.dataset.mode ?? 'explore';
  switchFrame(root.querySelector<HTMLButtonElement>('[data-frame][aria-pressed=true]')?.dataset.frame);
  practice.hidden = mode !== 'practice';
  labels.hidden = mode !== 'explore';
}
const viewer = document.querySelector<HTMLElement>('[data-viewer]');
if (viewer) initReviewedAnatomy(viewer);
