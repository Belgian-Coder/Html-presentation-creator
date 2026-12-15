// Unit tests of a picture's view box (02-state.js: viewBoxSides) and of the alt made from a file name (18-editor-canvas-2.js: altIsFileName).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

const picture = attributes => ({ getAttribute: name => (name in attributes ? attributes[name] : null) });

test('viewBoxSides: --view-box and an older object-view-box, written short or long', () => {
  const ctx = load(['viewBoxSides']);
  assert.deepEqual(plain(ctx.viewBoxSides(picture({ style: 'width: 50%; --view-box: inset(10% 20% 30% 40%)' }))), [10, 20, 30, 40]);
  assert.deepEqual(plain(ctx.viewBoxSides(picture({ style: 'object-view-box: inset(25%)' }))), [25, 25, 25, 25]);
  assert.deepEqual(plain(ctx.viewBoxSides(picture({ style: '--view-box: inset(0% 25% 50%)' }))), [0, 25, 50, 25]);
  assert.equal(ctx.viewBoxSides(picture({ style: 'object-fit: cover' })), null);
  assert.equal(ctx.viewBoxSides(picture({})), null);
});

test('altIsFileName: empty or made from the file name (asset slide-file); a written alt is the author\'s', () => {
  const editor = { selected: { getAttribute: () => 'intro' } };
  const ctx = load(['fileSlug', 'altIsFileName'], { editor });
  assert.equal(ctx.altIsFileName(picture({ alt: '', 'data-asset': 'img/intro-x.png' })), true);
  assert.equal(ctx.altIsFileName(picture({ alt: 'Team photo', 'data-asset': 'img/intro-team-photo.jpg' })), true);
  assert.equal(ctx.altIsFileName(picture({ alt: 'Team photo', 'data-asset': 'img/intro-team-photo-2.jpg' })), true);
  assert.equal(ctx.altIsFileName(picture({ alt: 'Our team at the 2026 kick-off', 'data-asset': 'img/intro-team-photo.jpg' })), false);
});

test('altIsFileName with a slide (Check my slides): the slide the picture is on decides, not the one being edited', () => {
  const editor = { selected: { getAttribute: () => 'other' } };
  const ctx = load(['fileSlug', 'altIsFileName'], { editor }), scene = { getAttribute: () => 'team-slide' };
  assert.equal(ctx.altIsFileName(picture({ alt: 'team', 'data-asset': 'img/team-slide-team.png' }), scene), true);
  assert.equal(ctx.altIsFileName(picture({ alt: 'team', 'data-asset': 'img/team-slide-team.png' })), false);
  assert.equal(ctx.altIsFileName(picture({ alt: 'Five people at a table', 'data-asset': 'img/team-slide-team.png' }), scene), false);
});
