// Unit tests of the AI assistant's round 242 parts: what was asked against what came back (17-editor-ai-rows.js: aiAskedOf, aiRowSummary), a message that only
// repeats the request (aiEchoes), the named texts no row changes (aiMissedTargets, aiNamedName), the language of a short text (aiTextLanguage), and the model's own
// name read from the start of a .gguf file (aiGgufName, 17-editor-ai-local.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, openSync, readSync, closeSync } from 'node:fs';
import { load, plain, uiStub } from './helpers.mjs';

const TEXTS = { 'ai.tTitle': 'Title', 'ai.tPoint': 'Point {number}', 'ai.tSubtitle': 'Subtitle', 'ai.tPointAny': 'A point', 'ai.tCardAny': 'A card', 'ai.tText': 'Text {number}', 'ai.tNotes': 'Speaker notes', 'ai.tTwins': '{name} (keyboard and touch)' };
const ui = uiStub(TEXTS);
const r = load(['aiAskedOf', 'aiRowSummary', 'aiCopiedText', 'aiMostlyReworded', 'aiPlainWords', 'aiNotesRepeated', 'aiEchoes', 'aiMissedTargets', 'aiNamedName', 'aiNamedTargets', 'aiRowAsked', 'aiTargetName', 'AI_TARGET_KEYS', 'AI_TARGET_WORDS', 'AI_ORDINALS', 'aiDiffParts', 'aiWordCount', 'aiWantsShorter', 'AI_RETRY_KINDS', 'aiTextLanguage', 'aiRequestLanguage', 'aiGgufName'], { ui, escapeHtml: text => String(text), TextDecoder });

test('aiAskedOf: what a request asks of a text, in English, Dutch and French; a point-and-ask button says it itself', () => {
  assert.equal(r.aiAskedOf('Make the title shorter'), 'shorter');
  assert.equal(r.aiAskedOf('Maak de titel korter'), 'shorter');
  assert.equal(r.aiAskedOf('Rends le sous-titre plus court'), 'shorter');
  assert.equal(r.aiAskedOf('Make the selected text punchier'), 'punchier');
  assert.equal(r.aiAskedOf('Maak dit pakkender'), 'punchier');
  assert.equal(r.aiAskedOf('Write speaker notes for this slide'), 'notes');
  assert.equal(r.aiAskedOf('Make the second point longer'), 'longer');
  assert.equal(r.aiAskedOf('Rewrite the subtitle in a friendlier tone'), 'rewrite');
  assert.equal(r.aiAskedOf('Anything', 'punchier'), 'punchier');
  assert.equal(r.aiAskedOf('Make the selected text shorter', 'translate'), 'shorter', 'Translate sums up its own rows');
  assert.deepEqual(plain(r.AI_RETRY_KINDS), ['rewrite', 'addPoint', 'setNotes']);
});

test('aiRowSummary: an honest line of what came back, marked when it is not what was asked', () => {
  assert.deepEqual(plain(r.aiRowSummary('shorter', 'Our numbers grew faster than ever this year', 'Record growth this year', {})), { asked: 'ai.askShorter', got: ['ai.gotWords', { from: 8, to: 4 }], ok: true });
  assert.deepEqual(plain(r.aiRowSummary('shorter', 'Grow fast', 'Grow very fast now', {})), { asked: 'ai.askShorter', got: ['ai.gotNotShorter', { from: 2, to: 4 }], ok: false });
  assert.equal(r.aiRowSummary('shorter', 'Same  words', 'Same words', {}).got[0], 'ai.gotSame', 'the same words never pass as shorter');
  assert.equal(r.aiRowSummary('punchier', 'We are growing at a steady pace', 'We grow fast', {}).got[0], 'ai.gotWords');
  assert.deepEqual(plain(r.aiRowSummary('punchier', 'Grow fast', 'Grow fast and keep growing every single year', {}).got), ['ai.gotLonger', { from: 2, to: 8 }]);
  assert.equal(r.aiRowSummary('punchier', 'Grow fast', 'Grow fast and keep growing every single year', {}).ok, false);
  assert.deepEqual(plain(r.aiRowSummary('rewrite', 'Grow faster this year', 'Grow much faster next year', {}).got), ['ai.gotChanged', { changed: 1, from: 4, to: 5 }]);
  assert.deepEqual(plain(r.aiRowSummary('rewrite', 'Old title', 'Nieuwe titel van het jaar', { found: 'Dutch', want: 'English' })), { asked: 'ai.askRewrite', got: ['ai.gotLanguage', { found: 'Dutch', want: 'English' }], ok: false });
  assert.equal(r.aiRowSummary('rewrite', 'Old title', 'New title', { found: 'English', want: 'English' }).ok, true);
  assert.deepEqual(plain(r.aiRowSummary('notes', '', 'Say that the numbers grew, then pause.', {}).got), ['ai.gotNotes', { count: 7, added: 7, seconds: 5 }]);
  assert.equal(r.aiRowSummary('notes', 'Start here.', 'Start here.\nThen point at the chart and say why it matters to us.', {}).got[0], 'ai.gotNotesMore');
  assert.equal(r.aiRowSummary('notes', 'Start here and pause.', 'Start here.', {}).ok, false, 'notes with fewer words than before add nothing');
  assert.deepEqual(plain(r.aiRowSummary('point', '', 'A third reason', {}).got), ['ai.gotNew', { count: 3 }]);
  assert.equal(r.aiRowSummary('longer', 'Grow', 'Grow', {}).ok, false);
  assert.equal(r.aiRowSummary('rewrite', 'Grow', '', {}).got[0], 'ai.gotNothing');
});

