// F2: YouTube chapters from the OBS window's take.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { youtubeChapters } = load([['youtubeChapters', '12c-obs-window.js']]);
const rows = list => list.map(([time, name, take = 1]) => ({ take, time, name }));
const title = name => name.replace(/\d$/, '');

test('chapters start at 00:00, join slides of one title and merge short ones, repeatedly', () => {
  const take = rows([[2.4, 'Intro1'], [8, 'Intro2'], [30, 'Data'], [70, 'Aside'], [74, 'Data2'], [3700, '<End>']]);
  assert.equal(youtubeChapters(take, title, 3800), '00:00 Intro\n00:30 Data\n1:01:40 End');
});

test('under 3 chapters of 10 s nothing is made; only the last take counts', () => {
  assert.equal(youtubeChapters(rows([[0, 'A'], [20, 'B']]), title, 100), '');
  assert.equal(youtubeChapters(rows([[0, 'X', 1], [0, 'A', 2], [15, 'B', 2], [30, 'C', 2]]), title, 35), '');
  assert.equal(youtubeChapters(rows([[0, 'X', 1], [0, 'A', 2], [15, 'B', 2], [30, 'C', 2]]), title, 45), '00:00 A\n00:15 B\n00:30 C');
});
