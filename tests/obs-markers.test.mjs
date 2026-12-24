// Unit tests of F6: long silences from microphone levels, and the marker list, text and EDL of an OBS take.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const fns = () => load(['silenceTracker', 'obsMarkerList', 'markerClock', 'markerWords', 'obsMarkerText', 'obsMarkerEdl'].map(name => [name, '12c-obs-markers.js']));

test('a silence counts after speech, from where it began, once it lasts 3 s', () => {
  const track = fns().silenceTracker();
  assert.equal(track(1000, 0), null);        // (nothing said yet: the wait before the first words is no silence)
  assert.equal(track(5000, 0), null);
  assert.equal(track(6000, .2), null);
  assert.equal(track(7000, .002), null);
  assert.equal(track(9000, .002), null);
  assert.deepEqual(plain(track(10000, .002)), { at: 7000, length: 3000 });
  assert.deepEqual(plain(track(12000, .002)), { at: 7000, length: 5000 });
  assert.equal(track(13000, .2), null);
  assert.equal(track(14000, .002), null);
});

test('markers of the last take, by time: slide changes, retakes 5 s early, silences', () => {
  const f = fns(), start = 100000;
  const rows = [{ take: 1, time: 0, name: 'old' }, { take: 2, time: -1, name: 'a' }, { take: 2, time: 2, name: 'a' }, { take: 2, time: 65.4, name: 'b|c' }];
  const marks = [{ at: start - 50, kind: 'retake' }, { at: start + 20000, kind: 'retake' }, { at: start + 3600000, kind: 'silence', length: 4200 }];
  const list = f.obsMarkerList(rows, marks, start, name => name);
  const word = kind => ({ retake: 'Retake', silence: 'Silence' })[kind];
  assert.equal(f.obsMarkerText(list, word), '00:00:00 a\n00:00:15 Retake\n00:01:05 b c\n01:00:00 Silence (4 s)\n');
  const edl = f.obsMarkerEdl('My talk', list, word);
  assert.ok(edl.startsWith('TITLE: My talk\nFCM: NON-DROP FRAME\n\n001  001      V     C        01:00:00:00 01:00:00:01 01:00:00:00 01:00:00:01\n |C:ResolveColorBlue |M:a |D:1\n'));
  assert.ok(edl.includes('01:00:15:00 01:00:15:01 01:00:15:00 01:00:15:01\n |C:ResolveColorRed |M:Retake |D:1'));
  assert.ok(edl.includes('02:00:00:00 02:00:00:01'));
});
