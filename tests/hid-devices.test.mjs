// Unit tests of the WebHID device helpers (section 12e): Stream Deck models, key layout and pages, key states, picture reports,
// pixel turning and BMP; HID++ messages, the gesture decoder and the vibration schedule of the Logitech Spotlight.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const deck = load(['STREAM_DECK_MODELS', 'streamDeckModel', 'streamDeckLayout', 'streamDeckPageOf', 'streamDeckKeyStates', 'streamDeckImageReports', 'streamDeckBrightnessReport', 'streamDeckTransform', 'streamDeckBmp']);
const hid = load(['HIDPP', 'hidppRequest', 'hidppParse', 'hidppHeldButtons', 'hidppRawXY', 'hidppFirmwareText', 'makeGestureDecoder', 'hapticDue']);

test('models: key count, picture size and format per product id', () => {
  const m = id => { const model = deck.streamDeckModel(id); return model && [model.id, model.cols * model.rows, model.size, model.format, model.protocol]; };
  assert.deepEqual(m(0x0063), ['mini', 6, 80, 'bmp', 1]);
  assert.deepEqual(m(0x006d), ['original2', 15, 72, 'jpeg', 2]);
  assert.deepEqual(m(0x0080), ['mk2', 15, 72, 'jpeg', 2]);
  assert.deepEqual(m(0x006c), ['xl', 32, 96, 'jpeg', 2]);
  assert.deepEqual(m(0x0084), ['plus', 8, 120, 'jpeg', 2]);
  assert.equal(deck.streamDeckModel(0x0060).protocol, 0);   // the 2017 model: known, not supported
  assert.equal(deck.streamDeckModel(0x1234), null);
});

test('layout: slides first, page keys when they do not fit, fixed actions last', () => {
  const actions = ['back', 'next', 'blank', 'timer', 'spotlight', 'zoom', 'preview'];
  const few = plain(deck.streamDeckLayout(15, actions, 5, 0));
  assert.equal(few.pages, 1);
  assert.deepEqual(few.keys.slice(0, 6).map(key => key.type), ['slide', 'slide', 'slide', 'slide', 'slide', 'empty']);
  assert.deepEqual(few.keys.slice(8).map(key => key.action), actions);
  const many = plain(deck.streamDeckLayout(15, actions, 20, 1));
  assert.equal(many.perPage, 6);
  assert.equal(many.pages, 4);
  assert.equal(many.keys[0].index, 6);
  assert.deepEqual([many.keys[6].type, many.keys[6].dir, many.keys[6].enabled, many.keys[7].enabled], ['page', -1, true, true]);
  assert.equal(plain(deck.streamDeckLayout(15, actions, 20, 99)).page, 3);
  const mini = plain(deck.streamDeckLayout(6, ['back', 'next', 'blank'], 10, 0));
  assert.deepEqual(mini.keys.map(key => key.type), ['slide', 'page', 'page', 'action', 'action', 'action']);
  assert.equal(deck.streamDeckPageOf(13, 6), 2);
  assert.equal(deck.streamDeckPageOf(-1, 6), 0);
});

test('key states: the Mini from byte 0, the newer models from byte 3; dial reports are not keys', () => {
  const mini = deck.streamDeckModel(0x0063), mk2 = deck.streamDeckModel(0x0080);
  assert.deepEqual(plain(deck.streamDeckKeyStates(mini, new Uint8Array([0, 1, 0, 0, 0, 1, 0]))), [false, true, false, false, false, true]);
  const report = new Uint8Array(3 + 15); report[1] = 15; report[3 + 4] = 1;
  assert.deepEqual(plain(deck.streamDeckKeyStates(mk2, report)).map((down, at) => (down ? at : -1)).filter(at => at >= 0), [4]);
  const plus = deck.streamDeckModel(0x0084);
  assert.equal(deck.streamDeckKeyStates(plus, new Uint8Array([3, 5, 0, 1, 1])), null);
});

