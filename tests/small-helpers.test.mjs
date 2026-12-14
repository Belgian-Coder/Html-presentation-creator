// Unit tests of small pure helpers without a test of their own: the private search's folding (foldForSearch), the live camera's look (cameraLookOf, cameraNext),
// a theme's safe style values and font pairing names (isStyleValue, fontPairingName), the slide grid's up and down keys (slideGridNeighbour),
// the chapter bar's segment under the pointer (segmentAt) and a sankey ribbon's path (sankeyRibbon).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

test('foldForSearch: lower case without accents, one character for one, so a match falls on the same place in the text', () => {
  const { foldForSearch } = load(['foldForSearch']);
  assert.equal(foldForSearch('Élève Ça Ñandú'), 'eleve ca nandu');
  for (const text of ['Un Café noir', 'İstanbul', 'Straße', 'Œuvre', 'ﬁne', 'a😀b']) assert.equal(foldForSearch(text).length, text.length, text);
  assert.equal(foldForSearch('İstanbul'), 'istanbul', 'the dotted capital I folds to one i, not two characters');
  const text = 'Le prix: Café crème', at = foldForSearch(text).indexOf('cafe creme');
  assert.equal(text.slice(at, at + 10), 'Café crème');
});

test('cameraLookOf: a stored look made safe; unknown values become the defaults, mirror is on unless false, blur only when true', () => {
  const camera = load(['CAMERA_CORNERS', 'CAMERA_SIZES', 'CAMERA_SHAPES', 'CAMERA_LOOK', 'cameraLookOf', 'cameraNext']);
  const defaults = { corner: 'bottom-right', size: 'm', shape: 'circle', mirror: true, blur: false };
  for (const value of [null, undefined, 'top-left', 3, []]) assert.deepEqual(plain(camera.cameraLookOf(value)), defaults, JSON.stringify(value));
  const own = { corner: 'top-left', size: 'l', shape: 'rounded', mirror: false, blur: true };
  assert.deepEqual(plain(camera.cameraLookOf(own)), own);
  assert.deepEqual(plain(camera.cameraLookOf({ corner: 'middle', size: 'xl', shape: 'star', mirror: 0, blur: 'yes' })), defaults, 'falsy is not false, truthy is not true');
  assert.deepEqual(plain(camera.cameraLookOf({ size: 's' })), { ...defaults, size: 's' }, 'one part set, the rest default');
  // cameraNext: Move goes clockwise round the corners and back to the first; an unknown value starts at the first
  assert.deepEqual(['bottom-right', 'bottom-left', 'top-left', 'top-right'].map(corner => camera.cameraNext(camera.CAMERA_CORNERS, corner)), ['bottom-left', 'top-left', 'top-right', 'bottom-right']);
  assert.equal(camera.cameraNext(camera.CAMERA_SIZES, 'xl'), 's');
});

test('isStyleValue: only a colour, a plain font list or a number passes into a theme\'s look; anything that could break out of the rule does not', () => {
  const { isStyleValue } = load(['isHexColor', 'isStyleValue']);
  assert.equal(isStyleValue('--color-accent-text', '#1a2B3c'), true);
  for (const value of ['#fff', 'red', '#1a2b3cff', 'rgb(0,0,0)']) assert.equal(isStyleValue('--color-accent-text', value), false, value);
  assert.equal(isStyleValue('--font-display', '"Fraunces", Georgia, serif'), true);
  assert.equal(isStyleValue('--font-body', "'Instrument Sans', system-ui, sans-serif"), true);
  for (const value of ['Inter; } body { color: red', 'url(x)', 'Inter</style>', 'a'.repeat(201)]) assert.equal(isStyleValue('--font-display', value), false, value.slice(0, 30));
  for (const value of ['1', '.5', '1.5', '0.75']) assert.equal(isStyleValue('--title-scale', value), true, value);
  for (const value of ['0.4', '1.6', '1em', '-1', '']) assert.equal(isStyleValue('--title-scale', value), false, 'title scale ' + value);
  for (const value of ['-.02em', '100%', '1', '0']) assert.equal(isStyleValue('--title-tracking', value), true, value);
  for (const value of ['1px', 'calc(1em)', '1e3', 'normal']) assert.equal(isStyleValue('--title-tracking', value), false, value);
  assert.equal(isStyleValue('--title-scale', 1.2), false, 'a number that is not text');
});

