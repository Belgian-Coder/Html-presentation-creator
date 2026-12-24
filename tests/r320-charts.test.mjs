// Round 320: a theme try-out writes nothing; negative, short-row and spaced-percent numbers in charts; one tap listener after a rebuild; one waterfall count; quadrant lines with decimal commas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

test('a theme try-out shows its look without writing to storage; a real choice writes', () => {
  const stored = new Map(), writes = [];
  const storage = { read: key => (stored.has(key) ? stored.get(key) : null), write(key, value) { writes.push(key); if (value === null) stored.delete(key); else stored.set(key, value); } };
  const CONFIG = { storageKeys: { theme: 'theme', colors: 'colors', themeAuto: 'auto', backdrop: 'backdrop' } };
  const { colorSettings } = load(['colorSettings'], { storage, CONFIG, hasOwn: (o, k) => Object.prototype.hasOwnProperty.call(o, k), sync: {}, sendToPeer() {}, queueMicrotask,
    themeLibrary: { builtIn: { active: 'Dark' }, colorsOf: name => (['Dark', 'Light'].includes(name) ? {} : null) } });
  const shown = [];
  colorSettings.apply = function () { shown.push([this.activeThemeName(), this.hasOverrides()]); };
  const end = colorSettings.tryOut('Light');
  assert.equal(colorSettings.activeThemeName(), 'Light');
  const endColours = (end(), colorSettings.tryOut({ '--color-accent': '#ff0000' }));
  assert.equal(colorSettings.hasOverrides(), true);
  endColours();
  assert.deepEqual(writes, []);
  assert.deepEqual(shown.at(-1), ['Dark', false]);
  const stale = colorSettings.tryOut('Dark');
  colorSettings.useTheme('Light');
  stale();
  assert.equal(stored.get('theme'), 'Light');
  assert.equal(colorSettings.activeThemeName(), 'Light');
});

test('line draw: numbers all below zero stay inside the plot', () => {
  const { lineDrawPlace } = load(['lineDrawPlace']);
  const points = [-20, -15, -10].map(value => ({ value }));
  lineDrawPlace(points, 300, 20, 200);
  points.forEach(point => assert.ok(point.y >= 20 && point.y <= 200, 'y ' + point.y));
});

test('bar race: a negative number has no bar, never a backward one', () => {
  const { apply } = load([['apply', '07-fx-charts.js']]);
  const v = [], rows = [0, 1].map(() => ({ node: { style: { setProperty(name, value) { if (name === '--v') v.push(Number(value)); } } } }));
  const chart = { classList: { add() {}, remove() {} } };
  apply.call({ state: () => ({ data: { items: [{ values: [-20] }, { values: [-10] }], periods: [''] }, max: 1e-9, rows }), showPeriod() {}, showNumbers() {} }, { querySelector: () => chart }, 0, true);
  assert.deepEqual(v, [0, 0]);
});

test('a row with fewer cells gets empty ones up to the longest row', () => {
  const cell = text => ({ textContent: text, getAttribute: () => null });
  const row = (...texts) => ({ querySelector: () => true, querySelectorAll: () => texts.map(cell), classList: { contains: () => false } });
  const { chartRowsOf } = load(['chartRowsOf', 'chartHeaderRow'], { parseChartNumber: Number, chartTextDecimals: () => 0, chartGroupFor() {} });
  const rows = chartRowsOf({ querySelectorAll: () => [row('A', '1', '2', '3'), row('B', '4')] });
  assert.deepEqual(plain(rows.map(item => item.values.map(x => x.value))), [[1, 2, 3], [4, 0, 0]]);
});

test('a spaced percent ("42 %") is compared in points', () => {
  const stubs = { chartPointsText: diff => diff + ' pts', percentText: text => text + '%', chartAmount: value => String(value) };
  const { chartDeltaOf } = load(['chartDeltaOf', 'chartUnits'], stubs);
  assert.equal(chartDeltaOf(60, 50, '60 %', '', '').text, '+10 pts');
  assert.equal(chartDeltaOf(60, 50, '60\u202f%', '', '').text, '+10 pts');
  const { chartChange } = load(['chartChange', 'chartUnits', 'chartSampleText'], stubs);
  assert.equal(chartChange({ values: [50, 60], tokens: ['50 %', '60 %'] }), '+10 pts');
});

test('a rebuild adds no second tap listener to a poll row', () => {
  const source = sourceOf('attach', '07-effects-registry.js');
  assert.match(source, /tappable/);
  const { adjustableValues } = load(['adjustableValues'], { document: { createElement: () => ({ setAttribute() {}, addEventListener() {}, querySelector: () => ({ setAttribute() {}, addEventListener() {}, focus() {} }), querySelectorAll: () => [] }) }, ui: key => key, deck: {} });
  let taps = 0;
  const element = { setAttribute() {}, appendChild() {}, addEventListener() { taps++; } };
  const effect = { adjust: { tapAdds: true, min: 0, max: 9, read: () => 1 } };
  adjustableValues.attach(effect, element);
  adjustableValues.attach(effect, element);
  assert.equal(taps, 1);
});

test('waterfall: Back during a count ends it, so Next shows one number', () => {
  const stopped = [], part = { classList: { contains: () => false, toggle() {} } };
  const item = { classList: { toggle() {} }, querySelectorAll: () => ['count'] };
  const { step } = load([['step', '07-fx-analysis.js']], { chartInstant() {}, isCalmMotion: () => false, waterfallRows: () => [{ step: 1, item }], chartCounter: { stop: copy => stopped.push(copy) }, waterfallCount() {} });
  step({ querySelector: () => null, querySelectorAll: () => [part], classList: { contains: () => false } }, 0);
  assert.deepEqual(stopped, ['count']);
});

test('bubble quadrant: decimal commas and points', () => {
  const { quadrantOf } = load(['quadrantOf']);
  const read = text => plain((quadrantOf({ getAttribute: () => text }) || {}).values);
  assert.deepEqual(read('2,5; 3,5'), [2.5, 3.5]);
  assert.deepEqual(read('2.5, 3.5'), [2.5, 3.5]);
  assert.deepEqual(read('2;3'), [2, 3]);
  assert.deepEqual(read('2,3'), [2, 3]);
  assert.equal(read('2,5,3'), null);
  assert.equal(read(','), null);
});
