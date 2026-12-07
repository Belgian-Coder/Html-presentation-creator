// The slides follow the deck language: layout names in Dutch and French, money as the language writes it, language names typed in Dutch or French.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain, pageStub, CHART_NUMBER_NAMES } from './helpers.mjs';

const starters = readFileSync(new URL('../src/data/starters.html', import.meta.url), 'utf8');
const SAMPLE = JSON.parse(/id="deckSampleWords">([\s\S]*?)<\/script>/.exec(starters)[1]);

test('layout names: the English name and the one in the slide language (a + Slide slide in Dutch or French follows its heading)', () => {
  const ctx = load([['sampleWord', '17-editor-new-2.js'], ['layoutNames', '17-editor-new-2.js']]);
  const template = title => ({ getAttribute: () => title });
  const editor = { sampleWords: () => SAMPLE, templateScenes: () => [template('Template: Title and bullet points'), template('Template: line that draws itself')], sampleWord: ctx.sampleWord };
  const names = code => plain(ctx.layoutNames.call(editor, code));
  assert.ok(names('nl').includes('titel en opsomming'));
  assert.ok(names('fr').includes('titre et points'));
  assert.ok(names('nl').includes('title and bullet points'));
  assert.ok(names('fr-BE').includes('titre et points'));
  assert.equal(names('en').length, 2);
});

/** The chart number helpers in a page in `lang`, with that language's decimal mark. */
const make = (lang, mark) => load(CHART_NUMBER_NAMES.concat(['chartNiceText', 'parseWrittenNumber', 'numberText', 'moneyText', 'percentText', 'chartShown', 'chartTextDecimals', 'chartCompactDiv', 'CHART_SCALE']), Object.assign(pageStub(lang), { Math, chartGroupFrom: 5, documentDecimalMark: () => mark }));
const en = make('en', '.'), nl = make('nl', ','), fr = make('fr', ',');
const row = (text, value) => ({ valueText: text, value, decimals: 0 });

test('money as the language writes it: the sign before or after, and its space', () => {
  assert.equal(en.chartShown(row('€12480.50', 12480.5), ''), '€12,480.50');
  assert.equal(nl.chartShown(row('€12480,50', 12480.5), ''), '€ 12.480,50');
  assert.equal(fr.chartShown(row('€12480,50', 12480.5), ''), '12 480,50 €');
  assert.equal(en.chartShown(row('12480.50 €', 12480.5), ''), '€12,480.50');
  assert.equal(nl.chartShown(row('12', 12), '€'), '€ 12');
});

test('money on an axis: shortened amounts keep the sign the language’s way ("€5k", "€ 5k", "5 k€")', () => {
  assert.equal(en.chartAmount(5000, '€1,200', '', { compact: true, post: 2, step: 1000 }), '€5k');
  assert.equal(nl.chartAmount(5, '5', 'k€', { compact: true, post: 2 }), '€ 5k');
  assert.equal(fr.chartAmount(5, '5', 'k€', { compact: true, post: 2 }), '5 k€');
  assert.equal(en.chartAmount(-2500, '-2500', 'k€', { compact: true, post: 2 }), '−€2.5M');
});

test('moneyText leaves texts without one currency sign alone', () => {
  assert.equal(nl.moneyText('25%'), '25%');
  assert.equal(nl.moneyText('1,5 mln.'), '1,5 mln.');
  assert.equal(nl.moneyText('€'), '€');
  assert.equal(fr.moneyText('$5 – €4'), '$5 – €4');
});

test('a language name typed in English, Dutch or French gives its code', () => {
  const ctx = load([['codeOf', '17-editor-languages-2.js']], { Intl, navigator: { languages: ['en-GB'] }, deckLanguages: { PATTERN: /^[a-z]{2,3}(-[a-z0-9]{2,8})?$/ }, LANGUAGE_NAMES: { en: 'English', nl: 'Nederlands', fr: 'Français', de: 'Deutsch' } });
  const inDutch = { originalCode: () => 'nl' }, inFrench = { originalCode: () => 'fr' };
  assert.equal(ctx.codeOf.call(inDutch, 'Frans'), 'fr');
  assert.equal(ctx.codeOf.call(inDutch, 'Engels'), 'en');
  assert.equal(ctx.codeOf.call(inDutch, 'Duits'), 'de');
  assert.equal(ctx.codeOf.call(inFrench, 'Néerlandais'), 'nl');
  assert.equal(ctx.codeOf.call(inFrench, 'Anglais'), 'en');
  assert.equal(ctx.codeOf.call(inFrench, 'allemand'), 'de');
  assert.equal(ctx.codeOf.call(inFrench, 'German'), 'de');
  assert.equal(ctx.codeOf.call(inFrench, 'pt_BR'), 'pt-br');
});
