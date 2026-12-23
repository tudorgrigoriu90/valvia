// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';

const required = <T>(value: T | null | undefined): T => {
  if (value === null || value === undefined) throw new Error('Missing fixture element');
  return value;
};

it('opens and dismisses a local same-build text-only definition, and fails safely on missing downloads or stale data', async () => {
  document.documentElement.dataset.base = '/valvia/';
  document.documentElement.dataset.build = 'version-one';
  document.body.innerHTML = `
    <table><tbody><tr><th>EROA cm²<a href="/valvia/reference-and-methodology/abbreviations-and-glossary/#g-eroa" data-glossary-link="eroa"><span>Definition</span></a></th><td>0.4 cm²</td></tr></tbody></table>
    <a href="#elsewhere" id="ordinary">Ordinary</a><a href="#no-key" data-glossary-link="">Empty key</a>`;
  const link = required(document.querySelector<HTMLAnchorElement>('[data-glossary-link="eroa"]'));
  const target = required(link.querySelector('span'));
  const fetcher = vi.fn<typeof fetch>();
  vi.stubGlobal('fetch', fetcher);
  // jsdom's dialog lifecycle is not implemented consistently; model its browser open attribute/close event.
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', {
    configurable: true,
    value: function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    },
  });
  const click = (node: Element, init: MouseEventInit = {}) =>
    node.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, ...init }));
  const dialog = () => document.querySelector<HTMLDialogElement>('dialog');
  const status = () => dialog()?.querySelector('[role="status"]')?.textContent;
  const close = () => dialog()?.querySelector('button')?.click();
  const response = (html: string) => new Response(html, { status: 200 });
  const html =
    '<html data-build="version-one"><body><div class="glossary__entry" id="g-eroa"><dt>Effective regurgitant orifice area</dt><dd><span>Area of the effective orifice <b>cm²</b></span><span>Glossary note</span><script>window.injected = true</script><img src="bad"></dd></div></body></html>';
  await import('./glossary-panel');

  click(required(document.getElementById('ordinary')));
  for (const modifier of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }, { shiftKey: true }, { button: 1 }])
    click(link, modifier);
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  event.preventDefault();
  link.dispatchEvent(event);
  expect(fetcher).not.toHaveBeenCalled();
  expect(dialog()).toBeNull();

  fetcher.mockResolvedValueOnce(response(html));
  expect(click(target)).toBe(false);
  expect(status()).toBe('Loading definition…');
  expect(document.activeElement).toBe(dialog()?.querySelector('button'));
  await vi.waitFor(() => {
    expect(dialog()?.querySelector('h2')?.textContent).toBe('Effective regurgitant orifice area');
  });
  expect(fetcher).toHaveBeenLastCalledWith('/valvia/reference-and-methodology/abbreviations-and-glossary/');
  expect(dialog()?.textContent).toContain('Area of the effective orifice cm²');
  expect(dialog()?.textContent).toContain('Use the units and context shown in the originating clinical row.');
  expect(dialog()?.querySelector('script,img,b')).toBeNull();
  expect(dialog()?.querySelector('a')?.href).toBe(link.href);
  expect(document.querySelector('td')?.textContent).toBe('0.4 cm²');
  close();
  expect(dialog()).toBeNull();
  expect(document.activeElement).toBe(link);

  for (const failure of [
    () => fetcher.mockRejectedValueOnce(new Error('offline')),
    () => fetcher.mockResolvedValueOnce(new Response('offline', { status: 503 })),
    () => fetcher.mockResolvedValueOnce(response(html.replace('version-one', 'stale-build'))),
    () => fetcher.mockResolvedValueOnce(response(html.replace('g-eroa', 'not-a-term'))),
    () => fetcher.mockResolvedValueOnce(response(html.replace('glossary__entry', 'wrong-class'))),
  ]) {
    failure();
    click(link);
    await vi.waitFor(() => {
      expect(status()).toContain('Could not load the definition');
    });
    expect(dialog()?.querySelector('a')?.href).toBe(link.href);
    close();
  }

  fetcher.mockResolvedValueOnce(response(html.replace('<dt>Effective regurgitant orifice area</dt>', '')));
  click(link);
  await vi.waitFor(() => {
    expect(status()).toBeUndefined();
  });
  expect(dialog()?.querySelector('h2')?.textContent).toBe('Glossary definition');
  close();

  let finish: ((value: Response) => void) | undefined;
  fetcher.mockImplementationOnce(
    () =>
      new Promise<Response>((resolve) => {
        finish = resolve;
      }),
  );
  click(link);
  close();
  finish?.(response(html));
  await Promise.resolve();
  await Promise.resolve();
  expect(dialog()).toBeNull();

  fetcher.mockResolvedValueOnce(response(html));
  click(link);
  await vi.waitFor(() => {
    expect(dialog()?.textContent).toContain('Glossary note');
  });
  close();
  expect(dialog()).toBeNull();

  // No dialog support: leave the real link usable without starting a fetch.
  const calls = fetcher.mock.calls.length;
  vi.stubGlobal('HTMLDialogElement', undefined);
  click(link, { button: 0 });
  expect(fetcher.mock.calls).toHaveLength(calls);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
