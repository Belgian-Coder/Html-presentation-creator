// Unit tests of core helpers (round 158): minutes and seconds, the slides' languages, ui() and its shortcut hints, count-up text, the kept talk place.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub, DATA_BLOCK_PIECES } from './helpers.mjs';

test('formatMinutesSeconds: rounds to whole seconds', () => {
  const { formatMinutesSeconds } = load(['formatMinutesSeconds']);
  assert.equal(formatMinutesSeconds(65), '1:05');
  assert.equal(formatMinutesSeconds(59.6), '1:00');
});

test('parseMinutesSeconds: seconds, or minutes:seconds; anything else is null', () => {
  const { parseMinutesSeconds } = load(['parseMinutesSeconds']);
  assert.equal(parseMinutesSeconds('90'), 90);
  assert.equal(parseMinutesSeconds(' 2:05 '), 125);
  assert.equal(parseMinutesSeconds('1:60'), null);
  assert.equal(parseMinutesSeconds('a'), null);
});

/** deckLanguages with the slides written in `original`. */
const languages = (original = 'en') => load(['parseJsonOr', 'LANGUAGE_NAMES', 'deckLanguages'], { root: { getAttribute: () => original } }).deckLanguages;
const deckWith = list => ({ getAttribute: () => typeof list === 'string' ? list : JSON.stringify(list) });

test('deckLanguages.parse: checked list, never throws', () => {
  const langs = languages();
  assert.deepEqual(plain(langs.parse(deckWith('{broken'))), []);
  assert.deepEqual(plain(langs.parse(deckWith([{ code: 'nl', name: 'Dutch' }, { code: 'NL', name: 'again' }, { code: 'not a code' }, { code: 5 }]))), [{ code: 'nl', name: 'Dutch' }]);
  assert.equal(langs.parse(deckWith([{ code: 'fr', name: 'x'.repeat(60) }]))[0].name.length, 40);
  assert.deepEqual(plain(langs.parse(deckWith([{ code: 'de' }]))), [{ code: 'de', name: 'Deutsch' }]);
});

test('deckLanguages.find: exact, any case, a region of a listed language; never a guess', () => {
  const langs = languages();
  const among = [{ code: 'nl', name: 'Nederlands' }, { code: 'pt-br', name: 'Português (Brasil)' }, { code: 'pt-pt', name: 'Português' }];
  assert.equal(langs.find('NL', among), 'nl');
  assert.equal(langs.find('nl_BE', among), 'nl');
  assert.equal(langs.find('pt', among), '');   // (two near matches)
  assert.equal(langs.find('en', among), '');   // (the original language)
});

/** ui() with a file table, a translation, this browser's changes, and a touch screen or not. */
function texts({ touch = false, file = {}, translated = null, changed = {}, editorOpen = false } = {}) {
  const blocks = { deckUiTexts: JSON.stringify(file), deckUiTextsLang: JSON.stringify(translated ? { nl: translated } : {}) };
  return load(['hasOwn', 'parseJsonOr', ...DATA_BLOCK_PIECES, 'EDITOR_TEXT_KEY', 'interfaceTexts', 'SHORTCUT_HINT', 'KEYLESS_SCREEN', 'ui', 'inEnglish', 'editorUi'], {
    byId: id => ({ textContent: blocks[id] }),
    document: { getElementById: id => ({ textContent: blocks[id] }) },
    root: { getAttribute: () => (translated ? 'nl' : 'en') },
    storage: { read: () => changed },
    CONFIG: { storageKeys: { interfaceTexts: 'texts' } },
    matchMedia: () => ({ matches: touch }),
    console: { warn() {} },
    editorIsOpen: () => editorOpen,
  });
}

test('ui: placeholders are filled; an unknown one stays', () => {
  const { ui } = texts({ file: { hello: 'Hello {name}, {other}' } });
  assert.equal(ui('hello', { name: 'Ann' }), 'Hello Ann, {other}');
});

