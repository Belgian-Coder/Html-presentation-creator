// Round 309 code quality: unit tests of pure logic that had none: new and copied slides joining the talk versions
// (editorTalkView.joinActive and joinCopies, src/js/17-editor-routes-view.js), the pace against the time plan
// (paceTracker.deviationMs and status, src/js/10-timer.js), the audience notebook's list (audienceNotebook.items,
// src/js/16c-notebook.js), the asset words of a pasted file (editorCanvas.assetWordsOfFile) and the version change of the address.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A model slide: getAttribute and hasAttribute over a plain object of attributes. */
const slide = (name, attributes = {}) => {
  const all = Object.assign({ 'data-name': name }, attributes);
  return { getAttribute: key => (key in all ? all[key] : null), hasAttribute: key => key in all };
};

/** editorTalkView with a file of slides `names` (backups: names of backup slides) and its versions `routes`; written: what editorRoutes.write got last. */
function talkView(names, routes, active, backups = []) {
  const slides = names.map(name => slide(name, backups.includes(name) ? { 'data-backup': '' } : {}));
  const box = { routes: JSON.parse(JSON.stringify(routes)), written: null };
  const editorRoutes = { routes: () => JSON.parse(JSON.stringify(box.routes)), write(list) { box.routes = list; box.written = list; } };
  const editor = { model: {}, modelScenes: () => slides };
  const context = load(['routePlace', 'routesWithSlides', 'routesWithCopies', 'editorTalkView'], { editor, editorRoutes });
  context.editorTalkView.active = active;
  return { view: context.editorTalkView, box, slideOf: name => slides.find(item => item.getAttribute('data-name') === name) };
}

test('joinActive: new slides join the version you work in, at their place in the file; a backup slide never does', () => {
  const { view, box, slideOf } = talkView(['a', 'b', 'c', 'd', 'x'], [{ id: 'v1', name: 'Short', slides: ['a', 'd'] }], 'v1', ['x']);
  view.joinActive([slideOf('c'), slideOf('x')]);
  assert.deepEqual(plain(box.written[0].slides), ['a', 'd', 'c']);   // (a version in file order takes a new slide at its end)
});

test('joinActive: nothing is written when you work in All slides, when the version is gone or when every new slide is a backup', () => {
  const all = talkView(['a', 'b'], [{ id: 'v1', name: 'Short', slides: ['a'] }], '');
  all.view.joinActive([all.slideOf('b')]);
  assert.equal(all.box.written, null);
  const gone = talkView(['a', 'b'], [{ id: 'v1', name: 'Short', slides: ['a'] }], 'v-gone');
  gone.view.joinActive([gone.slideOf('b')]);
  assert.equal(gone.box.written, null);
  assert.equal(gone.view.active, '', 'a version that is gone takes the editor back to All slides');
  const backup = talkView(['a', 'b'], [{ id: 'v1', name: 'Short', slides: ['a'] }], 'v1', ['b']);
  backup.view.joinActive([backup.slideOf('b'), null]);
  assert.equal(backup.box.written, null);
});

test('joinActive: a version with its own order takes the new slide after its slides that come earlier in the file', () => {
  const { view, box, slideOf } = talkView(['a', 'b', 'c', 'd'], [{ id: 'v1', name: 'Mixed', order: true, slides: ['d', 'a'] }], 'v1');
  view.joinActive([slideOf('b')]);
  assert.deepEqual(plain(box.written[0].slides), ['d', 'a', 'b']);
});

test('joinCopies: a copy joins every version of its original, right after it, with its time; then the version you work in', () => {
  const routes = [
    { id: 'v1', name: 'Short', slides: ['a', 'b'], times: { a: 30 } },
    { id: 'v2', name: 'Long', slides: ['b', 'c'] },
  ];
  const { view, box, slideOf } = talkView(['a', 'a2', 'b', 'c', 'c2'], routes, 'v2');
  view.joinCopies([[slideOf('a'), slideOf('a2')], [slideOf('c'), slideOf('c2')]]);
  assert.deepEqual(plain(box.routes[0]), { id: 'v1', name: 'Short', slides: ['a', 'a2', 'b'], times: { a: 30, a2: 30 } });
  assert.deepEqual(plain(box.routes[1].slides), ['b', 'c', 'c2', 'a2']);   // (c2 after its original; a2, not in v2's original, joins it as the version you work in)
});

