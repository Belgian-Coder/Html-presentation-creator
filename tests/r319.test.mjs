// Round 319: unit tests of small fixes: "1 slide" in every text that counts; a talk version keeps its backup slides when it is reordered; the comparison of versions uses each version's own times;
// a locked element refuses Paste style and Paste how it appears; a form field never writes on another slide; notes in any tag reach the narration and the translation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const NOTE_NAMES = ['NOTE_LINE_TAGS', 'NOTE_BOX_TAGS', 'isNoteBlock', 'holdsNoteBlock', 'wrapLooseNoteWords', 'noteLineNodes'];

test('a text that counts one thing says it in the singular, with its verb; other numbers and texts stay', () => {
  const { singular } = load(['hasOwn', 'COUNTED_NOUNS', 'COUNTED', 'ONE_VERBS', 'singular']);
  assert.equal(singular('{count} slides have a new planned time.', { count: 1 }), '{count} slide has a new planned time.');
  assert.equal(singular('{count} slides have a new planned time.', { count: 2 }), '{count} slides have a new planned time.');
  assert.equal(singular('{count} changed texts', { count: 1 }), '{count} changed text');
  assert.equal(singular('Imported {count} translations. {same} were the same.', { count: 1, same: 4 }), 'Imported {count} translation. {same} were the same.');
  assert.equal(singular('{done} of {total} texts', { done: 1, total: 5 }), '{done} of {total} texts');
  assert.equal(singular('{count} quizzes, {n} copies, {f} font families', { count: 1, n: 1, f: 1 }), '{count} quiz, {n} copy, {f} font family');
  assert.equal(singular('{count} texts do not fit', { count: '1' }), '{count} text does not fit');
  assert.equal(singular('{plan} planned for the slides you showed', { plan: 1 }), '{plan} planned for the slides you showed');
  assert.equal(singular('{number} of {count} in {slides} slides', { number: 1, count: 6, slides: 3 }), '{number} of {count} in {slides} slides');
  assert.equal(singular('{count} videos and sounds', { count: 1 }), '{count} videos and sounds');
  assert.equal(singular('Slide {numbers} has no speaker notes.', { numbers: 1 }), 'Slide {numbers} has no speaker notes.');
  assert.equal(singular('has {count} videos or sounds without captions', { count: 1 }), 'has {count} videos or sounds without captions');
});

test('editorRoutes.moveSlide: a version\'s slides that are backup slides now stay in it', () => {
  const { moveSlide } = load([['moveSlide', '17-editor-routes-2.js'], 'clamp']);
  const slide = name => ({ getAttribute: () => name });
  let saved = null;
  const route = { slides: ['a', 'spare', 'b', 'c'] };
  moveSlide.call({ scenesOf: () => ['a', 'b', 'c'].map(slide), save: routes => { saved = routes; } }, [route], route, 'c', -1);
  assert.deepEqual(plain(route.slides), ['a', 'c', 'b', 'spare']);
  assert.equal(saved[0], route);
});

test('editorRoutes.compareSeconds counts the version\'s own times', () => {
  const { compareSeconds } = load(['compareSeconds']);
  const self = { secondsOf: (scene, route) => (route && route.times[scene]) || 60 };
  assert.equal(compareSeconds.call(self, ['a', 'b'], { times: { a: 20 } }), 80);
  assert.equal(compareSeconds.call(self, ['a', 'b']), 120);
});

test('Paste style and Paste how it appears leave a locked element alone', () => {
  for (const [name, own] of [['pasteStyle', { copiedStyle: { values: {}, shape: false } }], ['pasteAppear', { copiedAppear: { mode: 'always' } }]]) {
    let changed = 0;
    const locked = { hasAttribute: () => false }, context = load([name], { showToast() {}, ui: key => key, editorTools: { group: [] }, editorCanvas: { selected: locked, change() { changed++; } } });
    context[name].call({ ...own, refuses: list => list.includes(locked) });
    assert.equal(changed, 0, name);
    context[name].call({ ...own, refuses: () => false });
    assert.equal(changed, 1, name);
  }
});

test('Form view: an effect field is written into the slide of its own card, also when another slide is open by then', () => {
  let later = null;
  const written = [], cards = [{ element: 'card one', slide: 'one' }, { element: 'card two', slide: 'two' }];
  const editor = { selected: 'two' }, { onEffectChange } = load(['onEffectChange'], { editor, editorLayers: { refuses: () => false }, editorEffects: { apply: (input, host) => written.push(host) }, historyLabel: text => text, setTimeout: run => { later = run; } });
  const input = { closest: selector => (selector === '.editor-form-card' ? 'card one' : null) };
  const form = { on: true, cards, modelOf: card => card.slide, activate: element => { editor.selected = cards.find(card => card.element === element).slide; }, atPath: () => editor.selected };
  onEffectChange.call(form, input); later();
  assert.deepEqual(written, ['one']);
  assert.equal(editor.selected, 'two', 'the slide that was opened stays the open one');
  cards[0].slide = null;   // (its slide was deleted meanwhile)
  onEffectChange.call(form, input); later();
  assert.equal(written.length, 1);
});

