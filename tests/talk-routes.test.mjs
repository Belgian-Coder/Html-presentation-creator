// Unit tests of the talk versions (talkRoutes: parse, makeId, find, sequenceOf) and of the order of the talk
// (talkPosition, nextSlideIndex, previousSlideIndex): skipped slides, backup slides, a route out of file order.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, slideStub as slide } from './helpers.mjs';

/** A context with the talk's code, the slides `names` (the first `main` of them in the talk, the rest backup slides). */
function talk(names, main = names.length, skipped = []) {
  const scenes = names.map(name => slide(name, skipped.includes(name) ? { 'data-skip': '' } : {}));
  return load(['parseJsonOr', 'talkRoutes', 'isSkipped', 'talkPosition', 'nextSlideIndex', 'previousSlideIndex'], { scenes, mainSlideCount: main, runSkips: new Set(), timePlan: { seconds: [] } });
}

/** A deck element that carries `routes` as its data-routes (a text is written as it is). */
const deckWith = routes => ({ getAttribute: () => (typeof routes === 'string' ? routes : JSON.stringify(routes)) });

test('parse: bad JSON or no list gives no routes', () => {
  const { talkRoutes } = talk(['a']);
  assert.deepEqual(plain(talkRoutes.parse(deckWith('{bad'))), []);
  assert.deepEqual(plain(talkRoutes.parse(deckWith({ name: 'x', slides: [] }))), []);
  assert.deepEqual(plain(talkRoutes.parse(null)), []);
});

test('parse: entries without a name or a slide list are dropped; names are the same in any case', () => {
  const { talkRoutes } = talk(['a']);
  const routes = talkRoutes.parse(deckWith([null, { name: '', slides: [] }, { name: 'Short', slides: 'a' }, { name: 'Short', slides: ['a', 3] }, { name: ' short ', slides: [] }, { slides: [] }]));
  assert.equal(routes.length, 1);
  assert.equal(routes[0].name, 'Short');
  assert.deepEqual(plain(routes[0].slides), ['a']);
  assert.equal(routes[0].source, 3);
});

test('parse: a written id is kept; a made id is the same for the same name and never taken twice', () => {
  const { talkRoutes } = talk(['a']);
  const [kept, made, bad] = talkRoutes.parse(deckWith([{ id: 'v-own', name: 'One', slides: [] }, { name: 'Two', slides: [] }, { id: 'has space', name: 'Three', slides: [] }]));
  assert.equal(kept.id, 'v-own');
  assert.equal(made.id, talkRoutes.makeId('two', new Set()));
  assert.equal(made.id, talkRoutes.parse(deckWith([{ name: 'TWO', slides: [] }]))[0].id);
  assert.match(bad.id, /^v-[0-9a-z]+$/);
  const [first, second] = talkRoutes.parse(deckWith([{ id: 'v-a', name: 'One', slides: [] }, { id: 'V-A', name: 'Two', slides: [] }]));
  assert.equal(first.id, 'v-a');
  assert.notEqual(second.id.toLowerCase(), 'v-a');
});

test('parse: two long names with the same first 60 letters stay two routes with different ids', () => {
  const { talkRoutes } = talk(['a']);
  const start = 'x'.repeat(60);
  const routes = talkRoutes.parse(deckWith([{ name: start + ' one', slides: [] }, { name: start + ' two', slides: [] }]));
  assert.equal(routes.length, 2);
  assert.equal(routes[0].name, start);
  assert.equal(routes[1].name, start);
  assert.notEqual(routes[0].id, routes[1].id);
});

test('parse: minutes are kept between 0 and 600', () => {
  const { talkRoutes } = talk(['a']);
  const minutes = talkRoutes.parse(deckWith([1000, -5, 'x', 10, 0].map((value, at) => ({ name: 'r' + at, slides: [], minutes: value })))).map(route => route.minutes);
  assert.deepEqual(plain(minutes), [600, 0, 0, 10, 0]);
});

test('makeId: the same name gives the same id; an id taken gets an "x" (in any case)', () => {
  const { talkRoutes } = talk(['a']);
  const id = talkRoutes.makeId('Team', new Set());
  assert.equal(id, talkRoutes.makeId('team', new Set()));
  assert.equal(talkRoutes.makeId('Team', new Set([id])), id + 'x');
  assert.equal(talkRoutes.makeId('Team', new Set([id, id + 'x'])), id + 'xx');
});

test('find: by id, by name in any case, by its address form only when one route reads like it', () => {
  const { talkRoutes } = talk(['a']);
  const routes = [{ id: 'v-1', name: '10 minute version' }, { id: 'v-2', name: 'Team Update' }, { id: 'v-3', name: 'Team-Update' }];
  assert.equal(talkRoutes.find('v-2', routes).id, 'v-2');
  assert.equal(talkRoutes.find('team update', routes).id, 'v-2');
  assert.equal(talkRoutes.find('10-minute-version', routes).id, 'v-1');
  assert.equal(talkRoutes.find('team update!', routes), null);
  assert.equal(talkRoutes.find('', routes), null);
  assert.equal(talkRoutes.find('nothing', routes), null);
});