test('ui: shortcut hints are dropped on a touch screen only; other brackets stay', () => {
  const file = { close: 'Close (Esc)', undo: 'Undo (Ctrl+Z)', more: 'More (see notes)' };
  const touch = texts({ touch: true, file }).ui, desk = texts({ file }).ui;
  assert.equal(touch('close'), 'Close');
  assert.equal(touch('undo'), 'Undo');
  assert.equal(touch('more'), 'More (see notes)');
  assert.equal(desk('close'), 'Close (Esc)');
});

test('ui: French and Enter shortcut hints are dropped on a touch screen too', () => {
  const file = { close: 'Fermer (Échap)', hold: 'Attente (Maj+H)', remove: 'Effacer (Suppr)', go: 'Go (Enter)', word: 'Mot (Majuscule au début)' };
  const touch = texts({ touch: true, file }).ui;
  assert.equal(touch('close'), 'Fermer');
  assert.equal(touch('hold'), 'Attente');
  assert.equal(touch('remove'), 'Effacer');
  assert.equal(touch('go'), 'Go');
  assert.equal(touch('word'), 'Mot (Majuscule au début)');
});

test('interfaceTexts.template: this browser, then the translation, then the file, then the key', () => {
  const file = { a: 'file a', b: 'file b', c: 'file c' };
  const { interfaceTexts } = texts({ file, translated: { a: 'nl a', b: 'nl b' }, changed: { a: 'mine a' } });
  assert.equal(interfaceTexts.template('a'), 'mine a');
  assert.equal(interfaceTexts.template('b'), 'nl b');
  assert.equal(interfaceTexts.template('c'), 'file c');
  assert.equal(interfaceTexts.template('missing'), 'missing');
});

test('editorUi: the English text in a Dutch deck, also for a text the audience sees; ui afterwards Dutch again', () => {
  const { ui, editorUi } = texts({ file: { kind: 'Bars', hi: 'Hi {name}' }, translated: { kind: 'Staven', hi: 'Dag {name}' } });
  assert.equal(ui('kind'), 'Staven');
  assert.equal(editorUi('kind'), 'Bars');
  assert.equal(editorUi('hi', { name: 'Ann' }), 'Hi Ann');
  assert.equal(ui('kind'), 'Staven');
});

/** countUpText for an element with these data- values. */
const NUMBER_NAMES = ['documentDecimalMark', 'writtenLanguage', 'numberLanguage', 'numberGroupMark', 'numberGroupFrom', 'sampleNumberIn', 'percentText', 'moneyText', 'numberText', 'countUpMarks', 'countUpText'];
const countText = (dataset, value, lang = 'en') => load(NUMBER_NAMES, pageStub(lang)).countUpText({ dataset }, value);
/** The page in `lang` showing slides written in `written` (deckLanguages.init gives the stage the written language). */
const shownIn = (lang, written) => load(NUMBER_NAMES, { document: { getElementById: id => (id === 'stage' && written ? { getAttribute: () => written } : null), documentElement: { lang } } });

test('countUpText: separators, decimal sign, never "-0"', () => {
  assert.equal(countText({ separator: ',' }, 12500), '12,500');
  assert.equal(countText({ separator: ' ' }, 12500), '12\u202f500');
  assert.equal(countText({ separator: '.', decimals: '1' }, 12500.5), '12.500,5');
  assert.equal(countText({ decimals: '1' }, -0.04), '0.0');
  assert.equal(countText({ separator: ' ', decimals: '1' }, 12500.5, 'fr'), '12\u202f500,5');   // (no data-decimal: the deck's decimal sign)
  assert.equal(countText({ separator: ' ', decimals: '1', decimal: ',' }, 12500.5), '12\u202f500,5');
  assert.equal(countText({ separator: ',', decimals: '1' }, 12500.5, 'nl'), '12,500.5');
});