test('notes in a heading, a quote or bare words are spoken and translated like paragraphs', async () => {
  const words = '<h3>Opening</h3><p data-note-step="1">First.</p><blockquote>A quote.</blockquote>Last words.';
  const { editorNarration } = load(['isBridgeLine', 'dropBridgeLines', 'ownNoteText', 'isPresenterHint', ...NOTE_NAMES, 'editorNarration'], { deckLanguages: { translationOf: () => null } });
  const scene = parseDocument('<section><aside class="speaker-notes">' + words + '</aside></section>').querySelector('section');
  assert.deepEqual(plain(editorNarration.notesOf(scene, '')), [{ text: 'Opening', step: 0 }, { text: 'First.', step: 1 }, { text: 'A quote.', step: 0 }, { text: 'Last words.', step: 0 }]);
  assert.equal(scene.querySelector('aside').innerHTML, words, 'the notes themselves stay as they are');
  const page = parseDocument('');
  const document = { createTextNode: text => page.createTextNode(text), createElement: name => { const node = page.createElement(name === 'template' ? 'div' : name); if (name === 'template') node.content = node; return node; } };
  const { notes } = load([['notes', '17-editor-translate-run.js'], ...NOTE_NAMES], { document });
  const seen = [], translated = await notes.call({ piece: async html => { seen.push(html); return { html: '[' + html + ']' }; } }, words, null, {}, 'nl');
  assert.deepEqual(seen, ['Opening', 'First.', 'A quote.', 'Last words.']);
  assert.match(translated, /<h3>\[Opening\]<\/h3><p data-note-step="1">\[First\.\]<\/p><blockquote>\[A quote\.\]/);
});

test('a copy to share takes what the presenter window changed since the editor opened; the model and what was taken before stay as they are', () => {
  const page = () => parseDocument('<div id="deck" data-routes=\'[{"id":"short","slides":["one"]}]\'><div id="stage"><section class="scene" data-name="one" data-estimate="20"></section><section class="scene" data-name="two" data-estimate="30"></section></div></div>');
  const kept = { estimates: { one: 45, two: 99 }, talk: 12, short: { one: 15 } }, wrote = [];
  const context = load([['browserSettingsInto', '17-editor-core-editor.js'], ['setTalkAttribute', '17-editor-core-editor.js'], 'parseJsonOr', 'hasOwn', 'swapMark', 'fingerprintOf', 'djb2'], {
    CONFIG: { storageKeys: { estimates: 'estimates', talkMinutes: 'talk' } }, storage: { read: key => kept[key] }, timePlan: { routeKey: id => id }, talkRoutes: { cleanTimes: times => times || null },
    slideTexts: { savedFor() { return this.saved(); }, saved: () => ({ 'one#1': 'new', 'two#1': 'old' }), writeInto: (copy, keys) => wrote.push(...keys) },
    imageSwaps: { swapped: new Map([['one#pic', { dataUrl: 'data:,x', fileName: 'x.png' }]]), putInto: (stage, files, keys) => { files['x.png'] = 'data:,x'; wrote.push(...keys); } },
    dataBlocks: { keptFor: () => new Map() }, readAssetsOf: () => ({ 'a.png': 'data:,a' }),
  });
  const copy = page(), model = page(), before = model.innerHTML;
  const files = context.browserSettingsInto.call({ model, applied: { estimates: { two: 99 }, texts: { 'two#1': JSON.stringify('old') }, swaps: {} }, setTalkAttribute: context.setTalkAttribute }, copy);
  const estimates = Array.from(copy.querySelectorAll('section')).map(scene => scene.getAttribute('data-estimate'));
  assert.deepEqual(estimates, ['45', '30'], 'a time taken before is not written again (the editor may have changed it since)');
  assert.equal(copy.getElementById('deck').getAttribute('data-talk-minutes'), '12');
  assert.deepEqual(JSON.parse(copy.getElementById('deck').getAttribute('data-routes'))[0].times, { one: 15 });
  assert.deepEqual(wrote, ['one#1', 'one#pic']);
  assert.deepEqual(plain(files), { 'a.png': 'data:,a', 'x.png': 'data:,x' });
  assert.equal(model.innerHTML, before);
});
