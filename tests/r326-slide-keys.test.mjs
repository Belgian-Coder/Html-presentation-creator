// Round 12 of the loop: a slide you clicked in the list is copied, cut, pasted and duplicated by its keys, as with the keyboard in the list.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** The clipboard events of the editor with a fake system clipboard; `done` lists what happened. */
function clipboard(editorState) {
  const handlers = {}, done = [], board = { text: '' };
  const anything = () => ({ addEventListener() {}, hidden: true });
  const editor = Object.assign({ isOpen: () => true, picksInHand: true, element: { querySelector: anything, addEventListener() {} },
    copySlides(cut) { this.picksInHand = !cut; done.push(cut ? 'cut slides' : 'copy slides'); this.slideClipboardMark = 'slides ' + done.length; return true; }, pasteSlides() { this.picksInHand = false; done.push('paste slides'); } }, editorState);
  const editorCanvas = { selected: null, scene: {} };
  const { setUp } = load([['setUp', '19-tools-paste.js']], { editor, editorCanvas, CLIPBOARD_MARK: '[mark] ', settingsPanel: { isOpen: () => false }, window: { getSelection: () => '' },
    document: { addEventListener: (type, run) => { handlers[type] = run; } }, showToast: text => done.push(text), ui: key => key });
  setUp.call({ keyboardIsElsewhere: () => false, playStep: -1, clipboardItem: () => null, pasteKinds: () => ({ image: null, otherFiles: false }), pasteText: text => done.push('text ' + text),
    copy(cut) { this.lastCopyLabel = 'Title'; done.push(cut ? 'cut element' : 'copy element'); } });
  const fire = type => { let prevented = false; handlers[type]({ preventDefault: () => { prevented = true; }, clipboardData: { files: [], getData: () => board.text, setData: (kind, text) => { board.text = text; } } }); return prevented; };
  return { fire, done, board, editor, editorCanvas };
}

test('Ctrl+C, Ctrl+X and Ctrl+V after a click on a slide in the list copy, cut and paste that slide', () => {
  const made = clipboard();
  assert.ok(made.fire('copy') && made.fire('paste') && made.fire('cut') && made.fire('paste'));
  assert.deepEqual(made.done, ['copy slides', 'paste slides', 'cut slides', 'paste slides']);
  assert.equal(made.editor.picksInHand, true, 'the pasted slide is in hand: Delete or Ctrl+D is for it');
});

test('what was copied last is pasted: words from elsewhere, or the selected element, not the slides copied before', () => {
  const made = clipboard();
  made.fire('copy');
  made.board.text = 'a sentence';
  made.fire('paste');
  made.editorCanvas.selected = {};
  made.fire('copy');
  assert.deepEqual(made.done, ['copy slides', 'text a sentence', 'copy element']);
  assert.equal(made.board.text, '[mark] Title');
});

test('nothing in hand: Ctrl+C is left to the browser', () => {
  const made = clipboard({ picksInHand: false });
  assert.equal(made.fire('copy'), false);
  assert.deepEqual(made.done, []);
});

test('Ctrl+D after a click on a slide in the list duplicates it; other Ctrl keys are left alone', () => {
  const keys = [], line = { getClientRects: () => [1], focus() {} };
  const { listKeyAfterClick } = load([['listKeyAfterClick', '17-editor-keys.js']], { editorCanvas: { selected: null } });
  const press = (key, more) => listKeyAfterClick.call({ element: { querySelector: () => ({ querySelector: () => line }) }, onSlideListKey: event => keys.push([event.key, event.ctrlKey]) }, { key, preventDefault() {}, stopPropagation() {}, ...more });
  assert.equal(press('d', { ctrlKey: true }), true);
  assert.equal(press('ArrowDown', {}), true);
  for (const [key, more] of [['s', { ctrlKey: true }], ['d', {}], ['d', { ctrlKey: true, shiftKey: true }], ['ArrowDown', { ctrlKey: true }]]) assert.equal(press(key, more), false);
  assert.deepEqual(keys, [['d', true], ['ArrowDown', false]]);
});

test('a key that puts the keyboard back on the slide area (Ctrl held before its letter) leaves the clicked slide in hand', () => {
  const body = { isConnected: true };
  const editor = { picksInHand: true, isOpen: () => true, element: { querySelector: () => ({ hidden: true }) }, focusRegion() { this.picksInHand = false; this.moved = true; } };   // (as the real one: the focus leaves the list)
  const { keysBackToSlide } = load([['keysBackToSlide', '17-editor-keys.js']], { requestAnimationFrame: run => run(), focusReturn: {}, editorCommands: {}, settingsPanel: { isOpen: () => false }, modalWindow: { open: [] },
    document: { activeElement: body, body, querySelectorAll: () => [] } });
  keysBackToSlide.call(editor);
  assert.equal(editor.moved, true, 'the keyboard goes to the slide area');
  assert.equal(editor.picksInHand, true, 'the clicked slide is still in hand');
});
