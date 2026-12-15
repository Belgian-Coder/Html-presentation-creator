// Round 256, lean copies: a copy without the editor leaves out the style sheet pieces (data-fx, packed by build.py) of the effects nothing
// in it names (dropUnusedEffectCss, src/js/13-copy-policy.js). deck.py export does the same (drop_unused_effect_css): tests/test_lean_copies.py
// reads the same fixture, tests/fixtures/lean-copy.html, and expects the same pieces.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const { dropUnusedEffectCss, effectNamesIn } = load(['effectNamesIn', 'dropUnusedEffectCss']);
const FIXTURE = readFileSync(new URL('./fixtures/lean-copy.html', import.meta.url), 'utf8');
const fxLeft = doc => doc.querySelectorAll('script[data-fx]').map(piece => piece.getAttribute('data-fx'));

test('lean copies: the pieces of effects no attribute, slide style, template or own code names leave; packed data is never read', () => {
  const doc = parseDocument(FIXTURE);
  const out = dropUnusedEffectCss(doc);
  assert.deepEqual(fxLeft(doc), ['fx-poll', 'fx-heatmap', 'fx-wheel', 'fx-chat']);   // (a class; a part of it in a translation; a slide's own style; a template)
  assert.equal(out.count, 2);   // (fx-gauge and fx-venn: only named inside a packed block, which holds no names)
  assert.ok(out.bytes > 100);
  assert.equal(doc.querySelectorAll('script[data-pack="css"]').filter(piece => !piece.hasAttribute('data-fx')).length, 2, 'the shared pieces stay');
});

test('lean copies: code that builds an effect name ("fx-" + name) keeps every effect; a file without pieces is left alone', () => {
  const doc = parseDocument(FIXTURE.replace('// show.onEnter = () => {}', "show.onEnter = () => { el.className = 'fx-' + kind; }"));
  assert.equal(JSON.stringify(dropUnusedEffectCss(doc)), JSON.stringify({ count: 0, bytes: 0 }));
  assert.equal(fxLeft(doc).length, 6);
  assert.equal(effectNamesIn(['a `fx-${kind}` b']), null);
  assert.deepEqual([...effectNamesIn(['<div class="fx-poll fx-live">', 'fx-poll-row'])].sort(), ['fx-live', 'fx-poll', 'fx-poll-row']);
  const plain = parseDocument('<div id="deck"><div class="fx-poll"></div></div>');
  assert.equal(JSON.stringify(dropUnusedEffectCss(plain)), JSON.stringify({ count: 0, bytes: 0 }));
});

test('lean copies: only a copy without the editor drops them (finishCopy), and the receipt says so', () => {
  const save = readFileSync(new URL('../src/js/17-editor-save.js', import.meta.url), 'utf8');
  assert.match(save, /if \(view\) \{ const effects = dropUnusedEffectCss\(copy, held\.filter/);
  const receipt = readFileSync(new URL('../src/js/20e-editor-copy-receipt.js', import.meta.url), 'utf8');
  assert.match(receipt, /if \(left && left\.effects\) out\.push\(\{ key: 'copy\.receipt\.effects', count: left\.effects, size: fileSizeText\(left\.effectBytes \|\| 0\) \}\)/);
});
