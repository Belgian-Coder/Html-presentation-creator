import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

test('importTexts saves and redraws once, however many texts changed', () => {
  const batches = [];
  const items = [1, 2, 3].map(n => ({ key: 'k' + n, kind: 'text', slideName: 's', text: 'old' + n }));
  const { importTexts } = load(['importTexts'], {
    slideTexts: { items, set: () => batches.push(1), setMany: changes => batches.push(changes.length) },
    originalValueOf: item => item.text, editableValueOf: item => item.text,
    textEditor: { markOutOfDate() {}, render() {} }, ui: key => key,
  });
  importTexts({ slides: items.map(item => ({ key: item.key, original: item.text, text: 'new' })) });
  assert.deepEqual(batches, [3]);
});

test('phoneSlideAddress keeps the talk version of a web page', () => {
  const { phoneSlideAddress } = load(['phoneSlideAddress'], {});
  assert.equal(phoneSlideAddress('https://x.test/t/', 'nl', '', 'a', 'v-short'), 'https://x.test/t/?lang=nl&route=v-short#a');
  assert.equal(phoneSlideAddress('https://x.test/t/', '', '', 'a', 'v-short'), 'https://x.test/t/?route=v-short#a');
  assert.equal(phoneSlideAddress('', 'nl', 'Deck.html', 'a', 'v-short'), 'Deck.html#a');
});

test('putChoices puts the caption size on screen (Reset and its Undo)', async () => {
  const applied = [];
  const { putChoices } = load([['putChoices', '16-caption-settings.js']], {
    storage: { write() {} }, CONFIG: { storageKeys: {} }, captionTranslation: { check() {} }, applyCaptionScale: size => applied.push(size),
  });
  await putChoices.call({ CHOICES: ['size'], language: () => 'en', saved: () => ({ size: 'xl' }), sizeChoice: () => 'm', paintSizeLabel() {}, resend() {} }, {});
  assert.deepEqual(applied, ['m']);
});

test('cancelling a model download that ignores the signal lets the next one start', () => {
  // (load() would find the `const cancel` of the click handler, so the method is cut out of the file itself)
  const source = readFileSync(new URL('../src/js/16-on-device-models.js', import.meta.url), 'utf8').match(/^    cancel\(id\) \{[\s\S]*?^    \},/m)[0];
  const { cancel } = new Function('downloadWatch', 'return {' + source + '};')({ forget() {} });
  let started = 0;
  const panel = { queue: ['b'], running: new Set(['a']), tries: new Map([['a', {}]]), draw() {}, startNext() { if (!this.running.size) started++; } };
  cancel.call(panel, 'a');
  assert.equal(panel.running.size, 0);
  assert.equal(started, 1);
});

test('live screen: a window without the stream gets frames although the audience window has it', () => {
  const sent = [], peer = {}, second = {};
  const { tell } = load([['tell', '07-fx-live-screen.js']], {
    peerWindow: () => peer, effectSend: (el, data) => sent.push(data), LIVE_RELAY: { everyMs: 100 }, setInterval: () => 7, clearInterval() {}, screenLink: { serve() {}, close() {}, has: () => false },
  });
  const run = { stream: {}, relay: 0 };
  tell.call({ runs: new Map([['el', run]]), channel: () => 'fx', outputs: () => [peer, second], attach: (el, win) => (win || peer) === peer, sendFrames() {} }, 'el');
  assert.equal(run.direct, false);
  assert.equal(run.relay, 7);
  assert.equal(sent[0].direct, false);
});

test('confidence monitor: the Next picture shows the next click while the slide has one', () => {
  const drawn = [];
  const { refreshNext } = load([['refreshNext', '12c-confidence-prompter.js']], {
    stepsLeft: () => 2, state: { step: 1, currentIndex: 0 }, nextSlideIndex: () => 1, agenda: { cue: () => '', nextIndex: () => -1 }, nextClickCue: () => 'cue',
    ui: key => key, clicksBadgeOf: () => ({ key: 'x' }), notesOf: () => '', isBackupSlide: () => false,
  });
  const element = { querySelector: () => null };
  refreshNext.call({ data: {}, shown: {}, put: (name, key, write) => { if (name === 'preview') write(); }, drawPreview: (next, click) => drawn.push([next, click]) }, element, 0, {});
  assert.deepEqual(drawn, [[1, 2]]);
});

test('Stream Deck pictures are drawn again after a theme, talk version or text change', () => {
  const seen = [];
  let colour = 'white', route = '';
  const { update, lookNow } = load([['update', '12e-stream-deck.js'], ['lookNow', '12e-stream-deck.js']], {
    talkRoutes: { activeId: () => route }, root: { dataset: {}, style: { getPropertyValue: () => colour } }, COLOR_SETTINGS: [{ token: '--c' }], THEME_STYLE_TOKENS: [],
  });
  const deck = { textsSeen: 0, lookNow, thumbs: new Map(), cssText: '', refresh: (entry, force) => seen.push(force) };
  const entry = {}, run = () => update.call(deck, entry, false, false);
  run(); run(); colour = 'black'; run(); route = 'v'; run(); deck.textsSeen++; run(); run();
  assert.deepEqual(seen, [false, false, true, true, true, false]);
});
