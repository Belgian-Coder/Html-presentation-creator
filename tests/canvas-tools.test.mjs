// Unit tests of the editor canvas and tools: crop geometry (editorTools.cropStartOf, cropRoom, cropRefit, cropDragFrame, cropInsetOf),
// "As it is" in the Style section (styleNowOf), a chart row split (editorCanvas.chartLineSplit) and Check my slides' colour helpers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const crop = load(['clamp', 'cropStartOf', 'cropRoom', 'cropRefit', 'cropDragFrame', 'cropInsetOf']);
const SHAPES = [['box', 2, 'box'], ['free', 0, 'free'], ['1:1', 1], ['4:3', 4 / 3]];
const box = { left: 100, top: 50, width: 400, height: 200 };
const round = value => JSON.parse(JSON.stringify(value), (key, number) => (typeof number === 'number' ? Math.round(number * 100) / 100 : number));

test('crop start: without a crop the picture covers the box and the frame is the box', () => {
  const start = round(plain(crop.cropStartOf(box, { w: 1000, h: 1000 }, null, SHAPES)));
  assert.deepEqual(start.frame, { x: 100, y: 50, w: 400, h: 200 });
  assert.deepEqual(start.pic, { w: 400, h: 400, x: 100, y: -50 });
  assert.deepEqual(start.shape, SHAPES[0]);
});
test('crop start: a crop already there shows that part, in the shape it has', () => {
  const start = round(plain(crop.cropStartOf(box, { w: 1000, h: 1000 }, [25, 25, 25, 25], SHAPES)));
  assert.deepEqual(start.frame, { x: 200, y: 50, w: 200, h: 200 });   // (a square part: 1:1, as high as the box)
  assert.deepEqual(start.pic, { w: 400, h: 400, x: 100, y: -50 });
  assert.deepEqual(start.shape, SHAPES[2]);
  assert.deepEqual(plain(crop.cropStartOf(box, { w: 1000, h: 1000 }, [0, 10, 0, 0], SHAPES)).shape, SHAPES[1]);   // (no shape fits: free)
  assert.deepEqual(plain(crop.cropStartOf(box, { w: 1000, h: 1000 }, [50, 50, 50, 50], SHAPES)).frame, { x: 100, y: 50, w: 400, h: 200 });   // (nothing kept: as without a crop)
});
test('crop inset: the frame in % of the picture', () => {
  assert.deepEqual(plain(crop.cropInsetOf({ x: 150, y: 0, w: 200, h: 100 }, { x: 100, y: -100, w: 400, h: 400 })), { x: 12.5, y: 25, w: 50, h: 25 });
});
test('crop refit: the largest frame of a shape round the middle of the present one, inside the picture', () => {
  const room = plain(crop.cropRoom({ x: 0, y: 0, w: 400, h: 300 }));
  assert.deepEqual(room, { l: 0, t: 0, r: 400, b: 300 });
  assert.deepEqual(plain(crop.cropRefit({ x: 0, y: 0, w: 400, h: 300 }, room, 1)), { x: 50, y: 0, w: 300, h: 300 });
  assert.deepEqual(plain(crop.cropRefit({ x: 300, y: 0, w: 100, h: 100 }, room, 2)), { x: 300, y: 25, w: 100, h: 50 });
  assert.deepEqual(plain(crop.cropRefit({ x: 350, y: 0, w: 100, h: 50 }, room, 1)), { x: 300, y: 0, w: 100, h: 100 });   // (kept inside the picture)
});
test('crop drag: a corner with a shape keeps the shape and the opposite corner; free, only the sides it holds move', () => {
  const room = { l: 0, t: 0, r: 400, b: 300 }, still = { x: 100, y: 100, w: 100, h: 100 };
  assert.deepEqual(plain(crop.cropDragFrame('se', still, { x: 260, y: 999 }, room, 1)), { x: 100, y: 100, w: 160, h: 160 });
  assert.deepEqual(plain(crop.cropDragFrame('se', still, { x: 900, y: 900 }, room, 1)), { x: 100, y: 100, w: 200, h: 200 });   // (the picture's bottom stops it)
  assert.deepEqual(plain(crop.cropDragFrame('nw', still, { x: 190, y: 0 }, room, 1)), { x: 170, y: 170, w: 30, h: 30 });   // (never under 30 px)
  assert.deepEqual(plain(crop.cropDragFrame('e', still, { x: 350, y: 0 }, room, 0)), { x: 100, y: 100, w: 250, h: 100 });
  assert.deepEqual(plain(crop.cropDragFrame('nw', still, { x: -50, y: 50 }, room, 0)), { x: 0, y: 50, w: 200, h: 150 });
  assert.deepEqual(plain(crop.cropDragFrame('w', still, { x: 199, y: 0 }, room, 0)), { x: 170, y: 100, w: 30, h: 100 });
});

