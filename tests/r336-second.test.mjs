// Round 20's own changes, looked at a second time: what the reviews of them found.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('notes typed after a pause: the pane takes the new section of the same slide for its own, so the next words are written', () => {
  const was = { getAttribute: () => 'a' }, now = { getAttribute: () => 'a' }, active = { matches: () => true };
  const { render } = load([['render', '20f-editor-notes-pane.js']], { editor: { selected: now }, document: { activeElement: active }, editorCanvas: { typingRecorded: true } });
  const pane = { open: true, element: { querySelector: () => ({ contains: () => true }) }, shownFor: was };
  render.call(pane);
  assert.equal(pane.shownFor, now);
});

test('a talk version chosen during a recorded run: the new run starts after the switch', () => {
  const order = [];
  const { choose } = load([['choose', '10-talk-routes.js']], { state: { currentIndex: 0 }, editorIsOpen: () => false, paceTracker: { startIndex: 0, reanchor() {} }, firstSlideOfTalk: () => 0, sync: { isAudience: true },
    rehearsals: { run: {}, recordAlways: () => 'yes', endForVersion() { order.push('end'); return ''; }, start: kind => order.push('start ' + kind) }, showToast() {}, sendToPeer() {} });
  const routes = { active: null, started: () => true, find: id => ({ id }), sequenceOf: () => [1], activeId() { return this.active ? this.active.id : ''; }, use(route) { order.push('use'); this.active = route; }, refresh() {}, land() {} };
  choose.call(routes, 'short', true);
  assert.deepEqual(order, ['end', 'use', 'start run']);
  order.length = 0;
  choose.call(routes, 'short', true);
  assert.deepEqual(order, ['use'], 'the same version again: the run goes on');
});

test('a video paused before it began is not taken for a blocked one', async () => {
  const { mediaSync } = load(['mediaSync'], { window: { addEventListener() {} }, showToast() {}, ui: key => key });
  const video = { muted: false, tagName: 'VIDEO', playRequested: true, play: () => Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })) };
  mediaSync.play(video);
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual([video.muted, video.playRequested], [false, true], 'the pause holds: the next click does not start it again');
});

test('an address elsewhere written with an escaped letter goes from imported CSS', () => {
  const { foreignCss } = load(['noTags', 'foreignCss'], { editorCode: { safeInStyle: text => text.replace(/<\/(style)/gi, '<\\/$1') } });
  assert.equal(foreignCss('background: u\\rl(https://a/b.png)'), 'background: none');
  assert.equal(foreignCss('@\\import "https://a/b.css"; color: red').trim(), 'color: red');
  assert.equal(foreignCss('content: "a\\"b"'), 'content: "a\\"b"');
  // what stays keeps its other escapes, also beside an address that goes: no </style>, no brace that ends a block, no broken class name
  const rest = '.md\\:flex{content:"<\\/style><script>"} .a{content:"\\7d \\"x"}';
  assert.equal(foreignCss('.b{background:url(https://a/b.png)}' + rest), '.b{background:none}' + rest.replace('<script>', '\\3c script>'));   // (the same text to CSS, no tag to HTML)
  assert.ok(!/<\/style/i.test(foreignCss('.b{background:url(https://a/b.png)} .c{content:"</\\73tyle><script>"}')));
  assert.doesNotMatch(foreignCss('a{background:image-set("https:\\2f\\2f a/b.png" 1x)}'), /2f|https|a\/b/, 'an address hidden in a text: none of it');
});

test('ids of texts go back by words first: a text that went leaves its id out, the others keep theirs', () => {
  let stage = parseDocument('<div><section class="scene" data-name="a"><p data-rid="a">A</p><p data-rid="b">B</p><p data-rid="c">C</p><p data-rid="d">D</p><p data-rid="e">E</p></section></div>');
  const editor = { modelStage: () => stage, modelScenes: () => stage.querySelectorAll('section'), changedNodes: new Set() };
  const { editorReview } = load(['editorReview'], { editor, reviewMode: { textOf: element => element.textContent } });
  const kept = editorReview.keptIds();
  stage = parseDocument('<div><section class="scene" data-name="a"><p>A</p><p>B</p><p>D</p><p>E</p></section></div>');
  editorReview.putIds(kept);
  assert.deepEqual(stage.querySelectorAll('p').map(element => element.getAttribute('data-rid') + element.textContent), ['aA', 'bB', 'dD', 'eE']);
});

test('times set again after a reset are not put back by the next save', () => {
  const timePlan = { putBack: new Set(['a', 'b']), talkPutBack: true };
  const parts = load([['writeEstimates', '17-editor-core-editor.js'], ['writeTalkMinutes', '17-editor-core-editor.js']], { timePlan, hasOwn: Object.hasOwn, ui: key => key });
  const editor = { ...parts, applied: { estimates: {} }, modelScenes: () => [], settingsEdit() {} };
  editor.writeEstimates({ a: 40 });
  editor.writeTalkMinutes(20);
  assert.deepEqual([Array.from(timePlan.putBack), timePlan.talkPutBack], [['b'], false]);
});

test('cells pasted over a locked one: nothing is written', () => {
  const locked = { name: 'locked' }, row = { cells: [] }, under = { cells: [locked] }, asked = [];
  const table = { rows: [row, under] }, cell = { cellIndex: 0, parentElement: row, closest: () => table };
  row.cells.push(cell);
  const { fillTable } = load([['fillTable', '19c-grid.js']], { editorLayers: { refuses: list => { asked.push(...list); return list.includes(locked); } }, editorCanvas: { change() { throw new Error('written'); } } });
  fillTable(cell, [['1'], ['2']]);
  assert.deepEqual(asked, [cell, locked]);
});

