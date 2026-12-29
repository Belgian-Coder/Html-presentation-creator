import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const read = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');

test('only a real </xmp end tag is refused, not a word that starts like one', () => {
  const closes = new Function('return ({ ' + read('04b-languages.js').match(/closesXmp\(words\) \{[^\n]*\},/)[0] + ' }).closesXmp;')();
  for (const words of ['</xmp>', '</XMP >', '</xmp/', '</xmp\n']) assert.equal(closes(words), true, words);
  for (const words of ['</xmpp>', '</xmp-preview>', '</xmp']) assert.equal(closes(words), false, words);
});

test('machine translation reads a literal block as its own words', async () => {
  const { part, translateDecode, translateEncode } = load([['part', '17-editor-translate-run.js'], 'translateDecode', 'translateEncode'], {
    deckLanguages: { readUnit: () => 'a &lt; b' },
    glossaryRules: () => ({}),
    editorLanguages: { toText: (kind, html) => translateDecode(html), fromText: (kind, words) => translateEncode(words) },
  });
  const result = await part.call({
    glossary: () => ({}),
    async piece(html) { assert.equal(html, 'a &lt; b'); return { html: 'a &gt; b' }; },
  }, { kind: 'xmp', element: {} }, null, 'fr');
  assert.equal(result, 'a &gt; b');
});

test('a retake of an older version is recovered and a lost mark never deletes video', () => {
  const store = read('20e-editor-take-store.js');
  const member = name => store.match(new RegExp('    ' + name + '\\(note\\) \\{[\\s\\S]*?\\n    \\},'))[0];
  const make = getItem => Object.assign(new Function('localStorage', 'return ({ ' + member('retakeFailed') + ' });')({ getItem }), { markKey: id => id });
  const gone = make(() => null), broken = make(() => { throw new Error('blocked'); });
  assert.equal(gone.retakeFailed({ id: 'a', retakes: {} }), false);
  assert.equal(broken.retakeFailed({ id: 'a', retakes: { marked: true } }), true);   // (storage blocked: kept as failed)
  assert.doesNotMatch(store, /forget\(.*retakeFailed/);
});
