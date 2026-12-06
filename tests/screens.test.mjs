// Two screens (section 12c screenPlacement) and the window for screen sharing (section 21): the pure helpers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const CONFIG = { stage: { width: 1600, height: 900 } };
const s = load(['screenRect', 'screenWindowFeatures', 'screenNames', 'chooseScreen', 'screenChange', 'shareRegion', 'shareWindowPlan'], { CONFIG });
const laptop = { label: 'Built-in Retina Display', isInternal: true, left: 0, top: 0, width: 1512, height: 982, availLeft: 0, availTop: 25, availWidth: 1512, availHeight: 957 };
const projector = { label: 'EPSON PJ', isInternal: false, left: 1512, top: 0, width: 1920, height: 1080, availLeft: 1512, availTop: 0, availWidth: 1920, availHeight: 1040 };
const fallback = number => 'Screen ' + number;

test('screenRect: the room the taskbar leaves, else the whole screen', () => {
  assert.deepEqual(plain(s.screenRect(laptop)), { left: 0, top: 25, width: 1512, height: 957 });
  assert.deepEqual(plain(s.screenRect({ left: -1920, top: 0, width: 1920, height: 1080 })), { left: -1920, top: 0, width: 1920, height: 1080 });
});

test('screenWindowFeatures: a popup at the place, whole numbers', () => {
  assert.equal(s.screenWindowFeatures({ left: 1512.4, top: 0, width: 1919.6, height: 1040 }), 'popup,left=1512,top=0,width=1920,height=1040');
});

test('screenNames: labels, a number for an empty one, two equal labels told apart', () => {
  assert.deepEqual(plain(s.screenNames([laptop, { label: '' }, { label: 'DELL' }, { label: 'DELL' }], fallback)), ['Built-in Retina Display', 'Screen 2', 'DELL', 'DELL (2)']);
});

test('chooseScreen: the remembered screen, else an external other screen, else none', () => {
  const names = s.screenNames([laptop, projector], fallback);
  assert.equal(s.chooseScreen(names, [laptop, projector], 0, 'EPSON PJ'), 1);
  assert.equal(s.chooseScreen(names, [laptop, projector], 0, 'Gone screen'), 1);
  assert.equal(s.chooseScreen(names, [laptop, projector], 0, 'Built-in Retina Display'), 0);   // (chosen on purpose: kept)
  const third = { label: 'TV', isInternal: false };
  assert.equal(s.chooseScreen(['A', 'B', 'TV'], [laptop, { label: 'B', isInternal: true }, third], 0, ''), 2);
  assert.equal(s.chooseScreen(['A'], [laptop], 0, ''), -1);
});

test('screenChange: back, gone or nothing for the screen a window is kept on', () => {
  assert.equal(s.screenChange(['Laptop'], ['Laptop', 'EPSON PJ'], 'EPSON PJ'), 'back');
  assert.equal(s.screenChange(['Laptop', 'EPSON PJ'], ['Laptop'], 'EPSON PJ'), 'gone');
  assert.equal(s.screenChange(['Laptop', 'EPSON PJ'], ['Laptop', 'EPSON PJ', 'TV'], 'EPSON PJ'), '');
  assert.equal(s.screenChange(['Laptop'], ['Laptop', 'TV'], ''), '');
});

test('shareRegion: the presets and a custom place kept inside the screen', () => {
  const area = { left: 0, top: 0, width: 2560, height: 1392 };
  assert.deepEqual(plain(s.shareRegion('quarter', area)), { left: 0, top: 0, width: 1280, height: 696 });
  assert.deepEqual(plain(s.shareRegion('left', area)), { left: 0, top: 0, width: 1280, height: 1392 });
  assert.deepEqual(plain(s.shareRegion('full', area)), area);
  assert.deepEqual(plain(s.shareRegion('custom', area, { left: 100, top: 50, width: 900 })), { left: 100, top: 50, width: 900, height: 1342 });
  assert.deepEqual(plain(s.shareRegion('custom', { left: 1920, top: 0, width: 1920, height: 1040 }, { left: 5000, top: -4, width: 99999 })), { left: 3680, top: 0, width: 160, height: 1040 });
});

test('shareWindowPlan: the inside exactly 16:9, in whole device pixels, inside the region with the frame', () => {
  for (const [region, frame, dpr] of [[{ left: 0, top: 0, width: 1280, height: 696 }, { width: 16, height: 60 }, 1.5], [{ left: 10, top: 20, width: 1920, height: 1040 }, { width: 0, height: 0 }, 1],
    [{ left: 0, top: 0, width: 1536, height: 824 }, { width: 14, height: 40 }, 1.25], [{ left: 0, top: 0, width: 1000, height: 1000 }, { width: 16, height: 60 }, 2]]) {
    const plan = s.shareWindowPlan(region, frame, dpr);
    assert.equal(plan.width * 9, plan.height * 16, 'ratio ' + JSON.stringify(plan));
    assert.ok(Number.isInteger(plan.width * dpr) && Number.isInteger(plan.height * dpr), 'device pixels ' + JSON.stringify(plan));
    assert.ok(plan.outerWidth <= region.width && plan.outerHeight <= region.height, 'fits ' + JSON.stringify(plan));
    assert.equal(plan.left, region.left);
    assert.equal(plan.outerWidth - plan.width, frame.width);
  }
  const full = s.shareWindowPlan({ left: 0, top: 0, width: 1920, height: 1080 }, { width: 0, height: 0 }, 1);
  assert.deepEqual([full.width, full.height], [1920, 1080]);
  const quarter = s.shareWindowPlan({ left: 0, top: 0, width: 1280, height: 696 }, { width: 16, height: 60 }, 1.5);
  assert.ok(quarter.height >= 630, 'nearly the whole height: ' + quarter.height);
});

test('defaultSharePreset: the smallest place that shows the slide at 720p or more', () => {
  const c = { stage: { width: 1600, height: 900 }, screens: { popupFrame: { width: 16, height: 60 }, shareMinHeight: 720 } };
  const d = load(['shareRegion', 'shareWindowPlan', 'sharePixels', 'defaultSharePreset'], { CONFIG: c });
  assert.equal(d.defaultSharePreset({ left: 0, top: 0, width: 1920, height: 1040 }, 1), 'full');   // 1080p: a quarter or a half is too small
  assert.equal(d.defaultSharePreset({ left: 0, top: 0, width: 2560, height: 1400 }, 1.5), 'quarter');   // 4K at 150 %
  assert.equal(d.defaultSharePreset({ left: 0, top: 0, width: 1512, height: 957 }, 2), 'quarter');   // a Retina laptop: the quarter is 836 device pixels high
  assert.equal(d.defaultSharePreset({ left: 0, top: 0, width: 1366, height: 728 }, 2), 'left');   // the quarter is only 608 high
  assert.ok(d.sharePixels('full', { left: 0, top: 0, width: 1920, height: 1040 }, 1).height >= 720);
});
