// Round 332: clicks keep their narration times and cues, locked elements stay as they are, shared animations are copied,
// and fixes in the timeline, the Layers tab and the arrange tools.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const has = (name, file) => { try { sourceOf(name, file); return true; } catch (error) { return false; } };
/** Loads the methods that exist (a helper the old code does not have is left out, so a test fails on what it checks). */
const pick = (names, file, stubs) => load(names.filter(name => has(name, file)).map(name => [name, file]), stubs);
const parsed = html => parseDocument(html).children[0];
const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const ui = key => key;
const step = name => element => Number(element.getAttribute(name)) || 0;
/** An editorLayers that refuses a list with one of `locked` in it, and remembers what it was asked. */
const layers = (...locked) => ({ isLocked: element => locked.includes(element), refuses: list => list.some(item => locked.includes(item)), setSpeed() {}, setEase() {} });

test('Group, one per click: the narration times and the cues follow the click they belonged to', () => {
  const scene = parsed('<section data-narration-steps="2,5,8" data-narration-steps-nl="3,6,9" data-cues="Sound: b | at click 2&#10;Light: c | at click 3"></section>');
  scene.setAttribute('data-cues', 'Sound: b | at click 2\nLight: c | at click 3');
  const items = [1, 2, 3].map(n => parsed('<p data-reveal-step="' + n + '"></p>'));
  const members = items.slice(0, 2), others = items.slice(2);
  members.forEach(member => { member.classList = { contains: () => false }; member.contains = other => other === member; member.querySelectorAll = () => []; });
  others[0].contains = node => node === others[0];
  scene.querySelectorAll = selector => (selector.startsWith('.speaker') ? [] : items);
  for (const mode of ['together', 'clicks']) {
    const groups = pick(['appearGroup', 'closeClickGaps', 'followClicks'], '19-tools-groups.js', {
      editorCanvas: { scene, change: run => { run(); groups.closeClickGaps.call(self, scene); }, setAppear() {}, nextOrder: () => 0 },
      editorLayers: layers(), revealStepOf: step('data-reveal-step'), playStepOf: step('data-play-step'), ownStepsOf: () => 0, clamp, showToast() {}, ui,
    });
    const self = { group: members, readingOrder: list => list, followClicks: groups.followClicks };
    groups.appearGroup.call(self, mode);
    if (mode === 'together') {
      assert.equal(scene.getAttribute('data-narration-steps'), '2,8');
      assert.equal(scene.getAttribute('data-narration-steps-nl'), '3,9');
      assert.equal(scene.getAttribute('data-cues'), 'Sound: b | at click 1\nLight: c | at click 2');
    } else {   // (the two on one click again each on their own: the new click gets a time between its neighbours)
      assert.equal(scene.getAttribute('data-narration-steps'), '2,4,8');
      assert.equal(scene.getAttribute('data-cues'), 'Sound: b | at click 1\nLight: c | at click 3');
    }
  }
});

test('Room for a new click: the later narration times and cues move one on', () => {
  const scene = parsed('<section data-narration-steps="2,6" data-cues="Sound: a | at click 2"></section>');
  scene.querySelectorAll = () => [];
  const editorTools = {};
  const { makeRoomForClick } = load([['makeRoomForClick', '18-canvas-buttons.js']], { editorTools });
  if (has('followClicks', '19-tools-groups.js')) editorTools.followClicks = load([['followClicks', '19-tools-groups.js']]).followClicks;
  makeRoomForClick.call({ scene }, 2);
  assert.equal(scene.getAttribute('data-narration-steps'), '2,4,6');
  assert.equal(scene.getAttribute('data-cues'), 'Sound: a | at click 3');
});

test('Trigger "with the slide": no empty click stays on a slide that plays the animation', () => {
  const closed = [];
  const scene = { id: 'canvas' }, other = { id: 'other' };
  const user = owner => ({ closest: () => owner, hasAttribute: () => false });
  const context = load([['setTriggerForAll', '18-canvas-element-animations.js']], {
    CSS: { escape: text => text }, editorTools: { closeClickGaps: slide => closed.push(slide.id) },
    editor: { model: { querySelectorAll: () => [user(other)] }, changedNodes: new Set() },
  });
  scene.querySelectorAll = () => [];
  context.setTriggerForAll.call({ scene, writeBack() {}, dropHoldingClick() {} }, 'a', 'slide');
  assert.deepEqual(closed, ['canvas', 'other']);
});