test('aiEchoes: a message that only says the request again is left out; a real message stays', () => {
  assert.equal(r.aiEchoes('Shorter title.', 'Make the title shorter'), true);
  assert.equal(r.aiEchoes('Rends le sous-titre plus court', 'Rends le sous-titre plus court'), true);
  assert.equal(r.aiEchoes('I cut the title to four words and kept the year.', 'Make the title shorter'), false);
  assert.equal(r.aiEchoes('', 'Make the title shorter'), false);
  assert.equal(r.aiEchoes('Done.', 'Make the title shorter'), false);
});

test('aiMissedTargets and aiNamedName: a text the request named that no row changes, said by its name', () => {
  const named = plain(r.aiNamedTargets('Make the title shorter'));
  assert.deepEqual(plain(r.aiMissedTargets(named, [{ facts: { kind: 'eyebrow', number: 0 } }])), [{ kind: 'title', number: 0 }]);
  assert.deepEqual(plain(r.aiMissedTargets(named, [{ facts: { kind: 'title', number: 0 } }, { facts: { kind: 'eyebrow' } }])), []);
  assert.deepEqual(plain(r.aiMissedTargets(named, [{ facts: null }])), [{ kind: 'title', number: 0 }], 'a new slide changes no named text');
  assert.deepEqual(plain(r.aiMissedTargets(plain(r.aiNamedTargets('Make it shorter')), [{ facts: { kind: 'title' } }])), [], 'nothing named: nothing missed');
  assert.deepEqual(plain(r.aiNamedTargets('Rewrite the first point and the second')), [{ kind: 'point', number: 1 }, { kind: 'point', number: 2 }], 'an ordinal alone takes the one kind named');
  assert.ok(r.aiNamedTargets('Midpoint: add a point after the first point and rewrite the second').some(item => item.kind === 'point' && item.number === 2));
  assert.deepEqual(plain(r.aiNamedTargets('Make the first point and the title shorter')), [{ kind: 'title', number: 0 }, { kind: 'point', number: 1 }], 'two kinds: a lone ordinal is not guessed');
  assert.equal(r.aiNamedName({ kind: 'title', number: 0 }), 'Title');
  assert.equal(r.aiNamedName({ kind: 'point', number: 2 }), 'Point 2');
  assert.equal(r.aiNamedName({ kind: 'point', number: 0 }), 'A point');
  assert.equal(r.aiNamedName({ kind: 'point', number: -1 }), 'A point');
  assert.equal(r.aiNamedName({ kind: 'subtitle', number: 0 }), 'Subtitle');
});

test('aiTextLanguage: a short text (4 words and more) tells its language when asked to; 6 stays the default', () => {
  assert.equal(r.aiTextLanguage('De cijfers van het jaar', 4), 'nl');
  assert.equal(r.aiTextLanguage('De cijfers van het jaar'), '');
  assert.equal(r.aiTextLanguage('The numbers of the year', 4), 'en');
  assert.equal(r.aiTextLanguage('Our numbers', 4), '');
});

/** A GGUF header with the key-value pairs `pairs` ([key, type, value]; 8: text, 4: uint32, 9: a list of texts). */
function gguf(pairs, version = 3) {
  const parts = [], u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }, u64 = n => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(n)); return b; };
  const text = s => { const b = Buffer.from(s, 'utf8'); return Buffer.concat([u64(b.length), b]); };
  parts.push(Buffer.from('GGUF'), u32(version), u64(0), u64(pairs.length));
  for (const [key, type, value] of pairs) {
    parts.push(text(key), u32(type));
    if (type === 8) parts.push(text(value)); else if (type === 4) parts.push(u32(value)); else if (type === 9) parts.push(u32(8), u64(value.length), ...value.map(text));
  }
  const all = Buffer.concat(parts);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.length);
}

test('aiGgufName: the name in the file, after other keys and lists; nothing for another file, an old version or bytes cut short', () => {
  assert.equal(r.aiGgufName(gguf([['general.architecture', 8, 'granite'], ['general.type', 8, 'model'], ['general.name', 8, ' Granite 4.0 1b ']])), 'Granite 4.0 1b');
  assert.equal(r.aiGgufName(gguf([['general.file_type', 4, 15], ['general.tags', 9, ['a', 'b']], ['general.name', 8, 'Gemma 4']])), 'Gemma 4');
  assert.equal(r.aiGgufName(gguf([['general.architecture', 8, 'llama']])), '');
  assert.equal(r.aiGgufName(gguf([['general.name', 8, 'Old']], 1)), '');
  assert.equal(r.aiGgufName(new TextEncoder().encode('self.LocalAiRuntime = {}').buffer), '');
  assert.equal(r.aiGgufName(gguf([['general.name', 8, 'Cut short']]).slice(0, 40)), '');
  const file = 'D:/Projects/Html-presentation-creator/.work/r232/models/gguf/granite-4.0-1b-Q4_K_M.gguf';   // (the real model, when this machine has it)
  if (existsSync(file)) { const fd = openSync(file, 'r'), head = Buffer.alloc(1 << 16); readSync(fd, head, 0, head.length, 0); closeSync(fd); assert.match(r.aiGgufName(head.buffer.slice(head.byteOffset, head.byteOffset + head.length)), /^Granite 4\.0 1b$/i); }
});

test('the text the form calls "Small label" is understood by that name, and is not taken for the title', () => {
  const ids = request => plain(r.aiNamedTargets(request)).map(target => target.kind);
  assert.deepEqual(ids('Make the small label above the title shorter'), ['eyebrow']);
  assert.deepEqual(ids('Make the small label and the title shorter'), ['eyebrow', 'title']);
});
