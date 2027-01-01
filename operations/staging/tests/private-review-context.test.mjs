import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JSDOM } from 'jsdom';
import { contextElement, currentContext } from '../review-ui/context.mjs';
function document(html) {
  const doc = new JSDOM(html, { url: 'https://staging.valvia-echo.se/example/' }).window.document;
  for (const el of doc.querySelectorAll('*')) el.getClientRects = () => [{ width: 10, height: 10 }];
  return doc;
}
test('visible review uses exact stable anchor or frame/panel id and rejects ambiguous or hidden context', () => {
  const doc = document(
    '<main><h2 id="one">Heading</h2><figure data-stage-frame-id="view-2"></figure><figure hidden data-stage-frame-id="view-1"></figure><figure data-stage-panel-id="panel-3"></figure><div hidden><p id="hidden">hidden</p></div></main>',
  );
  assert.equal(currentContext(doc, { kind: 'heading', anchor: 'one' }).id, 'one');
  assert.equal(currentContext(doc, { kind: 'heading', anchor: 'hidden' }), undefined);
  assert.equal(currentContext(doc, { kind: 'atlas-frame', anchor: 'view-1' }), undefined);
  const target = { kind: 'atlas-frame', anchor: 'view-2' };
  const old = currentContext(doc, target);
  assert.equal(old.dataset.stageFrameId, 'view-2');
  assert.equal(currentContext(doc, { kind: 'atlas-panel', anchor: 'panel-3' }).dataset.stagePanelId, 'panel-3');
  const next = old.cloneNode();
  old.replaceWith(next);
  assert.notEqual(contextElement(doc, target), old);
  assert.equal(currentContext(doc, target), undefined);
  doc.querySelector('main').append(next.cloneNode());
  assert.equal(contextElement(doc, target), undefined);
});
test('contextual link only matches exact row and method, never alternative or external link', () => {
  const doc = document(
    '<main><div id="r"><a data-method-guides href="/atlas/?method=a">A</a></div><div id="r2"><a data-method-guides href="https://other.invalid/?method=b">B</a></div></main>',
  );
  assert.ok(currentContext(doc, { kind: 'reference-guide', anchor: 'r:a' }));
  assert.equal(currentContext(doc, { kind: 'reference-guide', anchor: 'r:b' }), undefined);
  assert.equal(currentContext(doc, { kind: 'reference-guide', anchor: 'r2:b' }), undefined);
});
