// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

const required = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error('Missing fixture element');
  return value;
};

it('updates reports only with known public anchors and copyable provenance; never includes entered text', async () => {
  document.body.innerHTML = `
    <section class="block" id="measurements">
      <div id="size-23-visit-a"></div><div id="p-eroa"></div>
      <input id="unrelated-input" value="sensitive data">
      <div data-report-context data-report-rows data-report-email="feedback@example.com">
        <a data-report-issue>Report</a><a data-report-email-link>Email</a>
        <details class="report-copy" hidden><textarea readonly></textarea><button data-report-copy>Copy</button><span data-report-status></span></details>
      </div>
    </section>
    <section class="block" id="elsewhere"><div id="p-external"></div></section>
    <div id="minimal" data-report-context><button data-report-copy>Copy</button></div>
    <div id="no-provenance" data-report-context><textarea></textarea><a data-report-issue></a><button data-report-copy></button></div>`;
  const host = required(document.querySelector<HTMLElement>('[data-report-context]'));
  const base = {
    pageUrl: 'https://valvia-echo.se/model/#measurements',
    topic: 'Model',
    section: 'Measurements',
    build: 'validated',
    source: 'Guideline Table 1',
  };
  host.dataset.reportContext = JSON.stringify(base);
  host.dataset.reportRows = JSON.stringify({ 'size-23-visit-a': 'Study 2022 Table 2' });
  required(document.getElementById('minimal')).dataset.reportContext = JSON.stringify(base);
  required(document.getElementById('no-provenance')).dataset.reportContext = JSON.stringify({
    pageUrl: base.pageUrl,
    topic: base.topic,
    section: base.section,
  });
  const issue = required(host.querySelector<HTMLAnchorElement>('[data-report-issue]'));
  const email = required(host.querySelector<HTMLAnchorElement>('[data-report-email-link]'));
  const ref = required(host.querySelector<HTMLTextAreaElement>('textarea'));
  const status = required(host.querySelector<HTMLElement>('[data-report-status]'));
  const copy = required(host.querySelector<HTMLButtonElement>('[data-report-copy]'));
  const writeText = vi.fn<(text: string) => Promise<void>>().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  const hash = (value: string, event = 'hashchange') => {
    history.replaceState(null, '', '#' + value);
    (event === 'valvia:row-selection' ? document : window).dispatchEvent(new Event(event));
  };
  const page = () => new URL(issue.href).searchParams.get('page');
  const source = () => new URL(issue.href).searchParams.get('source');
  await import('./report-ui');
  expect(required(host.querySelector<HTMLElement>('.report-copy')).hidden).toBe(false);
  expect(page()).toBe(base.pageUrl);
  expect(source()).toBe(base.source);
  expect(ref.value).toBe(`${base.pageUrl}\nBuild: validated\nSource: Guideline Table 1`);
  expect(required(document.querySelector<HTMLTextAreaElement>('#no-provenance textarea')).value).toBe(base.pageUrl);
  hash('size-23-visit-a', 'valvia:row-selection');
  expect(page()).toBe('https://valvia-echo.se/model/#size-23-visit-a');
  expect(source()).toBe('Study 2022 Table 2');
  expect(decodeURIComponent(email.href)).toContain('Source: Study 2022 Table 2');
  copy.click();
  await vi.waitFor(() => {
    expect(status.textContent).toBe('Reference copied.');
  });
  expect(writeText).toHaveBeenLastCalledWith(ref.value);
  hash('p-eroa', 'pageshow');
  expect(page()).toBe('https://valvia-echo.se/model/#p-eroa');
  expect(source()).toBe(base.source);
  hash('p-external');
  expect(page()).toBe(base.pageUrl);
  hash('unrelated-input');
  expect(page()).toBe(base.pageUrl);
  hash('toString');
  expect(page()).toBe(base.pageUrl);
  hash('potential-private-text');
  expect(page()).toBe(base.pageUrl);
  expect(issue.href + email.href + ref.value).not.toMatch(/sensitive data|potential-private-text|unrelated-input/);
  writeText.mockRejectedValueOnce(new Error('clipboard denied'));
  copy.click();
  await vi.waitFor(() => {
    expect(status.textContent).toBe('Select and copy the public reference above.');
  });
  expect(document.activeElement).toBe(ref);
  expect(ref.selectionStart).toBe(0);
  expect(ref.selectionEnd).toBe(ref.value.length);
  required(document.querySelector<HTMLButtonElement>('#minimal button')).click();
  required(document.querySelector<HTMLButtonElement>('#no-provenance button')).click();
  expect(writeText.mock.calls).toHaveLength(2);
});
