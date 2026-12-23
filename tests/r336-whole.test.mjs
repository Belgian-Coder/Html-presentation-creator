import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const source = file => readFileSync(new URL('../src/js/' + file, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const element = (attributes = {}, extra = {}) => ({
  attributes, ...extra,
  getAttribute(name) { return name in this.attributes ? this.attributes[name] : null; },
  setAttribute(name, value) { this.attributes[name] = String(value); },
  removeAttribute(name) { delete this.attributes[name]; }
});

test('claude 5: a time and talk length reset with the editor closed do not come back', () => {
  const { putTimesBack } = load(['putTimesBack'], {
    hasOwn: Object.hasOwn, scenes: [{ dataset: { name: 'a', estimate: '30' } }], deck: { dataset: { talkMinutes: '10' } },
    CONFIG: { storageKeys: { talkMinutes: 't' } }, storage: { read: () => null }, timePlan: { putBack: new Set(['a']), talkPutBack: true }
  });
  const slide = element({ 'data-name': 'a', 'data-estimate': '90' }), root = element({ 'data-talk-minutes': '25' });
  const applied = { estimates: { a: 90 }, talk: 25 };
  const editor = { putTimesBack, setTalkAttribute: minutes => root.setAttribute('data-talk-minutes', minutes) };
  editor.putTimesBack(applied, {}, [slide], { getElementById: () => root });
  assert.equal(slide.getAttribute('data-estimate'), '30');
  assert.equal(root.getAttribute('data-talk-minutes'), '10');
  assert.deepEqual(applied, { estimates: {} });
});

test('claude 8: a swapped picture counts as kept in this browser', () => {
  assert.match(source('13-settings-panel-2.js'), /source\.pictures/);
  assert.match(source('13-settings-panel-reset.js'), /imageSwaps\.resetAll\(\)/);
});

test('claude 11: a comment follows its element to another slide', () => {
  const { sceneFor } = load(['sceneFor']);
  const scene = (name, rid) => element({ 'data-name': name }, { querySelector: selector => (selector === '[data-rid="' + rid + '"]' ? {} : null) });
  const one = scene('one', 'none'), two = scene('two', 'e1');
  assert.equal(sceneFor([one, two], { slide: 'one', target: { rid: 'e1' } }).scene, two);
  assert.equal(sceneFor([one, two], { slide: 'one', target: null }).scene, one);
});

test('claude 13, codex 16: review files use the talk in the editor, and no comment is out of reach', () => {
  const { ownDeckId } = load(['ownDeckId'], { DECK_ID: 'old' });
  assert.equal(ownDeckId.call({ model: { getElementById: () => element({ 'data-deck-id': 'new' }) } }), 'new');
  assert.match(source('17-editor-save.js'), /'data-review-of', this\.ownDeckId\(\)/);
  assert.doesNotMatch(source('17-editor-review.js'), /comments\.slice\(0, 500\)/);
});

test('codex 17: the talk length of a new file is set after the copy policy', () => {
  const save = source('17-editor-save.js');
  assert.ok(save.indexOf('options.talkMinutes') > save.indexOf('applyCopyPolicy(copy, destinations)'));
  assert.match(source('17-editor-new-2.js'), /talkMinutes: minutes/);
});

test('codex 10: a time the AI sets drops the older one of this browser', () => {
  assert.match(source('17-editor-ai-assistant-changes.js'), /forgetBrowserTimes/);
  assert.match(source('17-editor-ai-commands-2.js'), /forgetBrowserTimes/);
});

test('codex 12: the files of an imported block master are renamed with the slides', () => {
  assert.match(source('19c-tables-changes.js'), /takeFiles\(Array\.from\(content\.children\)\)/);
  assert.match(source('17-editor-panel.js'), /bringAlong\(inserted, foreignDocument, nodes =>/);
});

test('codex 20: the fallback for idle time runs out', () => {
  for (const file of ['17-editor-export.js', '10b-presenter-upnext.js']) assert.doesNotMatch(source(file), /timeRemaining: \(\) => 8/);
});

test('agy 5: a take keeps its deck id after the first slide changed the address', () => {
  assert.match(source('16-transcript-keeper.js'), /const hash = this\.startHash/);
});

test('agy 9: a transcript that cannot be copied stays the file\'s', async () => {
  const { adopt } = load(['adopt']);
  const item = { id: 'x' };
  assert.equal(await adopt.call({ ask: async () => null }, item, [{ seq: 0 }]), false);
  assert.equal(item.browser, undefined);
});

test('agy 10, 15: sleeping sound contexts are woken, and a failing meter does not throw', () => {
  let woken = 0;
  const { wakeSound } = load(['wakeSound']);
  wakeSound({ state: 'suspended', resume: async () => { woken++; } });
  wakeSound({ state: 'running', resume: async () => { woken++; } });
  assert.equal(woken, 1);
  assert.equal(source('20e-editor-take.js').match(/wakeSound\((?:this\.mixer\.)?context\)/g).length, 2, 'the recording and the joining');
  const { listenToLevel } = load(['listenToLevel'], { audioContextClass: () => function () { throw new Error('no'); } });
  assert.equal(typeof listenToLevel({}, () => {}), 'function');
});

test('agy 12: an entry that unpacks to more than it says is refused', async () => {
  const { bytesOf } = load(['bytesOf'], { DataView, Uint8Array, Blob, Response, DecompressionStream });
  const packed = new Uint8Array(await new Response(new Blob(['a'.repeat(5000)]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
  const zip = new Uint8Array(30 + packed.length);
  new DataView(zip.buffer).setUint32(0, 0x04034B50, true);
  zip.set(packed, 30);
  const entry = { flags: 0, method: 8, offset: 0, compressed: packed.length };
  assert.equal((await bytesOf(zip, { ...entry, size: 5000 })).length, 5000);
  await assert.rejects(bytesOf(zip, { ...entry, size: 10 }), /zip-too-big/);
});

test('agy 16: a moved point never has both reveal and a click step', () => {
  const { givePlaces } = load(['givePlaces']);
  const classes = new Set(['reveal']);
  const item = element({}, { style: { setProperty() {}, removeProperty() {} }, classList: { toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)) } });
  givePlaces.call({ pointsOf: () => [item] }, null, [{ step: '1', order: '' }]);
  assert.equal(classes.has('reveal'), false);
});

test('agy 17: Change layout carries an effect block whole', () => {
  assert.match(source('17-editor-slides.js'), /const copy = whole\.cloneNode\(true\)/);
  assert.match(source('17-editor-slides.js'), /content\(made\)\)\.append\(copy\)/);
});
