// The staging renderer adds stable IDs to the actual frame and panel elements.
// Never infer a clinical target from a pager index, caption text or DOM order.
function uniqueId(doc, id) {
  const matches = [...doc.querySelectorAll('[id]')].filter((el) => el.id === id);
  return matches.length === 1 ? matches[0] : undefined;
}
function uniqueMatch(matches) {
  return matches.length === 1 ? matches[0] : undefined;
}
function atlasPicture(main, target) {
  const attr = target.kind === 'atlas-frame' ? 'stageFrameId' : 'stagePanelId';
  const selector = target.kind === 'atlas-frame' ? '[data-stage-frame-id]' : '[data-stage-panel-id]';
  return uniqueMatch([...main.querySelectorAll(selector)].filter((el) => el.dataset[attr] === target.anchor));
}
function referenceGuide(doc, target) {
  const cut = target.anchor.lastIndexOf(':');
  if (cut < 1) return undefined;
  const row = uniqueId(doc, target.anchor.slice(0, cut));
  return uniqueMatch(
    [...(row?.querySelectorAll('a[data-method-guides]') ?? [])].filter((link) => {
      const url = new URL(link.href, doc.URL);
      return (
        url.origin === new URL(doc.URL).origin &&
        url.searchParams.getAll('method').length === 1 &&
        url.searchParams.get('method') === target.anchor.slice(cut + 1)
      );
    }),
  );
}
function atlasInstruction(main, target) {
  const selector = target.anchor === 'acquisition-instructions' ? '[data-acquire-guide]' : '[data-measure-guide]';
  return uniqueMatch(main.querySelectorAll(selector));
}
function atlasMethod(main, target) {
  return uniqueMatch(
    [...main.querySelectorAll('[data-stage-method-id]')].filter((el) => el.dataset.stageMethodId === target.anchor),
  );
}
function embeddedAtlas(doc, main, target) {
  return uniqueMatch(
    [...main.querySelectorAll('iframe')].filter((el) => {
      const url = new URL(el.src, doc.URL);
      return url.origin === new URL(doc.URL).origin && url.pathname === '/atlas-assets/' + target.anchor + '.html';
    }),
  );
}
export function contextElement(doc, target) {
  const main = doc.querySelector('main');
  if (!main) return undefined;
  switch (target.kind) {
    case 'page':
      return main;
    case 'atlas-frame':
    case 'atlas-panel':
      return atlasPicture(main, target);
    case 'reference-guide':
      return referenceGuide(doc, target);
    case 'atlas-instruction':
      return atlasInstruction(main, target);
    case 'atlas-method':
      return atlasMethod(main, target);
    case 'embedded-atlas':
      return embeddedAtlas(doc, main, target);
    default: {
      const exact = uniqueId(doc, target.anchor);
      return exact && main.contains(exact) ? exact : undefined;
    }
  }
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
