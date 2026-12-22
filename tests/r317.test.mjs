// Round 317: unit tests of small fixes: numbers in Dutch and French (a real minus, the axis, sankey amounts); a time plan without a time; interface texts with "</script>" in a copy; pictures a
// layout also names are not offered as smaller; a draft and Undo back to the file; Earlier versions keeps the deck's id; the poll, emoji rain, what-if and live screen effects.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jsParts, load, plain, pageStub, CHART_NUMBER_NAMES, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const numbers = (lang, more = []) => load([...CHART_NUMBER_NAMES, 'documentDecimalMark', 'numberText', 'parseWrittenNumber', 'clamp', ...more], { ...pageStub(lang), chartGroupFrom: 5 });
const wait = () => new Promise(done => setTimeout(done, 5));

test('chartNiceText: a typed real minus is read as a minus, in the language of the slides', () => {
  const { chartNiceText } = numbers('fr', ['chartNiceText']);
  assert.equal(chartNiceText('\u221212,5%'), chartNiceText('-12,5%'));
  assert.match(chartNiceText('\u221212,5%'), /^\u221212,5\s%$/);
  assert.equal(chartNiceText('\u22123', 1), '\u22123,0');
});

test('a sankey amount and an interval axis are written with the deck\'s decimal mark', () => {
  const nl = numbers('nl', ['sankeyLineText', 'intervalNumber']), en = numbers('en', ['sankeyLineText', 'intervalNumber']);
  assert.equal(nl.sankeyLineText({ names: ['A', 'B'], value: 12.5, written: '12,5' }), 'A > B: 12,5');
  assert.equal(en.sankeyLineText({ names: ['A', 'B'], value: 12.5, written: '12.5' }), 'A > B: 12.5');
  assert.equal(nl.intervalNumber(-2.5), '\u22122,5');
  assert.equal(en.intervalNumber(-2.5), '\u22122.5');
});

test('applyPlanSeconds: null or an empty text is no time (not 0 seconds)', () => {
  let plan = null;
  const { applyPlanSeconds } = load(['applyPlanSeconds', 'hasOwn'], { scenes: ['a', 'b', 'c', 'd', 'e'].map(name => ({ dataset: { name } })), CONFIG: { pace: { maxPlanSeconds: 7200 } }, timePlan: { setMany: value => { plan = value; } } });
  assert.equal(applyPlanSeconds({ a: 40, b: null, c: ' ', d: '25', e: 0 }), 3);
  assert.deepEqual(plain(plan), { a: 40, d: 25, e: 0 });
});

test('applyCopyPolicy: an interface text with "</script>" never ends its block in a copy', () => {
  const { parseJsonOr } = load(['parseJsonOr']);
  const { applyCopyPolicy } = load([...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'isEmptyData', 'applyCopyPolicy'], { parseJsonOr });
  const copy = parseDocument('<div id="deck"><div id="stage"></div><script id="deckUiTexts">{"editor.save":"x","nav.next":"Next \\u003c/script> <b>"}</script></div>');
  applyCopyPolicy(copy, new Set(['all', 'view']));
  const text = copy.getElementById('deckUiTexts').textContent;
  assert.ok(!text.includes('<'), text);
  assert.deepEqual(JSON.parse(text), { 'nav.next': 'Next </script> <b>' });
});

test('mediaShrink.candidates: a picture that a layout or a recording also names is not offered (its old file would stay)', () => {
  const big = 'data:image/png;base64,' + 'A'.repeat(400 * 1024), use = more => ({ slides: [1], ...more });
  const uses = new Map([['a', use()], ['b', use({ templates: true })], ['c', use({ elsewhere: true })]]);
  const candidates = load([['candidates', '17-editor-shrink.js']], { mediaInventory: { isUnused: () => false } }).candidates;
  assert.deepEqual(plain(candidates.call({ MIN_SIZE: 300 * 1024 }, { assets: { a: big, b: big, c: big }, uses })).map(item => item.name), ['a']);
});

test('flushDraft: Undo back to the file while a draft is being written: the draft goes after that write, and the older drafts stay', async () => {
  const log = [];
  let written;
  const { flushDraft, removeOwnDraft } = load(['flushDraft', 'removeOwnDraft'], {
    clearTimeout() {}, cancelIdleCallback() {}, performance, Blob, draftKey: () => 'mine', fileFingerprint: () => 'f', livePages: { start() {} }, textFingerprint: text => text,
    editorDrafts: { set: () => { log.push('set'); return new Promise(done => { written = () => { log.push('written'); done('mine'); }; }); }, remove: async () => { log.push('remove'); } },
  });
  let html = 'changed';
  const editor = { dirty: true, model: {}, cleanHtml: 'file', serialize: () => html, workTheme: () => '', renderStatus() {}, draftWritten() {}, dropDeclinedDrafts: () => log.push('dropped'), flushDraft, removeOwnDraft };
  editor.flushDraft();
  html = 'file';
  const back = editor.flushDraft();
  await wait();
  assert.deepEqual(log, ['set'], 'nothing is removed while the write runs');
  written();
  await back;
  assert.deepEqual(log, ['set', 'written', 'remove']);
});

