// Round 252, AI / download / copies: the pure helpers behind the fixes (the browser flow is ui_flows part ai252, tests/ui_flows_ai252.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, englishUi, readRepo } from './helpers.mjs';

const proof = load(['voiceDistance', 'aiWordCount', 'aiProofNarrow', 'aiProofJoin', 'aiProofInParts', 'aiChangedWords', 'aiProofSafe', 'aiProofSpelling', 'aiSplitCorrections']);
const ask = load(['aiTotalSeconds', 'aiShorterAsk', 'aiCarryObject', 'aiSplitTranslation', 'aiNewSlidePlace']);
const dl = load(['AI_DL', 'aiDlEtag', 'aiDlVerdict', 'aiDlAskToKeep', 'aiDlSpaceNeed', 'aiDlTimeText', 'aiDlProgressText', 'aiDlReason', 'aiLocalSize'], { ui: englishUi, fileSizeText: bytes => bytes + ' B' });
const fit = load(['formatMinutesSeconds', 'fitTalkSeconds', 'fitTalkChoice', 'fitTalkValueText'], { ui: englishUi });
const { fromBase85 } = load(['fromBase85']);

/** The parts of a text as the page reads its text nodes, then the corrections a model gives on the joined text, kept only when safe (as proofDeck does). */
function kept(parts, corrections) {
  const unit = proof.aiProofJoin(parts);
  return { text: unit.text, items: plain(proof.aiProofInParts(unit.parts, corrections).filter(item => proof.aiProofSafe(item, unit.text))) };
}
/** A correction of `text`: the first `from` in it made `to`. */
const fix = (text, from, to) => { const start = text.indexOf(from); assert.ok(start >= 0, from); return { start, end: start + from.length, from, to }; };

test('A1: glued labels are read apart (a line break between parts that touch letter to letter, or at a <br>), never as one word', () => {
  const unit = proof.aiProofJoin([{ text: 'Seconds per slide' }, { text: '35 s' }]);
  assert.equal(unit.text, 'Seconds per slide\n35 s', 'the false find "slide35" can never be made');
  assert.deepEqual(plain(unit.parts), [{ start: 0, length: 17, locked: false }, { start: 18, length: 4, locked: false }]);
  assert.equal(proof.aiProofJoin([{ text: 'The ' }, { text: 'big' }, { text: ' idea.' }]).text, 'The big idea.', 'formatting with spaces around it reads as written');
  assert.equal(proof.aiProofJoin([{ text: 'Note' }, { text: ': read this' }]).text, 'Note: read this', 'punctuation glued to a bold word stays as written');
  assert.equal(proof.aiProofJoin([{ text: 'line one' }, { text: 'line two', br: true }]).text, 'line one\nline two', 'a <br> is a line break');
});

test('A1: a correction across two parts (a bold word and its value, two keys) or inside a locked part (a key, code, a number an effect writes) is never kept', () => {
  const wi = kept([{ text: 'Seconds per slide' }, { text: '35 s' }], []);
  assert.equal(wi.items.length, 0);
  const across = kept([{ text: 'Seconds per slide' }, { text: '35 s' }], [{ start: 12, end: 21, from: 'slide\n35 s', to: 'slide: 35 s' }]);
  assert.deepEqual(across.items, [], 'across the boundary: refused');
  const keys = [{ text: 'Press ' }, { text: 'Ctrl', locked: true }, { text: '+' }, { text: 'S', locked: true }, { text: ' to save' }];
  const joined = proof.aiProofJoin(keys).text;
  assert.equal(joined, 'Press Ctrl+S to save');
  assert.deepEqual(kept(keys, [fix(joined, 'Ctrl', 'Control')]).items, [], 'inside a key: refused');
  assert.deepEqual(kept(keys, [fix(joined, 'Ctrl+S', 'Ctrl + S')]).items, [], 'across keys: refused');
  const ok = kept(keys, [fix(joined, 'save', 'sav')]);
  assert.equal(ok.items.length, 1);
  assert.deepEqual([ok.items[0].part, ok.items[0].start, ok.items[0].end], [4, 4, 8], 'its place is inside its own text node');
});

