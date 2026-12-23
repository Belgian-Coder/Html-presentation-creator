// A trim set with the keys and not yet written survives a redraw of the panel (B1).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { sourceOf } from './helpers.mjs';

test('mount writes a waiting trim before it drops the strip', () => {
  const trim = vm.runInNewContext('({' + sourceOf('mount', '18-canvas-video-trim.js').trim().replace(/,$/, '') + '})',
    { clearTimeout: () => {}, editorCanvas: { selected: null } });
  const written = [];
  Object.assign(trim, { commitTimer: 7, state: { video: { isConnected: true } }, commit(state) { written.push(state); this.commitTimer = 0; } });
  trim.mount({ querySelector: () => null });
  assert.equal(written.length, 1);
  assert.equal(trim.commitTimer, 0);
  assert.equal(trim.state, null);
});
