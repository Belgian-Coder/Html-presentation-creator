// Unit tests of the presenter view's time recovery: chaptersToCut picks the chapters to leave out when the talk runs late.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const { chaptersToCut } = load(['chaptersToCut']);
const chapter = (title, seconds) => ({ title, seconds });
const titles = chapters => plain(chapters).map(item => item.title);

test('chaptersToCut: the smallest sum that wins back the time, in candidate order', () => {
  const list = [chapter('a', 60), chapter('b', 120), chapter('c', 180)];
  assert.deepEqual(titles(chaptersToCut(list, 180)), ['c']);
  assert.deepEqual(titles(chaptersToCut(list, 200)), ['a', 'c']);
  assert.deepEqual(titles(chaptersToCut(list, 1)), ['a']);
});

test('chaptersToCut: the later chapter when two are level', () => {
  assert.deepEqual(titles(chaptersToCut([chapter('a', 60), chapter('b', 60)], 60)), ['b']);
  assert.deepEqual(titles(chaptersToCut([chapter('a', 90), chapter('b', 30), chapter('c', 90)], 90)), ['c']);
});

test('chaptersToCut: all candidates when even all of them are not enough', () => {
  assert.deepEqual(titles(chaptersToCut([chapter('a', 60), chapter('b', 120)], 1000)), ['a', 'b']);
  assert.deepEqual(titles(chaptersToCut([], 10)), []);
});