test('A1: deleting, duplicating or inventing content is never kept; a spelling fix is, with its place in its part', () => {
  const text = 'Our team grew by fourty people last year';
  const parts = [{ text }];
  assert.deepEqual(kept(parts, [fix(text, 'Our team grew by fourty people last year', '')]).items, [], 'a whole line deleted');
  assert.deepEqual(kept(parts, [fix(text, 'last year', 'last year\nOur team grew by fourty people last year')]).items, [], 'a line duplicated');
  assert.deepEqual(kept(parts, [fix(text, 'people', 'happy new engineers and designers')]).items, [], 'words made up');
  assert.deepEqual(kept(parts, [{ start: text.length, end: text.length, from: '', to: ' across three new offices' }]).items, [], 'an ending invented from nothing');
  assert.deepEqual(kept(parts, [fix(text, 'grew by fourty people', 'shrank')]).items, [], 'more than 3 words changed');
  const spelling = kept(parts, [fix(text, 'fourty', 'forty')]).items;
  assert.equal(spelling.length, 1);
  assert.equal(proof.aiProofSpelling(spelling[0]), true);
  assert.equal(proof.aiProofSafe({ from: 'Teh', to: 'The' }, 'Teh plan'), true, 'one word in a two-word text may change');
  assert.equal(proof.aiProofSafe({ from: 'the the', to: 'the' }, 'Read the the notes'), true, 'a doubled word');
  assert.equal(proof.aiProofSafe({ from: 'Quick', to: 'Fast pace' }, 'Quick'), false, 'two words for one in a one-word label (over 30%)');
  assert.equal(proof.aiProofSafe({ from: 'Thanks', to: '' }, 'Thanks'), false, 'a one-word text deleted whole');
  assert.equal(proof.aiProofSafe({ from: 'Quick', to: 'Quick Quick' }, 'Quick'), false, 'a one-word text doubled');
  assert.equal(proof.aiProofSafe({ from: 'is plan', to: 'is the plan' }, 'This is plan B'), true, 'a missing little word');
  assert.deepEqual(kept([{ text: 'A ' }, { text: 'big' }, { text: ' idea for all' }], [{ start: 2, end: 5, from: 'big', to: '' }]).items, [], 'a bold word deleted whole (an empty element left)');
});

test('A1 (a real Granite run): a whole line sent back with one word fixed is cut down to that word; markdown a model adds is never kept', () => {
  const text = 'We grew by fourty people';
  const narrow = plain(proof.aiProofNarrow(fix(text, text, 'We grew by forty people')));
  assert.deepEqual(narrow, { start: 11, end: 17, from: 'fourty', to: 'forty' });
  assert.equal(proof.aiProofSpelling(narrow), true, 'then it is spelling-sized');
  assert.deepEqual(plain(proof.aiProofNarrow({ start: 0, end: 8, from: 'Teh plan', to: 'The plan' })), { start: 0, end: 3, from: 'Teh', to: 'The' }, 'the trailing word goes');
  assert.deepEqual(plain(proof.aiProofNarrow({ start: 4, end: 4, from: '', to: ',' })), { start: 4, end: 4, from: '', to: ',' }, 'an insertion stays as it is');
  assert.equal(proof.aiProofSafe({ from: 'Tap ⋯ and choose Edit', to: 'Tap **Edit**' }, 'Tap ⋯ and choose Edit'), false);
});

test('A1: only spelling-sized fixes go into Fix all', () => {
  const spelling = (from, to) => proof.aiProofSpelling({ from, to });
  assert.equal(spelling('recieve', 'receive'), true);
  assert.equal(spelling('its', "it's"), true);
  assert.equal(spelling('a apple', 'an apple'), true);
  assert.equal(spelling('', ','), true, 'a missing comma');
  assert.equal(spelling('Seconds', 'Minutes'), false, 'another word is no spelling fix');
  assert.equal(spelling('slide', 'presentation'), false);
  assert.equal(spelling('translate', 'Translate'), false, 'capitals only (a real Granite answer): read first');
  assert.equal(spelling('big idea here', 'big idea'), false, 'three words');
  assert.equal(proof.aiChangedWords('Seconds per slide', ''), 3);
  assert.equal(proof.aiChangedWords('fourty', 'forty'), 1);
  assert.equal(proof.aiChangedWords('the the', 'the'), 1);
});

test('A1: corrections of the joined texts of a slide go back to each text and each part', () => {
  const units = [proof.aiProofJoin([{ text: 'Teh plan' }]), proof.aiProofJoin([{ text: 'Seconds per slide' }, { text: '35 s' }])];
  const all = units.map(unit => unit.text).join('\n');
  const split = proof.aiSplitCorrections(units.map(unit => unit.text.length), [fix(all, 'Teh', 'The'), fix(all, 'slide\n35', 'slide 35')]);
  assert.equal(split[0].length, 1);
  assert.deepEqual(plain(proof.aiProofInParts(units[1].parts, split[1])), [], 'the glued label is not "fixed"');
});