test('numberText: one number in Dutch, French and English (marks, percent and euro placement)', () => {
  const nl = load(NUMBER_NAMES, pageStub('nl')), fr = load(NUMBER_NAMES, pageStub('fr')), en = load(NUMBER_NAMES, pageStub('en'));
  assert.equal(nl.numberText(1234.5, { decimals: 1, groupFrom: 4 }), '1.234,5');
  assert.equal(fr.numberText(1234.5, { decimals: 1, groupFrom: 4 }), '1\u202f234,5');
  assert.equal(en.numberText(1234.5, { decimals: 1, groupFrom: 4 }), '1,234.5');
  assert.equal(nl.numberText(1234.5, { decimals: 2, groupFrom: 4, unit: '\u20ac' }), '\u20ac\u00a01.234,50');
  assert.equal(fr.numberText(1245300, { unit: '\u20ac' }), '1\u202f245\u202f300\u202f\u20ac');
  assert.equal(en.numberText(1234.5, { decimals: 2, groupFrom: 4, unit: '\u20ac' }), '\u20ac1,234.50');
  assert.equal(nl.numberText(38.4, { decimals: 1, unit: '%' }), '38,4%');
  assert.equal(fr.numberText(38.4, { decimals: 1, unit: '%' }), '38,4\u202f%');
  assert.equal(en.numberText(38.4, { decimals: 1, unit: '%' }), '38.4%');
  assert.equal(en.numberText(-0.04, { decimals: 1 }), '0.0');
  assert.equal(en.numberText(-5), '\u22125');
  assert.equal(en.numberText(2026), '2026');   // (four digits: no mark unless asked)
});

test('countUpText: written in the shown language, with its unit; a chosen separator stays', () => {
  assert.equal(countText({ to: '1245300' }, 1245300, 'fr'), '1\u202f245\u202f300');
  assert.equal(countText({ to: '1245300', unit: '\u20ac' }, 1245300, 'en'), '\u20ac1,245,300');
  assert.equal(countText({ to: '1245300', unit: '\u20ac' }, 9500, 'nl'), '\u20ac\u00a09.500');   // (counting to a big number: marks from the start)
  assert.equal(countText({ to: '38.4', decimals: '1', unit: '%' }, 38.4, 'fr'), '38,4\u202f%');
  assert.equal(countText({ to: '2026' }, 2026, 'nl'), '2026');
  // typed in a French deck (before round 175 typing stored the language's marks), shown in English: the English marks
  const english = shownIn('en', 'fr');
  assert.equal(english.countUpText({ dataset: { to: '1245300', separator: ' ' } }, 1245300), '1,245,300');
  assert.equal(english.countUpText({ dataset: { to: '38.4', decimals: '1', decimal: ',' } }, 38.4), '38.4');
  assert.equal(english.countUpText({ dataset: { to: '12500', separator: '' } }, 12500), '12500');   // (None: a choice)
  assert.equal(english.countUpText({ dataset: { to: '12500', separator: '.' } }, 12500), '12.500');   // (a mark French does not use: a choice)
  // typed in an English deck ("12,500", "2.5"), shown in French and Dutch: their marks
  const old = [{ to: '12500', separator: ',' }, { to: '2.5', decimals: '1', decimal: '.' }, { to: '12500.5', decimals: '1', separator: ',', decimal: '.' }];
  assert.deepEqual(old.map(dataset => shownIn('fr', 'en').countUpText({ dataset }, Number(dataset.to))), ['12\u202f500', '2,5', '12\u202f500,5']);
  assert.deepEqual(old.map(dataset => shownIn('nl', 'en').countUpText({ dataset }, Number(dataset.to))), ['12.500', '2,5', '12.500,5']);
  assert.equal(shownIn('fr', 'en').countUpText({ dataset: { to: '12500', separator: '' } }, 12500), '12500');   // (None stays None)
  assert.equal(shownIn('fr', 'en').countUpText({ dataset: { to: '12500', separator: ' ' } }, 12500), '12\u202f500');   // (a chosen space: kept)
  assert.equal(shownIn('nl', 'en').countUpText({ dataset: { to: '12500', separator: ' ' } }, 12500), '12\u202f500');
});