test('joinCopies: a file without versions writes nothing; a backup copy joins no version', () => {
  const none = talkView(['a', 'a2'], [], '');
  none.view.joinCopies([[none.slideOf('a'), none.slideOf('a2')]]);
  assert.equal(none.box.written, null);
  const backup = talkView(['a', 'a2'], [{ id: 'v1', name: 'Short', slides: ['a'] }], '', ['a2']);
  backup.view.joinCopies([[backup.slideOf('a'), backup.slideOf('a2')]]);
  assert.equal(backup.box.written, null);
});

/** paceTracker with three planned slides of 60 s each (starting at 0, 60 and 120 s), the timer at `elapsed` s on slide `current`. */
function pace(elapsed, current, { furthest = current, backup = -1, start = 0 } = {}) {
  const starts = [0, 60000, 120000, 180000];
  const context = load(['paceTracker'], {
    CONFIG: { pace: { onTimeMarginMs: 15000, wellBehindMs: 60000 } },
    presenterTimer: { elapsedMs: () => elapsed * 1000 },
    timePlan: { startMs: index => starts[index], durationMs: () => 60000, totalMs: () => 180000 },
    state: { currentIndex: current },
    isBackupSlide: index => index === backup, isSkipped: () => false, talkRoutes: { isLeftOut: () => false },
    laterInTalk: (first, second) => Math.max(first, second),
    clamp: (value, low, high) => Math.min(high, Math.max(low, value)),
    scenes: [{}, {}, {}, {}], mainSlideCount: 3,
  });
  Object.assign(context.paceTracker, { startIndex: start, furthestIndex: furthest });
  return context.paceTracker;
}

test('paceTracker.deviationMs: 0 inside the slide\'s planned time, behind (positive) after its end, ahead (negative) before its start', () => {
  assert.equal(pace(70, 1).deviationMs(), 0);
  assert.equal(pace(150, 1).deviationMs(), 30000);
  assert.equal(pace(100, 2).deviationMs(), -20000);
  assert.equal(pace(0, 0).deviationMs(), 0);
});

test('paceTracker.deviationMs: measured from the slide the timer started on, and against the furthest slide reached (also from a backup slide)', () => {
  assert.equal(pace(30, 2, { start: 1 }).deviationMs(), -30000, 'slide 3 starts 60 s after a timer started on slide 2');
  assert.equal(pace(200, 0, { furthest: 2 }).deviationMs(), 20000, 'back on slide 1: the plan goes on from slide 3');
  assert.equal(pace(200, 3, { furthest: 1, backup: 3 }).deviationMs(), 80000, 'a backup slide: the furthest slide of the talk counts');
});

test('paceTracker.status: on time within the margin, behind past it, well behind past a minute, ahead before it', () => {
  const tracker = pace(0, 0);
  assert.equal(tracker.status(0), 'on-time');
  assert.equal(tracker.status(15000), 'on-time');
  assert.equal(tracker.status(15001), 'behind');
  assert.equal(tracker.status(60000), 'behind');
  assert.equal(tracker.status(60001), 'well-behind');
  assert.equal(tracker.status(-15000), 'on-time');
  assert.equal(tracker.status(-15001), 'ahead');
  assert.equal(pace(150, 1).status(), 'behind', 'without an argument: of deviationMs()');
});

/** audienceNotebook.items over a kept list `items` and slides `names` (the browser keeps nothing: no localStorage in node). */
function notebookItems(items, names = ['intro', 'numbers', 'end']) {
  const kept = items === undefined ? null : { version: 1, items };
  const context = load(['audienceNotebook'], {
    CONFIG: { storageKeys: { notebook: 'deck.notebook' } },
    storage: { read: key => (key === 'deck.notebook' ? kept : null), forget() {} },
    scenes: names.map(name => ({ dataset: { name } })),
  });
  return plain(context.audienceNotebook.items());
}