/** The editor's motion methods over `definitions`, the element the only user of its animation unless `users` says more. */
function motion(definitions, element, { users = 1, locked = [] } = {}) {
  const state = { definitions, recorded: 0 };
  const editor = {
    animations: () => JSON.parse(JSON.stringify(state.definitions)), saveAnimations: next => { state.definitions = JSON.parse(JSON.stringify(next)); },
    record: () => { state.recorded++; }, changed() {}, renderPanel() {}, renderAll() {}, model: { querySelectorAll: () => Array(users).fill(element) },
  };
  const own = (all, target) => { const name = 'motion-mine'; all[name] = JSON.parse(JSON.stringify(all[target.getAttribute('data-animation')])); target.setAttribute('data-animation', name); return all[name]; };
  const editorMotion = { ownDefinition: own, showEase() {} };
  if (has('changeOwn', '20b-motion-path-2.js')) editorMotion.changeOwn = load([['changeOwn', '20b-motion-path-2.js']], {
    editor, editorTools: { playStep: -1 }, editorCanvas: { change: run => { state.recorded++; run(); } }, hasOwn: Object.hasOwn, ANIMATION_PRESETS: { rise: {} }, CSS: { escape: text => text },
  }).changeOwn;
  const stubs = {
    editor, editorMotion, editorCanvas: { selected: element, pathOf: () => [0], elementAtPath: () => element, previewAnimation() {} }, editorTools: { playStep: -1 },
    editorLayers: layers(...locked), sortedKeyframes: definition => JSON.parse(JSON.stringify(definition.keyframes)), ui, showToast() {}, clamp,
  };
  return { state, stubs, editorMotion };
}
const FRAMES = [{ at: 0 }, { at: 50 }, { at: 100 }];

test('Easing window and timeline: a ready-made animation is copied before it changes; a locked element keeps its timing', () => {
  for (const locked of [false, true]) {
    const element = parsed('<p data-animation="rise"></p>');
    const { state, stubs, editorMotion } = motion({ rise: { delay: 0, duration: 600, keyframes: FRAMES } }, element, { locked: locked ? [element] : [] });
    const { applyEase } = load([['applyEase', '20b-motion-path.js']], stubs);
    applyEase.call({ ...editorMotion, easeWindow: { name: 'rise', index: 0, value: '', element } }, 'linear');
    assert.equal(state.definitions.rise.keyframes[0].ease, undefined, 'the preset stays');
    assert.equal(state.definitions[element.getAttribute('data-animation')].keyframes[0].ease, locked ? undefined : 'linear');
    assert.equal(state.recorded, locked ? 0 : 1);
    const { write } = load([['write', '20d-editor-timeline-2.js']], stubs);
    write.call({ elementAt: () => element, render() {} }, { path: '0', name: element.getAttribute('data-animation') }, { delay: -30 });
    assert.equal(state.definitions[element.getAttribute('data-animation')].delay, 0, 'never before the slide');
    assert.equal(state.recorded, locked ? 0 : 2);
  }
});

test('Timeline keyframes and lanes of a locked element stay', () => {
  const element = parsed('<p data-animation="a"></p>');
  const { state, stubs } = motion({ a: { delay: 0, duration: 600, keyframes: FRAMES } }, element, { locked: [element] });
  const context = load([['writeFrames', '20d-editor-timeline-2.js'], ['setLane', '20d-timeline-show.js']],
    { ...stubs, TIMELINE_LANES: ['x'], KEYFRAME_DEFAULTS: { x: 0 } });
  const panel = { elementAt: () => element, render() {}, stamp: () => '', expanded: new Set(), selectedKeys: new Set() };
  context.writeFrames.call(panel, [{ row: { name: 'a', path: '0' }, frames: FRAMES, times: [0, 100, 200] }], 'x');
  context.setLane.call(panel, { name: 'a', path: '0' }, 'x', true);
  assert.equal(state.recorded, 0);
});

test('Dragging the left end of a bar shorter than 50 ms never starts before the slide', () => {
  let written = null, move = null, done = null;
  const bar = { style: {}, classList: { add() {}, remove() {} } };
  const { startBarDrag } = load([['startBarDrag', '20d-editor-timeline-2.js']], { editorTools: { staggerMs: () => 100 }, ui, clamp });
  const row = { path: '0', timing: { start: 0, length: 20 }, definition: { duration: 20 }, element: { style: { getPropertyValue: () => '' } } };
  startBarDrag.call({
    scale: { px: 1 }, rowOf: () => row, whatDragDoes: () => ({ start: 'start' }), pull: ms => ({ ms }), readout() {},
    follow: (event, onMove, onDone) => { move = onMove; done = onDone; }, write: (target, result) => { written = result; },
  }, {}, { dataset: { tl: 'start' }, closest: () => ({ dataset: { path: '0' }, querySelector: () => bar }) });
  move({}, 5);
  done(true, {}, false);
  assert.equal(written.delay, 0);
});

