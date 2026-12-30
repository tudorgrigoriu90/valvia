import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalModule } from '../code/module-parity.mjs';

test('alpha diagnostic preserves global names, property names and clinical-like numeric/string data', () => {
  const a = 'import {x as a} from "./fixture.aaaaaaaa.js"; function p(q){return a(q.value)+6} export {p as f};';
  const b = 'import {x as r} from "./fixture.bbbbbbbb.js"; function s(t){return r(t.value)+6} export {s as f};';
  const pa = new Map([['./fixture.aaaaaaaa.js', './fixture.js']]),
    pb = new Map([['./fixture.bbbbbbbb.js', './fixture.js']]);
  const expected = canonicalModule(a, pa);
  assert.equal(expected, canonicalModule(b, pb, false));
  for (const changed of [
    b.replace('t.value', 't.other'),
    b.replace('+6', '+7'),
    b.replace('r(t.value)', 'globalResult(t.value)'),
    b.replace('export {s as f}', 'export {s as g}'),
  ])
    assert.notEqual(expected, canonicalModule(changed, pb, false));
  assert.notEqual(canonicalModule('function f(x){return {x}}'), canonicalModule('function f(y){return {y}}'));
  assert.notEqual(canonicalModule('function f(x){return x}'), canonicalModule('function f(x){return binding0}'));
});
test('raw tagged templates and dynamic code are not ignored', () => {
  assert.notEqual(canonicalModule('tag`\\x61`'), canonicalModule('tag`a`'));
  assert.throws(() => canonicalModule('eval("x")'), /dynamic code/);
});
test('base-path import mapping preserves the actual withBase versus normalizeBase distinction', () => {
  const map = new Map([
    ['./base-path.aaaaaaaa.js', './base-path.js'],
    ['./base-path.bbbbbbbb.js', './base-path.js'],
  ]);
  const a = 'import{n as e}from "./base-path.aaaaaaaa.js";e("/","x")';
  const b = 'import{t as e}from "./base-path.bbbbbbbb.js";e("/","x")';
  assert.equal(canonicalModule(a, map, true), canonicalModule(b, map, false));
  const wrong = a.replace('n as e', 't as e');
  assert.notEqual(canonicalModule(wrong, map, true), canonicalModule(b, map, false));
});