test('Earlier versions: a restored version gets the id of the opened file, never that of a new talk with a file of its own', async () => {
  const restoredId = async (bound, versionId, now = bound || 'opened', started = bound) => {
  const own = parseDocument('<div id="deck" data-deck-id="' + now + '"></div>'), deck = { getAttribute: () => 'opened' };
  const other = parseDocument('<div id="deck" data-deck-id="' + versionId + '"><div id="stage"><section class="scene" data-name="a"></section></div></div>');
  const query = other.querySelector.bind(other), queryAll = other.querySelectorAll.bind(other), plainly = selector => selector.replace(' > ', ' ');
  other.querySelector = selector => query(plainly(selector));
  other.querySelectorAll = selector => queryAll(plainly(selector));
  let restored = null;
  const editor = { model: own, freshDeckId: started, freshFile: bound && { deckId: bound }, selected: null, closeDialog() {}, record() {}, restore: step => { restored = step; }, snapshot() { return { deckAttributes: ['x', this.model.getElementById('deck').getAttribute('data-deck-id')] }; } };
  const { restore } = load([['restore', '17-editor-versions.js']], { editor, deck, UNDO_DECK_ATTRIBUTES: ['style', 'data-deck-id'], DOMParser: class { parseFromString() { return other; } }, editorCanvas: { finishTyping() {} }, showToast() {}, ui: key => key });
  await restore.call({ load: async () => '<html>', labelOf: () => '' }, {}, { isConnected: false });
  return restored.deckAttributes[1];
  };
  assert.equal(await restoredId(null, 'theirs'), 'opened');
  assert.equal(await restoredId('new-talk', 'opened'), 'opened');   // (New presentation saved in a file of its own, then the version from before: Save asks for a place, it never writes over that file)
  assert.equal(await restoredId('new-talk', 'new-talk'), 'new-talk');
  assert.equal(await restoredId('new-talk', 'new-talk', 'opened'), 'new-talk');   // (the version from before restored first, then the new talk's own again)
  assert.equal(await restoredId(null, 'new-talk', 'new-talk', 'new-talk'), 'new-talk');   // (a new talk saved as a download: no file is bound to it)
});

test('poll: a vote added while the percents count up changes the number they end on', () => {
  const frames = [], percent = { dataset: { value: '50' }, style: { getPropertyValue: () => '0' }, textContent: '' };
  let now = 0;
  const { countUp } = load([['countUp', '07-fx-audience-poll.js'], 'clamp'], { CONFIG: { poll: { staggerMs: 0, growMs: 100 } }, performance: { now: () => now }, cancelAnimationFrame() {}, requestAnimationFrame: run => frames.push(run), percentText: value => value + '%' });
  countUp({ querySelector: () => percent });
  percent.dataset.value = '33';
  now = 200;
  frames.shift()(now);
  assert.equal(percent.textContent, '33%');
});

test('emoji rain: a click back stops the waves still to come, a click on starts three', () => {
  const stopped = [];
  let made = 0;
  const rain = jsParts.find(part => part.name === '07-fx-audience-poll.js').text.split("name: 'emoji-rain'")[1], source = /^ {4}(step\(el, step, scene, info\) \{[\s\S]*?^ {4}\}),$/m.exec(rain)[1];   // (the poll in this part has a step of its own)
  const { step } = new Function('setTimeout', 'clearTimeout', 'return { ' + source + ' };')(() => ++made, id => stopped.push(id));
  const el = { _fx: { timers: [], anims: [], last: 0 }, querySelector: () => null };
  step.call({ clear() {}, shower() {} }, el, 2, null, {});
  assert.equal(made, 3);
  step.call({ clear() {}, shower() {} }, el, 1, null, {});
  assert.deepEqual(stopped, [1, 2, 3]);
  assert.equal(made, 3);
});

test('live screen: a drag the browser takes away leaves no listener and no crop', () => {
  const heard = new Map(), calls = [];
  const window = { addEventListener: (type, run) => heard.set(type, run), removeEventListener: type => heard.delete(type) };
  const { dragStart } = load([['dragStart', '07-fx-live-screen.js'], 'clamp'], { window });
  const view = { getBoundingClientRect: () => ({ left: 0, top: 0, width: 100, height: 50 }) };
  const el = { classList: { contains: () => true }, querySelector: selector => (/view/.test(selector) ? view : { style: {} }) };
  dragStart.call({ cropMode: (at, on) => calls.push('crop mode ' + on), setCrop: () => calls.push('crop') }, el, { button: 0, pointerId: 1, clientX: 10, clientY: 10, stopPropagation() {}, preventDefault() {} });
  assert.equal(heard.size, 3);
  dragStart.call({ cropMode: () => calls.push('second'), setCrop: () => calls.push('second') }, el, { button: 0, pointerId: 2, isPrimary: false, clientX: 50, clientY: 20, stopPropagation() {}, preventDefault() {} });
  heard.get('pointercancel')({ pointerId: 2 });
  assert.equal(heard.size, 3);   // (another finger ends nothing)
  heard.get('pointercancel')({ pointerId: 1 });
  assert.equal(heard.size, 0);
  assert.deepEqual(calls, ['crop mode true']);
});
