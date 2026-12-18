// Round 252 presenting: a talk version's own times (versionTimes keeps only its slides, as whole seconds) and its thin Run of show bar (versionBarParts: chapters by plan and by the last run);
// S4's words before the first Next; S5 speakers.planOf is gone.
// node --test tests/present-252.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo as read } from './helpers.mjs';

const { versionTimes, versionBarParts } = load([['versionTimes', '10-timer.js'], ['versionBarParts', '10-timer.js']]);

test('versionTimes: only the version\'s slides, whole seconds from 0 to 36000; the rest is dropped', () => {
  assert.deepEqual(plain(versionTimes({ title: 20.4, 'what-if': 61, race: 90, cockpit: -1, share: 40000, next: Number.NaN }, ['title', 'what-if', 'cockpit', 'share', 'next'])), { title: 20, 'what-if': 61 });
  assert.deepEqual(plain(versionTimes(null, ['title'])), {});
  assert.deepEqual(plain(versionTimes({ title: 0 }, ['title'])), { title: 0 });
});

test('versionBarParts: chapters are rows of slides with the same title, each with its plan and the run\'s seconds; the scale is the longer total', () => {
  const slides = [{ name: 'a', chapter: 'Welcome', seconds: 20 }, { name: 'b', chapter: 'Welcome', seconds: 40 }, { name: 'c', chapter: 'Numbers', seconds: 60 }, { name: 'd', chapter: 'Welcome', seconds: 30 }];
  const bar = versionBarParts(slides, { a: { ms: 25400 }, c: { ms: 90000 }, x: { ms: 5000 } });
  assert.deepEqual(plain(bar.chapters), [{ title: 'Welcome', planSeconds: 60, runSeconds: 25 }, { title: 'Numbers', planSeconds: 60, runSeconds: 90 }, { title: 'Welcome', planSeconds: 30, runSeconds: 0 }]);
  assert.equal(bar.planSeconds, 150);
  assert.equal(bar.runSeconds, 115);
  assert.equal(bar.scale, 150);
  const none = versionBarParts(slides, null);
  assert.equal(none.runSeconds, 0);
  assert.equal(versionBarParts([], null).scale, 1);
});

test('S4: before the first Next the pace line says where the timer starts; S5: speakers.planOf is gone', () => {
  assert.match(read('src/data/ui-texts.html'), /"pace\.waitingForFirstNext": "Planned total \{time\} · the clock starts when you go to slide 2"/);
  assert.doesNotMatch(read('src/js/10-speakers-cues.js'), /\bplanOf\(/);
});

test('the feature: a version\'s times kept in this browser are read before the file\'s, and a rehearsal of a version is written into it', () => {
  const timer = read('src/js/10-timer.js');
  assert.match(timer, /routeKey\(id\) \{ return CONFIG\.storageKeys\.estimates \+ ':' \+ id; \}/);
  assert.match(timer, /Object\.assign\(\{\}, route\.times, talkRoutes\.cleanTimes\(storage\.read\(this\.routeKey\(route\.id\)\)\)\)/);
  assert.match(read('src/js/10-rehearsals.js'), /timePlan\.setMany\(times, undefined, true\)/);
  assert.match(read('src/js/10-rehearsal-view.js'), /timePlan\.setMany\(averages, [^\n]*, true\)/);
});
