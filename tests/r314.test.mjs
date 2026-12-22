// Round 314: unit tests of the editor's slide delete, Duplicate and Paste bookkeeping: a deleted slide leaves the "can be left out" list
// (editorRoutes.dropMissing), a copy leaves review notes and narration with its original (editor.dropOwnMarks), and a cut slide pasted again
// goes back into its talk versions (editorTalkView.joinCut).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const slide = (name, attributes = {}) => {
  const all = Object.assign({ 'data-name': name }, attributes);
  return { getAttribute: key => (key in all ? all[key] : null), hasAttribute: key => key in all, removeAttribute: key => { delete all[key]; }, setAttribute: (key, value) => { all[key] = String(value); }, querySelectorAll: () => [], all };
};

/** editorRoutes.dropMissing over a deck element that holds `optional` (a text) and versions `routes`. */
function dropper(optional, routes = []) {
  const attributes = { 'data-optional-chapters': optional };
  const deck = { getAttribute: key => (key in attributes ? attributes[key] : null), setAttribute: (key, value) => { attributes[key] = value; }, removeAttribute: key => { delete attributes[key]; } };
  const written = [];
  const context = load(['parseJsonOr', 'editorRoutes'], {});
  const routesObject = context.editorRoutes;
  routesObject.deckElement = () => deck;
  routesObject.routes = () => routes;
  routesObject.write = list => written.push(list);
  return { routesObject, attributes, written };
}

test('dropMissing: the names of deleted slides leave data-optional-chapters; titles of an old file stay', () => {
  const { routesObject, attributes } = dropper('["race","local-ai","Old title"]');
  routesObject.dropMissing(['race']);
  assert.equal(attributes['data-optional-chapters'], '["local-ai","Old title"]');
});

test('dropMissing: the last mark going takes the attribute away; a slide not marked changes nothing', () => {
  const one = dropper('["race"]');
  one.routesObject.dropMissing(['race']);
  assert.ok(!('data-optional-chapters' in one.attributes));
  const none = dropper('["race"]');
  none.routesObject.dropMissing(['other']);
  assert.equal(none.attributes['data-optional-chapters'], '["race"]');
  const bare = dropper('["race"]');
  bare.routesObject.dropMissing();
  assert.equal(bare.attributes['data-optional-chapters'], '["race"]');
});

test('dropOwnMarks: a copy drops review notes, review ids, narration and transcript; its other marks stay', () => {
  const inner = slide('x', { 'data-editor-note': '[Ann] fix', 'data-review-ids': 'c1' });
  const scene = slide('a', { 'data-editor-note': '[Ann] fix', 'data-editor-note-done': '', 'data-review-ids': 'c9', 'data-narration': 'x', 'data-transcript': 't', 'data-estimate': '40', 'data-title': 'T' });
  scene.querySelectorAll = selector => (/editor-note|review-ids/.test(selector) ? [inner] : []);
  const { editor } = (() => { const context = load(['editor'], {}); return { editor: context.editor }; })();
  editor.dropOwnMarks(scene);
  assert.deepEqual(Object.keys(scene.all).sort(), ['data-estimate', 'data-name', 'data-title']);
  assert.ok(!('data-editor-note' in inner.all) && !('data-review-ids' in inner.all));
});

test('dropOwnMarks: every narration and transcript attribute goes, in every language and for spoken narration too', () => {
  const scene = slide('a', { 'data-narration': 'img/voice.webm', 'data-narration-tts': 'Hello', 'data-narration-voice': 'Ann', 'data-narration-nl': 'img/stem.webm',
    'data-narration-tts-nl': 'Hallo', 'data-narration-length': '12', 'data-transcript': 'Hi', 'data-transcript-nl': 'Hoi', 'data-transcripts': 'x', 'data-estimate': '40' });
  Object.defineProperty(scene, 'attributes', { get: () => Object.keys(scene.all).map(name => ({ name })) });
  const { editor } = load(['editor'], {});
  editor.dropOwnMarks(scene);
  assert.deepEqual(Object.keys(scene.all).sort(), ['data-estimate', 'data-name']);
});

