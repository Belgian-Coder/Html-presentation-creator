// Round 336: the canvas after the full review: dropped words, a number being typed, pasted files, a point added in Form view, a saved take, the joining in a hidden tab.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

test('words dropped into a slide text come in as plain words, never as HTML', () => {
  const inserted = [], text = { isConnected: true, focus() {}, closest: selector => (selector === '[contenteditable="true"]' ? text : null) };
  const range = { setStart() {}, setEnd() {} };
  const document = { createRange: () => range, getSelection: () => ({ removeAllRanges() {}, addRange() {} }), execCommand: (name, show, words) => inserted.push([name, words]) };
  const { droppedWords } = load(['droppedWords'], { document, setTimeout: work => work(), runSafely: (name, work) => work(), ui: key => key, showToast() {} });
  const canvas = { pastedLine: raw => raw.replace(/\s+/g, ' '), breakTyping() {}, finishTyping() {} };
  let stopped = 0;
  const event = { inputType: 'insertFromDrop', target: text, preventDefault: () => stopped++, getTargetRanges: () => [{}], dataTransfer: { getData: type => (type === 'text/plain' ? 'two\nwords' : '<img src="https://x">') } };
  assert.equal(droppedWords.call(canvas, event), true);
  assert.deepEqual([stopped, plain(inserted)], [1, [['insertText', 'two words']]]);
  assert.equal(droppedWords.call(canvas, { ...event, inputType: 'insertText' }), false);
});

test('a number being typed over is saved by finishTyping and dropped by a redraw', () => {
  const asked = [];
  const { finishTyping } = load([['finishTyping', '18-editor-canvas-4.js']], { runSafely: (name, work) => work(), editorOutline: { flush() {} }, editor: { selected: null }, editorTools: {}, videoTrim: {} });
  try { finishTyping.call({ numberEdit: keep => asked.push(keep), typingRecorded: false }); } catch (error) { /* the rest of finishTyping needs a page */ }
  assert.deepEqual(asked, [true]);
  assert.match(sourceOf('render', '18-editor-canvas-show.js'), /if \(this\.numberEdit\) this\.numberEdit\(false\);[\s\S]*innerHTML = ''/);
});

test('a pasted picture keeps its own file when its name now belongs to another one', () => {
  const { pastedFiles } = load([['pastedFiles', '19-tools-paste.js'], 'addAsset', 'fileSlug', 'hasOwn']);
  const assets = { 'img/a.png': 'data:image/png;base64,NEW' };
  const { renamed, added } = pastedFiles({ 'img/a.png': 'data:image/png;base64,OLD', 'img/b.png': 'data:image/png;base64,B' }, assets);
  assert.deepEqual([plain(renamed), added], [{ 'img/a.png': 'img/a-2.png' }, 2]);
  assert.equal(assets['img/a.png'], 'data:image/png;base64,NEW');
  assert.equal(pastedFiles({ 'img/b.png': 'data:image/png;base64,B' }, assets).added, 0);
});

test('Add point in Form view makes room for its click; points that share a click keep sharing it', () => {
  const add = steps => {
    const room = [], points = steps.map(step => ({ step }));
    const copy = { matches: () => true, querySelectorAll: () => [], attributes: [], removeAttribute() {}, before() {} };
    const after = { after() {} };
    let given = null;
    const { addPoint } = load([['addPoint', '20g-editor-form-2.js']], { ui: key => key, editorLayers: { refuses: () => false }, editorLanguages: { restoreFromCanvas() {} }, editorCanvas: { dropPointExtras() {}, makeRoomForClick: click => room.push(click), freshCopyWithRules: () => copy, scene: null } });
    addPoint.call({ atPath: path => (path === 'list' ? {} : after), pointsOf: () => [after], placesOf: () => points.map(({ step }) => ({ step, order: '1' })), pointChange: (name, work) => work(), gapBefore: () => null, givePlaces: (list, places) => { given = places; }, pathText: () => '' }, 'list', 'point');
    return { room, step: given[given.length - 1].step };
  };
  assert.deepEqual(add(['1', '2', '3']), { room: [4], step: '4' });
  assert.deepEqual(add(['2', '2']), { room: [], step: '2' });
  assert.deepEqual(add([null, null]), { room: [], step: null });
});

