// Round 40a, fixes of the full review: crops, theme colours, chart dashes, later clicks, self-running slides, Hold, start-up.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, plain, jsParts, readRepo } from './helpers.mjs';

/** The effects one part pushes (the whole part run with stubs). */
function effectsOf(file, stubs = {}) {
  const context = vm.createContext({ effects: [], ...stubs });
  vm.runInContext(jsParts.find(part => part.name === file).text, context);
  return Object.fromEntries(context.effects.map(effect => [effect.name, effect]));
}
const classes = () => { const set = new Set(); return { add: n => set.add(n), remove: (...n) => n.forEach(x => set.delete(x)), contains: n => set.has(n), toggle: (n, on) => (on ? set.add(n) : set.delete(n)) }; };

test('a second crop too small for the other window keeps the first one', () => {
  const { liveCropWithin } = load(['parseLiveCrop', 'liveCropText', 'liveCropWithin'], { LIVE_WHOLE: { x: 0, y: 0, w: 1, h: 1 }, clamp: (v, a, b) => Math.min(b, Math.max(a, v)) });
  const base = { x: 0.25, y: 0, w: 0.5, h: 1 };
  assert.equal(liveCropWithin({ x: 0.1, y: 0, w: 0.16, h: 1 }, base), null);   // (1% of the screen left: it would read back as the whole screen)
  assert.ok(liveCropWithin({ x: 0.1, y: 0, w: 0.4, h: 1 }, base));
});

test('a theme colour that is no text is not a colour', () => {
  const { isHexColor } = load(['isHexColor']);
  assert.equal(isHexColor(['#112233']), false);
  assert.equal(isHexColor('#112233'), true);
});

test('a number typed with an en dash is negative', () => {
  const { parseChartNumber } = load(['parseChartNumber'], { CHART_SCALE: {}, writtenDecimalSign: () => '.' });
  assert.equal(parseChartNumber('–5'), -5);
  assert.equal(parseChartNumber('€ –5'), -5);
  assert.equal(parseChartNumber('−5'), -5);
  assert.equal(parseChartNumber('10–20'), 1020);   // (a range is read as before)
});

test('the enlarged picture has the shape of its crop', () => {
  const { fullBox } = load(['fullBox'], { CONFIG: { stage: { width: 1600, height: 900 } }, VIEW_BOX_WORKS: true, viewBoxSides: () => [0, 50, 0, 0] });
  const box = fullBox({ naturalWidth: 1000, naturalHeight: 1000 });
  assert.equal(box.width / box.height, 0.5);
});

test('the browser page and the before/after sweep are not replayed by a later click', () => {
  const browser = effectsOf('07-fx-compare-media.js', { chartPart() {} }).browser;
  let finished = 0;
  const el = { classList: classes(), _fx: { fresh: false } };
  const info = {};
  browser.step.call({ finish: () => finished++ }, el, 1, null, info);
  browser.step.call({ finish: () => finished++ }, el, 2, null, info);
  assert.equal(finished, 1);
  assert.match(jsParts.find(part => part.name === '07-fx-text.js').text, /if \(step >= 1 && fx\.swept\) return;/);
});

test('a self-advancing slide waits while booth mode, narration or its Start screen leads, then goes on', () => {
  for (const [boothOn, narratedOn, startBox] of [[true, false, null], [false, true, null], [false, false, {}]]) {
    const calls = [];
    const { fire } = load(['fire'], {
      editorIsOpen: () => false, deck: { classList: classes() }, boothMode: { on: boothOn }, narratedPlay: { on: narratedOn, startBox },
      currentScene: () => { throw new Error('advanced'); },
    });
    fire.call({ schedule: () => calls.push(1) });
    assert.equal(calls.length, 1);
  }
});

test('Exit keeps a held audience and a black screen', () => {
  for (const [held, blank, closes] of [[true, false, 0], [false, true, 0], [false, false, 1]]) {
    let closed = 0;
    const { exitPresenterView } = load(['exitPresenterView'], { escapeKeepsHold: () => held, isBlank: () => blank, showToast() {}, ui: key => key, closePresenterView: () => closed++ });
    exitPresenterView();
    assert.equal(closed, closes);
  }
});

test('a lower third whose click was undone on hold is not sent at the release', () => {
  const broadcastOverlay = { heldCue: { id: 'c1' }, fromCue() {} };
  const { moved } = load([['moved', '12c-operator-desk.js']], { broadcastOverlay });
  moved.call({ acks: {} }, { id: 'c1', cue: { overlay: true } }, 'go', 'standby');
  assert.equal(broadcastOverlay.heldCue, null);
});

test('the way back to the agenda is kept by slide names, and only while its slides are there', () => {
  const scenes = ['menu', 'a', 'b'].map(name => ({ dataset: { name } }));
  const { agendaNames, agendaFromNames } = load(['agendaNames', 'agendaFromNames'], { scenes });
  const back = { agendaIndex: 0, firstIndex: 1, untilIndex: 2, outer: null };
  assert.deepEqual(plain(agendaFromNames(plain(agendaNames(back)))), back);
  assert.equal(agendaFromNames({ agenda: 'gone', first: 'a', until: 'b' }), null);
});

test('a cropped still picture stays unseen until its cut-out is made', async () => {
  let done;
  const image = { style: { visibility: '' } };
  const { cropStill } = load(['cropStill'], { viewBoxSides: () => [1, 1, 1, 1], viewBoxCuts: new Map(), showViewBox: () => new Promise(resolve => { done = resolve; }) });
  cropStill(image, {});
  assert.equal(image.style.visibility, 'hidden');
  done();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(image.style.visibility, '');
});

test('the steps after the first slide are each guarded at start-up', () => {
  const source = readRepo('src/js/23-startup.js');
  for (const call of ['boothMode.setUp()', 'readingView.init()', 'phoneRemote.init()', 'startPresenterDevices()']) assert.match(source, new RegExp("runSafely\\('[^']+', \\(\\) => " + call.replace(/[().]/g, '\\$&')));
});