test('pasted table rows bring their pictures and rules as any other paste', () => {
  const source = sourceOf('pasteCells', '19-tools-clipboard.js');
  assert.match(source, /this\.bringFiles\(item\)[\s\S]*adoptRules\([\s\S]*this\.settleFiles\(copy, renamed\)/);
  const resolved = [], image = { attributes: {}, setAttribute(name, value) { this.attributes[name] = value; } };
  const { settleFiles } = load([['settleFiles', '19-tools-paste.js']], { hasOwn: Object.hasOwn, assetRefsOf: () => [{ name: 'img/a.png', element: image, attribute: 'data-asset' }], resolveAssets: block => resolved.push(block), editor: { modelAssets: () => ({}) } });
  settleFiles('row', { 'img/a.png': 'img/a-2.png' });
  assert.deepEqual([image.attributes['data-asset'], resolved], ['img/a-2.png', ['row']]);
});

test('numbers pasted beside others come in the unit the chart has', () => {
  const { dataSameScale, dataNumber } = load(['dataSameScale', 'dataNumber'], { hasOwn: Object.hasOwn });
  const mixed = dataSameScale(['2 s', '500 ms'], false, ' s');
  assert.deepEqual([mixed.own, dataNumber(mixed('2 s'), false).value, dataNumber(mixed('500 ms'), false).value], [true, 2, 0.5]);
  assert.equal(dataNumber(dataSameScale(['500 ms'], false, ' s')('500 ms'), false).value, 0.5);
  assert.equal(dataSameScale(['2 s', '500 ms'], false, '%').own, false);
  assert.equal(dataSameScale(['2 s'], false, ' s'), null);
});

test('a second retake while the store holds an older take never writes its note there', async () => {
  const asked = [];
  const { journal } = load([['journal', '20e-editor-take-store.js']], { performance: { now: () => 5000 } });
  const recorder = { ask: async () => { asked.push('ask'); return { value: 1 }; }, dropMark() {}, forget: async () => { asked.push('forget'); }, passed: () => 5000 };
  const current = { segment: { id: 'x', cues: [], retakes: { keep: [], drop: ['old'] } }, writes: Promise.resolve(), started: 0, unkept: true, forgotten: true };
  journal.call(recorder, current);
  await current.writes;
  assert.deepEqual(asked, []);
  assert.match(sourceOf('record', '20e-editor-take.js'), /if \(cut && this\.storeIsOld\) current\.unkept = current\.forgotten = true;/);
});

test('the suggested end time leaves out what is won back already; a new point keeps its entrance; Keep shows only when not kept', () => {
  assert.match(sourceOf('suggest', '10b-presenter-recovery.js'), /plannedTotalMs\(\) \+ this\.lateMs\(\) - presenterTimer/);
  assert.match(sourceOf('addPoint', '20g-editor-form-2.js'), /places\.push\(\{[^\n]*reveal: last\.reveal \}\)/);
  const shown = (kept, changed) => {
    const keys = [], box = { appendChild: element => keys.push(element.textContent) };
    const { tools } = load([['tools', '20e-editor-transcript.js']], { document: { createElement: () => ({ addEventListener() {} }) }, ui: key => key });
    tools.call({ list: () => (kept ? [{ id: 1 }] : []), changed: () => changed }, box, { id: 1 }, [], () => {});
    return keys;
  };
  assert.deepEqual(shown(true, false), ['editor.subsUnkeep', 'editor.subsNarration']);
  assert.deepEqual(shown(true, true), ['editor.subsUnkeep', 'editor.subsUpdate', 'editor.subsNarration']);
  assert.deepEqual(shown(false, false), ['editor.subsKeep', 'editor.subsNarration']);
});

test('a transcript goes into the browser with all its lines or not at all', async () => {
  const { adopt } = load([['adopt', '16-transcript-keeper.js']]);
  const asked = [], put = [];
  const store = { put: row => put.push(row) }, item = { id: 't' };
  assert.equal(await adopt.call({ ask: async (mode, work, names) => { asked.push(names); work(store, store); return { value: undefined }; } }, item, [{ seq: 0 }, { seq: 1 }]), true);
  assert.deepEqual([asked.join(), put.length, item.browser], ['sessions,lines', 3, true]);
});

test('a transcript deleted while it is being kept leaves memory after its last words', async () => {
  const { transcriptKeeper: { forget } } = load([['transcriptKeeper', '16-transcript-keeper.js']], { IDBKeyRange: { bound: () => null } });
  const memory = new Set(['t']);
  let land;
  const session = { id: 't', writes: new Promise(done => { land = done; }).then(() => memory.add('t')) };
  const done = forget.call({ session, end() { this.session = null; }, memory: { forget: id => memory.delete(id) }, amend: work => work(), ask: async () => null }, { id: 't' });
  land();
  await done;
  assert.equal(memory.size, 0);
});

test('after the snapshot, Back on a backup slide goes where the presenter came from', () => {
  const state = { currentIndex: 0, returnIndex: -1 }, noop = () => {}, classes = { add: noop, remove: noop };
  const { applySnapshot } = load(['applySnapshot'], { ink: { strokes: new Map(), render: noop }, sync: { kind: {} }, applyAudienceHold: noop, runSeed: {}, stage: { classList: classes }, agenda: {}, state, adjustableValues: {}, breakTimers: {}, effectRuns: { apply: noop },
    goToSlide() { state.returnIndex = 0; }, showBlank: noop, showAudienceWaiting: noop, keepHeldAudienceQuiet: noop, requestAnimationFrame: noop });
  applySnapshot({ slideIndex: 9, back: 4 });
  assert.equal(state.returnIndex, 4);
});
