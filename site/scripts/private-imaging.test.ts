// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { validateReviewExport } from '../../core/imaging/review-export';
import type { QueueItem } from '../../core/imaging/review-queue';
function set(html: string, search = '') {
  document.body.innerHTML = html;
  history.replaceState(null, '', '/' + search);
  document.documentElement.dataset.privateAtlasPreview = 'true';
}
function el(selector: string): HTMLElement {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error('test fixture missing ' + selector);
  return found;
}
afterEach(() => {
  vi.resetModules();
  document.body.innerHTML = '';
  delete document.documentElement.dataset.privateAtlasPreview;
});
describe('private review UI controls (DOM simulation, not visual browser verification)', () => {
  it('exports one portable digest-bound note, including after filtering', async () => {
    const html = `<section data-authoring-queue><input data-reviewer><input data-review-date type=date><input data-review-filter><p data-review-count></p><p data-export-status></p><input type=checkbox data-review-signoff><details data-review-item="label:01A" data-digest="abc" data-frame="01A" data-search="PLAX"><select data-review-decision><option value="">No decision</option><option value="changes-requested">Changes</option></select><textarea data-review-comment></textarea><textarea data-review-coordinates></textarea></details><details data-review-item="label:02A" data-digest="def" data-search="A4C"><select data-review-decision><option value="">No decision</option></select></details><button data-review-export>Export</button><textarea data-review-output></textarea><a data-review-download hidden></a></section>`;
    set(html);
    await import('./imaging-review-queue');
    el('[data-review-export]').click();
    expect(el('[data-export-status]').textContent).toContain('required');
    (el('[data-reviewer]') as HTMLInputElement).value = 'Synthetic reviewer';
    (el('[data-review-date]') as HTMLInputElement).value = '2026-12-25';
    (el('[data-review-signoff]') as HTMLInputElement).checked = true;
    el('[data-review-export]').click();
    expect(el('[data-export-status]').textContent).toContain('No decisions');
    (el('[data-review-decision]') as HTMLSelectElement).value = 'changes-requested';
    (el('[data-review-comment]') as HTMLTextAreaElement).value = 'Proposed synthetic change';
    (el('[data-review-coordinates]') as HTMLTextAreaElement).value = 'x=1 y=2';
    (el('[data-review-filter]') as HTMLInputElement).value = 'A4C';
    el('[data-review-filter]').dispatchEvent(new Event('input'));
    expect(el('[data-review-item="label:01A"]').hidden).toBe(true);
    expect(el('[data-review-count]').textContent).toContain('1 records');
    const create = vi.fn(() => 'blob:synthetic');
    const revoke = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
    el('[data-review-export]').click();
    const output = (el('[data-review-output]') as HTMLTextAreaElement).value;
    const queue: QueueItem[] = [
      {
        id: 'label:01A',
        kind: 'label',
        title: 'synthetic',
        state: 'held',
        reason: 'unreviewed',
        owner: 'echo-sme',
        digest: 'abc',
        frame: '01A',
      },
    ];
    const result = validateReviewExport(JSON.parse(output) as unknown, queue);
    expect(result.decisions).toHaveLength(1);
    expect(el('[data-review-download]').hidden).toBe(false);
    expect(create).toHaveBeenCalled();
    el('[data-review-export]').click();
    expect(revoke).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
  it('retains explicit frame association, invalid deep link clears prior method, and rejects invalid mode', async () => {
    set(
      `<section data-viewer data-default-frame="01A"><button data-frame="01A" data-view-box="0 0 100 80" data-asset="/01A.svg" data-alt="Frame A">Frame A</button><button data-frame="01B" data-view-box="-20 5 80 100" data-asset="/01B.svg" data-alt="Frame B">Frame B</button><button data-mode="explore">Explore</button><button data-mode="measure">Measure</button><section data-panel="explore"></section><section data-panel="measure"><section data-candidate-frame="01B" hidden>Candidate exact frame</section><p data-candidate-figure-empty="01B">No placement</p></section><p data-view-status></p><div data-art-stage><svg data-art-canvas><image data-frame-image /></svg></div><a data-method-frames="01B" data-method-url="/method/">Candidate</a><p data-method-hold="01B">Held</p><button data-zoom="in">+</button><button data-zoom="out">−</button><button data-zoom="reset">Reset</button><button data-fullscreen>Fullscreen</button></section>`,
      '?frame=01B&mode=measure',
    );
    await import('./imaging-viewer');
    expect(el('[data-art-canvas]').getAttribute('aria-label')).toBe('Frame B');
    expect(el('[data-art-canvas]').getAttribute('viewBox')).toBe('-20 5 80 100');
    expect(el('[data-method-frames]').hidden).toBe(false);
    expect(el('[data-panel="measure"]').hidden).toBe(false);
    expect(el('[data-candidate-frame]').hidden).toBe(false);
    expect(el('[data-candidate-figure-empty]').hidden).toBe(true);
    el('[data-zoom="in"]').click();
    expect(el('[data-art-canvas]').style.width).toBe('125%');
    el('[data-zoom="out"]').click();
    el('[data-zoom="reset"]').click();
    el('[data-frame="01A"]').click();
    expect(el('[data-candidate-frame]').hidden).toBe(true);
    expect(el('[data-candidate-figure-empty]').hidden).toBe(false);
    expect(el('[data-method-frames]').hidden).toBe(true);
    el('[data-frame="01B"]').click();
    expect((el('[data-method-frames]') as HTMLAnchorElement).href).toContain('fromview=01B');
    history.replaceState(null, '', '/?frame=01B&frame=01A&mode=unknown');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(el('[data-art-canvas]').hasAttribute('hidden')).toBe(true);
    expect(el('[data-candidate-frame]').hidden).toBe(true);
    expect(el('[data-method-frames]').hidden).toBe(true);
    expect(el('[data-panel="explore"]').hidden).toBe(false);
  });
  it('shows draft teaching callouts only in Explore mode for the exact valid frame, never Practice', async () => {
    set(
      `<section data-viewer data-default-frame="01A"><button data-frame="01A" data-view-box="0 0 100 80" data-asset="/a.svg">A</button><button data-frame="01B" data-view-box="0 0 100 80" data-asset="/b.svg">B</button><button data-mode="explore">Explore</button><button data-mode="measure">Measure</button><button data-mode="practice">Practice</button><svg data-art-canvas><image data-frame-image/><g data-draft-label-frame="01A" data-draft-label-hidden><g data-draft-label="synthetic"/></g><g data-draft-label-frame="01B" data-draft-label-hidden/></svg><section data-panel="explore"><button data-draft-label-toggle>Teaching labels</button><p data-draft-label-empty hidden>Empty</p><p data-draft-structure-status></p><button data-draft-structure-clear>Clear</button><div data-draft-label-legend="01A" hidden><button data-draft-select-structure="synthetic">Label legend</button></div><div data-draft-label-legend="01B" hidden></div></section><section data-panel="measure"></section><section data-panel="practice"></section></section>`,
      '',
    );
    await import('./imaging-viewer');
    expect(el('[data-draft-label-frame="01A"]').hasAttribute('data-draft-label-hidden')).toBe(true);
    el('[data-draft-label-toggle]').click();
    expect(el('[data-draft-label-frame="01A"]').hasAttribute('data-draft-label-hidden')).toBe(false);
    expect(el('[data-draft-label-legend="01A"]').hidden).toBe(false);
    el('[data-draft-select-structure]').click();
    expect(el('[data-draft-label]').hasAttribute('data-draft-selected')).toBe(true);
    expect(location.search).toContain('draft-structure=synthetic');
    el('[data-mode="practice"]').click();
    expect(el('[data-draft-label-frame="01A"]').hasAttribute('data-draft-label-hidden')).toBe(true);
    el('[data-frame="01B"]').click();
    el('[data-mode="explore"]').click();
    expect(el('[data-draft-label-frame="01A"]').hasAttribute('data-draft-label-hidden')).toBe(true);
    expect(el('[data-draft-label-empty]').hidden).toBe(false);
    expect(el('[data-draft-structure-status]').textContent).toContain('No highlight inferred');
    expect(location.search).not.toContain('draft-structure');
    history.replaceState(null, '', '/?frame=unknown');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(el('[data-draft-label-legend="01A"]').hidden).toBe(true);
  });
  it('only enables exact allowlisted return links in private review', async () => {
    set(
      '<p data-private-view-return data-private-method="lavi-biplane-adult" hidden><a data-private-view-return-link>Return</a></p>',
      '?fromview=15B',
    );
    document.documentElement.dataset.base = '/valvia/';
    await import('./imaging-return');
    expect(el('[data-private-view-return]').hidden).toBe(false);
    expect((el('[data-private-view-return-link]') as HTMLAnchorElement).href).toContain(
      '/valvia/echo-by-view/tte/15/?frame=15B&mode=measure',
    );
    vi.resetModules();
    set(
      '<p data-private-view-return data-private-method="lavi-biplane-adult" hidden><a data-private-view-return-link>Return</a></p>',
      '?fromview=15B&fromview=16B',
    );
    await import('./imaging-return');
    expect(el('[data-private-view-return]').hidden).toBe(true);
  });
});
