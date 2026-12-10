// The Dutch and French audience texts (src/data/ui-texts-lang.html): every key is in the English table, with the same {placeholders}.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const block = (file, id) => JSON.parse(new RegExp('id="' + id + '">\\s*(\\{[\\s\\S]*\\})\\s*</script>').exec(readFileSync(join(DATA, file), 'utf8'))[1]);
const english = block('ui-texts.html', 'deckUiTexts');
const languages = block('ui-texts-lang.html', 'deckUiTextsLang');
const placeholders = text => (text.match(/\{\w+\}/g) || []).sort().join(' ');

test('nl and fr are there, each with its own ui.language', () => {
  for (const code of ['nl', 'fr']) {
    assert.ok(languages[code] && typeof languages[code] === 'object', code);
    assert.equal(languages[code]['ui.language'], code);
  }
});

test('every translated key is in the English table, with the same placeholders', () => {
  for (const [code, table] of Object.entries(languages)) {
    for (const [key, text] of Object.entries(table)) {
      assert.ok(Object.hasOwn(english, key), code + ': ' + key + ' is not in the English texts');
      assert.equal(typeof text, 'string', code + ': ' + key);
      assert.ok(text.trim(), code + ': ' + key + ' is empty');
      if (key !== 'ui.language') assert.equal(placeholders(text), placeholders(english[key]), code + ': ' + key + ' placeholders');
    }
  }
});

test('the languages translate the same keys', () => {
  assert.deepEqual(Object.keys(languages.fr).sort(), Object.keys(languages.nl).sort());
});

test('no key is written twice in one language (JSON would keep only the last)', () => {
  const text = readFileSync(join(DATA, 'ui-texts-lang.html'), 'utf8');
  for (const part of text.split(/^\s*"(?:nl|fr)": \{\s*$/m).slice(1)) {
    const keys = [...part.matchAll(/^\s*"([^"]+)":/gm)].map(match => match[1]);
    const twice = keys.filter((key, index) => keys.indexOf(key) !== index);
    assert.deepEqual(twice, []);
  }
});

test('French puts a narrow no-break space (U+202F) before : ; ? ! and a no-break space inside « »', () => {
  const plain = Object.entries(languages.fr).filter(([, text]) => / [:;?!»]|« /.test(text)).map(([key]) => key);
  assert.deepEqual(plain, []);
});

// The keys the page uses outside the editor (the editor is English by design): found as ui('key'), authorUi('key') or data-ui*="key" in every part of src/manifest.txt, with the EDITOR-ONLY blocks cut out.
function audienceKeys() {
  const root = join(DATA, '..');
  const parts = readFileSync(join(root, 'manifest.txt'), 'utf8').split(/\r?\n/).map(line => line.trim()).filter(line => line && !line.startsWith('#') && /\.(js|html)$/.test(line) && !line.startsWith('slides/'));
  const keys = new Set();
  let all = '';
  for (const part of parts) { try { all += readFileSync(join(root, part), 'utf8') + '\n'; } catch { /* a part that is not there */ } }
  const text = all.replace(/EDITOR-ONLY-START[\s\S]*?EDITOR-ONLY-END/g, '');   // (the blocks run over several parts, so the parts are joined first, as the build does)
  for (const match of text.matchAll(/\b(?:ui|authorUi)\(\s*'([a-zA-Z][\w]*\.[\w.]+)'/g)) keys.add(match[1]);
  for (const match of text.matchAll(/\bdata-ui(?:-[a-z-]+)?="([a-zA-Z][\w]*\.[\w.]+)"/g)) keys.add(match[1]);
  return [...keys].filter(key => Object.hasOwn(english, key)).sort();
}

test('every interface key used outside the editor has a Dutch and a French text', () => {
  const keys = audienceKeys();
  assert.ok(keys.length > 500, 'found ' + keys.length + ' keys');
  for (const code of ['nl', 'fr']) assert.deepEqual(keys.filter(key => !Object.hasOwn(languages[code], key)), [], code);
});
