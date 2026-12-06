// Unit test of the editor's late redraw (editor.redrawSoon and flushRedraw, 17-editor-slides-2.js): the panel and the slide
// list are drawn after the next paint, once however often they are asked for, and a run of arrow presses waits until it ends.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const PART = '17-editor-slides-2.js';

/** An editor with the two methods, a clock of timers and frames that the test moves on by hand, and a log of what was drawn. */
function setUp() {
  let now = 0, timers = [], frames = [];
  const stubs = {
    setTimeout: (fn, ms = 0) => { timers.push({ fn, at: now + ms }); },
    requestAnimationFrame: fn => { frames.push(fn); },
  };
  const code = load([['redrawSoon', PART], ['flushRedraw', PART]], stubs);
  const drawn = [];
  const editor = {
    redrawParts: new Set(), model: {}, isOpen: () => true,
    redrawSoon: code.redrawSoon, flushRedraw: code.flushRedraw,
    renderSlideList() { this.redrawParts.delete('list'); drawn.push('list'); },
    renderPanel() { this.redrawParts.delete('panel'); drawn.push('panel'); },
  };
  /** Moves the clock on by `ms`, running the timers that are due and a frame every 16 ms. */
  const advance = ms => {
    for (const end = now + ms; now < end; now++) {
      for (let due = timers.filter(timer => timer.at <= now); due.length; due = timers.filter(timer => timer.at <= now)) {
        timers = timers.filter(timer => !due.includes(timer));
        due.forEach(timer => timer.fn());
      }
      if (now % 16 === 0) { const run = frames; frames = []; run.forEach(fn => fn()); }
    }
  };
  return { editor, drawn, advance };
}

test('redrawSoon: nothing is drawn at once; after the next frame each part once, however often it was asked', () => {
  const { editor, drawn, advance } = setUp();
  editor.redrawSoon(['panel']);
  editor.redrawSoon(['list', 'panel']);
  editor.redrawSoon(['panel']);
  assert.deepEqual(drawn, []);
  advance(40);
  assert.deepEqual(drawn, ['list', 'panel']);
  advance(100);
  assert.deepEqual(drawn, ['list', 'panel']);
});

test('redrawSoon with a wait: a run of presses draws once, after the last one', () => {
  const { editor, drawn, advance } = setUp();
  for (let press = 0; press < 5; press++) { editor.redrawSoon(['list', 'panel'], 300); advance(50); }
  assert.deepEqual(drawn, []);
  advance(400);
  assert.deepEqual(drawn, ['list', 'panel']);
});

test('renderPanel drops its request; flushRedraw draws the rest at once and nothing later', () => {
  const { editor, drawn, advance } = setUp();
  editor.redrawSoon(['list', 'panel']);
  editor.renderPanel();
  editor.flushRedraw();
  assert.deepEqual(drawn, ['panel', 'list']);
  advance(100);
  assert.deepEqual(drawn, ['panel', 'list']);
});
