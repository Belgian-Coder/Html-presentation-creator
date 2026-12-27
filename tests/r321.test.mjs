// Round 321: unit tests of saving and copies: a rule in front of an element's own rules; a video recording started again right after a cancelled one;
// what a Save leaves in the browser; a kept version listed once.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('Code tab: a rule in front of the own rules of an element is refused; the block as the editor writes it is kept', () => {
  const page = parseDocument('');
  const document = { createElement: () => { const root = page.createElement('div'); return { set innerHTML(html) { root.innerHTML = html; }, content: root }; } };
  const { editorCode } = load(['editorCode', 'foreignCss', 'noTags'], { document, ui: key => key, editor: {}, editorCanvas: {}, Node: { ELEMENT_NODE: 1, TEXT_NODE: 3 } });
  editorCode.staysOnElement = () => true;
  const read = css => editorCode.parseHtml('<section class="scene"><p data-css="c1">x</p><style data-element-css="c1">' + css + '</style></section>', 'slide');
  const own = '@scope {\n  [data-css="c1"] {\n    color: red;\n  }\n}';
  assert.equal(read(own).error, undefined);
  assert.equal(read('\n' + own + '\n').error, undefined);
  assert.equal(read('body { display: none } ' + own).error, 'editor.codeRulesBroken');
});

test('Export as video: a recording started again is not stopped by the end of the cancelled one', () => {
  const timers = new Map();
  let next = 0;
  const { end, cancel, finish } = load(['end', 'cancel', 'finish'].map(name => [name, '20e-editor-video-export.js']), {
    setTimeout: run => { timers.set(++next, run); return next; }, clearTimeout: id => timers.delete(id), clearInterval() {}, narratedPlay: { on: false }, performance: { now: () => 0 },
    deck: { classList: { remove() {} } }, document: {},
  });
  const box = { phase: 'recording', chunks: [], recorder: { state: 'recording', stop() { this.state = 'inactive'; box.finish(); } }, release() {}, showCard() {}, finish };
  end.call(box, 1500);
  assert.equal(timers.size, 1);
  cancel.call(box);
  assert.equal(box.phase, 'done');
  assert.equal(timers.size, 0, 'nothing is left that stops the next recording');
});

test('After Save: the times of the talk versions kept in the browser go (they are in the file), and the note under the old deck id too', async () => {
  const kept = new Map([['e:v1', { a: 1 }], ['e', {}]]), session = new Map([['old-deck.reopen', '1'], ['old-held', '1'], ['new-deck.reopen', '2']]);
  const { finishSaveAfterReload } = load(['finishSaveAfterReload'], {
    hasEditor: () => true, dataBlocks: { keptFor: () => new Map() }, deck: { getAttribute: () => 'stamp' }, DECK_ID: 'new', SESSION_KEYS: { fileBound: 'new-bound', reopenEditor: 'new-deck.reopen', heldImports: 'new-held' }, CONFIG: { storageKeys: { estimates: 'e' } },
    sessionStorage: { setItem: (key, value) => session.set(key, value), removeItem: key => session.delete(key) }, storage: { write: (key, value) => (value === null ? kept.delete(key) : kept.set(key, value)) },
    talkRoutes: { list: [{ id: 'v1' }] }, timePlan: { routeKey: id => 'e:' + id }, editorLanguages: {}, editorTalkView: {}, editor: { open: async () => {} }, restoreEditorPlace() {}, imageSwaps: { clearStore: async () => {} },
    whenIdle() {}, editorVersions: { keepLater() {} }, savedPill() {}, editorHeldImports: { afterReload: () => '' }, colorSettings: { auto: () => false }, showToast() {},
  });
  await finishSaveAfterReload({ savedAt: 'stamp', draftDeck: 'old' });
  assert.deepEqual([...kept.keys()], []);
  assert.deepEqual([...session.keys()].sort(), ['new-bound', 'new-deck.reopen']);
});

test('Earlier versions: a kept version made from a save of this file is listed once', () => {
  const entries = [{ id: 1, kind: 'save', self: 't1' }, { id: 2, kind: 'save', self: 't2', parent: 't1', pin: 'Client approved' }, { id: 3, kind: 'save', self: 't3', parent: 't1' }, { id: 4, kind: 'save', self: 'x2', parent: 'x1', pin: 'Other' }];
  const { editorVersions } = load(['editorVersions'], { fileLineage: () => 't3', DECK_ID: 'd', editorStore: () => ({}), indexedDB: null });
  const ids = list => plain(list).map(entry => entry.id);
  assert.deepEqual(ids(editorVersions.ofThisFile(entries)), [1, 2, 3]);
  assert.deepEqual(ids(editorVersions.otherCopyPins(entries)), [4]);
});

test('Editor on a tablet: a second finger or a palm neither moves nor ends a drag; the next first finger counts again', () => {
  const { secondFinger } = load([['secondFinger', '20f-editor-touch-start.js']]);
  const second = secondFinger(), at = (type, pointerId, isPrimary = pointerId === 1, pointerType = 'touch') => second({ type, pointerId, isPrimary, pointerType });
  assert.deepEqual([at('pointerdown', 1), at('pointermove', 1), at('pointerdown', 2), at('pointermove', 2), at('pointerup', 2), at('pointermove', 1), at('pointerup', 1)], [false, false, true, true, true, false, false]);
  at('pointerdown', 1);
  assert.equal(second({ type: 'pointercancel', pointerId: 0, isPrimary: true, pointerType: 'touch', isTrusted: false }), false, 'the editor itself ends the drag when a pinch starts');
  at('pointerup', 1);
  assert.equal(at('pointerdown', 3, false), false, 'nothing else is down');
  assert.equal(at('pointerdown', 4, true), false, 'a first finger whose lift was lost does not block the next one');
  assert.equal(at('pointermove', 9, true, 'mouse'), false);
});