test('fontPairingName: every built-in pairing has a name without the serif mark (*), and no two tiles say the same', () => {
  const { FONT_PAIRINGS, fontPairingName } = load(['FONT_PAIRINGS', 'fontPairingName']);
  assert.equal(fontPairingName(['*Fraunces', 'Hanken Grotesk']), 'Fraunces + Hanken Grotesk');
  assert.equal(fontPairingName(['Inter', 'Inter']), 'Inter', 'one family for both: named once');
  const names = FONT_PAIRINGS.map(fontPairingName);
  assert.ok(names.length > 3 && names.every(name => !name.includes('*')));
  assert.equal(new Set(names).size, names.length);
});

/** A button stub with a box at (left, top), `width` by `height`; `shown` false: not laid out (a segment a talk version hides). */
const box = (name, left, top, width = 100, height = 60, shown = true) => ({ name, getBoundingClientRect: () => ({ left, top, width, height, right: left + width, bottom: top + height }), getClientRects: () => (shown ? [{}] : []) });

test('slideGridNeighbour: the nearest row up or down, and in it the button whose middle is closest; none past the edge', () => {
  const { slideGridNeighbour } = load(['slideGridNeighbour']);
  const grid = [box('a', 0, 0), box('b', 120, 0), box('c', 240, 0), box('d', 0, 80), box('e', 120, 82), box('f', 0, 160)];   // (e sits 2 px lower: the same row)
  const near = (from, down) => (slideGridNeighbour(grid, grid.find(item => item.name === from), down) || { name: null }).name;
  assert.equal(near('b', true), 'e');
  assert.equal(near('c', true), 'e', 'the row below is shorter: its closest button');
  assert.equal(near('e', true), 'f', 'the next row down, not the row after it');
  assert.equal(near('e', false), 'b');
  assert.equal(near('a', false), null);
  assert.equal(near('f', true), null);
});

test('segmentAt: the shown segment under x, else the nearest; hidden ones never, whatever order a talk version gives them', () => {
  const segments = [box('three', 200, 0, 90, 10), box('one', 0, 0, 90, 10), box('hidden', 100, 0, 90, 10, false), box('two', 100, 0, 90, 10)];
  const { segmentAt } = load(['segmentAt'], { chapterBarButtons: () => segments });
  const at = x => segmentAt(x).name;
  assert.equal(at(50), 'one');
  assert.equal(at(150), 'two', 'the hidden segment in the same place is passed over');
  assert.equal(at(95), 'one', 'in a gap: the nearer edge (5 px left, 5 px right: the first found)');
  assert.equal(at(97), 'two');
  assert.equal(at(-40), 'one');
  assert.equal(at(900), 'three');
  assert.equal(load(['segmentAt'], { chapterBarButtons: () => [] }).segmentAt(10), null);
});

test('sankeyRibbon: a closed band, `thick` tall at both ends, curving through the middle', () => {
  const { sankeyRibbon } = load(['sankeyRibbon']);
  assert.equal(sankeyRibbon(0, 10, 100, 30, 5), 'M0.0 10.0 C50.0 10.0 50.0 30.0 100.0 30.0 L100.0 35.0 C50.0 35.0 50.0 15.0 0.0 15.0 Z');
  assert.equal(sankeyRibbon(10.04, 0, 20, 0, 2.25), 'M10.0 0.0 C15.0 0.0 15.0 0.0 20.0 0.0 L20.0 2.3 C15.0 2.3 15.0 2.3 10.0 2.3 Z', 'one decimal');
});
