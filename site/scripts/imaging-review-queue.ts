import { validateReviewExport } from '../../core/imaging/review-export';
/** Browser-local export. No storage, network submission, patient data or approval side effect. */
export function initReviewQueue(root: HTMLElement) {
  const items = [...root.querySelectorAll<HTMLElement>('[data-review-item]')];
  const filter = root.querySelector<HTMLInputElement>('[data-review-filter]');
  const count = root.querySelector<HTMLElement>('[data-review-count]');
  const status = root.querySelector<HTMLElement>('[data-export-status]');
  const output = root.querySelector<HTMLTextAreaElement>('[data-review-output]');
  const download = root.querySelector<HTMLAnchorElement>('[data-review-download]');
  const summary = root.querySelector<HTMLTextAreaElement>('[data-review-summary]');
  const kind = root.querySelector<HTMLSelectElement>('[data-review-kind]');
  const queue = items.map((i) => ({
    id: i.dataset.reviewItem ?? '',
    digest: i.dataset.digest ?? '',
    ...(i.dataset.frame ? { frame: i.dataset.frame } : {}),
  }));
  let objectUrl: string | undefined;
  const applyFilter = () => {
    const query = filter?.value.trim().toLowerCase() ?? '';
    items.forEach((item) => {
      item.hidden =
        !item.dataset.search?.toLowerCase().includes(query) || (!!kind?.value && item.dataset.kind !== kind.value);
    });
    if (count) count.textContent = String(items.filter((item) => !item.hidden).length) + ' records';
  };
  filter?.addEventListener('input', applyFilter);
  kind?.addEventListener('change', applyFilter);
  root.querySelector<HTMLButtonElement>('[data-review-export]')?.addEventListener('click', () => {
    const reviewer = root.querySelector<HTMLInputElement>('[data-reviewer]')?.value.trim();
    const date = root.querySelector<HTMLInputElement>('[data-review-date]')?.value;
    const signed = root.querySelector<HTMLInputElement>('[data-review-signoff]')?.checked;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    if (download) download.hidden = true;
    if (output) output.value = '';
    if (summary) summary.value = '';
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
    let validated;
    try {
      validated = validateReviewExport(
        { schemaVersion: 1, reviewer, date, signoff: 'review-notes-only', decisions },
        queue,
      );
    } catch (error) {
      if (status) status.textContent = error instanceof Error ? error.message : 'Invalid review notes.';
      return;
    }
    const content = JSON.stringify(validated, null, 2);
    if (summary)
      summary.value = validated.decisions
        .map((r) => {
          const row = items.find((i) => i.dataset.reviewItem === r.id);
          return [row?.dataset.title ?? r.id, r.disposition, r.comment, r.coordinateNotes].filter(Boolean).join(' — ');
        })
        .join('\n');
    if (output) output.value = content;
    if (download && typeof URL.createObjectURL === 'function') {
      objectUrl = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
      download.href = objectUrl;
      download.hidden = false;
    }
    if (status) status.textContent = String(decisions.length) + ' decisions prepared. Save or copy the JSON.';
  });
  root.querySelector<HTMLButtonElement>('[data-review-import-button]')?.addEventListener('click', () => {
    const raw = root.querySelector<HTMLTextAreaElement>('[data-review-import]')?.value ?? '';
    const replace = root.querySelector<HTMLInputElement>('[data-review-replace]')?.checked;
    const dirty = items.some((item) =>
      [...item.querySelectorAll<HTMLSelectElement | HTMLTextAreaElement>('select,textarea')].some((field) =>
        field.value.trim(),
      ),
    );
    if (dirty && !replace) {
      if (status) status.textContent = 'Unsaved review notes exist. Select Replace only if you intend to discard them.';
      return;
    }
    try {
      const validated = validateReviewExport(JSON.parse(raw) as unknown, queue);
      const put = (parent: HTMLElement, selector: string, value: string) => {
        const input = parent.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(selector);
        if (input) input.value = value;
      };
      for (const item of items) {
        const note = validated.decisions.find((d) => d.id === item.dataset.reviewItem);
        put(item, '[data-review-decision]', note?.disposition ?? '');
        put(item, '[data-review-comment]', note?.comment ?? '');
        put(item, '[data-review-coordinates]', note?.coordinateNotes ?? '');
      }
      put(root, '[data-reviewer]', validated.reviewer);
      put(root, '[data-review-date]', validated.date);
      const signoff = root.querySelector<HTMLInputElement>('[data-review-signoff]');
      if (signoff) signoff.checked = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (download) download.hidden = true;
      if (output) output.value = '';
      if (summary) summary.value = '';
      if (status)
        status.textContent =
          String(validated.decisions.length) + ' matching notes loaded. Review them and sign again before exporting.';
    } catch (error) {
      if (status) status.textContent = error instanceof Error ? error.message : 'Import could not be validated.';
    }
  });
}
const root = document.querySelector<HTMLElement>('[data-authoring-queue]');
if (root) initReviewQueue(root);
