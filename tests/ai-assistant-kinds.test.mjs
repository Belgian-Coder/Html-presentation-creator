// Unit tests of the AI assistant's apply and undo parts (round 233 code-quality pass): paths from a slide to an element, the change kinds (AI_CHANGE_KINDS),
// a click step on a whole block, timing plans made to add up, the shared text helpers (aiChunks, aiWordCount, aiParseJson).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const slide = () => parseDocument('<section class="scene" data-name="intro" data-estimate="30"><h2>Title</h2><ul><li>One</li><li>Two</li><li>Three</li></ul><aside class="speaker-notes"><p>Say hi</p></aside></section>').children[0];
const paths = load(['aiPathIn', 'aiAtPath', 'aiSettlePaths', 'aiElementOf']);

test('aiPathIn and aiAtPath: the path from a slide finds the same element again, also in a copy', () => {
  const scene = slide(), third = scene.querySelectorAll('li')[2];
  assert.deepEqual(plain(paths.aiPathIn(scene, third)), [1, 2]);
  assert.equal(paths.aiAtPath(scene, [1, 2]), third);
  assert.equal(paths.aiAtPath(scene.cloneNode(true), [1, 2]).textContent, 'Three');
  assert.equal(paths.aiAtPath(scene, [1, 9]), null);
  assert.deepEqual(plain(paths.aiPathIn(scene, scene)), []);
});

test('aiSettlePaths and aiElementOf: paths taken after an insert; a change finds its element, or the one at its path when it was replaced', () => {
  const scene = slide(), list = scene.querySelectorAll('ul')[0], [one, two] = scene.querySelectorAll('li');
  const added = list.createElement('li');
  added.textContent = 'New';
  added.parent = list; list.children.splice(1, 0, added);   // (a point put in after the first one)
  const changes = [{ node: two }, { node: added }, { path: null }];
  paths.aiSettlePaths(changes, scene);
  assert.deepEqual(plain(changes.map(change => change.path)), [[1, 2], [1, 1], null]);
  one.isConnected = two.isConnected = true;
  assert.equal(paths.aiElementOf({ node: two, path: [1, 2] }, scene), two);
  two.isConnected = false;
  assert.equal(paths.aiElementOf({ node: two, path: [1, 0] }, scene), one, 'a stale element: the one at its path');
});

/** The kinds with a stand-in editor: each edit runs at once and counts as one undo step. */
function kinds() {
  const steps = [];
  const editor = { changedNodes: new Set(), nextLabel: null, modelScenes: () => [], edit(change) { steps.push(this.nextLabel); change(); } };
  const ctx = load(['AI_CHANGE_KINDS', 'aiPutAttribute', 'aiFillNotes', 'aiSlideSignature', 'removeSpeakerNotes', 'speakerNotesOf'], { editor, document: { createElement: () => ({}) } });
  return { K: ctx.AI_CHANGE_KINDS, editor, steps };
}
const assistant = scene => ({ sceneNamed: name => (name === 'intro' ? scene : null), describe: action => action.type, describeHtml: action => action.type,
  withLabel(label, work) { return work(); } });

test('AI_CHANGE_KINDS: every kind names its actions and phase; all but split can be undone', () => {
  const { K } = kinds();
  assert.deepEqual(Object.keys(K), ['time', 'click', 'rewrite', 'notes', 'addPoint', 'addSlide', 'translate', 'reorder', 'split']);
  const actions = Object.values(K).flatMap(kind => kind.actions);
  assert.equal(new Set(actions).size, actions.length, 'one kind per action');
  Object.entries(K).forEach(([name, kind]) => { assert.ok([1, 2, 3, 4].includes(kind.phase), name); assert.equal(typeof kind.apply, 'function', name); assert.equal(typeof kind.undo === 'function', name !== 'split', name); });
});

test('AI_CHANGE_KINDS time: apply records before and after, undo takes it back only while the time is still the new one', () => {
  const { K, editor } = kinds(), scene = slide(), changes = [], self = assistant(scene);
  const run = { scene, changes, record: (kind, action, target, extra) => changes.push(Object.assign({ kind, slide: target.getAttribute('data-name') }, extra)) };
  K.time.apply.call(self, { type: 'setTime', slide: '', seconds: 45 }, run);
  assert.equal(scene.getAttribute('data-estimate'), '45');
  assert.ok(editor.changedNodes.has(scene));
  assert.deepEqual(plain(changes), [{ kind: 'time', slide: 'intro', before: '30', after: '45' }]);
  scene.setAttribute('data-estimate', '50');
  assert.equal(K.time.undo.call(self, changes[0], scene, 'Undo'), 'ai.cannotUndo', 'changed by hand since: refused');
  scene.setAttribute('data-estimate', '45');
  assert.equal(K.time.undo.call(self, changes[0], scene, 'Undo'), '');
  assert.equal(scene.getAttribute('data-estimate'), '30');
  K.time.apply.call(self, { type: 'setTime', slide: 'gone', seconds: 45 }, run);
  assert.equal(changes.length, 1, 'a slide that is not there: nothing');
});