test('A locked element keeps its settings in the Element tab, its text size and its click', () => {
  const locked = {};
  let changes = 0, redrawn = 0;
  const { onPanelChange } = load([['onPanelChange', '18-canvas-element-2.js']], { editor: { renderPanel: () => { redrawn++; } }, editorLayers: layers(locked), ui });
  const nothing = () => ({});
  onPanelChange.call({
    selected: locked, panelChangeElsewhere: () => false, refusedTyped: () => false, change: () => { changes++; }, withPlaceFollowUps: (element, name, run) => run,
    mediaChanges: () => ({ effect() {} }), chartChanges: nothing, contentChanges: nothing, lessonAndLinkChanges: nothing, placeAndAppearChanges: nothing,
  }, { target: { matches: () => false, dataset: { elementField: 'effect' }, value: 'x' } });
  const { stepTextSize } = load([['stepTextSize', '20-extras-style-appearance.js']], {
    STYLE_SIZES: ['', '150%'], editorTools: { group: [] }, editorCanvas: { selected: locked, sizeHolderOf: element => element, change: () => { changes++; } },
    textSizeOf: () => '', editor: {}, ui,
  });
  Object.assign(locked, { matches: () => false, isConnected: true });
  stepTextSize.call(layers(locked), 1);
  const { setQuickWhen } = load([['setQuickWhen', '20b-motion-mine.js']], {
    editorCanvas: { selected: locked }, editorLayers: layers(locked), editor: { animations: () => ({}), renderPanel() {} },
    editorCommands: { applySetting: () => { changes++; } }, editorTools: { labelOf: () => '' }, hasOwn: Object.hasOwn, ui, showToast() {},
  });
  Object.assign(locked, { getAttribute: () => null });
  setQuickWhen.call({}, 'click');
  assert.equal(changes, 0);
});

test('Ungroup, Morph pairing and connected arrows leave locked elements alone', () => {
  let changes = 0;
  const child = parsed('<p data-editor-locked=""></p>');
  const box = { closest: () => box, querySelectorAll: () => [child] };
  const { ungroupSelection } = load([['ungroupSelection', '19-tools-groups.js']], {
    editorCanvas: { selected: box, scene: { contains: () => true }, change: () => { changes++; }, freeValue: () => 0 },
    editorLayers: layers(child), editor: {}, ui, showToast() {},
  });
  Object.assign(box, { hasAttribute: () => false });
  ungroupSelection.call({});
  const element = parsed('<p></p>'), target = parsed('<p></p>');
  const here = parsed('<section></section>'), next = parsed('<section></section>');
  const { pairMorph } = load([['pairMorph', '20b-motion-path-2.js']], {
    editorLayers: { ...layers(target), closeHistory() {} }, editorCanvas: { selected: element, scene: here, change: () => { changes++; } },
    editor: { modelScenes: () => [here, next], selected: here, model: here, renderSlideList() {} }, editorTools: { labelOf: () => 'a' },
    animationName: name => name, CSS: { escape: text => text }, ui, showToast() {},
  });
  pairMorph.call({ morphCandidates: () => [target] }, 0);
  assert.equal(changes, 0);
  const arrow = parsed('<div data-connect="a b"></div>'), end = { getClientRects: () => [1] };
  let moved = 0;
  const { updateConnectors } = load([['updateConnectors', '19-tools-arrange.js']], { editorLayers: layers(arrow), CSS: { escape: text => text } });
  updateConnectors.call({ playStep: -1, connectorGeometry: () => ({}), applyConnector: () => { moved++; } }, { querySelectorAll: () => [arrow], querySelector: () => end });
  assert.equal(moved, 0);
});

