import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('slide registrations return on every visit and stop on leave, with script state kept', () => {
  const timers = new Set();
  const schedule = fn => { timers.add(fn); return fn; };
  const { customCode } = load(['customCode'], {
    location: { search: '' }, ui: key => key, byId: () => null,
    setInterval: schedule, setTimeout: schedule,
    clearInterval: id => timers.delete(id), clearTimeout: id => timers.delete(id),
  });
  const scene = Object.assign(new EventTarget(), {
    dataset: { name: 'demo' }, hits: 0, visits: [], children: [],
    appendChild(node) { this.children.push(node); },
    querySelector: () => ({ textContent: `
      const scene = show.slide;
      let visit = 0;
      show.on(scene, 'ping', () => scene.hits++);
      show.add({ remove() { scene.children.pop(); } });
      show.every(100, () => {});
      show.after(200, () => {});
      show.onEnter(() => {
        scene.visits.push(++visit);
        show.on(scene, 'ping', () => scene.hits += 10);
      });
    ` }),
  });
  customCode.start();
  for (let visit = 1; visit <= 3; visit++) {
    customCode.enter(scene);
    assert.equal(customCode.errors.length, 0);
    scene.dispatchEvent(new Event('ping'));
    assert.equal(scene.hits, 11 * visit);
    assert.equal(scene.children.length, 1);
    assert.equal(timers.size, 2);
    customCode.leave();
    scene.dispatchEvent(new Event('ping'));
    assert.equal(scene.hits, 11 * visit);
    assert.equal(scene.children.length, 0);
    assert.equal(timers.size, 0);
  }
  assert.deepEqual(scene.visits, [1, 2, 3]);
});
