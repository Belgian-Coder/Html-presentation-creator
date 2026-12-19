// Unit tests of round 253 (slides): the chapter morph (08-chapter-morph.js: chapterMorphApplies, chapterMorphPairs), the odometer's
// signs at cap height (07-fx-charts.js: odometerAffixClass), the benchmark takeaway pinned above its bar (07-components-charts-3.js: chartTakeawaySpot, chartBoxFree).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['chapterMorphApplies', 'chapterMorphPairs', 'odometerAffixClass', 'chartTakeawaySpot', 'chartBoxFree']);
const base = { on: true, reduced: false, forward: true, fromTitle: 'Results', toTitle: 'Results', ownTransition: false, optOut: false, named: false, zoomed: false };

test('chapterMorphApplies: Next within one chapter, the option on, motion allowed', () => {
  assert.equal(ctx.chapterMorphApplies(base), true);
});

test('chapterMorphApplies: off for another chapter, Back, reduced motion, the option off, an own transition, data-morph="off", named parts, a zoomed click', () => {
  for (const change of [{ toTitle: 'Plans' }, { fromTitle: '', toTitle: '' }, { forward: false }, { reduced: true }, { on: false }, { ownTransition: true }, { optOut: true }, { named: true }, { zoomed: true }]) {
    assert.equal(ctx.chapterMorphApplies({ ...base, ...change }), false, JSON.stringify(change));
  }
});

test('chapterMorphPairs: the eyebrow and heading pair only with the same words; row items by their place when both rows are as long (round 254: not when they differ)', () => {
  const from = [{ kind: 'eyebrow', index: 0, text: 'Q3' }, { kind: 'heading', index: 0, text: 'Our year' }, { kind: 'row0', index: 0, text: 'A' }, { kind: 'row0', index: 1, text: 'B' }, { kind: 'row1', index: 0, text: 'Step' }];
  const to = [{ kind: 'eyebrow', index: 0, text: 'Q3' }, { kind: 'heading', index: 0, text: 'Another title' }, { kind: 'row0', index: 0, text: 'C' }, { kind: 'row0', index: 1, text: 'D' }, { kind: 'row0', index: 2, text: 'E' }];
  assert.deepEqual(plain(ctx.chapterMorphPairs(from, to)), [[0, 0, 'chapter']]);
  assert.deepEqual(plain(ctx.chapterMorphPairs(from, to.slice(0, 4))), [[0, 0, 'chapter'], [2, 2, 'chapter'], [3, 3, 'chapter']]);
});

test('chapterMorphPairs: an empty eyebrow never pairs; nothing in common gives no pairs', () => {
  assert.deepEqual(plain(ctx.chapterMorphPairs([{ kind: 'eyebrow', index: 0, text: '' }], [{ kind: 'eyebrow', index: 0, text: '' }])), []);
  assert.deepEqual(plain(ctx.chapterMorphPairs([{ kind: 'heading', index: 0, text: 'A' }], [{ kind: 'row0', index: 0, text: 'A' }])), []);
});

test('odometerAffixClass: a sign alone stands at cap height, a unit word on the baseline', () => {
  for (const sign of ['+', '%', ' + ', '$', '€', '−']) assert.equal(ctx.odometerAffixClass(sign), 'fx-od-affix fx-od-sign', sign);
  for (const word of ['km', 'users', '+5', 'k€', 'mln']) assert.equal(ctx.odometerAffixClass(word), 'fx-od-affix', word);
});

test('chartTakeawaySpot: the pill starts at the end of its bar, its bottom 30 px above the bar\'s middle (round 308: clear of the number under it)', () => {
  assert.deepEqual(plain(ctx.chartTakeawaySpot({ x: 800, y: 250 }, { w: 264, h: 42 })), { x: 800, y: 178, w: 264, h: 42 });
});

test('chartBoxFree: inside the bounds and clear of every taken box', () => {
  const bounds = { x: 0, y: 0, w: 1100, h: 450 };
  assert.equal(ctx.chartBoxFree({ x: 800, y: 180, w: 260, h: 42 }, bounds, [{ x: 700, y: 230, w: 60, h: 26 }]), true);
  assert.equal(ctx.chartBoxFree({ x: 900, y: 180, w: 260, h: 42 }, bounds, []), false);   // (past the right edge)
  assert.equal(ctx.chartBoxFree({ x: 800, y: 180, w: 260, h: 42 }, bounds, [{ x: 820, y: 200, w: 60, h: 26 }]), false);   // (over a number)
});

test('French spaces in the slides: a no-break space before : and inside « », a fine one before ? ! ; (a word space in headings, where the fine one looked glued)', async () => {
  const { readFileSync, readdirSync } = await import('node:fs');
  const folder = new URL('../src/slides/', import.meta.url);
  const wrong = [];
  for (const file of readdirSync(folder).filter(name => name.endsWith('.html'))) {
    const html = readFileSync(new URL(file, folder), 'utf8');
    for (const [, tag, value] of html.matchAll(/<(\w+)\b(?:[^>"']|"[^"]*"|'[^']*')*?\bdata-tr-fr=("[^"]*"|'[^']*')/g)) {
      const text = value.replace(/<[^>]*>|&lt;[^&]*&gt;/g, '');
      if (/\u202f:|«\u202f|\u202f»/.test(text)) wrong.push(file + ': a fine space before : or inside « »');
      if (/^h[1-3]$/i.test(tag) && /\u202f[?!;]/.test(text)) wrong.push(file + ': a fine space before ? ! ; in a heading');
      if (/[^\s\u00a0\u202f>](?:[?!;]|:(?!\/\/))(?=\s|$|<)/.test(text.replace(/&\w+;/g, ' ').replace(/https?:\S+/g, ''))) wrong.push(file + ': no space before a French ? ! ; : ' + text.slice(0, 60));
    }
  }
  assert.deepEqual(wrong, []);
});
