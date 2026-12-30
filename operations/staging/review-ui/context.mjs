// The staging renderer adds stable IDs to the actual frame and panel elements.
// Never infer a clinical target from a pager index, caption text or DOM order.
function uniqueId(doc, id) {
  const matches = [...doc.querySelectorAll('[id]')].filter((el) => el.id === id);
  return matches.length === 1 ? matches[0] : undefined;
}
export function contextElement(doc, target) {
  const main = doc.querySelector('main');
  if (!main) return undefined;
  if (target.kind === 'page') return main;
  if (target.kind === 'atlas-frame' || target.kind === 'atlas-panel') {
    const attr = target.kind === 'atlas-frame' ? 'stageFrameId' : 'stagePanelId';
    const selector = target.kind === 'atlas-frame' ? '[data-stage-frame-id]' : '[data-stage-panel-id]';
    const matches = [...main.querySelectorAll(selector)].filter((el) => el.dataset[attr] === target.anchor);
    return matches.length === 1 ? matches[0] : undefined;
  }
  if (target.kind === 'reference-guide') {
    const cut = target.anchor.lastIndexOf(':');
    if (cut < 1) return undefined;
    const row = uniqueId(doc, target.anchor.slice(0, cut));
    const links = [...(row?.querySelectorAll('a[data-method-guides]') ?? [])].filter((link) => {
      const url = new URL(link.href, doc.URL);
      return (
        url.origin === new URL(doc.URL).origin &&
        url.searchParams.getAll('method').length === 1 &&
        url.searchParams.get('method') === target.anchor.slice(cut + 1)
      );
    });
    return links.length === 1 ? links[0] : undefined;
  }
  if (target.kind === 'atlas-instruction') {
    const selector = target.anchor === 'acquisition-instructions' ? '[data-acquire-guide]' : '[data-measure-guide]';
    const matches = main.querySelectorAll(selector);
    return matches.length === 1 ? matches[0] : undefined;
  }
  if (target.kind === 'atlas-method') {
    const matches = [...main.querySelectorAll('[data-stage-method-id]')].filter(
      (el) => el.dataset.stageMethodId === target.anchor,
    );
    return matches.length === 1 ? matches[0] : undefined;
  }
  if (target.kind === 'embedded-atlas') {
    const matches = [...main.querySelectorAll('iframe')].filter((el) => {
      const url = new URL(el.src, doc.URL);
      return url.origin === new URL(doc.URL).origin && url.pathname === '/atlas-assets/' + target.anchor + '.html';
    });
    return matches.length === 1 ? matches[0] : undefined;
  }
  const exact = uniqueId(doc, target.anchor);
  return exact && main.contains(exact) ? exact : undefined;
}
export function displayed(el) {
  if (!el?.isConnected || el.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
  const style = el.ownerDocument.defaultView?.getComputedStyle(el);
  return style?.visibility !== 'hidden' && style?.display !== 'none' && el.getClientRects().length > 0;
}
export function currentContext(doc, target) {
  const el = contextElement(doc, target);
  return displayed(el) ? el : undefined;
}