test('A2: "cut 5 minutes", "I only have 10 minutes" and the Dutch and French ways are the talk; the notes or the title are not', () => {
  const cases = { 'Cut 5 minutes': { by: 300 }, 'Haal er 5 minuten af': { by: 300 }, 'Enlève 5 minutes': { by: 300 }, 'Save 2 minutes': { by: 120 }, 'Trim the talk by 3 minutes': { by: 180 },
    'I only have 10 minutes': { fit: 600 }, 'Ik heb maar 10 minuten': { fit: 600 }, "Je n'ai que 10 minutes": { fit: 600 }, 'We have 12 minutes': { fit: 720 },
    'Cut it to 10 minutes': { fit: 600 }, 'Make it 10 minutes shorter': { by: 600 }, 'fit in 10 minutes': { fit: 600 } };
  for (const [request, want] of Object.entries(cases)) assert.deepEqual(plain(ask.aiShorterAsk(request)), want, request);
  assert.equal(ask.aiShorterAsk('Make the notes 30 seconds shorter'), null);
  assert.equal(ask.aiShorterAsk('Maak de titel 5 seconden korter'), null);
  assert.equal(ask.aiShorterAsk('Make this slide 10 seconds shorter'), null);
});

test('A13: "voor dia 4" without the accent, "before slide 1" is the start, and the number named is given so a missing slide can be said', () => {
  assert.deepEqual(plain(ask.aiNewSlidePlace('voeg een dia toe voor dia 4')), { after: 3, slide: 4 });
  assert.deepEqual(plain(ask.aiNewSlidePlace('add a slide before slide 1')), { after: 0, slide: 1 });
  assert.deepEqual(plain(ask.aiNewSlidePlace('add a slide after slide 99')), { after: 99, slide: 99 });
  assert.equal(ask.aiNewSlidePlace('voeg een dia toe voor de klanten'), null, '"voor" without a slide number is no place');
});

test('A14: a translation part with "it" or no object takes the text the other part names, and the request\'s order is kept', () => {
  const split = text => plain(ask.aiSplitTranslation(text));
  assert.deepEqual(split('Make the title shorter and translate it to French'), { translation: 'translate the title to French', rest: 'Make the title shorter', restFirst: true });
  assert.deepEqual(split('Translate and shorten the title'), { translation: 'Translate the title', rest: 'shorten the title', restFirst: false });
  assert.deepEqual(split('Maak de titel korter en vertaal het naar het Frans'), { translation: 'vertaal de titel naar het Frans', rest: 'Maak de titel korter', restFirst: true });
  assert.deepEqual(split('Raccourcis le titre et traduis-le en anglais'), { translation: 'traduis le titre en anglais', rest: 'Raccourcis le titre', restFirst: true });
  assert.deepEqual(split('Translate the notes to Dutch and make the title shorter'), { translation: 'Translate the notes to Dutch', rest: 'make the title shorter', restFirst: false }, 'a part that names its own text keeps it');
});

test('A5, A7, A8, A11: the runtime pack named in the progress, the verb of the button shown, the pinned ETag, persistent storage only when space is short', () => {
  assert.match(dl.aiDlProgressText(400e6, 1034484264, null, 11034824), /^400 MB of 1\.03 GB · 38% \(the model and the 11 MB runtime pack\)$/);
  assert.match(dl.aiDlProgressText(400e6, 1023645440, null, 0), /^400 MB of 1\.02 GB · 39%$/);
  assert.equal(englishUi('ai.dlFailed', { verb: 'Download' }), 'The download stopped. Press Download to try again.');
  assert.equal(englishUi('ai.dlOffline', { verb: 'Resume' }), 'The download stopped: there is no connection. Press Resume when you are online again.');
  assert.ok(!/It loads now/.test(englishUi('ai.dlDone', { name: 'X' })), 'A6: no "It loads now." left after Ready');
  const granite = dl.AI_DL.models[0], range = 'bytes 0-1023645439/1023645440';
  assert.equal(granite.etag, 'b2f736998ee5f69adb8a77155f4732e2fd87bdc3f8b341db6ba0a0d76d489f69');
  assert.match(dl.AI_DL.models[1].etag, /^[0-9a-f]{64}$/);
  assert.equal(dl.aiDlEtag('W/"abc"'), 'abc');
  assert.equal(dl.aiDlVerdict({ status: 206, range, etag: '"' + granite.etag + '"' }, 0, granite.size, '', granite.etag), 'ok');
  assert.equal(dl.aiDlVerdict({ status: 206, range, etag: '"0000"' }, 0, granite.size, '', granite.etag), 'changed', 'another file of the same size');
  assert.equal(dl.aiDlVerdict({ status: 200, length: String(granite.size), etag: '"0000"' }, 0, granite.size, '', granite.etag), 'changed');
  assert.equal(dl.aiDlVerdict({ status: 206, range, etag: '' }, 0, granite.size, '', granite.etag), 'changed', 'round 255: no ETag sent is not the pinned one (the CDN always sends and exposes it)');
  assert.equal(dl.aiDlAskToKeep(5e9, 2e9), false);
  assert.equal(dl.aiDlAskToKeep(3e9, 2e9), true);
  assert.match(englishUi('ai.dlIntro'), /Firefox may ask/);
});

