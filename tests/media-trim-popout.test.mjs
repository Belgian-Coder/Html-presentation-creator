// Unit test of the video trim times (07-media-trim.js) and which pictures open full screen by default (08-picture-popout.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const ctx = load(['trimTimeText', 'trimTimeParse', 'mediaTrim', 'picturePopout'], { CONFIG: { stage: { width: 1600, height: 900 } } });

/** A stand-in for an element with attributes. */
function element(attributes, extra = {}) {
  return Object.assign({ getAttribute: name => (name in attributes ? attributes[name] : null), hasAttribute: name => name in attributes, closest: () => null, offsetWidth: 600, offsetHeight: 400 }, extra);
}

test('a trim time is written as m:ss with a tenth only when needed', () => {
  assert.equal(ctx.trimTimeText(0), '0:00');
  assert.equal(ctx.trimTimeText(65.5), '1:05.5');
  assert.equal(ctx.trimTimeText(65.04), '1:05');
  assert.equal(ctx.trimTimeText(600), '10:00');
});

test('a typed trim time is read with colons, a decimal comma or a dot; anything else is no time', () => {
  assert.equal(ctx.trimTimeParse('1:05.5'), 65.5);
  assert.equal(ctx.trimTimeParse('65,5'), 65.5);
  assert.equal(ctx.trimTimeParse('1:02:03'), 3723);
  assert.equal(ctx.trimTimeParse(' 12 '), 12);
  assert.equal(ctx.trimTimeParse(''), null);
  assert.equal(ctx.trimTimeParse('abc'), null);
  assert.equal(ctx.trimTimeParse('1:-2'), null);
});

test('the trimmed part: no End at plays to the end, an End at before the start counts as none', () => {
  const range = attributes => { const { start, end } = ctx.mediaTrim.range(element(attributes)); return [start, end]; };
  assert.deepEqual(range({}), [0, Infinity]);
  assert.deepEqual(range({ 'data-trim-start': '4.5', 'data-trim-end': '31' }), [4.5, 31]);
  assert.deepEqual(range({ 'data-trim-start': '10', 'data-trim-end': '5' }), [10, Infinity]);
  assert.equal(ctx.mediaTrim.isTrimmed(element({ 'data-trim-end': '3' })), true);
});

test('a photo opens full screen by default; a logo, an icon, an SVG, a small picture or one that fills the slide does not', () => {
  const popout = ctx.picturePopout;
  assert.equal(popout.byDefault(element({ 'data-asset': 'img/team.jpg', alt: 'The team' })), true);
  assert.equal(popout.byDefault(element({ 'data-asset': 'img/company-logo.png' })), false);
  assert.equal(popout.byDefault(element({ 'data-asset': 'img/chart.svg' })), false);
  assert.equal(popout.byDefault(element({ 'data-asset': 'img/x.png', alt: 'Settings icon' })), false);
  assert.equal(popout.byDefault(element({ 'data-asset': 'img/x.jpg' }, { offsetWidth: 90, offsetHeight: 90 })), false);
  assert.equal(popout.byDefault(element({ 'data-asset': 'img/x.jpg' }, { offsetWidth: 1600, offsetHeight: 900 })), false);
  assert.equal(popout.opens(element({ 'data-asset': 'img/company-logo.png', 'data-popout': 'on' })), true);
  assert.equal(popout.opens(element({ 'data-asset': 'img/team.jpg', 'data-popout': 'off' })), false);
});