test('numberGroupFrom and sampleNumberIn: French groups from four digits; a layout’s example numbers in the slide language (round 186)', () => {
  const fr = load(NUMBER_NAMES, pageStub('fr')), en = load(NUMBER_NAMES, pageStub('en')), nl = load(NUMBER_NAMES, pageStub('nl'));
  assert.equal(fr.numberGroupFrom(), 4);
  assert.equal(en.numberGroupFrom(), 5);
  assert.equal(fr.numberText(1200), '1\u202f200');
  assert.equal(nl.numberText(1200), '1200');
  assert.equal(en.numberText(1200), '1200');
  assert.equal(countText({ to: '1200', unit: '\u20ac' }, 1200, 'fr'), '1\u202f200\u202f\u20ac');
  assert.equal(countText({ to: '1200' }, 1200, 'en'), '1200');
  assert.equal(fr.sampleNumberIn('12.4', 'fr'), '12,4');
  assert.equal(fr.sampleNumberIn('+14%', 'fr'), '+14\u202f%');
  assert.equal(fr.sampleNumberIn('\u22124%', 'fr'), '\u22124\u202f%');
  assert.equal(fr.sampleNumberIn('15.0', 'nl'), '15,0');
  assert.equal(fr.sampleNumberIn('+14%', 'nl'), '+14%');
  assert.equal(fr.sampleNumberIn('12.4', 'en'), '12.4');
  assert.equal(fr.sampleNumberIn('North', 'fr'), 'North');
  assert.equal(fr.sampleNumberIn('2026', 'fr'), '2026');
});

test('numberGroupMark: a deck set to "1 234,5" (data-thousands=" ") groups with a narrow space in every language', () => {
  const deck = { getAttribute: name => ({ 'data-decimal': ',', 'data-thousands': ' ' })[name] || null };
  const page = { document: { getElementById: id => (id === 'deck' ? deck : null), documentElement: { lang: 'en' } } };
  const en = load(NUMBER_NAMES, page);
  assert.equal(en.numberGroupMark(), '\u202f');
  assert.equal(en.numberText(1234.5, { decimals: 1, groupFrom: 4 }), '1\u202f234,5');
});

test('countUpMarks: the marks are judged against the language asked for (the old one when the slides change language)', () => {
  const { countUpMarks } = shownIn('fr', 'fr');
  assert.deepEqual({ ...countUpMarks({ dataset: { separator: ',' } }) }, { group: ',', decimal: '.' });   // (in French a comma separator is a choice)
  assert.deepEqual({ ...countUpMarks({ dataset: { separator: ',' } }, 'en') }, {});   // (in English it is the language's own)
  assert.deepEqual({ ...countUpMarks({ dataset: { decimal: '.' } }, 'en') }, {});
  assert.deepEqual({ ...countUpMarks({ dataset: { separator: '' } }, 'en') }, { group: '', decimal: undefined });
});

/** talkResume with a kept place `place` (saved `ago` ms before now) on a deck of slides a and b. */
function resume(place, ago = 1000) {
  const store = new Map();
  const context = load(['parseJsonOr', 'talkResume'], {
    SESSION_KEYS: { talkPlace: 'place' },
    sessionStorage: { getItem: key => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) },
    scenes: [{ dataset: { name: 'a' }, querySelector: () => null }, { dataset: { name: 'b' }, querySelector: () => null }],
    sync: { isAudience: false },
    breakTimers: { apply() {} },
    hasPresenterView: () => true,
    CONFIG: { presenter: { placeMaxAgeMs: 1800000 } },
  });
  if (place) store.set('place', JSON.stringify(Object.assign({ savedAt: Date.now() - ago }, place)));
  return context.talkResume;
}

