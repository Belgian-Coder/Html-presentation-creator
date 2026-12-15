// Unit tests of small core helpers: times and days in fixed notation, export file names, hashes and fingerprints, CSS times and colours,
// count-up ranges, the slide counter and an imported time plan.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A Date class whose `new Date()` is always `fixed` (other calls pass through). */
const fixedDate = fixed => class extends Date { constructor(...args) { super(...(args.length ? args : [fixed])); } };

test('formatDuration: zero-padded minutes and seconds, seconds cut down', () => {
  const { formatDuration } = load(['formatDuration']);
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(65999), '01:05');
  assert.equal(formatDuration(3600000), '60:00');
});

test('formatClockTime and formatDay: 24-hour time and year-month-day, whatever the locale', () => {
  const { formatClockTime, formatDay } = load(['formatClockTime', 'formatDay']);
  const date = new Date(2026, 0, 5, 9, 7, 3);
  assert.equal(formatClockTime(date), '09:07');
  assert.equal(formatClockTime(date, true), '09:07:03');
  assert.equal(formatDay(date), '2026-01-05');
});

test('exportFileName: stem, kind, day and time without a colon', () => {
  const { exportFileName } = load(['formatClockTime', 'formatDay', 'exportFileName'], {
    CONFIG: { exportFilePrefix: 'presentation' }, Date: fixedDate(new Date(2026, 10, 19, 14, 32).getTime()), pageFileStem: () => '',
  });
  assert.equal(exportFileName('time-plan', 'json'), 'presentation-time-plan-2026-11-19-1432.json');
  assert.equal(exportFileName('report', 'csv', 'my-talk'), 'my-talk-report-2026-11-19-1432.csv');
});

test('djb2 and fingerprintOf: stable, and a stride reads fewer characters', () => {
  const { djb2, fingerprintOf } = load(['djb2', 'fingerprintOf']);
  assert.equal(djb2(''), 5381);
  assert.equal(djb2('abc'), djb2('abc'));
  assert.notEqual(djb2('abc'), djb2('abd'));
  assert.equal(djb2('aXcYe', 2), djb2('ace'));   // (every second character only)
  assert.match(fingerprintOf('data:image/png;base64,AAAA'), /^26:[0-9a-z]+$/);
  assert.notEqual(fingerprintOf('a'.repeat(20)), fingerprintOf('b'.repeat(20)));
});

test('cssTimeMs: milliseconds or seconds of a custom property; anything else is NaN', () => {
  const style = { '--a': ' 250ms', '--b': '1.5s', '--c': 'auto' };
  const { cssTimeMs } = load(['cssTimeMs'], { getComputedStyle: () => ({ getPropertyValue: name => style[name] || '' }) });
  assert.equal(cssTimeMs({}, '--a'), 250);
  assert.equal(cssTimeMs({}, '--b'), 1500);
  assert.ok(Number.isNaN(cssTimeMs({}, '--c')));
});

test('colorWithAlpha: a hex colour token (long or short) as rgba()', () => {
  const tokens = { '--long': ' #F5A623', '--short': '#0f8' };
  const { colorWithAlpha } = load(['colorWithAlpha'], { root: {}, getComputedStyle: () => ({ getPropertyValue: name => tokens[name] }) });
  assert.equal(colorWithAlpha('--long', 0.5), 'rgba(245,166,35,0.5)');
  assert.equal(colorWithAlpha('--short', 1), 'rgba(0,255,136,1)');
});

test('countUpRange: from defaults to 0; the target is read as written', () => {
  const { countUpRange } = load(['countUpRange']);
  assert.deepEqual(plain(countUpRange({ dataset: { to: '42' } })), { from: 0, target: 42 });
  assert.deepEqual(plain(countUpRange({ dataset: { from: '-3.5', to: '7' } })), { from: -3.5, target: 7 });
  assert.deepEqual(plain(countUpRange({ dataset: { from: 'x', to: '1' } })), { from: 0, target: 1 });
});

test('slideCounterText: place in the talk, a route\'s own numbers, or the backup count', () => {
  const stubs = {
    scenes: [{}, {}, {}, {}, {}], mainSlideCount: 3, talkRoutes: { sequence: null },
    isBackupSlide: index => index >= 3, ui: (key, values) => 'Backup ' + values.number + ' / ' + values.total,
    slideNumberText: index => String(index), talkLength: () => 2, runSkips: new Set(),   // (round 256: nothing left out for this run; tests/present-256.test.mjs counts without it)
  };
  const { slideCounterText } = load(['slideCounterText'], stubs);
  assert.equal(slideCounterText(0), '1 / 3');
  assert.equal(slideCounterText(4), 'Backup 2 / 2');
  stubs.talkRoutes.sequence = [2, 0];
  assert.equal(slideCounterText(2), '2 / 2');
});

test('applyPlanSeconds: only named slides with a sane time, rounded; returns how many matched', () => {
  let saved = null;
  const { applyPlanSeconds } = load(['hasOwn', 'applyPlanSeconds'], {
    scenes: ['intro', 'numbers', 'end', 'extra'].map(name => ({ dataset: { name } })),
    CONFIG: { pace: { maxPlanSeconds: 3600 } }, timePlan: { setMany: plan => { saved = plan; } },
  });
  assert.equal(applyPlanSeconds({ intro: 30.4, numbers: '45', end: -1, extra: 9999, other: 20 }), 2);
  assert.deepEqual(plain(saved), { intro: 30, numbers: 45 });
  saved = null;
  assert.equal(applyPlanSeconds({ nothing: 5 }), 0);
  assert.equal(saved, null);
});
