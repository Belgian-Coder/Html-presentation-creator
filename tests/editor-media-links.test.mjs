// Unit tests of the editor's pure helpers for links, media and narration: historyLabel (17-editor-layouts.js),
// mediaInventory (kindOf, sizes, unused and duplicate files, 17-editor-links-media.js) and linkMap.judge (17-editor-link-map.js),
// editorNarration.normalized (17-editor-narration-record.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, plain, sourceOf, jsParts } from './helpers.mjs';

/** An object made of the named methods of one part (so `this` reaches the others). */
const objectOf = (file, names, extra = '') => vm.runInNewContext('({ ' + extra + names.map(name => sourceOf(name, file).trim().replace(/,$/, '')).join(',\n') + ' })', { fileSizeText: load(['fileSizeText']).fileSizeText });

const media = objectOf('17-editor-links-media.js', ['kilobytes', 'megabytes', 'kindOf', 'missingNames', 'isUnused', 'mergeable', 'keeperOf']);
const { linkMap } = load([['linkMap', '17-editor-link-map.js']]);
const allowed = jsParts.find(part => part.name === '17-editor-narration.js').text.split('\n').find(line => /^ {4}ALLOWED: \{/.test(line));
const narration = objectOf('17-editor-narration-record.js', ['normalized'], allowed.trim() + '\n');
const { historyLabel } = load(['historyLabel']);

/** A use of a file as mediaInventory.scan makes it. */
const use = (fields = {}) => ({ slides: [], logo: false, elsewhere: false, templates: false, blocks: false, ...fields });

test('historyLabel: the first part of a field name, on one line, at most 48 characters cut at a word', () => {
  assert.equal(historyLabel('Title · the slide'), 'Title');
  assert.equal(historyLabel('Speaker notes — what you say'), 'Speaker notes');
  assert.equal(historyLabel('  Two\tspaces   here '), 'Two spaces here');
  assert.equal(historyLabel('First line\nSecond line'), 'First line');
  const long = historyLabel('A very long label for a field that goes on and on past the limit of the list');
  assert.ok(long.endsWith('…') && long.length <= 49, long);
  assert.equal(long, 'A very long label for a field that goes on and…');
  assert.equal(historyLabel(null), '');
});

test('mediaInventory.kindOf: the kind and the format of a data: URL', () => {
  assert.deepEqual(plain(media.kindOf('data:image/png;base64,AAA')), { kind: 'image', format: 'PNG' });
  assert.deepEqual(plain(media.kindOf('data:image/svg+xml;charset=utf-8,<svg/>')), { kind: 'image', format: 'SVG' });
  assert.deepEqual(plain(media.kindOf('data:audio/mpeg;base64,AAA')), { kind: 'audio', format: 'MP3' });
  assert.deepEqual(plain(media.kindOf('data:video/mpeg;base64,AAA')), { kind: 'video', format: 'MPEG' });
  assert.deepEqual(plain(media.kindOf('data:audio/x-wav;base64,AAA')), { kind: 'audio', format: 'WAV' });
  assert.deepEqual(plain(media.kindOf('data:text/vtt;base64,AAA')), { kind: 'other', format: 'VTT' });
  assert.deepEqual(plain(media.kindOf('not a data url')), { kind: 'other', format: '' });
});

test('mediaInventory sizes: one decimal under 10 KB (at least 0.1), MB from 1 MB', () => {
  assert.equal(media.kilobytes(10), (0.1).toLocaleString() + ' KB');
  assert.equal(media.kilobytes(2662), (2.6).toLocaleString() + ' KB');
  assert.equal(media.kilobytes(10240), '10 KB');
  assert.equal(media.kilobytes(512 * 1024), '512 KB');
  assert.equal(media.megabytes(900 * 1024), '900 KB');
  assert.equal(media.megabytes(1048576), (1).toLocaleString() + ' MB');
  assert.equal(media.megabytes(1.5 * 1048576), (1.5).toLocaleString() + ' MB');
});

test('mediaInventory: unused and missing files', () => {
  assert.equal(media.isUnused(use()), true);
  for (const field of [{ slides: [0] }, { logo: true }, { elsewhere: true }, { templates: true }, { blocks: true }])
    assert.equal(media.isUnused(use(field)), false, JSON.stringify(field));
  const uses = new Map([['a.png', use()], ['gone.png', use({ missing: true, slides: [2] })]]);
  assert.deepEqual(plain(media.missingNames(uses)), ['gone.png']);
});

test('mediaInventory: a group of same files keeps the one used most, and merges the copies on the slides or unused', () => {
  const uses = new Map([
    ['a.png', use({ slides: [0] })],
    ['b.png', use({ slides: [1, 2] })],
    ['c.png', use({ templates: true })],   // (only a layout uses it: left alone)
    ['d.png', use()],                       // (nothing uses it: merged)
    ['e.png', use({ logo: true })],
    ['f.png', use({ logo: true })],
  ]);
  assert.equal(media.keeperOf(['a.png', 'b.png', 'c.png', 'd.png'], uses), 'b.png');
  assert.equal(media.keeperOf(['e.png', 'f.png'], uses), 'e.png');   // (a tie: the first)
  assert.deepEqual(plain(media.mergeable([['a.png', 'b.png', 'c.png', 'd.png'], ['e.png', 'f.png']], uses)), [['a.png', 'b.png'], ['d.png', 'b.png'], ['f.png', 'e.png']]);
});

/** A slide or an element: only the attributes judge reads. */
const node = (attributes = {}) => ({ getAttribute: name => (name in attributes ? attributes[name] : null), hasAttribute: name => name in attributes });

test('linkMap.judge: broken, backup, outside the version, a chapter that ends before it starts, a link that leaves the version', () => {
  const intro = node({ 'data-name': 'intro' }), spare = node({ 'data-name': 'spare', 'data-backup': '' }), end = node({ 'data-name': 'end' });
  const byName = new Map([['intro', intro], ['spare', spare], ['end', end]]);
  const row = (target, fields = {}) => ({ scene: intro, target, kind: 'goto', element: node(), ...fields });
  assert.deepEqual(plain(linkMap.judge(row('end'), byName, null, null)), { broken: false, backup: false, outside: false, pair: false, leaves: false });
  assert.equal(linkMap.judge(row('nowhere'), byName, null, null).broken, true);
  assert.equal(linkMap.judge(row('spare'), byName, null, null).backup, true);
  const version = new Set(['intro']);
  assert.equal(linkMap.judge(row('end'), byName, version, null).leaves, true);
  assert.equal(linkMap.judge(row('end', { scene: end }), byName, version, null).outside, true);
  assert.equal(linkMap.judge(row('end', { scene: end }), byName, version, null).leaves, false);   // (a link outside the version is not said to leave it)
  const places = new Map([['intro', 0], ['end', 2]]);
  const until = (first, last) => row(first, { kind: 'until', element: node({ 'data-goto': first, 'data-until': last }) });
  assert.equal(linkMap.judge(until('end', 'intro'), byName, null, places).pair, true);
  assert.equal(linkMap.judge(until('intro', 'end'), byName, null, places).pair, false);
});

test('editorNarration.normalized: an allowed sound keeps its data with one plain type; anything else is refused', () => {
  assert.equal(narration.normalized('data:audio/webm;codecs=opus;base64,AAAA'), 'data:audio/webm;base64,AAAA');
  assert.equal(narration.normalized('data:audio/mp3;base64,AAAA'), 'data:audio/mpeg;base64,AAAA');
  assert.equal(narration.normalized('data:AUDIO/X-WAV;base64,AAAA'), 'data:audio/wav;base64,AAAA');
  assert.equal(narration.normalized('data:video/mp4;base64,AAAA'), '');
  assert.equal(narration.normalized('data:audio/webm,not-base64'), '');
  assert.equal(narration.normalized(null), '');
});