test('sequenceOf: file order or the listed order; skipped, backup and unknown slides left out, each slide once', () => {
  const { talkRoutes } = talk(['a', 'b', 'c', 'd', 'e'], 4, ['b']);
  const slides = ['c', 'a', 'b', 'e', 'zz', 'a'];
  assert.deepEqual(plain(talkRoutes.sequenceOf({ slides, order: false })), [0, 2]);
  assert.deepEqual(plain(talkRoutes.sequenceOf({ slides, order: true })), [2, 0]);
});

test('the full talk: Next and Back pass over skipped slides; the last slide ends; backup slides follow one another', () => {
  const context = talk(['a', 'b', 'c', 'd', 'e', 'f'], 4, ['b']);
  const { nextSlideIndex, previousSlideIndex, talkPosition } = context;
  assert.equal(nextSlideIndex(-1), 0);
  assert.equal(nextSlideIndex(0), 2);
  assert.equal(nextSlideIndex(3), -1);
  assert.equal(nextSlideIndex(4), 5);
  assert.equal(nextSlideIndex(5), -1);
  assert.equal(previousSlideIndex(2), 0);
  assert.equal(previousSlideIndex(0), -1);
  assert.equal(previousSlideIndex(4), 3);
  assert.equal(talkPosition(2), 2);
});

test('only skipped slides after it: the slide is the end of the talk', () => {
  const { nextSlideIndex } = talk(['a', 'b', 'c'], 3, ['b', 'c']);
  assert.equal(nextSlideIndex(0), -1);
});

test('a route out of file order: Next, Back and the place follow the route; a slide it leaves out sits after its slide before', () => {
  const context = talk(['a', 'b', 'c', 'd', 'e'], 4);
  const { talkRoutes, nextSlideIndex, previousSlideIndex, talkPosition } = context;
  talkRoutes.use({ id: 'v-1', name: 'Out of order', slides: ['d', 'a', 'c'], order: true });
  assert.deepEqual(plain(talkRoutes.sequence), [3, 0, 2]);
  assert.equal(talkPosition(3), 0);
  assert.equal(talkPosition(0), 1);
  assert.equal(talkPosition(1), 1.5);   // (left out: just after "a", the route's slide before it in the file)
  assert.equal(talkPosition(4), 3);     // (a backup slide: after the end)
  assert.equal(nextSlideIndex(-1), 3);
  assert.equal(nextSlideIndex(3), 0);
  assert.equal(nextSlideIndex(1), 2);
  assert.equal(nextSlideIndex(2), -1);
  assert.equal(previousSlideIndex(0), 3);
  assert.equal(previousSlideIndex(3), -1);
  assert.equal(previousSlideIndex(1), 0);
  assert.equal(previousSlideIndex(4), 2);
  assert.equal(nextSlideIndex(4), -1);
});

test('round 251 review: a version keeps its own planned times; presenting it plans with them, the full talk keeps the slides\' own', () => {
  const scenes = ['a', 'b', 'c'].map((name, at) => slide(name, { 'data-name': name, 'data-estimate': String((at + 1) * 60) }));
  const kept = {};
  const context = load(['parseJsonOr', 'hasOwn', 'plannedSeconds', 'talkRoutes', 'timePlan', 'isSkipped', 'talkPosition'], {
    scenes, mainSlideCount: 3, runSkips: new Set(), timerSecondsOf: () => 0, CONFIG: { storageKeys: { estimates: 'e' } },
    storage: { read: key => kept[key] || null, write: (key, value) => { kept[key] = value; } }, editorIsOpen: () => false });
  const { talkRoutes, timePlan } = context;
  const [short, plain2] = talkRoutes.parse(deckWith([{ id: 'v-s', name: '2 min', slides: ['a', 'c'], minutes: 2, times: { a: 40, c: 80, bad: -3, x: 'y' } }, { id: 'v-p', name: 'Plain', slides: ['a', 'b'], times: [] }]));
  assert.deepEqual(plain(short.times), { a: 40, c: 80 }, 'only whole seconds of 0 or more are kept');
  assert.equal(plain2.times, null);
  assert.equal(talkRoutes.secondsIn(short, scenes[0]), 40);
  assert.equal(talkRoutes.secondsIn(short, scenes[1]), 120, 'a slide without a time of its own in the version: its planned time');
  assert.equal(talkRoutes.secondsIn(null, scenes[0]), 60);
  timePlan.load();
  assert.deepEqual(plain(timePlan.seconds), [60, 120, 180]);
  talkRoutes.use(short);
  assert.deepEqual(plain(timePlan.seconds), [40, 120, 80], 'presenting the version plans with its times');
  assert.equal(timePlan.totalMs(), 120000);
  assert.equal(talkRoutes.summary(null).seconds, 360, 'the picker\'s full talk: the slides\' own times while a version is presented');
  assert.equal(talkRoutes.summary(plain2).seconds, 180);
  talkRoutes.use(plain2);
  assert.equal(talkRoutes.summary(short).seconds, 120, 'the picker\'s version: its own times while another is presented');
  assert.deepEqual(plain(timePlan.seconds), [60, 120, 180], 'another version and the full talk keep the slides\' own times');
  talkRoutes.use(null);
  assert.equal(timePlan.totalMs(), 360000);
});
