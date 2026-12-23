// Unit tests of round 346: Change layout keeps a number's unit with its number, a photo and a chart in one place, and no mockup as a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const one = (html, selector) => parseDocument('<section class="scene">' + html + '</section>').querySelector(selector);

/** A stand-in for a chart or table in a layout: `effect` is the fx block round it, `inChart` when it sits in a chart. */
const part = (effect, inChart) => ({ closest: selector => (selector.startsWith('[class*') ? effect || null : inChart ? {} : null) });
const content = found => ({ querySelectorAll: kind => found[kind] || [], contains: () => true });
const node = kind => ({ matches: selector => selector === kind });

test('a chart takes the place of the layout\'s example chart, never of an effect\'s data table', () => {
  const { exampleSpot } = load([['exampleSpot', '17-editor-slides.js']]);
  const chart = part(null), effectTable = part({}), made = content({ 'figure.chart': [chart], table: [effectTable] });
  assert.equal(exampleSpot(made, node('figure.chart'), new Set()), chart);
  assert.equal(exampleSpot(made, node('table'), new Set()), null, 'the effect keeps its table');
  assert.equal(exampleSpot(made, node('figure.chart'), new Set([chart])), null, 'an old chart already there stays');
  assert.equal(exampleSpot(content({ table: [part(null, true)] }), node('table'), new Set()), null, 'a chart\'s own table is the chart\'s');
  assert.equal(exampleSpot(made, node('.qr-code'), new Set()), null);
});

test('a full-bleed photo is an ordinary picture in another layout', () => {
  const { carryPictures } = load([['carryPictures', '17-editor-slides.js']]);
  const classes = new Set(['image-frame', 'is-bleed', 'is-full']), added = [];
  const frame = { matches: () => false, classList: { remove: (...names) => names.forEach(name => classes.delete(name)) } };
  carryPictures.call({ layoutPictures: () => [{ cloneNode: () => frame }] }, {}, null, { querySelectorAll: () => [], append: made => added.push(made) });
  assert.deepEqual([[...classes], added.length], [['image-frame'], 1]);
});

test('a phone or browser mockup is no picture of the slide; a screenshot inside it is', () => {
  const { layoutPictures } = load([['layoutPictures', '17-editor-slides.js']]);
  const scene = parseDocument('<section><div class="image-frame" id="plain"><img></div><div class="fx-phone" id="phone"><img id="shot"></div></section>').querySelector('section');
  assert.deepEqual(plain(layoutPictures.call({}, scene).map(found => found.getAttribute('id'))), ['plain', 'shot']);
});

test('a number\'s unit is not a point of its own', () => {
  const scene = parseDocument('<section><div class="stat-value"><small>days</small></div><div class="stat-label">to ship</div></section>').querySelector('section');
  const units = [scene.querySelector('small'), scene.querySelector('.stat-label')].map(element => ({ kind: 'text', element }));
  const { layoutPieces } = load([['layoutPieces', '17-editor-slides.js']], { editorLanguages: { unitsOf: () => units } });
  const found = layoutPieces.call({ layoutContent: () => scene }, scene);
  assert.deepEqual(plain(found.map(item => item.textContent)), ['to ship']);
});

test('a clip on a mockup screen comes along, and one screenshot on both screens comes once', () => {
  const { layoutPictures } = load([['layoutPictures', '17-editor-slides.js']]);
  const scene = parseDocument('<section><div class="fx-screen"><img data-asset="shot" id="a"></div><div class="image-frame fx-phone"><div class="fx-screen"><img data-asset="shot" id="b"><video data-asset="clip" id="c"></video></div></div></section>').querySelector('section');
  assert.deepEqual(plain(layoutPictures.call({}, scene).map(found => found.getAttribute('id'))), ['a', 'c']);
});