test('A10: the checking hooks are installed only when a test set the flag first', () => {
  for (const [file, name] of [['src/js/17-editor-ai-download.js', '__deckAiDownload'], ['src/js/20e-editor-copy-receipt.js', '__deckCopyReceipt']]) {
    const line = readRepo(file).split('\n').find(text => text.includes('window.' + name + ' ='));
    assert.match(line, /^ {2}if \(window\.__deckTestHooks\) window\./, file);
  }
});

test('A4: the On-device AI window has one status line (the download and the file notes speak through it)', () => {
  const html = readRepo('src/js/17-editor-ai-local-panel.js') + readRepo('src/js/17-editor-ai-download.js');
  assert.equal((html.match(/role="status"/g) || []).length, 1);
  assert.match(readRepo('src/js/17-editor-ai-download.js'), /say\(text\) \{ const live = document\.querySelector\('\.ai-provider \.ai-model-live'\)/);
});

test('A12: fromBase85 is the fast typed-array reader, still strict about letters', () => {
  const letters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;.=>?@^_`{|}~';
  const encode = bytes => { let out = ''; for (let at = 0; at < bytes.length; at += 4) { const chunk = bytes.slice(at, at + 4), pad = 4 - chunk.length, full = [...chunk, 0, 0, 0].slice(0, 4); let value = ((full[0] << 24) >>> 0) + (full[1] << 16) + (full[2] << 8) + full[3]; const group = []; for (let k = 0; k < 5; k++) { group.unshift(letters[value % 85]); value = Math.floor(value / 85); } out += group.join('').slice(0, 5 - pad); } return out; };
  const bytes = Uint8Array.from({ length: 2 * 1024 * 1024 + 3 }, (_, at) => (at * 131 + 17) & 255), text = encode(bytes);
  const cpuOf = work => { const from = process.cpuUsage(); work(); const used = process.cpuUsage(from); return (used.user + used.system) / 1000; };
  let back = null;
  const ms = Math.min(...[1, 2, 3].map(() => cpuOf(() => { back = fromBase85(text); })));   // (processor time, the best of three: a busy machine does not count)
  assert.equal(Buffer.compare(Buffer.from(back), Buffer.from(bytes)), 0);
  assert.ok(ms < 1000, 'well under the old reader (2 MB: ' + Math.round(ms) + ' ms)');
  assert.throws(() => fromBase85('abc<e'), /Not base85: </);
  assert.throws(() => fromBase85('abcdef'), /a group of one letter/);
  const hello = encode(Buffer.from('hello'));
  assert.equal(Buffer.from(fromBase85(hello.slice(0, 3) + '\n ' + hello.slice(3))).toString(), 'hello', 'spaces and line breaks are skipped');
});

test('Fit my talk: the slider in steps of 5 seconds, the choices, and the words of the value', () => {
  assert.equal(fit.fitTalkSeconds(900, 100), 900);
  assert.equal(fit.fitTalkSeconds(900, 67), 605);
  assert.equal(fit.fitTalkSeconds(900, 50), 450);
  assert.equal(fit.fitTalkChoice('minus5', 900, 10), 600);
  assert.equal(fit.fitTalkChoice('minus10', 900, 10), 0, 'under half the talk');
  assert.equal(fit.fitTalkChoice('minus10', 1500, 10), 900);
  assert.equal(fit.fitTalkChoice('limit', 900, 10), 600);
  assert.equal(fit.fitTalkChoice('limit', 500, 10), 0, 'it fits already');
  assert.equal(fit.fitTalkValueText(600, 2), '10:00, 2 chapters left out');
  assert.equal(fit.fitTalkValueText(600, 1), '10:00, 1 chapter left out');
  assert.equal(fit.fitTalkValueText(895, 0), '14:55, no chapter left out');
});
