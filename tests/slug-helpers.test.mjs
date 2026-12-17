// Unit test of the shared text helpers (src/js/03-helpers.js): foldAccents, slugWords, and the callers that use them (fileSlug, fileStem, slugOf, dataFileName).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { foldAccents, slugWords, fileSlug, fileStem } = load(['foldAccents', 'slugWords', 'fileSlug', 'fileStem']);
const { slugOf } = load(['slugOf']);
const { dataFileName } = load(['dataFileName']);

test('foldAccents: accents go, other letters stay', () => {
  assert.equal(foldAccents('Équipe été Crème'), 'Equipe ete Creme');
  assert.equal(foldAccents('Ελληνικά'), 'Ελληνικα');
  assert.equal(foldAccents(null), '');
  assert.equal(foldAccents('ﬁn', 'NFKD'), 'fin');
});

test('slugWords: ASCII by default, a wider set when given', () => {
  assert.equal(slugWords('  Key numbers: 2026! '), 'key-numbers-2026');
  assert.equal(slugWords('Überblick'), 'uberblick');
  assert.equal(slugWords('Привет мир'), '');
  assert.equal(slugWords('Привет мир', /[^\p{L}\p{N}]+/gu), 'привет-мир');
});

test('fileSlug, slugOf and dataFileName agree on accents and differ on alphabets', () => {
  assert.equal(fileSlug('Équipe été'), 'equipe-ete');
  assert.equal(slugOf('Équipe été'), 'equipe-ete');
  assert.equal(fileSlug('My Talk!'), 'my-talk');
  assert.equal(slugOf('Ελληνικά λόγια'), 'ελληνικα-λογια');
  assert.equal(dataFileName(['Q3 benchmark', 'Rows'], 'csv'), 'q3-benchmark-rows.csv');
  assert.equal(dataFileName(['Café', 'Rows'], 'csv'), 'cafe-rows.csv');
  assert.equal(dataFileName([], 'csv'), 'data.csv');
});

test('fileStem folds accents and keeps its case', () => {
  assert.equal(fileStem('Café: Q1 / Q2'), 'Cafe-Q1-Q2');
});