test('talkResume.take: only a recent place of the same slide that has something to restore', () => {
  assert.equal(resume({ slide: 'a', step: 2 }, 31 * 60000).take(0), null);   // (older than half an hour)
  assert.equal(resume({ slide: 'b', step: 2 }).take(0), null);   // (another slide)
  assert.equal(resume({ slide: 'a', step: 0 }).take(0), null);   // (nothing to restore)
  assert.equal(resume(null).take(0), null);
  assert.equal(resume({ slide: 'a', step: 2 }).take(0).step, 2);
});

test('talkResume.take: a playing video went on meanwhile', () => {
  const media = plain(resume({ slide: 'a', media: [{ time: 10, playing: true }, { time: 5, playing: false }] }, 4000).take(0).media);
  assert.ok(media[0].time >= 14 && media[0].time < 14.5, String(media[0].time));
  assert.deepEqual(media[1], { time: 5, playing: false });
});

test('toastPlace: raised in an open window it shows over it; a window opened later holds it back', () => {
  const { toastPlace } = load(['toastPlace']);
  assert.equal(toastPlace(true, true), 'over');
  assert.equal(toastPlace(true, false), 'over');
  assert.equal(toastPlace(false, true), 'wait');
  assert.equal(toastPlace(false, false), 'show');
});

test('narration fallback: the language shown when the slide has one, else the original (marked in a copy in one language)', async () => {
  const { parseDocument } = await import('./minidom.mjs');
  const langs = languages('en');
  const doc = parseDocument('<div><section class="scene" data-narration="a.webm" data-narration-nl="b.webm" data-narration-length-nl="4"></section>' +
    '<section class="scene" data-narration-tts="words"></section><section class="scene" data-narration-tts-nl="woorden"></section><section class="scene"></section></div>');
  const [both, original, dutch, none] = doc.querySelectorAll('section.scene');
  assert.deepEqual([both, original, dutch, none].map(scene => langs.narrationSource(scene, 'nl')), ['nl', '', 'nl', null]);
  assert.deepEqual([both, original, dutch, none].map(scene => langs.narrationSource(scene, '')), ['', '', null, null]);
  const shown = langs.showNarration(doc, 'nl', 'en');   // (Save one language, a preview or a video in Dutch)
  assert.equal(shown.length, 2);
  assert.equal(both.getAttribute('data-narration'), 'b.webm');
  assert.equal(both.getAttribute('data-narration-length'), '4');
  assert.equal(original.getAttribute('data-narration-tts'), 'words');   // (kept: the original's plays)
  assert.equal(original.getAttribute('data-narration-lang'), 'en');
  assert.equal(both.getAttribute('data-narration-lang'), null);
  const copy = languages('nl');   // (the copy's slides are Dutch now)
  assert.equal(copy.narrationFallback(original), true);
  assert.equal(copy.narrationCode(original), 'en');
  assert.equal(copy.narrationFallback(both), false);
});

test('fileSizeText: one size text (1024 bytes to the KB, one decimal under 10 KB, MB from 1 MB)', () => {
  const { fileSizeText } = load(['fileSizeText']);
  assert.equal(fileSizeText(10), (0.1).toLocaleString() + ' KB');
  assert.equal(fileSizeText(2662), (2.6).toLocaleString() + ' KB');
  assert.equal(fileSizeText(35000), '34 KB');
  assert.equal(fileSizeText(1468006), (1.4).toLocaleString() + ' MB');
});

test('the open editor reads its own keys (cmd., editor., menu.) in English, the others in the slides\' language', () => {
  const file = { 'cmd.focus': 'Focus mode', 'fx.more': 'More' }, translated = { 'cmd.focus': 'Focusmodus', 'fx.more': 'Meer' };
  assert.equal(texts({ file, translated }).ui('cmd.focus'), 'Focusmodus');
  const open = texts({ file, translated, editorOpen: true }).ui;
  assert.equal(open('cmd.focus'), 'Focus mode');
  assert.equal(open('fx.more'), 'Meer');
});
