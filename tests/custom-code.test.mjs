import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

/** Revisit a scripted slide with a real event target and a count of pending timers. */
function scriptedSlide(script, deck = '') {
  const timers = new Set();
  const schedule = fn => { timers.add(fn); return fn; };
  const cancel = id => timers.delete(id);
  const { customCode } = load(['customCode'], {
    location: { search: '' }, ui: String, byId: () => ({ textContent: deck }),
    setInterval: schedule, clearInterval: cancel, setTimeout: schedule, clearTimeout: cancel,
  });
  const scene = Object.assign(new EventTarget(), {
    dataset: { name: 'one' }, hits: 0, leaves: 0, querySelector: () => ({ textContent: script }),
  });
  customCode.start();
  return { scene, customCode, timers };
}

for (const source of ['slide', 'deck', 'listener']) test(source + ' hooks registered during a visit expire on leave', () => {
  const register = 'show.onStep(() => scene.hits++); show.onLeave(() => scene.leaves++);';
  const script = source === 'listener' ? "const scene = show.slide; show.on(scene, 'arm', () => {" + register + '});'
    : 'show.onEnter(scene => {' + register + '});';
  const { scene, customCode } = source === 'deck' ? scriptedSlide('', script) : scriptedSlide(script);
  for (let visit = 1; visit <= 3; visit++) {
    customCode.enter(scene);
    scene.dispatchEvent(new Event('arm'));
    customCode.step(scene, 1);
    customCode.leave();
    assert.deepEqual([scene.hits, scene.leaves], [visit, visit]);
  }
});

test('a hook registered during dispatch starts at the next click', () => {
  const { scene, customCode } = scriptedSlide('show.onStep(() => show.onStep(() => show.slide.hits++));');
  customCode.enter(scene);
  customCode.step(scene, 1);
  assert.equal(scene.hits, 0);
  customCode.step(scene, 2);
  assert.equal(scene.hits, 1);
});

test('a deck hook cannot register on the next slide after it navigates there', () => {
  const { scene, customCode, timers } = scriptedSlide('', `
    show.onEnter(slide => {
      if (slide.dataset.name === 'next') show.onStep(() => slide.hits++);
    });
    show.onStep((step, slide) => {
      if (slide.dataset.name !== 'one') return;
      slide.redirect();
      show.onStep(() => slide.hits++);
      show.every(100, () => {});
    });
  `);
  const next = { dataset: { name: 'next' }, hits: 0, querySelector: () => null };
  scene.redirect = () => customCode.enter(next);
  customCode.enter(scene);
  customCode.step(scene, 1);
  customCode.step(next, 1);
  assert.deepEqual([scene.hits, next.hits, timers.size], [0, 1, 0]);
});

for (const source of ['after', 'every', 'listener']) test(source + ' cannot register on the next slide after it advances', () => {
  const { scene, customCode, timers } = scriptedSlide('', `
    show.onEnter(slide => {
      if (slide.dataset.name !== 'one') {
        show.onStep(() => slide.hits++);
        return;
      }
      ${source === 'listener' ? "show.on(slide, 'advance', () => {" : `show.${source}(100, () => {`}
        slide.redirect();
        show.onStep(() => slide.hits++);
        show.every(100, () => {});
      });
    });
  `);
  const next = { dataset: { name: 'next' }, hits: 0, querySelector: () => null };
  scene.redirect = () => customCode.enter(next);
  customCode.enter(scene);
  assert.equal(timers.size, source === 'listener' ? 0 : 1);
  if (source === 'listener') scene.dispatchEvent(new Event('advance'));
  else [...timers][0]();
  customCode.step(next, 1);
  assert.deepEqual([scene.hits, next.hits, timers.size], [0, 1, 0]);
});

test('cleanup uses the capture flag from each installation', () => {
  const { scene, customCode } = scriptedSlide(`
    const options = { capture: true };
    show.on(show.slide, 'ping', () => show.slide.hits++, options);
    show.onLeave(() => { options.capture = !options.capture; });
  `);
  for (let visit = 1; visit <= 3; visit++) {
    customCode.enter(scene);
    scene.dispatchEvent(new Event('ping'));
    customCode.leave();
    scene.dispatchEvent(new Event('ping'));
    assert.equal(scene.hits, visit);
  }
});

test('navigation from top-level code ends its registrations without attaching any to the next slide', () => {
  const { scene, customCode, timers } = scriptedSlide(`
    show.every(100, () => {});
    show.onLeave(() => show.slide.leaves++);
    show.onEnter(() => show.slide.hits++);
    show.slide.redirect();
    show.on(show.slide, 'ping', () => show.slide.hits++);
    show.every(100, () => {});
  `);
  const next = { dataset: { name: 'next' }, querySelector: () => null };
  scene.redirect = () => customCode.enter(next);
  customCode.enter(scene);
  scene.dispatchEvent(new Event('ping'));
  assert.equal(customCode.current?.scene, next);
  assert.deepEqual([scene.hits, scene.leaves, timers.size, customCode.errors.length], [0, 1, 0, 0]);
});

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
