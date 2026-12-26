import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = name => readFileSync(new URL('../src/js/' + name, import.meta.url), 'utf8');

test('only a real </xmp end tag is refused, not a word that starts like one', () => {
  const closes = new Function('return ({ ' + read('04b-languages.js').match(/closesXmp\(words\) \{[^\n]*\},/)[0] + ' }).closesXmp;')();
  for (const words of ['</xmp>', '</XMP >', '</xmp/', '</xmp\n', '</xmp']) assert.equal(closes(words), true, words);
  for (const words of ['</xmpp>', '</xmp-preview>']) assert.equal(closes(words), false, words);
});

test('machine translation reads a literal block as its own words, not as escaped ones', () => {
  assert.match(read('17-editor-translate-run.js'), /translateEncode\(row\.kind === 'xmp' \? editorLanguages\.toText\(row\.kind, html\) : html\)/);
});

test('a retake of an older version is recovered and an unproven one is never deleted', () => {
  const store = read('20e-editor-take-store.js');
  const member = name => store.match(new RegExp('    ' + name + '\\(note\\) \\{[\\s\\S]*?\\n    \\},'))[0];
  const make = getItem => Object.assign(new Function('localStorage', 'return ({ ' + member('retakeFailed') + member('retakeProvenFailed') + ' });')({ getItem }), { markKey: id => id });
  const gone = make(() => null), broken = make(() => { throw new Error('blocked'); });
  assert.equal(gone.retakeFailed({ id: 'a', retakes: {} }), false);
  assert.equal(gone.retakeProvenFailed({ id: 'a', retakes: {} }), false);
  assert.equal(gone.retakeProvenFailed({ id: 'a', retakes: { marked: false } }), false);
  assert.equal(gone.retakeProvenFailed({ id: 'a', retakes: { marked: true } }), true);
  assert.equal(broken.retakeProvenFailed({ id: 'a', retakes: { marked: true } }), false);
});
