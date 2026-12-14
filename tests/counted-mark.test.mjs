// The quiz letter and agenda number the style sheet counts (countedMark, src/js/03-helpers-slide-refs.js), read by the lesson buttons and the reading text.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { countedMarkText, countedMark } = load([['countedMarkText', '03-helpers-slide-refs.js'], ['countedMark', '03-helpers-slide-refs.js']]);

/** A stub element: its text, which selectors it matches, its host and the host's siblings. */
function mark(text, selectors, host, siblings) {
  const element = { textContent: text, matches: s => selectors.includes(s), parentNode: host, closest: () => host };
  return Object.assign(element, { siblings });
}
function row(kind, count, at, text) {
  const hostSel = kind === 'quiz' ? '.card' : '.agenda-item';
  const host = { matches: s => s === hostSel, parentNode: null };
  const nodes = Array.from({ length: count }, (_, i) => (i === at ? host : { matches: s => s === hostSel }));
  host.parentNode = { children: nodes };
  return mark(text, kind === 'quiz' ? ['.quiz-answers > .card > b'] : ['.agenda-number'], host);
}

test('letters and numbers by position', () => {
  assert.equal(countedMarkText('quiz', 0), 'A');
  assert.equal(countedMarkText('quiz', 3), 'D');
  assert.equal(countedMarkText('quiz', 26), 'AA');
  assert.equal(countedMarkText('agenda', 0), '01');
  assert.equal(countedMarkText('agenda', 11), '12');
});

test('an empty quiz letter or agenda number is counted, a typed one stays', () => {
  assert.equal(countedMark(row('quiz', 4, 2, '')), 'C');
  assert.equal(countedMark(row('agenda', 5, 4, '  ')), '05');
  assert.equal(countedMark(row('quiz', 4, 2, 'Z')), 'Z');
});

test('any other empty element has no mark', () => {
  assert.equal(countedMark(mark('', [], null)), '');
});
