/** Browser-local export. No storage, network submission, patient data or approval side effect. */
export function initReviewQueue(root: HTMLElement) {
  const items = [...root.querySelectorAll<HTMLElement>('[data-review-item]')];
  const filter = root.querySelector<HTMLInputElement>('[data-review-filter]');
  const count = root.querySelector<HTMLElement>('[data-review-count]');
  const status = root.querySelector<HTMLElement>('[data-export-status]');
  const output = root.querySelector<HTMLTextAreaElement>('[data-review-output]');
  const download = root.querySelector<HTMLAnchorElement>('[data-review-download]');
  let objectUrl: string | undefined;
  filter?.addEventListener('input', () => {
    const query = filter.value.trim().toLowerCase();
    items.forEach((item) => {
      item.hidden = !item.dataset.search?.toLowerCase().includes(query);
    });
    if (count) count.textContent = String(items.filter((item) => !item.hidden).length) + ' records';
  });
  root.querySelector<HTMLButtonElement>('[data-review-export]')?.addEventListener('click', () => {
    const reviewer = root.querySelector<HTMLInputElement>('[data-reviewer]')?.value.trim();
    const date = root.querySelector<HTMLInputElement>('[data-review-date]')?.value;
    const signed = root.querySelector<HTMLInputElement>('[data-review-signoff]')?.checked;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (download) download.hidden = true;
    if (output) output.value = '';
    if (!reviewer || !date || !signed) {
      if (status) status.textContent = 'Reviewer, date and explicit sign-off are required.';
      return;
    }
    const decisions = items.flatMap((item) => {
      const disposition = item.querySelector<HTMLSelectElement>('[data-review-decision]')?.value;
      if (!disposition) return [];
      return [
        {
          id: item.dataset.reviewItem,
          digest: item.dataset.digest,
          disposition,
          comment: item.querySelector<HTMLTextAreaElement>('[data-review-comment]')?.value.trim() ?? '',
          coordinateNotes: item.querySelector<HTMLTextAreaElement>('[data-review-coordinates]')?.value.trim() ?? '',
        },
      ];
    });
    if (!decisions.length) {
      if (status) status.textContent = 'No decisions selected. Nothing exported.';
      return;
    }
    const content = JSON.stringify(
      { schemaVersion: 1, reviewer, date, signoff: 'review-notes-only', decisions },
      null,
      2,
    );
    if (output) output.value = content;
    if (download && typeof URL.createObjectURL === 'function') {
      objectUrl = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
      download.href = objectUrl;
      download.hidden = false;
    }
    if (status) status.textContent = String(decisions.length) + ' decisions prepared. Save or copy the JSON.';
  });
}
const root = document.querySelector<HTMLElement>('[data-authoring-queue]');
if (root) initReviewQueue(root);