test('picture reports: headers, chunk sizes and the last flag', () => {
  const mk2 = deck.streamDeckModel(0x0080), mini = deck.streamDeckModel(0x0063);
  const bytes = new Uint8Array(2500).map((v, i) => i & 255);
  const reports = deck.streamDeckImageReports(mk2, 7, bytes);
  assert.equal(reports.length, 3);
  assert.ok(reports.every(report => report.length === 1023));
  assert.deepEqual(Array.from(reports[0].slice(0, 7)), [0x07, 7, 0, 1016 & 255, 1016 >> 8, 0, 0]);
  assert.deepEqual(Array.from(reports[2].slice(0, 7)), [0x07, 7, 1, 468 & 255, 468 >> 8, 2, 0]);
  assert.equal(reports[1][7], 1016 & 255);   // (the second chunk starts at byte 1016 of the picture)
  const small = deck.streamDeckImageReports(mini, 2, new Uint8Array(1500));
  assert.equal(small.length, 2);
  assert.deepEqual(Array.from(small[0].slice(0, 5)), [0x01, 0, 0, 0, 3]);
  assert.deepEqual(Array.from(small[1].slice(0, 5)), [0x01, 1, 0, 1, 3]);
  assert.deepEqual(plain(Array.from(deck.streamDeckBrightnessReport(mk2, 140).data.slice(0, 2))), [8, 100]);
  const miniBright = deck.streamDeckBrightnessReport(mini, 40);
  assert.equal(miniBright.id, 5);
  assert.deepEqual(Array.from(miniBright.data.slice(0, 5)), [0x55, 0xaa, 0xd1, 0x01, 40]);
});

test('turning pixels: 90 degrees counter-clockwise, mirrors; BMP bottom row first in BGR', () => {
  // 2 x 2: red green / blue white
  const px = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255, 255, 255, 255, 255]);
  const colours = data => Array.from({ length: 4 }, (u, i) => Array.from(data.slice(i * 4, i * 4 + 3)).join(','));
  assert.deepEqual(colours(deck.streamDeckTransform(px, 2, 90, false, false)), ['0,255,0', '255,255,255', '255,0,0', '0,0,255']);
  assert.deepEqual(colours(deck.streamDeckTransform(px, 2, 0, true, true)), ['255,255,255', '0,0,255', '0,255,0', '255,0,0']);
  const bmp = deck.streamDeckBmp(px, 2, 2);
  assert.equal(bmp.length, 54 + 8 * 2);
  assert.deepEqual(Array.from(bmp.slice(0, 2)), [0x42, 0x4d]);
  assert.deepEqual(Array.from(bmp.slice(54, 60)), [255, 0, 0, 255, 255, 255]);   // (the bottom row first: blue, white as BGR)
});

test('HID++: requests, answers, errors, held buttons, motion, firmware', () => {
  assert.deepEqual(Array.from(hid.hidppRequest(0xff, 0, 0, [0x1b, 0x04]).slice(0, 6)), [0xff, 0, 0x0a, 0x1b, 0x04, 0]);
  const answer = plain(hid.hidppParse(0x11, new Uint8Array([1, 5, 0x1a, 9, 0, 0])));
  assert.deepEqual([answer.device, answer.feature, answer.fn, answer.sw, answer.params[0], answer.error], [1, 5, 1, 10, 9, 0]);
  const error = plain(hid.hidppParse(0x11, new Uint8Array([1, 0xff, 5, 0x3a, 2])));
  assert.deepEqual([error.feature, error.fn, error.sw, error.error], [5, 3, 10, 2]);
  assert.equal(hid.hidppParse(0x01, new Uint8Array([1, 2, 3])), null);
  assert.deepEqual(plain(hid.hidppHeldButtons([0, 0xda, 0, 0xdc, 0, 0, 0, 0])), [0xda, 0xdc]);
  assert.deepEqual(plain(hid.hidppHeldButtons([0, 0, 0, 0])), []);
  assert.deepEqual(plain(hid.hidppRawXY([0xff, 0xf0, 0x00, 0x05])), { dx: -16, dy: 5 });
  assert.equal(hid.hidppFirmwareText([0, 0x52, 0x51, 0x52, 0x12, 0x07, 0x00, 0x21]), 'RQR12.07_B0021');
});