test('a saved take can be downloaded again, and the joining waits while the tab is hidden', () => {
  assert.match(sourceOf('saved', '20e-editor-take.js'), /'take\.again', \(\) => downloadFile\(name, blob, blob\.type\)/);
  const calls = [], heard = {}, document = { hidden: false, addEventListener: (name, work) => { heard[name] = work; }, removeEventListener: name => { delete heard[name]; } };
  const { holdJoinWhileHidden } = load(['holdJoinWhileHidden'], { document });
  const job = { playing: true }, video = { paused: false, pause() { this.paused = true; calls.push('pause'); }, play: async function () { this.paused = false; calls.push('play'); } };
  const recorder = { state: 'recording', pause() { this.state = 'paused'; }, resume() { this.state = 'recording'; } };
  const end = holdJoinWhileHidden(job, video, recorder);
  document.hidden = true; heard.visibilitychange();
  assert.deepEqual([calls.join(), recorder.state], ['pause', 'paused']);
  document.hidden = false; heard.visibilitychange();
  assert.deepEqual([calls.join(), recorder.state], ['pause,play', 'recording']);
  end();
  assert.equal(heard.visibilitychange, undefined);
  assert.match(sourceOf('joinPieces', '20e-editor-take-store.js'), /holdJoinWhileHidden\(job, video, recorder\)/);
});

test('what comes from another file: no HTML with handlers in a translation, no address elsewhere, no rule that reaches past its element', () => {
  const { foreignCss } = load(['noTags', 'foreignCss'], { editorCode: { safeInStyle: text => text } });
  assert.equal(foreignCss('background: url(https://a/b.png) no-repeat; color: red'), 'background: none no-repeat; color: red');
  assert.equal(foreignCss('mask: url("data:image/png;base64,A=="); fill: url(#g)'), 'mask: url("data:image/png;base64,A=="); fill: url(#g)');
  assert.equal(foreignCss('background: u\\72l(https://a/b.png)'), 'background: none');
  assert.equal(foreignCss('content: "\\201C"'), 'content: "\\201C"');
  assert.equal(foreignCss('background: image-set("https://a/b.png" 1x)'), 'background: none');
  const { isElementSheet } = load([['isElementSheet', '20e-editor-code-2.js']]);
  const code = { staysOnElement: () => true, isElementSheet };
  assert.equal(code.isElementSheet('@scope {[data-css="a"] {color: red\n}}', 'a'), true);
  assert.equal(code.isElementSheet('body { display: none } @scope {[data-css="a"] {color: red\n}}', 'a'), false);
  assert.match(sourceOf('foreignSlidesOf', '17-editor-panel.js'), /this\.cleanForeign\(result\.node\)/);
  assert.match(sourceOf('bringAlong', '19c-tables-changes.js'), /editor\.cleanForeignMaster\(found\.html\)/);
});

test('a text changed outside the editor is an undo step of its own when there are older steps', () => {
  const run = (history, kept) => {
    const recorded = [], editor = { history, future: [], applied: undefined, model: {}, modelScenes: () => [], setTalkAttribute() {}, snapshot: () => 'before', record(ready) { recorded.push([ready, this.nextLabel]); } };
    const { takeBrowserSettings } = load(['takeBrowserSettings'], { runSafely: (name, work) => work(), storage: { read: key => (key === 'talk' ? kept : null) }, CONFIG: { storageKeys: { talkMinutes: 'talk' } }, editorRoutes: { routes: () => [] },
      slideTexts: { savedFor: () => ({}) }, imageSwaps: { swapped: new Map() }, ui: key => key });
    takeBrowserSettings.call(editor);
    return recorded;
  };
  assert.deepEqual(run(['step'], 30), [['before', 'editor.historyOutside']]);
  assert.deepEqual(run(['step'], null).length, 0, 'nothing came in');
  assert.deepEqual(run([], 30).length, 0, 'no older step to undo');
});
