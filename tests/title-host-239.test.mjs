// The translated window title is found where the <title> is, also in a file saved before round 237 (title in the body).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('titleHost: the title\'s own parent (head or body), else the head', () => {
  const head = { name: 'head' }, body = { name: 'body' };
  const host = title => load([['titleHost', '04b-languages.js']], { document: { head, querySelector: () => title } }).titleHost();
  assert.equal(host({ parentElement: head }), head);
  assert.equal(host({ parentElement: body }), body);
  assert.equal(host(null), head);
});