test('gestures: tap, hold, double press, a long press without a hold action', () => {
  const decoder = hid.makeGestureDecoder({ holdMs: 450, doubleMs: 300, hold: { next: true, back: false }, double: { next: false, back: true } });
  const types = list => plain(list).map(item => item.type + ':' + item.button);
  assert.deepEqual(types(decoder.press('next', 0)), []);
  assert.deepEqual(types(decoder.release('next', 100)), ['tap:next']);
  decoder.press('next', 1000);
  assert.deepEqual(types(decoder.tick(1300)), []);
  assert.deepEqual(types(decoder.tick(1460)), ['holdStart:next']);
  assert.deepEqual(types(decoder.release('next', 2000)), ['holdEnd:next']);
  decoder.press('back', 3000);
  assert.deepEqual(types(decoder.release('back', 3080)), []);   // (waits: Back has a double press)
  assert.deepEqual(types(decoder.press('back', 3200)), ['double:back']);
  assert.deepEqual(types(decoder.release('back', 3260)), []);
  assert.deepEqual(types(decoder.tick(4000)), []);
  decoder.press('back', 5000);
  decoder.release('back', 5050);
  assert.deepEqual(types(decoder.tick(5200)), []);
  assert.deepEqual(types(decoder.tick(5400)), ['tap:back']);
  decoder.press('back', 6000);
  assert.deepEqual(types(decoder.tick(7000)), []);   // (no hold action for Back)
  decoder.release('back', 7100);
  assert.deepEqual(types(decoder.tick(7500)), ['tap:back']);
});

test('vibration schedule: minutes left, time up, over time, a slide over its plan, chapters', () => {
  const options = { minutes: [5, 1], timeUp: true, overEveryMinute: true, slideOver: true, chapter: true };
  const at = (leftMs, extra) => Object.assign({ running: true, leftMs, slideOverMs: -1, slide: 3, chapter: 'A' }, extra);
  const due = (a, b, o) => plain(hid.hapticDue(a, b, o || options));
  assert.equal(due(null, at(1000)), null);
  assert.deepEqual(due(at(300500), at(299500)), { reason: 'left', minutes: 5, pattern: 'double' });
  assert.equal(due(at(299500), at(298500)), null);
  assert.deepEqual(due(at(60200), at(59800)), { reason: 'left', minutes: 1, pattern: 'double' });
  assert.deepEqual(due(at(400), at(-600)), { reason: 'timeUp', pattern: 'long' });
  assert.deepEqual(due(at(-59500), at(-60500)), { reason: 'over', minutes: 1, pattern: 'long' });
  assert.equal(due(at(-60500), at(-61500)), null);
  assert.deepEqual(due(at(-119900), at(-120100)), { reason: 'over', minutes: 2, pattern: 'long' });
  assert.deepEqual(due(at(500000, { slideOverMs: -200 }), at(499000, { slideOverMs: 800 })), { reason: 'slide', pattern: 'short' });
  assert.equal(due(at(500000, { slideOverMs: -200, slide: 2 }), at(499000, { slideOverMs: 800 })), null);   // (a new slide: not this slide running over)
  assert.deepEqual(due(at(500000), at(499000, { chapter: 'B' })), { reason: 'chapter', pattern: 'short' });
  assert.equal(due(at(300500), at(299500, { running: false })), null);
  assert.equal(due(at(NaN), at(NaN)), null);   // (no time plan: no countdown moments)
  assert.equal(due(at(300500), at(299500), { minutes: [] }), null);
});
