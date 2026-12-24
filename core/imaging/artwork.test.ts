import { describe, it, expect } from 'vitest';
import { validateArtwork } from './artwork';
const svg = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-51 -4 1260 888" width="1260" height="888">${body}</svg>`;
describe('approved TTE artwork validator', () => {
  it('accepts internal definitions and preserves nonzero origins without mutating bytes', () => {
    const source = svg(
      '<defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient><clipPath id="c"><path d="M0 0 L1 1 Z"/></clipPath></defs><path d="M0 0 L1 1 Z" fill="url(#g)" clip-path="url(#c)"/>',
    );
    expect(validateArtwork(source)).toEqual({ viewBox: [-51, -4, 1260, 888], ids: ['c', 'g'] });
  });
  it.each([
    '<script>alert(1)</script>',
    '<foreignObject/>',
    '<image href="https://example.com/x"/>',
    '<path onload="alert(1)"/>',
    '<path style="fill:red"/>',
    '<path fill="url(https://example.com/x)"/>',
    '<path fill="url(#missing)"/>',
    '<path id="a"/><g id="a"/>',
    '<path fill="url(#paint)"/><g id="paint"/>',
    '<g xmlns="https://evil.example/"/>',
    '<path d="M0 0" transform="translate(0) url(https://evil)"/>',
    '<path fill="url(#x)" stroke="javascript:alert(1)"/><g id="x"/>',
    '<svg viewBox="0 0 1 1"/>',
    '<path opacity="NaN"/>',
    '<title>bad</title><path>text</path>',
  ])('rejects unsafe or invalid fragment %s', (body) => {
    expect(() => validateArtwork(svg(body))).toThrow();
  });
  it('rejects DTD, entities, instructions, missing and invalid viewBox', () => {
    for (const body of [
      '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]>' + svg('<title>&x;</title>'),
      '<?xml-stylesheet href="https://evil.example/x"?>' + svg(''),
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 0 10"/>',
      '<svg xmlns="http://www.w3.org/2000/svg"/>',
      svg('<path/>') + '<svg/>',
    ])
      expect(() => validateArtwork(body)).toThrow();
  });
});
