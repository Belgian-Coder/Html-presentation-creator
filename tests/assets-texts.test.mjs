// Small helpers of sections 14 to 16c: addAsset (15-images.js), parseCountUpValue (14-texts.js), audienceNotebook.mdText
// (16c-notebook.js) and narratedPlay.planOf (16-booth-captions.js, with stepsOf as a stub).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { load, plain, pageStub } from './helpers.mjs';

const hasOwn = (object, key) => Object.prototype.hasOwnProperty.call(object, key);
const { addAsset, parseCountUpValue, splitCountUpTyped, mdText } = load(['documentDecimalMark', 'writtenDecimalSign', 'parseWrittenNumber', 'readCountUpValue', 'fileSlug', 'addAsset', 'parseCountUpValue', 'splitCountUpTyped', 'mdText'], { hasOwn, ...pageStub('en') });

/** narratedPlay.planOf, read from its own part (talkRoutes has a planOf too, so the name alone does not find it). */
function narratedPlanOf() {
  const lines = readFileSync(new URL('../src/js/16-booth-captions.js', import.meta.url), 'utf8').split('\n');
  const at = lines.findIndex(line => /^    planOf\(scene, length\) \{$/.test(line));
  const end = lines.findIndex((line, k) => k > at && line === '    },');
  const context = vm.createContext({ stepsOf: scene => scene.steps });
  return vm.runInContext('({ ' + lines.slice(at, end + 1).join('\n') + ' }).planOf', context);
}
const planOf = narratedPlanOf();

const PNG = 'data:image/png;base64,AAAA', JPEG = 'data:image/jpeg;base64,BBBB', OTHER_PNG = 'data:image/png;base64,CCCC';

test('addAsset reuses the same picture, writes jpeg as jpg and numbers a name that is taken', () => {
  const assets = {};
  assert.equal(addAsset(assets, PNG, 'My Photo!'), 'img/my-photo.png');
  assert.equal(addAsset(assets, PNG, 'another name'), 'img/my-photo.png');
  assert.equal(addAsset(assets, JPEG, 'shot'), 'img/shot.jpg');
  assert.equal(addAsset(assets, OTHER_PNG, 'my photo'), 'img/my-photo-2.png');
  assert.equal(addAsset(assets, 'data:image/svg+xml;base64,DD', ''), 'img/edited.svg');
  assert.deepEqual(Object.keys(assets), ['img/my-photo.png', 'img/shot.jpg', 'img/my-photo-2.png', 'img/edited.svg']);
});

test('parseCountUpValue takes whole and decimal numbers only (a decimal comma too)', () => {
  assert.equal(parseCountUpValue('49'), '49');
  assert.equal(parseCountUpValue(' 0.47 '), '0.47');
  assert.equal(parseCountUpValue('-3'), '-3');
  assert.equal(parseCountUpValue('1,5'), '1.5');
  for (const text of ['', '1e3', '.5', '12%', 'abc', '+4']) assert.equal(parseCountUpValue(text), null, text);
});

test('splitCountUpTyped keeps the number and moves the words around it out', () => {
  assert.deepEqual({ ...splitCountUpTyped('1,2 Md €') }, { before: '', number: '1,2', value: '1.2', after: ' Md €' });
  assert.deepEqual({ ...splitCountUpTyped('€ -40') }, { before: '€ ', number: '-40', value: '-40', after: '' });
  assert.deepEqual({ ...splitCountUpTyped(' 12 500 ') }, { before: '', number: '12 500', value: '12500', after: '' });
  assert.equal(splitCountUpTyped('50 %').after, ' %');
  for (const text of ['', 'abc', 'Q3 2024', '1 to 2']) assert.equal(splitCountUpTyped(text), null, text);
});

test('audienceNotebook.mdText escapes Markdown marks, a leading dash and a leading number with a dot', () => {
  assert.equal(mdText('a*b_c [x](y) <b> & #1'), 'a\\*b\\_c \\[x\\](y) \\<b\\> \\& \\#1');
  assert.equal(mdText('- item'), '\\- item');
  assert.equal(mdText('  + item'), '  \\+ item');
  assert.equal(mdText('1. first'), '1\\. first');
  assert.equal(mdText('12) twelfth'), '12\\) twelfth');
  assert.equal(mdText('in 2024. Then'), 'in 2024. Then');
  assert.equal(mdText('a - b'), 'a - b');
});

test('narratedPlay.planOf: marked times are clamped before the end, missing steps spread out, 2 s apart without a length', () => {
  const player = { LAST_STEP_GAP: 0.5 };
  const scene = (steps, marks) => ({ steps, getAttribute: name => (name === 'data-narration-steps' ? marks : null) });
  assert.deepEqual(plain(planOf.call(player, scene(2, '3, 20'), 10)), { steps: [3, 9.5], length: 10 });
  assert.deepEqual(plain(planOf.call(player, scene(3, '2'), 8)), { steps: [2, 4, 6], length: 8 });
  assert.deepEqual(plain(planOf.call(player, scene(3, ''), 0)), { steps: [2, 4, 6], length: 0 });
  assert.deepEqual(plain(planOf.call(player, scene(2, '1, x, 5, 7'), 0)), { steps: [1, 5], length: 0 });
  assert.deepEqual(plain(planOf.call(player, scene(0, '1'), 5)), { steps: [], length: 5 });
});

test('countUpSeparator: the thousands separator as typed, else the deck language for big numbers', () => {
  const inLang = lang => load(['documentDecimalMark', 'writtenDecimalSign', 'parseWrittenNumber', 'readCountUpValue', 'parseCountUpValue', 'splitCountUpTyped', 'countUpSeparator'], { hasOwn, Intl, ...pageStub(lang) });
  const nl = inLang('nl'), fr = inLang('fr'), en = inLang('en');
  const typed = (page, text) => { const parts = page.splitCountUpTyped(text); return [parts.value, page.countUpSeparator(parts.number, parts.value)]; };
  assert.deepEqual(typed(nl, '12.500,5'), ['12500.5', '.']);
  assert.deepEqual(typed(fr, '12 500,5'), ['12500.5', ' ']);
  assert.deepEqual(typed(fr, '12 500,5'), ['12500.5', ' ']);
  assert.deepEqual(typed(en, '12,500.5'), ['12500.5', ',']);
  assert.deepEqual(typed(nl, '1,5'), ['1.5', '']);
  assert.deepEqual(typed(nl, '2024'), ['2024', '']);
  assert.deepEqual(typed(nl, '125000'), ['125000', '.']);
  assert.deepEqual(typed(fr, '125000'), ['125000', ' ']);
  assert.equal(nl.countUpSeparator('125000', '125000', true), '');   // (a counter set to None: no separator of the language)
  assert.equal(nl.countUpSeparator('125.000', '125000', true), '.');
});
