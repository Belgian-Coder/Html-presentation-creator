// Unit tests of Export as video (20e-editor-video-export.js): the file type chosen, the bitrate and size, and the timeline of the talk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const ctx = load(['VIDEO_TYPES', 'VIDEO_AUDIO_BITS', 'videoMimeChoice', 'videoBitrate', 'videoMegabytesPerMinute', 'videoSlidePlan', 'videoTimeline']);
const pace = (seconds, narrated) => ({ seconds, defaultSeconds: 5, minStepSeconds: 1.5, narrated: !!narrated, gapSeconds: 0.4 });

test('mime: MP4 first when the browser writes it, with or without sound', () => {
  const all = () => true;
  assert.deepEqual(plain(ctx.videoMimeChoice(all, 'auto', true)), { type: 'video/mp4;codecs=avc1.640028,mp4a.40.2', extension: 'mp4', asked: true });
  assert.equal(ctx.videoMimeChoice(all, 'auto', false).type, 'video/mp4;codecs=avc1.640028');
  assert.equal(ctx.videoMimeChoice(all, 'webm', true).type, 'video/webm;codecs=vp9,opus');
});

test('mime: falls back to the other format and says so; null when nothing works', () => {
  const webmOnly = type => type.startsWith('video/webm');
  assert.deepEqual(plain(ctx.videoMimeChoice(webmOnly, 'mp4', true)), { type: 'video/webm;codecs=vp9,opus', extension: 'webm', asked: false });
  assert.equal(ctx.videoMimeChoice(webmOnly, 'auto', true).asked, true);
  const vp8 = type => type === 'video/webm;codecs=vp8,opus';
  assert.equal(ctx.videoMimeChoice(vp8, 'webm', true).type, 'video/webm;codecs=vp8,opus');
  assert.equal(ctx.videoMimeChoice(() => false, 'auto', true), null);
  assert.equal(ctx.videoMimeChoice(() => { throw new Error('no'); }, 'auto', true), null);
});

test('bitrate and size a minute', () => {
  assert.equal(ctx.videoBitrate(1080), 8000000);
  assert.equal(ctx.videoBitrate(720), 5000000);
  assert.equal(ctx.videoMegabytesPerMinute(1080), 61);
  assert.equal(ctx.videoMegabytesPerMinute(720), 38);
});

test('slide plan: the planned time split evenly over the clicks', () => {
  assert.deepEqual(plain(ctx.videoSlidePlan({ steps: 3, estimate: 20 }, pace(0))), { steps: [5, 10, 15], length: 20 });
  assert.deepEqual(plain(ctx.videoSlidePlan({ steps: 0, estimate: 0 }, pace(0))), { steps: [], length: 5 });   // (no plan: the default)
  assert.deepEqual(plain(ctx.videoSlidePlan({ steps: 1, estimate: 50 }, pace(4))), { steps: [2], length: 4 });   // (a fixed pace wins over the plan)
  assert.deepEqual(plain(ctx.videoSlidePlan({ steps: 3, estimate: 2 }, pace(0))), { steps: [1.5, 3, 4.5], length: 6 });   // (each click keeps at least 1.5 s)
});

test('slide plan: a narrated slide follows its narration, a silent one its estimate', () => {
  const narrated = ctx.videoSlidePlan({ steps: 3, estimate: 99, narrationLength: 10, narrationSteps: [2, 12, NaN] }, pace(0, true));
  assert.deepEqual(plain(narrated), { steps: [2, 9.5, 9.75], length: 10.4 });   // (a mark past the end shows before it; the rest spread)
  assert.deepEqual(plain(ctx.videoSlidePlan({ steps: 1, estimate: 8 }, pace(3, true))), { steps: [4], length: 8 });   // (the pace does not apply to a narrated deck)
  assert.deepEqual(plain(ctx.videoSlidePlan({ steps: 2, narrationLength: 9 }, pace(0, false))), { steps: [5 / 3, 10 / 3], length: 5 });   // (not narrated: the voice's length is not used)
});

test('timeline: starts and the total', () => {
  const timeline = plain(ctx.videoTimeline([{ name: 'a', steps: 0, estimate: 10 }, { name: 'b', steps: 1, estimate: 6 }, { name: 'c' }], pace(0)));
  assert.deepEqual(timeline.slides.map(slide => [slide.name, slide.start, slide.length]), [['a', 0, 10], ['b', 10, 6], ['c', 16, 5]]);
  assert.equal(timeline.total, 21);
  assert.equal(ctx.videoTimeline([], pace(0)).total, 0);
});
