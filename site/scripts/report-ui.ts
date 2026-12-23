import { reportIssueUrl, reportMailto, type ReportContext } from '../../core/site/report';

for (const node of document.querySelectorAll<HTMLElement>('[data-report-context]')) {
  const base = JSON.parse(node.dataset.reportContext ?? '{}') as ReportContext;
  const rows = JSON.parse(node.dataset.reportRows ?? '{}') as Record<string, string>;
  const input = node.querySelector<HTMLTextAreaElement>('textarea');
  const issue = node.querySelector<HTMLAnchorElement>('[data-report-issue]');
  const email = node.dataset.reportEmail;
  const emailLink = node.querySelector<HTMLAnchorElement>('[data-report-email-link]');
  const status = node.querySelector<HTMLElement>('[data-report-status]');
  function update(): void {
    const hash = location.hash.slice(1);
    // Only known, build-generated public anchors and source locators can enter a report.
    const source = Object.hasOwn(rows, hash) ? rows[hash] : undefined;
    const context = { ...base };
    if (source !== undefined) {
      context.pageUrl = new URL('#' + hash, base.pageUrl).href;
      context.source = source;
    } else {
      const row = document.getElementById(hash);
      const section = node.closest('section.block');
      if (row && hash.startsWith('p-') && section?.contains(row))
        context.pageUrl = new URL('#' + hash, base.pageUrl).href;
    }
    if (issue) issue.href = reportIssueUrl(context);
    if (email && emailLink) emailLink.href = reportMailto(email, context);
    if (input)
      input.value = [
        context.pageUrl,
        context.build ? 'Build: ' + context.build : '',
        context.source ? 'Source: ' + context.source : '',
      ]
        .filter(Boolean)
        .join('\n');
  }
  update();
  const copy = node.querySelector<HTMLElement>('.report-copy');
  if (copy) copy.hidden = false;
  window.addEventListener('hashchange', update);
  document.addEventListener('valvia:row-selection', update);
  window.addEventListener('pageshow', update);
  node.querySelector('[data-report-copy]')?.addEventListener('click', () => {
    if (!input || !status) return;
    void (async () => {
      try {
        await navigator.clipboard.writeText(input.value);
        status.textContent = 'Reference copied.';
      } catch {
        input.focus();
        input.select();
        status.textContent = 'Select and copy the public reference above.';
      }
    })();
  });
}
