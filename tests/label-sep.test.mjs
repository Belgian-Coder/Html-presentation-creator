// The "label: value" mark (round 194): labelValue puts the interface language's separator between a label and its value (French: a narrow no-break space before the colon).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load } from './helpers.mjs';

const block = file => JSON.parse(/<script[^>]*>([\s\S]*?)<\/script>/.exec(readFileSync(new URL('../src/data/' + file, import.meta.url), 'utf8'))[1]);
const texts = { en: block('ui-texts.html'), ...block('ui-texts-lang.html') };

test('labelValue: the separator of each language', () => {
  for (const [lang, sep] of [['en', ': '], ['nl', ': '], ['fr', '\u202f: ']]) {
    assert.equal(texts[lang]['ui.labelSep'], sep, lang);
    const { labelValue } = load(['labelValue'], { ui: key => texts[lang][key] });
    assert.equal(labelValue('2022', 'Web 210k'), '2022' + sep + 'Web 210k');
  }
});
