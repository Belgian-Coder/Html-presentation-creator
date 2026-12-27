// B199: vertical capture and joining stored pieces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

test('39: malformed outer crop data or a bad slide name cannot stop preview startup', () => {
  const { shortsOptions } = load(['shortsOptions', 'shortsDecode']);
  const crops = value => shortsOptions({ read: key => key === 'shape' ? 'shorts' : value }).crops;
  assert.equal(crops('%E0%A4%A').size, 0);
  assert.deepEqual([...crops(encodeURIComponent('%,1,2,3,4;good,0,0,500,500')).keys()], ['good']);
});

test('39: without a track processor the shared tab is cropped from a ready video and released', () => {
  const pictures = [], removed = [], track = { stop() {} }, display = { getVideoTracks: () => [track] };
  const video = { readyState: 0, videoWidth: 1280, videoHeight: 720, setAttribute() {}, play: async () => {}, pause() {}, remove: () => removed.push('video') };
  const canvas = { getContext: () => ({}), captureStream: () => display };
  const pulse = { classList: { toggle() {} }, setAttribute() {}, remove: () => removed.push('pulse') };
  const { shortsComposer } = load(['SHORTS', 'shortsComposer', 'shortsFrames', 'shortsVideo'], {
    window: { CaptureController: class {}, innerWidth: 640, innerHeight: 360 }, MediaStream: class { constructor(tracks) { assert.equal(tracks[0], track); } },
    root: {}, deck: { appendChild() {} }, stage: { appendChild() {}, getBoundingClientRect: () => ({ left: 20, top: 10, width: 600, height: 340 }) },
    document: { createElement: tag => ({ canvas, video, i: pulse })[tag] }, getComputedStyle: () => ({ getPropertyValue: () => '' }),
    currentScene: () => ({ dataset: { name: 'one' } }), performance, setInterval() {}, clearInterval() {},
    shortsDraw: (context, { slide, source }) => { if (slide) pictures.push([slide === video, source.x, source.y, source.width, source.height]); },
  });
  const result = shortsComposer.start(display, null, new Map(), 'tab');
  result.snap();
  assert.equal(pictures.length, 0);
  video.readyState = 2;
  result.snap();
  assert.deepEqual(pictures, [[true, 40, 20, 1200, 680]]);
  result.stop();
  assert.deepEqual(removed, ['video', 'pulse']);
  assert.equal(video.srcObject, null);
});

/** A join with Web Audio and a first piece originally recorded without sound. */
function joinStand(supported) {
  const stopped = [], errors = [], timers = new Map(), made = [], video = { pause() {} };
  const stream = { getVideoTracks: () => [{ stop: () => stopped.push('video') }], getAudioTracks: () => [{ stop: () => stopped.push('audio') }] };
  const canvas = { getContext: () => ({}), captureStream: () => stream };
  class Context {
    createMediaStreamDestination() { return { stream }; }
    createMediaElementSource() { return { connect() {} }; }
    async close() { stopped.push('context'); }
  }
  class MediaRecorder {
    static isTypeSupported(type) { return supported || type === 'video/webm;codecs=vp9'; }
    constructor(input, options) { made.push(options.mimeType); this.state = 'inactive'; }
    addEventListener() {}
  }
  const { takeRecorder: take } = load(['takeRecorder', 'videoMimeChoice', 'VIDEO_TYPES', 'CONFIG'], {
    VIDEO_SIZES: { 1080: [1920, 1080] }, audioContextClass: () => Context, wakeSound() {}, MediaRecorder,
    MediaStream: class {}, VIDEO_AUDIO_BITS: 1, videoBitrate: () => 1, document: { createElement: tag => tag === 'canvas' ? canvas : video },
    requestAnimationFrame: () => 1, cancelAnimationFrame() {}, holdJoinWhileHidden: () => () => {}, URL: { createObjectURL: () => 'blob:x', revokeObjectURL() {} },
    setTimeout(fn, ms) { timers.set(fn, ms); return fn; }, clearTimeout: fn => timers.delete(fn),
    showToast: text => errors.push(text), ui: (key, values) => values?.error || key,
  });
  Object.assign(take, { options: { height: 1080 }, segments: [{ id: 'a' }], blobOf: async () => ({}), showCard() {}, card: { querySelector: () => ({}) } });
  const join = () => take.join({ pieces: [{ id: 'a' }], total: 10 }, 'video/webm;codecs=vp9');
  return { take, join, made, errors, timers, stopped, video };
}

test('40: an audio track never goes to a recorder that only supports silent video', async () => {
  const { join, made, errors, stopped } = joinStand(false);
  const result = join();
  await new Promise(setImmediate);
  assert.deepEqual(made, []);
  assert.equal(await result, null);
  assert.deepEqual(errors, ['take.unsupported']);
  assert.deepEqual(stopped, ['video', 'audio', 'context']);
});

test('40: a stalled piece returns to the list with the take intact and no pending listeners', async () => {
  const { take, join, made, errors, timers, stopped, video } = joinStand(true);
  const result = join();
  await new Promise(setImmediate);
  assert.deepEqual(made, ['video/webm;codecs=vp9,opus']);
  assert.deepEqual([...timers.values()], [15000]);
  [...timers.keys()][0]();
  assert.equal(await result, null);
  assert.deepEqual([take.phase, take.segments.length, video.onloadeddata, video.onerror, timers.size], ['list', 1, null, null, 0]);
  assert.deepEqual(errors, ['take.partUnread']);
  assert.deepEqual(stopped, ['video', 'audio', 'context']);
});