test('audienceNotebook.items: in slide order then click order, cleaned up; an item with neither bookmark nor note is left out', () => {
  const list = notebookItems([
    { name: 'end', step: 0, marked: true, at: '2026-12-01' },
    { name: 'intro', step: 2.4, title: 'Intro', note: 'ask about Q3' },
    { name: 'intro', step: '1', marked: true },
    { name: 'numbers', step: 0, note: '   ' },
    { name: '', marked: true }, null, { name: 7, marked: true },
  ]);
  assert.deepEqual(list, [
    { name: 'intro', step: 1, title: 'intro', marked: true, note: '', at: '' },
    { name: 'intro', step: 2, title: 'Intro', marked: false, note: 'ask about Q3', at: '' },
    { name: 'end', step: 0, title: 'end', marked: true, note: '', at: '2026-12-01' },
  ]);
});

test('audienceNotebook.items: one bookmark per slide (the earliest click keeps it, a note on a later one stays); a slide that is gone goes last', () => {
  const list = notebookItems([
    { name: 'numbers', step: 3, marked: true, note: 'the big one' },
    { name: 'gone', step: 0, marked: true },
    { name: 'numbers', step: 1, marked: true },
    { name: 'numbers', step: 2, marked: true },
  ]);
  assert.deepEqual(list.map(item => [item.name, item.step, item.marked, item.note]), [
    ['numbers', 1, true, ''],
    ['numbers', 3, false, 'the big one'],
    ['gone', 0, true, ''],
  ]);
});

test('audienceNotebook.items: nothing kept, or a list that is not one, gives an empty list; only a real true is a bookmark', () => {
  assert.deepEqual(notebookItems(undefined), []);
  assert.deepEqual(notebookItems('broken'), []);
  assert.deepEqual(notebookItems([{ name: 'intro', marked: 'yes' }]), []);
  assert.equal(notebookItems([{ name: 'intro', marked: true, step: -3 }])[0].step, 0);
});

test('editorCanvas.assetWordsOfFile: a file\'s own name names its asset, a camera or clipboard name gives "pasted"', () => {
  const methods = load([['altOfFile', '18-editor-canvas-2.js'], ['assetWordsOfFile', '18-editor-canvas-2.js']]);
  const words = file => methods.assetWordsOfFile.call({ altOfFile: methods.altOfFile }, file);
  assert.equal(words({ name: 'team-photo.jpg' }), 'team-photo');
  assert.equal(words({ name: 'image.png' }), 'pasted');
  assert.equal(words({ name: 'IMG_20240512.jpg' }), 'pasted');
  assert.equal(words({ name: '' }), 'pasted');
});

test('the address and a version change: a route in the hash is found and dropped, the rest of the hash stays', () => {
  const { routeFromAddress, hashWithoutRoute, routeSwitchLanding } = load(['routeFromAddress', 'hashWithoutRoute', 'routeSwitchLanding'], { URLSearchParams });
  assert.deepEqual(plain(routeFromAddress('?lang=nl', '#numbers&route=v-2')), { route: 'v-2', fromHash: true });
  assert.deepEqual(plain(routeFromAddress('?route=', '#numbers?route=v-2')), { route: 'v-2', fromHash: true }, 'an empty ?route= names none');
  assert.equal(hashWithoutRoute('#numbers&route=v-2&lang=fr'), '#numbers?lang=fr');
  assert.equal(hashWithoutRoute('#?route=v-2'), '#');
  assert.equal(hashWithoutRoute('#numbers?lang=fr'), '#numbers?lang=fr');
  assert.equal(hashWithoutRoute(''), '');
  assert.equal(hashWithoutRoute(undefined), '');
  assert.deepEqual([routeSwitchLanding(false, false), routeSwitchLanding(false, true), routeSwitchLanding(true, false), routeSwitchLanding(true, true)], ['stay', 'stay', 'first', 'ask']);
});