test('AI_CHANGE_KINDS addSlide: Undo refuses a new slide that was edited since', () => {
  const { K } = kinds(), scene = slide();
  assert.equal(K.addSlide.undo.call(assistant(scene), { after: '<section>as made</section>' }, scene, 'Undo'), 'ai.slideChanged');
});

const blocks = load(['wholeBlocks']);
test('wholeBlocks: one text of each column on a click becomes the whole column; two texts of one column stay as they are', () => {
  const column = (...texts) => ({ texts, contains(element) { return texts.includes(element); } });
  const t = ['t0', 't1', 't2', 't3'].map(id => ({ id })), ctx = { blocks: [column(t[0], t[1]), column(t[2], t[3])], elements: t };
  const clicks = [{ type: 'setClick', target: 't0', step: 1 }, { type: 'setClick', target: 't2', step: 2 }];
  assert.deepEqual(plain(blocks.wholeBlocks(clicks, 'show the columns one by one', ctx).map(action => action.target)), ['b1', 'b2']);
  assert.deepEqual(plain(blocks.wholeBlocks(clicks, 'show these texts one by one', ctx).map(action => action.target)), ['t0', 't2'], 'no word for a block: as the model said');
  assert.deepEqual(plain(blocks.wholeBlocks([clicks[0], { type: 'setClick', target: 't1', step: 2 }], 'the columns', ctx).map(action => action.target)), ['t0', 't1']);
});

test('fitTimes: a plan with a total adds up to it, slides the model left out keep their share; no total, nothing changes', () => {
  const scenes = ['a', 'b', 'c'].map(name => ({ getAttribute: key => (key === 'data-name' ? name : key === 'data-estimate' ? '60' : null), hasAttribute: () => false }));
  const self = { sceneNamed: name => scenes.find(scene => scene.getAttribute('data-name') === name) };
  const context = load(['fitTimes', 'aiTotalSeconds', 'aiScaleTimes'], { aiSlideOfRequest: () => null, editor: { modelScenes: () => scenes, presentedScenes: () => scenes.filter(scene => !scene.hasAttribute('data-backup') && !scene.hasAttribute('data-skip')) } });
  const times = [{ type: 'setTime', slide: 'a', seconds: 120 }, { type: 'setTime', slide: '', seconds: 60 }, { type: 'rewrite', target: 't0', text: 'x' }];
  const fitted = context.fitTimes.call(self, times, 'Plan a 4-minute talk', { scene: scenes[1] });
  assert.equal(fitted.filter(action => action.type === 'setTime').reduce((sum, action) => sum + action.seconds, 0), 240);
  assert.deepEqual(plain(fitted.filter(action => action.type === 'setTime').map(action => action.slide)), ['a', 'b', 'c']);
  assert.equal(fitted[0].type, 'rewrite');
  assert.equal(context.fitTimes.call(self, times, 'make it shorter', { scene: scenes[1] }), times);
});

const text = load(['aiChunks', 'aiWordCount', 'aiParseJson']);
test('aiChunks: paragraphs stay together when they fit, joined by an empty line; a long line is cut at its sentences', () => {
  assert.deepEqual(plain(text.aiChunks('One.\n\nTwo.', 50)), ['One.\n\nTwo.']);
  assert.deepEqual(plain(text.aiChunks('One sentence here. Another one here.', 20)), ['One sentence here.', 'Another one here.']);
  assert.ok(text.aiChunks('x'.repeat(95), 40).every(piece => piece.length <= 40));
});
test('aiWordCount and aiParseJson: words, not punctuation; JSON also inside ``` marks or with words around it', () => {
  assert.equal(text.aiWordCount('Hello, world — 2026!'), 3);
  assert.equal(text.aiWordCount(''), 0);
  assert.deepEqual(plain(text.aiParseJson('```json\n{"a":1}\n```')), { a: 1 });
  assert.deepEqual(plain(text.aiParseJson('Here: {"a":[1]} done')), { a: [1] });
  assert.equal(text.aiParseJson('nonsense'), null);
});
