// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { initReviewQueue } from './imaging-review-queue';
const get = (selector: string) => {
  const found = document.querySelector<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(selector);
  if (!found) throw new Error('test fixture missing ' + selector);
  return found;
};
it('loads only matching notes atomically, requires replacement and fresh signoff', () => {
  document.body.innerHTML = `<section data-authoring-queue><input data-reviewer><input data-review-date><input type=checkbox data-review-signoff><p data-export-status></p>
  <details data-review-item="label:01A" data-digest="abc" data-frame="01A" data-title="Synthetic frame"><select data-review-decision><option value="">No decision</option><option value="changes-requested">Changes</option></select><textarea data-review-comment></textarea><textarea data-review-coordinates></textarea></details>
  <textarea data-review-import></textarea><input type=checkbox data-review-replace><button data-review-import-button>Load</button><button data-review-export>Export</button><textarea data-review-output></textarea><textarea data-review-summary></textarea></section>`;
  initReviewQueue(get('[data-authoring-queue]'));
  const note = {
    schemaVersion: 1,
    reviewer: 'Reviewer',
    date: '2026-12-25',
    signoff: 'review-notes-only',
    decisions: [
      {
        id: 'label:01A',
        digest: 'abc',
        disposition: 'changes-requested',
        comment: 'Synthetic change',
        coordinateNotes: 'x=10',
      },
    ],
  };
  get('[data-review-comment]').value = 'Existing note';
  get('[data-review-import]').value = JSON.stringify(note);
  get('[data-review-import-button]').click();
  expect(get('[data-export-status]').textContent).toContain('Unsaved');
  expect(get('[data-review-comment]').value).toBe('Existing note');
  (get('[data-review-replace]') as HTMLInputElement).checked = true;
  get('[data-review-import]').value = JSON.stringify({ ...note, decisions: [{ ...note.decisions[0], digest: 'bad' }] });
  get('[data-review-import-button]').click();
  expect(get('[data-export-status]').textContent).toContain('stale');
  expect(get('[data-review-comment]').value).toBe('Existing note');
  get('[data-review-import]').value = JSON.stringify(note);
  get('[data-review-import-button]').click();
  expect(get('[data-review-comment]').value).toBe('Synthetic change');
  expect(get('[data-export-status]').textContent).toContain('matching notes loaded');
  expect((get('[data-review-signoff]') as HTMLInputElement).checked).toBe(false);
  (get('[data-review-signoff]') as HTMLInputElement).checked = true;
  get('[data-review-export]').click();
  expect(get('[data-review-summary]').value).toContain('Synthetic change');
});
