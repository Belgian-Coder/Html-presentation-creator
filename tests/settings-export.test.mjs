// The settings' export helpers (src/js/13-files-import.js, 13-themes.js): times for a spreadsheet, the run report as a
// tab-separated UTF-16 file, the realized times worth keeping as a plan, and safe theme names.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const CONFIG = { pace: { minimumRealizedSeconds: 5 } };
const { formatForSpreadsheet, runReportToSpreadsheet, realizedSecondsByName, cleanThemeName } =
  load(['formatForSpreadsheet', 'runReportToSpreadsheet', 'realizedSecondsByName', 'RESERVED_NAMES', 'cleanThemeName'], { CONFIG });

/** The text of the UTF-16 bytes, without the byte-order mark. */
const textOf = bytes => String.fromCharCode(...bytes.slice(1));

test('formatForSpreadsheet: minutes and two-digit seconds, rounded, with a sign', () => {
  assert.equal(formatForSpreadsheet(66), '1 min 06 s');
  assert.equal(formatForSpreadsheet(-5), '-0 min 05 s');
  assert.equal(formatForSpreadsheet(59.6), '1 min 00 s');
});

test('runReportToSpreadsheet: a byte-order mark, tab-separated rows, clean cells, blank difference of untimed slides, totals', () => {
  const report = {
    slides: [
      { number: 1, title: 'Intro\twith\ntabs', plannedSeconds: 60, actualSeconds: 66, differenceSeconds: 6, status: 'on time' },
      { number: 2, title: 'Later', plannedSeconds: 30, actualSeconds: 0, differenceSeconds: -30, status: 'not timed' },
    ],
    totals: { plannedSeconds: 90, actualSeconds: 66, plannedSecondsOfTimedSlides: 60, timedSlides: 1 },
  };
  const bytes = runReportToSpreadsheet(report);
  assert.equal(bytes[0], 0xFEFF);
  const rows = textOf(bytes).split('\r\n');
  assert.equal(rows.length, 5);   // heading, two slides, totals, and the empty end after the last line break
  assert.equal(rows[4], '');
  assert.equal(rows[0].split('\t')[0], 'Slide');
  assert.deepEqual(rows[1].split('\t'), ['1', 'Intro with tabs', '60', '66', '6', '1 min 00 s', '1 min 06 s', '0 min 06 s', 'on time']);
  assert.deepEqual(rows[2].split('\t'), ['2', 'Later', '30', '0', '', '0 min 30 s', '0 min 00 s', '', 'not timed']);
  assert.deepEqual(rows[3].split('\t'), ['', 'Total (timed slides)', '60', '66', '6', '1 min 00 s', '1 min 06 s', '0 min 06 s', '1 slides']);
});

test('realizedSecondsByName skips the slide in progress, untimed and short slides', () => {
  const slides = [
    { name: 'a', actualSeconds: 40, status: 'on time' },
    { name: 'b', actualSeconds: 40, status: 'in progress' },
    { name: 'c', actualSeconds: 0, status: 'not timed' },
    { name: 'd', actualSeconds: 4, status: 'shorter' },
    { name: 'e', actualSeconds: 5, status: 'shorter' },
  ];
  assert.deepEqual(plain(realizedSecondsByName({ slides })), { a: 40, e: 5 });
});

test('cleanThemeName: never a reserved name, at most 40 characters, the fallback when empty', () => {
  assert.equal(cleanThemeName('__proto__', 'x'), '__proto__ theme');
  assert.equal(cleanThemeName('  constructor  ', 'x'), 'constructor theme');
  assert.equal(cleanThemeName('a'.repeat(50), 'x'), 'a'.repeat(40));
  assert.equal(cleanThemeName('   ', 'Imported'), 'Imported');
  assert.equal(cleanThemeName(null, 'Imported'), 'Imported');
});
