// Keep a transcript (src/js/16-transcript-helpers.js): times, merging, subtitle cues, WebVTT / SRT / text writers, slide places, a take's and a narration's timing, the zip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const names = ['SUBTITLE_RULES', 'subtitleTime', 'transcriptClock', 'subtitleWrap', 'mergeTranscriptLines', 'transcriptTextIn', 'subtitleCues', 'subtitleVtt', 'subtitleSrt',
  'transcriptPlainText', 'transcriptPlaceAt', 'transcriptVisits', 'transcriptForSlide', 'transcriptForTake', 'transcriptLanguages', 'zipTextFiles'];
const t = load(names, { TextEncoder });

test('subtitle times: hours, minutes, seconds and ms, with a dot (VTT) or a comma (SRT)', () => {
  assert.equal(t.subtitleTime(0), '00:00:00.000');
  assert.equal(t.subtitleTime(3723004), '01:02:03.004');
  assert.equal(t.subtitleTime(62500, true), '00:01:02,500');
  assert.equal(t.subtitleTime(-5), '00:00:00.000');
  assert.equal(t.transcriptClock(62500), '1:02');
  assert.equal(t.transcriptClock(3723004), '1:02:03');
});

test('wrap: lines of at most 42 characters, a long word on its own line', () => {
  const lines = t.subtitleWrap('This is a fairly long sentence that has to be wrapped over more than one line of text');
  assert.ok(lines.every(line => line.length <= 42), JSON.stringify(lines));
  assert.equal(lines.join(' '), 'This is a fairly long sentence that has to be wrapped over more than one line of text');
  assert.deepEqual(plain(t.subtitleWrap('a ' + 'x'.repeat(50) + ' b')), ['a', 'x'.repeat(50), 'b']);
});

test('merge: sorted, empty lines out, a short line soon after on the same slide joins the one before (with its translations)', () => {
  const merged = t.mergeTranscriptLines([
    { start: 4000, end: 4400, name: 'a', text: 'right', tr: { nl: 'juist' } },
    { start: 0, end: 3500, name: 'a', text: 'Hello  everyone', tr: { nl: 'Hallo iedereen' } },
    { start: 9000, end: 9100, name: 'a', text: '   ' },
    { start: 20000, end: 20100, name: 'b', text: 'ok' },
  ]);
  assert.equal(merged.length, 2);
  assert.equal(merged[0].text, 'Hello everyone right');
  assert.equal(merged[0].tr.nl, 'Hallo iedereen juist');
  assert.equal(merged[0].end, 4800);   // (the joined line lasts at least minMs)
  assert.equal(merged[1].end, 20800);   // (at least minMs long)
});

test('cues: at most two lines each, never overlapping, a long line split with its time shared', () => {
  const long = 'word '.repeat(40).trim();
  const cues = t.subtitleCues([{ start: 0, end: 10000, name: 'a', text: long }, { start: 9000, end: 12000, name: 'a', text: 'Next thing we see is here' }], '', 'en');
  assert.ok(cues.length >= 3);
  cues.forEach((cue, index) => {
    const lines = cue.text.split('\n');
    assert.ok(lines.length <= 2 && lines.every(line => line.length <= 42), cue.text);
    assert.ok(cue.end > cue.start);
    if (index) assert.ok(cue.start >= cues[index - 1].end, 'overlap at ' + index);
  });
  assert.equal(cues[cues.length - 1].text, 'Next thing we see is here');
});

test('cues in a translation: the line\'s words in that language, lines without one left out', () => {
  const lines = [{ start: 0, end: 2000, name: 'a', text: 'Hello', tr: { fr: 'Bonjour' } }, { start: 5000, end: 7000, name: 'a', text: 'Bye', tr: {} }];
  assert.deepEqual(plain(t.subtitleCues(lines, 'fr', 'en').map(cue => cue.text)), ['Bonjour']);
  assert.deepEqual(plain(t.subtitleCues(lines, 'en', 'en').map(cue => cue.text)), ['Hello', 'Bye']);
});

test('WebVTT: header, numbered cues, dot times, escaped words', () => {
  const vtt = t.subtitleVtt([{ start: 1000, end: 2500, text: 'A < B & C' }, { start: 3000, end: 4000, text: 'two\nlines' }], 'nl');
  assert.equal(vtt, 'WEBVTT - nl\n\n1\n00:00:01.000 --> 00:00:02.500\nA &lt; B &amp; C\n\n2\n00:00:03.000 --> 00:00:04.000\ntwo\nlines\n');
  assert.equal(t.subtitleVtt([], ''), 'WEBVTT\n\n');
});

