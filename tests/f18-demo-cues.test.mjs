// F18: a "Demo:" production cue starts Demo mode, and a demo is its own YouTube chapter.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { load, until } from './helpers.mjs';

const tick = () => new Promise(done => setTimeout(done, 5));

/** The operator desk at a two-slide talk whose second slide has a Demo cue at click 1. */
function desk(cue = { raw: 'Demo:', kind: 'Demo', text: '', demo: true, standN: 0 }) {
  const state = { currentIndex: 0, step: 0 }, hold = { on: false }, set = [], demoMode = { stream: {}, set: on => set.push(on) };
  const { operatorDesk } = load([['operatorDesk', '12c-operator-desk.js']], {
    DECK_ID: 'test', state, audienceHold: hold, isBlank: () => false, demoMode, obsLink: { follow() {} }, titleOf: () => 'A', runSafely: (name, run) => run(), sync: { isAudience: false }, setTimeout, runSkips: new Set(), talkRoutes: { activeId: () => '' }
  });
  operatorDesk.enabled = () => true;
  operatorDesk.broadcast = () => {};
  operatorDesk.note = () => {};
  const item = { id: 'b#1', cue, index: 1, step: 1, goAt: 2, standAt: 2, solo: false };
  operatorDesk.plan = () => ({ items: [item], stops: [{ index: 0, step: 0 }, { index: 1, step: 0 }, { index: 1, step: 1 }, { index: 1, step: 2 }, { index: 2, step: 0 }] });
  const go = async (index, step) => { Object.assign(state, { currentIndex: index, step }); operatorDesk.check(); await tick(); };
  return { go, set, item, hold, demoMode, operatorDesk, state };
}

test('A Demo cue starts the demo when its click comes, once', async () => {
  const { go, set } = desk();
  await go(0, 0); await go(1, 0);
  assert.deepEqual(set, []);
  await go(1, 1);
  assert.deepEqual(set, [true]);
  await go(1, 2); await go(1, 1);   // (back from a later click)
  await go(2, 0); await go(1, 1);   // (back from the next slide)
  assert.deepEqual(set, [true]);
});

test('A Demo cue starts nothing without a chosen screen or when the talk already left', async () => {
  const none = desk();
  none.demoMode.stream = null;
  await none.go(1, 1);
  assert.deepEqual(none.set, []);
  const left = desk();
  Object.assign(left.state, { currentIndex: 1, step: 1 });
  left.operatorDesk.check();
  left.state.step = 2;   // (before the start runs)
  await tick();
  assert.deepEqual(left.set, []);
});

test('A Demo cue of a backup slide does not start again from a later click', async () => {
  const { go, set, item } = desk();
  Object.assign(item, { solo: true, goAt: -1, standAt: -1 });
  await go(1, 0); await go(1, 1); await go(1, 2); await go(1, 1);
  assert.deepEqual(set, [true]);
});

test('A Demo cue waits for the end of Hold, and only at its own click', async () => {
  const held = desk();
  held.hold.on = true;
  await held.go(1, 1);
  assert.deepEqual(held.set, []);
  held.hold.on = false;
  await held.go(1, 1);
  assert.deepEqual(held.set, [true]);
  const moved = desk();
  moved.hold.on = true;
  await moved.go(1, 1); await moved.go(2, 0);
  moved.hold.on = false;
  await moved.go(2, 0);
  assert.deepEqual(moved.set, []);
});

test('A translated Demo cue stays a Demo cue, also in a one-language copy', () => {
  const { productionCues } = load([['productionCues', '10-speakers-cues.js']], { shownLanguage: { as: 'nl' }, deckLanguages: { code: 'nl', originalCode: 'en', list: () => [{ code: 'nl' }] } });
  const [cue] = productionCues.parse('demo: the site | nl = Demonstratie: de site');
  assert.equal(cue.demo, true);
  assert.equal(productionCues.parse('Demo:')[0].problems.length, 0);
  assert.equal(productionCues.bake('Demo: the site | nl = Demonstratie: de site', 'nl'), 'Demo: de site');
});

test('A demo is its own chapter, and no extra cutout line', () => {
  const { youtubeChapters, obsCutoutCsv } = load([['youtubeChapters', '12c-obs-window.js'], ['obsCutoutCsv', '12c-obs-window.js']], {});
  const row = (time, name, demo) => Object.assign({ take: 1, time, slide: '1', name, box: null }, demo ? { demo } : null);
  const rows = [row(0, 'a'), row(20, 'a', 'Terminal'), row(60, 'a'), row(90, 'b'), row(100, 'b', 'Demo'), row(105, 'b'), row(150, 'c')];
  assert.equal(youtubeChapters(rows, name => 'Slide ' + name, 200), '00:00 Slide a\n00:20 Terminal\n01:00 Slide a\n01:30 Slide b\n02:30 Slide c');
  assert.equal(obsCutoutCsv(rows.slice(0, 3), 100, 100, 1).trim().split('\n').length, 3);   // (note, header, one cutout)
});

test('The OBS window names one demo by its last title', () => {
  const demoMode = { shown: false, titleShown: '' }, state = { currentIndex: 0 };
  const { obsWindow } = load([['obsWindow', '12c-obs-window.js']], {
    demoMode, state, ui: () => 'Demo', slideNumberText: () => '1', currentScene: () => ({ dataset: { name: 'a' } }), window: { innerWidth: 100, innerHeight: 100, devicePixelRatio: 1 }, sessionStorage: { setItem() {} }, DECK_ID: 'test'
  });
  obsWindow.log = { take: 1, start: Date.now(), rows: [], last: '' };
  obsWindow.record(null);
  demoMode.shown = true;
  obsWindow.record(null);
  demoMode.titleShown = 'Ter';
  obsWindow.record(null);
  demoMode.titleShown = 'Terminal';
  obsWindow.record(null);
  demoMode.shown = false;
  obsWindow.record(null);
  assert.deepEqual(Array.from(obsWindow.log.rows, row => row.demo || ''), ['', 'Terminal', '']);
});
