// Round 304 C: the version asked for in the address (search or hash), what a version switch does at a left-out slide,
// where the talk starts when the hash slide is left out, and the print order with All slides.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, slideStub as slide } from './helpers.mjs';

const { routeFromAddress, routeSwitchLanding } = load(['routeFromAddress', 'routeSwitchLanding'], { URLSearchParams });

test('routeFromAddress: the search wins, then the hash', () => {
  assert.deepEqual(plain(routeFromAddress('?route=v-a', '#intro?route=v-b')), { route: 'v-a', fromHash: false });
  assert.deepEqual(plain(routeFromAddress('', '#intro?route=v-5min')), { route: 'v-5min', fromHash: true });
  assert.deepEqual(plain(routeFromAddress('', '#?route=Short%20talk')), { route: 'Short talk', fromHash: true });
  assert.deepEqual(plain(routeFromAddress('', '#intro?lang=nl&route=v-x')), { route: 'v-x', fromHash: true });
  assert.deepEqual(plain(routeFromAddress('', '#intro')), { route: '', fromHash: false });
  assert.deepEqual(plain(routeFromAddress('', '')), { route: '', fromHash: false });
  assert.deepEqual(plain(routeFromAddress(undefined, undefined)), { route: '', fromHash: false });
});

test('routeSwitchLanding: stay in a slide the version has, else first before the start and ask mid-talk', () => {
  assert.equal(routeSwitchLanding(false, true), 'stay');
  assert.equal(routeSwitchLanding(false, false), 'stay');
  assert.equal(routeSwitchLanding(true, false), 'first');
  assert.equal(routeSwitchLanding(true, true), 'ask');
});

/** The talk's code with slides `names`, a version of `keep` and the page's started state. */
function talk(names, keep) {
  const scenes = names.map(name => slide(name));
  const context = load(['parseJsonOr', 'talkRoutes', 'isSkipped', 'talkPosition', 'nextSlideIndex', 'firstSlideOfTalk'], { scenes, mainSlideCount: names.length, runSkips: new Set(), timePlan: { seconds: [] }, URLSearchParams, state: { currentIndex: 0 }, presenterTimer: { initialized: false } });
  context.talkRoutes.use({ id: 'v-a', name: 'Short', slides: keep, order: false });
  return context;
}

test('startIndex: from the hash, a left-out slide starts on the first slide of the version (once)', () => {
  const { talkRoutes } = talk(['a', 'b', 'c'], ['b', 'c']);
  talkRoutes.fromHash = true;
  assert.equal(talkRoutes.startIndex(0), 1);
  talkRoutes.fromHash = true;
  assert.equal(talkRoutes.startIndex(2), 2);
  assert.equal(talkRoutes.startIndex(0), 0);   // (not from the hash: the slide the address names)
});

test('printOrder: all slides ignore the version; a version prints only its slides', () => {
  const { talkRoutes } = talk(['a', 'b', 'c'], ['c', 'a']);
  assert.deepEqual(plain(talkRoutes.printOrder(false)), [0, 2]);
  assert.deepEqual(plain(talkRoutes.printOrder(true)), [0, 1, 2]);
});

test('Settings › Quick: the Talk version tile is for a copy for viewing, and left out when the file has no versions', () => {
  const pure = load(['QUICK_TILES', 'quickTilesFor']);
  const ids = (presenter, missing) => Array.from(pure.quickTilesFor(pure.QUICK_TILES, presenter, missing), tile => tile[0]);
  assert.ok(ids(false, []).includes('version'));
  assert.ok(!ids(false, ['version']).includes('version'));
  assert.ok(!ids(true, []).includes('version'));
});

test('hashWithoutRoute: choosing a version drops a route that came from the hash, and keeps the slide and other parameters', () => {
  const { hashWithoutRoute } = load(['hashWithoutRoute'], { URLSearchParams });
  assert.equal(hashWithoutRoute('#numbers?route=v-5min'), '#numbers');
  assert.equal(hashWithoutRoute('#numbers?route=v-5min&step=2'), '#numbers?step=2');
  assert.equal(hashWithoutRoute('#numbers'), '#numbers');
  assert.equal(hashWithoutRoute('#print-pdf?white=1'), '#print-pdf?white=1');
  assert.equal(hashWithoutRoute(''), '');
});
