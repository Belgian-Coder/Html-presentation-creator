// The interface is English only (round 231): there is no translated interface table, and every key of the English table is a plain English text.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const english = JSON.parse(/id="deckUiTexts">\s*(\{[\s\S]*\})\s*<\/script>/.exec(readFileSync(join(SRC, 'data', 'ui-texts.html'), 'utf8'))[1]);

test('no Dutch or French interface table is left', () => {
  assert.ok(!existsSync(join(SRC, 'data', 'ui-texts-lang.html')));
  assert.ok(!/ui-texts-lang/.test(readFileSync(join(SRC, 'manifest.txt'), 'utf8')));
  assert.ok(!('ui.language' in english) && !('ui.labelSep' in english));
});

test('the settings language choice is for the slides and says the interface stays English', () => {
  assert.equal(english['lang.heading'], 'Language of the slides');
  assert.match(english['lang.note'], /interface stays in English/);
});

test('the scripts never read a translated interface table', () => {
  const names = ['interfaceTexts.translated', 'deckUiTextsLang', 'interfaceLanguage', 'inEnglish', 'editorUi', 'authorUi', 'EDITOR_TEXT_KEY'];
  for (const part of readFileSync(join(SRC, 'manifest.txt'), 'utf8').split(/\r?\n/).filter(line => /^js\//.test(line))) {
    const text = readFileSync(join(SRC, part), 'utf8');
    for (const name of names) assert.ok(!text.includes(name), part + ' names ' + name);
  }
});