test('SRT: numbered, comma times, CRLF, angle brackets made harmless', () => {
  const srt = t.subtitleSrt([{ start: 1000, end: 2500, text: '<i>hi</i>' }, { start: 3000, end: 4000, text: 'a\nb' }]);
  assert.equal(srt, '1\r\n00:00:01,000 --> 00:00:02,500\r\n‹i›hi‹/i›\r\n\r\n2\r\n00:00:03,000 --> 00:00:04,000\r\na\r\nb\r\n');
});

test('plain text: a heading per slide, then timed lines', () => {
  const text = t.transcriptPlainText([{ start: 0, end: 3000, name: 'intro', text: 'Hello there' }, { start: 62000, end: 64000, name: 'end', text: 'Thanks all' }], '', 'en', name => name.toUpperCase());
  assert.equal(text, '## INTRO\n[0:00] Hello there\n\n## END\n[1:02] Thanks all\n');
});

test('slide and click at a time, and first visits from the marks', () => {
  const marks = [[0, 'a', 0], [5000, 'a', 1], [9000, 'b', 0], [15000, 'a', 2]];
  assert.equal(t.transcriptPlaceAt(marks, -1), null);
  assert.deepEqual(plain(t.transcriptPlaceAt(marks, 6000)), { name: 'a', step: 1 });
  assert.deepEqual(plain(t.transcriptPlaceAt(marks, 20000)), { name: 'a', step: 2 });
  assert.deepEqual(plain(t.transcriptVisits(marks, 30000)), { a: { start: 0, end: 9000 }, b: { start: 9000, end: 15000 } });
});

test('a narration: the lines of the first visit, from its start, squeezed into the narration\'s length', () => {
  const lines = [{ start: 9500, end: 11000, text: 'one' }, { start: 13000, end: 16000, text: 'two' }, { start: 20000, end: 21000, text: 'later' }];
  const out = t.transcriptForSlide(lines, { start: 9000, end: 15000 }, 3000);
  assert.deepEqual(plain(out.map(line => [line.text, line.start, line.end])), [['one', 250, 1000], ['two', 2000, 3000]]);
  assert.deepEqual(plain(t.transcriptForSlide(lines, { start: 9000, end: 15000 }, 0).map(line => [line.start, line.end])), [[500, 2000], [4000, 6000]]);
});

test('a take: lines move to their segment\'s place in the joined video; cut-off parts and gaps are left out', () => {
  const sessionAt = 1000000;
  const segments = [{ at: 1002000, ms: 10000, cut: 6000 }, { at: 1020000, ms: 5000, cut: null }];
  const lines = [{ start: 1000, end: 1500, text: 'before' }, { start: 3000, end: 5000, text: 'in one' }, { start: 8500, end: 9000, text: 'cut off' }, { start: 21000, end: 30000, text: 'in two' }];
  const out = t.transcriptForTake(lines, sessionAt, segments);
  assert.deepEqual(plain(out.map(line => [line.text, line.start, line.end])), [['in one', 1000, 3000], ['in two', 7000, 11000]]);
  const early = t.transcriptForTake([{ start: 1500, end: 2500, text: 'just before' }], sessionAt, segments);   // (began before the recording, ends in it)
  assert.deepEqual(plain(early.map(line => [line.start, line.end])), [[0, 500]]);
});

test('languages: the spoken one first, then each translated one', () => {
  assert.deepEqual(plain(t.transcriptLanguages([{ tr: { nl: 'x' } }, { tr: { fr: 'y', nl: 'z', de: '' } }], 'en')), ['en', 'nl', 'fr']);
});

test('zip: stored entries with UTF-8 names, a central directory and the end record', () => {
  const bytes = t.zipTextFiles([{ name: 'a-en.vtt', text: 'WEBVTT\n' }, { name: 'é.srt', text: 'x' }]);
  const view = new DataView(bytes.buffer);
  assert.equal(view.getUint32(0, true), 0x04034B50);
  assert.equal(view.getUint32(14, true), 0xBD693FED);   // (the CRC-32 of the words)
  const end = bytes.length - 22;
  assert.equal(view.getUint32(end, true), 0x06054B50);
  assert.equal(view.getUint16(end + 10, true), 2);
  const central = view.getUint32(end + 16, true);
  assert.equal(view.getUint32(central, true), 0x02014B50);
  assert.equal(new TextDecoder().decode(bytes.slice(30, 38)), 'a-en.vtt');
});
