// Unit tests of round 346: Change layout keeps a number's unit with its number, makes a full-bleed photo ordinary, and moves no mockup as a picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const one = (html, selector) => parseDocument('<section class="scene">' + html + '</section>').querySelector(selector);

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