test('A Layers row that settles after Undo or another slide moves nothing', () => {
  let where = null, moves = 0;
  const scene = {}, parent = {};
  const element = { parentElement: parent, isConnected: true, nextElementSibling: null, contains: () => false };
  const before = { parentElement: parent, contains: node => node === before };
  const editor = { selected: scene }, editorCanvas = { scene: { contains: () => true } };
  const item = el => ({ el, offsetTop: 0, offsetHeight: 10, style: { getPropertyValue: () => '' }, getBoundingClientRect: () => ({ top: 0, height: 10 }), querySelector: () => el });
  const row = { querySelector: () => element, parentElement: { querySelectorAll: () => [item(before), item(element)] } };
  const { startRowDrag } = load([['startRowDrag', '20-extras-layers.js']], { editor, editorCanvas, editorTools: { dragRow: (event, dragged, find) => { where = find; } } });
  startRowDrag.call({ elementOf: label => label, moveRow: () => { moves++; } }, { button: 0, pointerType: 'mouse', target: { closest: selector => (selector === '.layer-row' ? row : null) } });
  const spot = where(0);
  editor.selected = {};   // (words typed just before are written into a new node of the slide: the row still moves)
  spot.apply();
  assert.equal(moves, 1);
  editorCanvas.scene = { contains: () => false };
  spot.apply();
  assert.equal(moves, 1, 'another slide, or this one drawn anew');
});

test('Alt+arrow in the Layers list swaps with the next row, not with notes or code between them', () => {
  const parent = {};
  const first = { parentElement: parent }, second = { parentElement: parent, nextElementSibling: null };
  first.nextElementSibling = { notes: true };
  second.previousElementSibling = first.nextElementSibling;
  let moved = null;
  const { stepRow } = load([['stepRow', '20-extras-layers.js']]);
  stepRow.call({ listedLayers: () => [first, second], moveRow: (element, before) => { moved = [element, before]; }, focusRow() {} }, second, -1);
  assert.ok(moved[0] === second && moved[1] === first);
});

test('Line up: nothing inside a turned group, and no undo step when it is there already', () => {
  let changes = 0;
  const scene = {}, group = { style: { rotate: '20deg' }, parentElement: scene, matches: () => false };
  const stubs = { editorTools: { group: [] }, CONFIG: { stage: { width: 100, height: 100 } }, ui, showToast() {} };
  for (const [parent, left] of [[group, 10], [scene, 0]]) {
    const element = { parentElement: parent };
    const { lineUp } = load([['lineUp', '20-extras-canvas-slides.js']], { ...stubs, editorCanvas: { selected: element, scene, isFree: () => true, boxInStage: () => ({ left, top: 0, width: 10, height: 10 }), freeOrigin: () => ({ left: 0, top: 0, width: 50, height: 50 }), change: () => { changes++; } } });
    lineUp.call({ refuses: () => false, lineUpOnSlide: () => parent === scene }, 'left');
  }
  assert.equal(changes, 0);
});

test('Same width inside a turned group is refused', () => {
  let changes = 0;
  const first = { offsetWidth: 50 }, second = { matches: () => true, hasAttribute: () => false };
  const { matchSize } = load([['matchSize', '19-tools-arrange.js']], { editorCanvas: { selected: first, change: () => { changes++; } }, ui, showToast() {} });
  matchSize.call({ group: [first, second], freeMembers: () => [{ item: second }], refusesInTurnedGroup: () => true }, 'width');
  assert.equal(changes, 0);
});

test('A keyframe field with a row that is gone records nothing; a preview without a selection does nothing', () => {
  let recorded = 0;
  const element = parsed('<p data-animation="a"></p>');
  const context = load([['changeAnimation', '18-canvas-element-animations.js'], ['previewAnimation', '18-canvas-element-animations.js']], {
    editor: { animations: () => ({ a: { keyframes: FRAMES } }), record: () => { recorded++; }, saveAnimations() {}, changed() {}, renderPanel() {} },
    sortedKeyframes: definition => definition.keyframes.slice(), webAnimation: () => ({ keyframes: [], timing: { duration: 1 } }), CONFIG: { editor: { previewMaxMs: 1 } },
  });
  context.changeAnimation.call({ selected: element, ownIfOthersLocked: () => 'a' }, { dataset: { keyframe: '7', key: 'x' }, value: '1' });
  assert.equal(recorded, 0);
  context.previewAnimation.call({ selected: null, scene: { querySelectorAll: () => [] }, stopPreview() {} }, { keyframes: FRAMES });
});

test('Closing the editor closes the easing window, the easing menu and the open list', () => {
  const close = sourceOf('close', '17-editor-core-editor.js');
  for (const call of ['editorMotion.closeEase()', 'editorTimeline.closeEaseMenu()', 'editorLayers.closeHistory()']) assert.ok(close.includes(call), call);
  assert.match(sourceOf('openEase', '20b-motion-path.js'), /\[zy\].*closeEase/);
});