test('As it is: the value now, in the words of the Style section', () => {
  const { styleNowOf } = load(['styleNowOf'], { ui: key => key });
  const style = { fontSize: '20px', fontFamily: '"Inter", sans-serif', fontWeight: '700', fontStyle: 'normal', lineHeight: '26px', textTransform: 'none',
    letterSpacing: '1px', columnCount: 'auto', paddingTop: '12.4px', borderTopLeftRadius: '50%', borderTopWidth: '2px', borderTopStyle: 'solid' };
  const now = field => styleNowOf(style, field);
  assert.equal(now('fontFamily'), 'Inter');
  assert.equal(now('fontWeight'), 'editor.weightBold');
  assert.equal(now('fontStyle'), 'editor.styleUpright');
  assert.equal(now('lineHeight'), '1.3');
  assert.equal(now('textTransform'), 'editor.caseAsTyped');
  assert.equal(now('letterSpacing'), '0.05em');
  assert.equal(now('columnCount'), '1');
  assert.equal(now('padding'), '12 px');
  assert.equal(now('borderRadius'), 'editor.cornersCircle');
  assert.equal(styleNowOf({ ...style, borderTopLeftRadius: '8px' }, 'borderRadius'), '8 px');
  assert.equal(styleNowOf({ ...style, borderTopLeftRadius: '0px' }, 'borderRadius'), 'editor.cornersSquare');
  assert.equal(now('border'), '2 px');
  assert.equal(styleNowOf({ ...style, borderTopStyle: 'none' }, 'border'), 'editor.edgeNone');
  assert.equal(styleNowOf({ ...style, lineHeight: 'normal' }, 'lineHeight'), '');
  assert.equal(styleNowOf(null, 'fontWeight'), '');
  assert.equal(now('color'), '');
});

test('chart rows: a line splits into label and value', () => {
  const { chartLineSplit } = load([['chartLineSplit', '18-canvas-element-place.js']]);
  const split = line => plain(chartLineSplit(line));
  assert.deepEqual(split('North: 34'), ['North', ' 34']);
  assert.deepEqual(split('09:00: 34'), ['09:00', ' 34']);   // (a time label keeps its colon)
  assert.deepEqual(split('Q1: 12 [best: ever]'), ['Q1', ' 12 [best: ever]']);   // (not inside a callout)
  assert.deepEqual(split('North\t34\tx'), ['North', '34']);
  assert.deepEqual(split('Revenue 2024 1.200 €'), ['Revenue 2024', '1.200 €']);
  assert.deepEqual(split('Growth 12%'), ['Growth', '12%']);
  assert.deepEqual(split('a:b'), ['a', 'b']);
  assert.deepEqual(split('Just words'), ['Just words', '']);
  // a currency sign before the number belongs to the value (nl, fr, en)
  assert.deepEqual(split('Omzet € 1.200'), ['Omzet', '€ 1.200']);
  assert.deepEqual(split('Chiffre d\'affaires € 1.200'), ['Chiffre d\'affaires', '€ 1.200']);
  assert.deepEqual(split('Ventes 2024 1\u202f200 €'), ['Ventes 2024', '1\u202f200 €']);
  assert.deepEqual(split('Revenue $1,200'), ['Revenue', '$1,200']);
  assert.deepEqual(split('Revenue 2024 -$1,200'), ['Revenue 2024', '-$1,200']);
  assert.deepEqual(split('Q1 2024 34'), ['Q1 2024', '34']);
});

test('Check my slides: colour layers, blending and the contrast a text needs', () => {
  const tools = load([['cssLayers', '19-tools-check-findings.js'], 'blendColours', 'contrastNeedOf']);
  assert.deepEqual(plain(tools.cssLayers('linear-gradient(red, rgba(0, 0, 0, .5)), url(a.png) , none')), ['linear-gradient(red, rgba(0, 0, 0, .5))', 'url(a.png)', 'none']);
  assert.deepEqual(plain(tools.cssLayers('')), []);
  assert.deepEqual(plain(tools.blendColours([255, 0, 0, 0.5], [0, 0, 255, 1])), [127.5, 0, 127.5, 1]);
  assert.deepEqual(plain(tools.blendColours([10, 20, 30, 1], [0, 0, 0, 1])), [10, 20, 30, 1]);
  assert.equal(tools.contrastNeedOf({ fontSize: '16px', fontWeight: '400' }), 4.5);
  assert.equal(tools.contrastNeedOf({ fontSize: '24px', fontWeight: '400' }), 3);
  assert.equal(tools.contrastNeedOf({ fontSize: '19px', fontWeight: '700' }), 3);
  assert.equal(tools.contrastNeedOf({ fontSize: '18px', fontWeight: '700' }), 4.5);
});
