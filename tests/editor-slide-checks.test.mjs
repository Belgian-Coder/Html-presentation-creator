// Unit test of small pure editor logic: chapterAround, talkAddress (17-editor-slides.js), squeezed (18-editor-canvas-2.js), checkSummary (19-tools-check-result.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const ui = (key, values) => values && values.count !== undefined ? key + ':' + values.count : key;
const api = load([['chapterAround', '17-editor-slides.js'], ['talkAddress', '17-editor-slides.js'], ['squeezed', '18-editor-canvas-2.js'], ['countText', '17-editor-core.js'], ['checkSummary', '19-tools-check-result.js']], { ui });
const slide = (attributes, text = '') => ({ hasAttribute: name => name in attributes, getAttribute: name => attributes[name] ?? null, textContent: text });

test('chapterAround: the title of the slide before; a backup slide or no title gives none', () => {
  assert.equal(api.chapterAround(slide({ 'data-title': '  Results ' })), 'Results');
  assert.equal(api.chapterAround(slide({ 'data-title': 'Results', 'data-backup': '' })), '');
  assert.equal(api.chapterAround(slide({})), '');
});
test('talkAddress: the first written address, never the layouts\' example one', () => {
  const talk = { modelScenes: () => [slide({}, 'Write to hello@yourteam.com'), slide({}, 'Mail anna.b@club.org today')] };
  assert.equal(api.talkAddress.call(talk), 'anna.b@club.org');
  assert.equal(api.talkAddress.call({ modelScenes: () => [slide({}, 'no address')] }), '');
});
test('squeezed: true when the layout gives less than 90% of the natural height', () => {
  const box = (height, own) => { const el = { offsetWidth: 300, offsetHeight: height, style: {}, getAttribute: () => null, removeAttribute() {}, setAttribute() {} };
    Object.defineProperty(el, 'offsetHeight', { get: () => (el.style.position === 'absolute' ? own : height) }); return el; };
  assert.equal(api.squeezed(box(20, 200)), true);
  assert.equal(api.squeezed(box(190, 200)), false);
});
test('checkSummary: counts problems, comments and the rest; nothing wrong says so', () => {
  const group = (kind, count = 1) => ({ kind, items: Array.from({ length: count }, () => [0, 0, 0, [], 0, 0]) });
  assert.equal(api.checkSummary.call({}, []), 'editor.checkSummaryNoProblems');
  const text = api.checkSummary.call({}, [group('fit', 2), group('contrast'), group('note'), group('title'), group('sample')]);
  assert.equal(text, 'editor.checkSummaryProblems:3, editor.checkSummaryComment:1, editor.checkSummaryNoTitle:1, editor.checkSummarySample:1');
});
