// Unit tests of the QR encoder and the short link written beside a QR code (07-qr-code.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const { qrEncoder } = load(['qrEncoder'], { TextEncoder });
const { qrShortLink } = load(['qrShortLink']);

test('qrEncoder: a short text is version 1 (21 by 21)', () => {
  const grid = qrEncoder.encode('HELLO');
  assert.equal(grid.length, 21);
  assert.ok(grid.every(row => row.length === 21));
});

test('qrEncoder: 213 characters fit in version 10 (57 by 57), 214 do not', () => {
  assert.equal(qrEncoder.encode('a'.repeat(213)).length, 57);
  assert.equal(qrEncoder.encode('a'.repeat(214)), null);
});

test('qrEncoder: the three finder patterns have dark corners and a light ring', () => {
  const grid = qrEncoder.encode('https://example.com'), last = grid.length - 1;
  for (const [y, x] of [[0, 0], [0, 6], [6, 0], [6, 6], [3, 3], [0, last], [6, last - 6], [last, 0], [last - 6, 6]]) assert.equal(grid[y][x], true, y + ',' + x);
  for (const [y, x] of [[1, 1], [5, 5], [1, last - 1], [last - 1, 1]]) assert.equal(grid[y][x], false, y + ',' + x);
});

test('qrEncoder: the same text always gives the same grid', () => {
  assert.equal(JSON.stringify(qrEncoder.encode('Same text')), JSON.stringify(qrEncoder.encode('Same text')));
  assert.notEqual(JSON.stringify(qrEncoder.encode('Same text')), JSON.stringify(qrEncoder.encode('Other text')));
});

test('qrShortLink: drops the scheme, www., the query and a trailing slash', () => {
  assert.equal(qrShortLink('https://www.example.com/path/'), 'example.com/path');
  assert.equal(qrShortLink('HTTP://Example.com'), 'Example.com');
  assert.equal(qrShortLink('mailto:anna@example.com'), 'anna@example.com');
  assert.equal(qrShortLink('example.com/a?b=1#top'), 'example.com/a');
  assert.equal(qrShortLink('  https://example.com///  '), 'example.com');
  assert.equal(qrShortLink(null), '');
});

test('qrIsLink (Check my slides): a link or an address, never sample words', () => {
  const { qrIsLink } = load([['qrIsLink', '19-tools-check-findings.js']]);
  ['https://example.com/talk', 'www.site.be', 'site.be/slides', 'mailto:a@b.be', 'tel:+3212345678', 'anna@site.be', 'WIFI:T:WPA;S:My net;P:x;;'].forEach(text => assert.ok(qrIsLink(text), text));
  ['Your link', 'Jouw link', 'Votre lien', '', 'link'].forEach(text => assert.ok(!qrIsLink(text), text));
});
