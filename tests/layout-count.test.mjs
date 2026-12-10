// The number of layouts the demo, README and guide name must be what + New slide offers (editor.layoutCount: the layouts of src/templates and the blank slide), in figures and in the words of the demo notes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(ROOT, path), 'utf8');
const TEMPLATES = join(ROOT, 'src', 'templates');
const layouts = readdirSync(TEMPLATES).filter(name => name.endsWith('.html'))
  .reduce((sum, name) => sum + (readFileSync(join(TEMPLATES, name), 'utf8').match(/<section class="scene[ "][^>]*data-name="template-(?![^>]*data-pair-of)/g) || []).length, 0) + 1;   // (+1: the blank slide; the second slide of a pair, data-pair-of, has no tile)

test('layout count: the demo slide counts up to the number + Slide offers', () => {
  const figure = /<span class="count-up" data-to="(\d+)">(\d+)<\/span><\/div><div class="stat-label"[^>]*>layouts that move/.exec(read('src/slides/numbers.html'));
  assert.ok(figure, 'the "layouts that move" figure of src/slides/numbers.html');
  assert.equal(Number(figure[1]), layouts);
  assert.equal(Number(figure[2]), layouts);
});

test('layout count: the process slide, README and guide name the same number', () => {
  const sources = { 'src/slides/process.html': /(\d+) layouts|(\d+) mises en page/g, 'README.md': /\*\*(\d+) layouts/g, 'docs/GUIDE.md': /(\d+) layouts/g };
  for (const [path, pattern] of Object.entries(sources)) {
    const numbers = [...read(path).matchAll(pattern)].map(match => Number(match[1] || match[2]));
    assert.ok(numbers.length, 'a layout count in ' + path);
    numbers.forEach(number => assert.equal(number, layouts, path));
  }
});

/** A number from 1 to 199 in words: English, Dutch or French (the way the demo's notes write it). */
function numberWords(number, lang) {
  const words = {
    en: { ones: ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'],
      tens: ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'], hundred: 'one hundred' },
    nl: { ones: ['', 'een', 'twee', 'drie', 'vier', 'vijf', 'zes', 'zeven', 'acht', 'negen', 'tien', 'elf', 'twaalf', 'dertien', 'veertien', 'vijftien', 'zestien', 'zeventien', 'achttien', 'negentien'],
      tens: ['', '', 'twintig', 'dertig', 'veertig', 'vijftig', 'zestig', 'zeventig', 'tachtig', 'negentig'], hundred: 'honderd' },
    fr: { ones: ['', 'un', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix', 'onze', 'douze', 'treize', 'quatorze', 'quinze', 'seize', 'dix-sept', 'dix-huit', 'dix-neuf'],
      tens: ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'], hundred: 'cent' },
  }[lang];
  const below100 = n => {
    if (n < 20) return words.ones[n];
    const ten = Math.floor(n / 10), one = n % 10;
    if (lang === 'en') return words.tens[ten] + (one ? '-' + words.ones[one] : '');
    if (lang === 'nl') return one ? words.ones[one] + (/e$/.test(words.ones[one]) ? 'ën' : 'en') + words.tens[ten] : words.tens[ten];
    const rest = ten === 7 || ten === 9 ? 10 + one : one;   // (French: soixante-dix, quatre-vingt-dix)
    if (!rest) return ten === 8 ? 'quatre-vingts' : words.tens[ten];
    return words.tens[ten] + (rest === 1 || rest === 11 ? (ten === 8 || ten === 9 ? '-' : ' et ') : '-') + words.ones[rest];
  };
  if (number < 100) return below100(number);
  const rest = number - 100;
  return lang === 'nl' ? words.hundred + below100(rest) : words.hundred + (rest ? ' ' + below100(rest) : '');
}

test('layout count: the demo notes say the same number in words (English, Dutch, French)', () => {
  const slide = read('src/slides/numbers.html');
  const notes = { en: /"><p>([^<]*)<\/p>(?:<p>[^<]*<\/p>)*<\/aside>/.exec(slide)[1], nl: /data-tr-nl="<p>([^<]*)/.exec(slide.slice(slide.indexOf('<aside')))[1], fr: /data-tr-fr="<p>([^<]*)/.exec(slide.slice(slide.indexOf('<aside')))[1] };
  for (const [lang, text] of Object.entries(notes)) assert.ok(text.toLowerCase().startsWith(numberWords(layouts, lang) + ' '), lang + ': ' + text.slice(0, 40) + ' (expected ' + numberWords(layouts, lang) + ')');
  assert.equal(numberWords(94, 'fr'), 'quatre-vingt-quatorze');
  assert.equal(numberWords(73, 'nl'), 'drieënzeventig');
});

test('layout count: the guide and the skill name the templates (the layouts without the empty slide)', () => {
  for (const path of ['docs/GUIDE.md', '.claude/skills/animated-presentation/references/file-format.md']) {
    const numbers = [...read(path).matchAll(/(\d+) templates/g)].map(match => Number(match[1]));
    assert.ok(numbers.length, 'a template count in ' + path);
    numbers.forEach(number => assert.equal(number, layouts - 1, path));
  }
});
