// Unit tests of small editor steps (js 20): copying a slide attribute, the timings of a transition, the timeline's ruler,
// where a dropped slide goes, the key that tells the form view a card changed, and drawn paths and reversed easings.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, slideStub } from './helpers.mjs';

const { copyAttribute, transitionTimings, rulerStep, tickLabel, dropPlace, groupKey } =
  load(['copyAttribute', 'transitionTimings', 'rulerStep', 'tickLabel', 'dropPlace', 'groupKey']);

/** A stand-in element whose attributes can be set and removed. */
function element(attributes = {}) {
  const own = { ...attributes };
  return { own, getAttribute: name => (name in own ? own[name] : null), setAttribute: (name, value) => { own[name] = String(value); }, removeAttribute: name => { delete own[name]; } };
}

test('copy an attribute: the value goes over, a missing or empty one removes it on the other slide', () => {
  const target = element({ 'data-transition': 'fade', 'data-advance': '5' });
  copyAttribute(element({ 'data-transition': 'zoom' }), target, 'data-transition');
  copyAttribute(element({ 'data-advance': '' }), target, 'data-advance');
  copyAttribute(element(), target, 'data-transition-speed');
  assert.deepEqual(target.own, { 'data-transition': 'zoom' });
});

test('transition timings: each property at its place, shorter lists repeat, all stands for every known property', () => {
  const known = ['opacity', 'transform', 'filter'];
  const timings = transitionTimings({ properties: ['opacity', 'transform', 'filter'], durations: [300, 600], easings: ['ease'], delays: [0, 100, 200] }, known);
  assert.deepEqual(plain(timings), {
    opacity: { duration: 300, easing: 'ease', delay: 0 },
    transform: { duration: 600, easing: 'ease', delay: 100 },
    filter: { duration: 300, easing: 'ease', delay: 200 },
  });
  const all = transitionTimings({ properties: ['all'], durations: [400], easings: ['linear'], delays: [50] }, known);
  assert.deepEqual(Object.keys(all), known);
  assert.equal(all.filter.duration, 400);
});

test('transition timings: empty duration and delay lists count as 0 ms', () => {
  const timings = transitionTimings({ properties: ['opacity'], durations: [], easings: [], delays: [] }, ['opacity']);
  assert.equal(timings.opacity.duration, 0);
  assert.equal(timings.opacity.delay, 0);
});

test('timeline ruler: a step of 70 px or more, labelled in ms below a second and in s from there', () => {
  assert.equal(rulerStep(1), 100);
  assert.equal(rulerStep(0.1), 1000);
  assert.equal(rulerStep(0.0001), 10000);
  assert.equal(tickLabel(250, 50), '250 ms');
  assert.equal(tickLabel(1500, 500), '1.5 s');
  assert.equal(tickLabel(0, 1000), '0 s');
});

test('a dropped slide goes before the slide under the finger, to the end, or stays where it is', () => {
  const scenes = ['a', 'b', 'c', 'd'].map(name => slideStub(name));
  assert.equal(dropPlace(scenes, 0, 2), scenes[2]);   // a before c
  assert.equal(dropPlace(scenes, 3, 0), scenes[0]);   // d to the front
  assert.equal(dropPlace(scenes, 1, null), null);   // b to the end
  assert.equal(dropPlace(scenes, 0, 1), undefined);   // a before b: where it is
  assert.equal(dropPlace(scenes, 2, 2), undefined);   // on itself
  assert.equal(dropPlace(scenes, 3, null), undefined);   // the last one to the end
  assert.equal(dropPlace(scenes, 1, undefined), undefined);   // dropped nowhere
  assert.equal(dropPlace(scenes, 9, 0), undefined);   // no such slide
});

test('form card key: each kind of group says what it shows, so a change draws the card anew', () => {
  const at = node => node.path;
  assert.equal(groupKey({ type: 'field', part: { key: 't:0.1' } }, at), 't:0.1');
  assert.equal(groupKey({ type: 'picture', path: '0.2' }, at), 'P:0.2');
  assert.equal(groupKey({ type: 'chart', path: '0.3', rows: 'A: 1' }, at), 'C:0.3=A: 1');
  assert.equal(groupKey.call(load([['plainIds', '20g-editor-form-fields.js']]), { type: 'effect', path: '0.4', html: '<b>x</b>' }, at), 'F:0.4=<b>x</b>');
  assert.equal(groupKey({ type: 'item', path: '0.5', parts: [{ key: 't:0.5.0' }, { key: 'n:0.5.1' }] }, at), 'i:0.5(t:0.5.0+n:0.5.1)');
  const rows = new Map([[{ path: '0.6.0' }, [{ key: 't:0.6.0' }]], [{ path: '0.6.1' }, [{ key: 't:0.6.1' }, { key: 'a:0.6.1.0' }]]]);
  assert.equal(groupKey({ type: 'list', path: '0.6', rows }, at), 'L:0.6(0.6.0=t:0.6.0;0.6.1=t:0.6.1+a:0.6.1.0)');
});

const motion = load(['simplifyLine', 'simplifyLine3', 'reversedEasing'], { hasOwn: (object, key) => Object.prototype.hasOwnProperty.call(object, key) });

test('a drawn line keeps its ends and corners; points close to a straight part go', () => {
  const line = [{ x: 0, y: 0 }, { x: 5, y: 0.2 }, { x: 10, y: 0 }, { x: 10, y: 5 }, { x: 10.1, y: 10 }];
  assert.deepEqual(plain(motion.simplifyLine(line, 1)), [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10.1, y: 10 }]);
  assert.deepEqual(plain(motion.simplifyLine(line.slice(0, 2), 1)), line.slice(0, 2));
});

test('a recorded path keeps a pause: the time counts as a third direction', () => {
  const still = [{ x: 0, y: 0, t: 0 }, { x: 0, y: 0, t: 1000 }, { x: 10, y: 0, t: 1100 }];
  assert.equal(motion.simplifyLine3(still, 2, 0.1).length, 3);   // standing still for a second, then a quick move
  assert.equal(motion.simplifyLine3([{ x: 0, y: 0, t: 0 }, { x: 5, y: 0, t: 50 }, { x: 10, y: 0, t: 100 }], 2, 0.1).length, 2);   // an even move
});

test('an easing played backwards: in and out swap, steps jump at the other end, a curve is turned round', () => {
  assert.equal(motion.reversedEasing('ease-in'), 'ease-out');
  assert.equal(motion.reversedEasing('hold'), 'hold-start');
  assert.equal(motion.reversedEasing('steps-4'), 'steps-4-start');
  assert.equal(motion.reversedEasing('steps-4-start'), 'steps-4');
  assert.equal(motion.reversedEasing('cubic-bezier(.2, 0, .4, 1)'), 'cubic-bezier(0.6, 0, 0.8, 1)');
  assert.equal(motion.reversedEasing('linear'), 'linear');
  assert.equal(motion.reversedEasing('toString'), 'toString');   // (a name of Object.prototype is no easing)
});