test('aiCommands duplicate: each copy of a multi-slide or repeated duplicate drops its own marks and joins its original\'s talk versions', () => {
  const said = [];
  const makeScene = name => ({ getAttribute: key => (key === 'data-name' ? name : null), hasAttribute: () => false, cloneNode: () => makeScene(name) });
  const scenes = [makeScene('one'), makeScene('two')];
  let copies = 0;
  const dropped = [], joined = [];
  const editor = { history: [], nextLabel: '', changedNodes: new Set(), modelScenes: () => scenes, select(scene) { this.selected = scene; }, clearSamplesFirst: () => 0, stepAt() {},
    insertSlide(source, after) { const copy = makeScene(source.getAttribute('data-name') + '-copy' + (++copies)); scenes.push(copy); return copy; },
    dropOwnMarks(scene) { dropped.push(scene.getAttribute('data-name')); }, edit(fn) { fn(); } };
  const editorTalkView = { joinCopies(pairs) { joined.push(pairs.map(([source, copy]) => [source.getAttribute('data-name'), copy.getAttribute('data-name')])); } };
  const ctx = load([['runCommand', '17-editor-ai-commands-run.js']], { editor, editorTalkView, ui: key => key, aiSlideNumbers: list => 'slide ' + list.join(','), toastGate: {}, aiAssistant: {} });
  const self = { done() {} };
  for (const command of [{ kind: 'duplicate', slide: 1, slides: [1, 2], times: 1 }, { kind: 'duplicate', slide: 1, times: 2 }]) {
    copies = 0; dropped.length = 0; joined.length = 0;
    ctx.runCommand.call(self, { command }, { say: text => said.push(text) });
    assert.equal(dropped.length, 2, 'every copy drops its own marks');
    assert.equal(joined.length, 1, 'joinCopies called once per command');
    assert.equal(joined[0].length, 2, 'one pair per copy');
    assert.ok(joined[0].every(([source, copy]) => copy === source + '-copy1' || copy === source + '-copy2'));
    assert.deepEqual(dropped, plain(joined[0].map(([source, copy]) => copy)), 'the same copies');
  }
});

/** editorTalkView with the file's slides `names` and versions `routes`. */
function talkView(names, routes, attributes = {}) {
  const slides = names.map(name => slide(name));
  const box = { routes: JSON.parse(JSON.stringify(routes)), written: null, attributes: Object.assign({}, attributes) };
  const editorRoutes = { routes: () => JSON.parse(JSON.stringify(box.routes)), write(list) { box.routes = list; box.written = list; },
    optionalStored: () => JSON.parse(box.attributes['data-optional-chapters'] || '[]'), deckElement: () => ({ setAttribute: (key, value) => { box.attributes[key] = value; } }) };
  const editor = { model: {}, modelScenes: () => slides };
  const context = load(['routePlace', 'routesWithSlides', 'routesWithCopies', 'editorTalkView'], { editor, editorRoutes });
  return { view: context.editorTalkView, box, slideOf: name => slides.find(item => item.getAttribute('data-name') === name) };
}

test('joinCut: a pasted cut slide goes back into its versions with its own time, and into the left-out list', () => {
  const routes = [{ id: 'v1', name: 'Short', slides: ['a', 'c'] }, { id: 'v2', name: 'Own', order: true, slides: ['c', 'a'] }, { id: 'v3', name: 'Gone-slide', slides: ['a'] }];
  const { view, box, slideOf } = talkView(['a', 'b', 'c'], routes);
  view.joinCut([{ memberships: { routes: [{ id: 'v1', time: 20 }, { id: 'v2' }, { id: 'v-deleted' }], optional: true }, scene: slideOf('b') }]);
  assert.deepEqual(plain(box.routes[0].slides), ['a', 'c', 'b']);   // (a version in the file's order: sorted by the file on use)
  assert.deepEqual(plain(box.routes[0].times), { b: 20 });
  assert.deepEqual(plain(box.routes[1].slides), ['c', 'a', 'b']);   // (after the slides of the version that come earlier in the file)
  assert.deepEqual(plain(box.routes[2].slides), ['a']);
  assert.equal(box.attributes['data-optional-chapters'], '["b"]');
});

test('joinCut: a plain paste or a copy writes nothing', () => {
  const { view, box, slideOf } = talkView(['a', 'b'], [{ id: 'v1', name: 'Short', slides: ['a'] }]);
  view.joinCut([{ memberships: undefined, scene: slideOf('b') }, { memberships: null, scene: slideOf('a') }]);
  assert.equal(box.written, null);
});
