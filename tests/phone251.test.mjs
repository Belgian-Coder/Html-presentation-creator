// Unit tests of round 251's phone, zoom reading and a11y work: the zoom signal (pageZoom: the smaller ratio, P3), the words beside the slide at 200% of a 1366 laptop (P1) and in
// Firefox by a small window (P4), the slide's share of a low window (P2), Read aloud of the words (spokenWordAt, nextReadingSpeed), the screen reader's languages (spokenLang, P6),
// the settings search for plurals (settingsSearchWords, P8), Settings' Tab order (tabCycle, P9), the chapter tip at a window's edge (chapterTipShift, P11), and the part sizes.
// The browser: tests/ui_flows.mjs zoom250 (extended in round 251), tests/touch_flows.mjs phone251.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { load, readRepo, uiText } from './helpers.mjs';

const pure = load([['zoomReadingApplies', '16c-zoom-reading.js'], ['pageZoom', '16c-zoom-reading.js'], ['zoomSlideShare', '16c-zoom-reading.js'], ['spokenWordAt', '16c-read-aloud.js'], ['nextReadingSpeed', '16c-read-aloud.js'], ['spokenTextOf', '16c-read-aloud.js'],
  ['spokenLang', '03c-interface.js'], ['tabCycle', '03c-interface.js'], ['chapterTipShift', '09-controls-bar.js'], 'foldSearchText', 'settingsSearchWords', 'settingsMatch', 'settingsScore']);
const CONFIG_ZOOM = { maxWidth: 1320, smallWidth: 800, minZoom: 1.75, smallHeight: 400, slideShare: .4, lowHeight: 260, lowShare: .3 };

test('pageZoom: the smaller of the two ratios, so a window narrowed only at its side (docked developer tools) is no zoom', () => {
  assert.equal(pure.pageZoom(1366, 683, 768, 329), 2, '200%: both ratios about 2, the width one is smaller');
  assert.ok(pure.pageZoom(1366, 600, 768, 680) < 1.2, 'developer tools docked at the side at 100%: only the width narrowed');
  assert.ok(pure.pageZoom(800, 400, 1400, 700) === 2, 'a window higher than wide at 200%');
  assert.equal(pure.pageZoom(0, 683, 768, 329), 0, 'a size missing: no signal');
  assert.equal(pure.pageZoom(1366, 0, 768, 329), 0);
});

test('zoomReadingApplies: 200% on 1366, 1440 and 1536 laptops (683, 720, 768 px) and on 1920 and 2560 screens is on; Firefox only by a small window', () => {
  const view = extra => Object.assign({ on: true, fine: true, coarse: false, width: 683, height: 329, zoom: 2, gecko: false, framed: false, follows: false, presenter: false, narrated: false, review: false, editing: false }, extra);
  const applies = extra => pure.zoomReadingApplies(view(extra), CONFIG_ZOOM.maxWidth, CONFIG_ZOOM.minZoom, CONFIG_ZOOM.smallHeight, CONFIG_ZOOM.smallWidth);
  for (const width of [683, 720, 768]) assert.equal(applies({ width }), true, width + ' px at 200%');
  for (const width of [960, 1280]) assert.equal(applies({ width, height: width * .45 }), true, width + ' px: 200% of a 1920 or 2560 screen gets the words too (round 255)');
  assert.equal(applies({ width: 1366, height: 700 }), false, 'wider than maxWidth: never');
  assert.equal(applies({ width: 960, zoom: 1 }), false, 'a 960 px window at 100%: no zoom');
  assert.equal(applies({ zoom: 1.1 }), false, 'docked developer tools: no zoom');
  assert.equal(applies({ zoom: 1.02, gecko: true }), true, 'Firefox at 200%: 683x329, no zoom signal, a small window');
  assert.equal(applies({ zoom: 1.02, gecko: true, height: 520 }), false, 'Firefox: a window 520 px high is not small');
  assert.equal(applies({ zoom: 1.02, gecko: true, width: 900 }), false, 'Firefox: too wide');
  assert.equal(applies({ zoom: 1.02, gecko: false, height: 300 }), false, 'Chrome tells its zoom: a small window at 100% stays the normal page');
  for (const off of [{ on: false }, { fine: false }, { coarse: true }, { framed: true }, { presenter: true }, { editing: true }]) assert.equal(applies(Object.assign({ gecko: true, zoom: 1 }, off)), false, JSON.stringify(off));
  assert.equal(pure.zoomSlideShare(192, CONFIG_ZOOM), .3, 'a window under 260 px: the slide takes 30%');
  assert.equal(pure.zoomSlideShare(330, CONFIG_ZOOM), .4);
});

test('spokenTextOf (round 251 review): a part hidden from screen readers (a myth or fact tag) is not said; the offsets still match the block\'s text', () => {
  const parts = [{ text: 'Myth', hidden: true }, { text: 'Myth: ', hidden: false }, { text: 'slides need the internet.', hidden: false }];
  const said = pure.spokenTextOf(parts);
  assert.equal(said.length, parts.map(part => part.text).join('').length, 'same length: the word mark finds its text node');
  assert.equal(said.trim(), 'Myth: slides need the internet.', 'the tag is not read twice');
  assert.equal(said.indexOf('slides'), 'MythMyth: '.length);
  assert.equal(pure.spokenTextOf([]), '');
});

test('spokenWordAt: the word a voice is at, by its length when the voice says it, else to the end of the word', () => {
  assert.equal(JSON.stringify(pure.spokenWordAt('Slides that move, offline.', 7, 4)), JSON.stringify([7, 11]));
  assert.equal(JSON.stringify(pure.spokenWordAt('Slides that move, offline.', 18)), JSON.stringify([18, 25]), 'no length (Safari): letters only, the full stop left out');
  assert.equal(JSON.stringify(pure.spokenWordAt("l'été arrive", 0)), JSON.stringify([0, 5]), 'an apostrophe inside a word');
  assert.equal(JSON.stringify(pure.spokenWordAt('well-known 42%', 11)), JSON.stringify([11, 13]));
  assert.equal(pure.spokenWordAt('word', 9), null, 'outside the text');
  assert.equal(pure.spokenWordAt('a — b', 2), null, 'no word starts at a dash');
  assert.equal(JSON.stringify(pure.spokenWordAt('short', 2, 40)), JSON.stringify([2, 5]), 'a length past the end stops at the end');
});

test('nextReadingSpeed: 0.8, 1, 1.25 and round again', () => {
  const speeds = [.8, 1, 1.25];
  assert.equal(pure.nextReadingSpeed(speeds, 1), 1.25);
  assert.equal(pure.nextReadingSpeed(speeds, 1.25), .8);
  assert.equal(pure.nextReadingSpeed(speeds, .8), 1);
  assert.equal(pure.nextReadingSpeed(speeds, 2), .8, 'an unknown speed starts at the first');
});

test('spokenLang: English interface words say lang="en" only on slides in another language; slide words in a language of their own say theirs', () => {
  assert.equal(pure.spokenLang(true, '', 'nl', true), 'en');
  assert.equal(pure.spokenLang(true, '', 'en', false), '');
  assert.equal(pure.spokenLang(false, 'fr', 'nl', true), 'fr', 'a French caption on Dutch slides');
  assert.equal(pure.spokenLang(false, 'nl-BE', 'nl', true), '', 'the same language, another region');
  assert.equal(pure.spokenLang(false, '', 'nl', true), '', 'no language of its own: the page\'s');
  assert.equal(pure.spokenLang(false, 'en', 'fr', true), 'en', 'an English quote on French slides');
});

test('tabCycle: the header first (search, chips, Close), then the rest in page order; parts not on show are left out', () => {
  const [close, chip1, chip2, search, tab, field, hidden] = ['close', 'chip1', 'chip2', 'search', 'tab', 'field', 'hidden'];
  assert.deepEqual(pure.tabCycle([close, chip1, chip2, search, tab, field], [search, chip1, chip2, hidden, close]), [search, chip1, chip2, close, tab, field]);
  assert.deepEqual(pure.tabCycle([tab, field], []), [tab, field], 'no head: page order');
});

test('chapterTipShift: a tip off the left edge moves right, off the right edge moves left, one that fits stays', () => {
  assert.equal(pure.chapterTipShift(-10, 214, 568), 18);
  assert.equal(pure.chapterTipShift(400, 600, 568), -40);
  assert.equal(pure.chapterTipShift(20, 240, 568), 0);
  assert.equal(pure.chapterTipShift(-5, 300, 280), 13, 'too wide for the window: the left edge wins');
});

test('settingsSearchWords: a plural finds the setting ("animations", "screen readers"); "ss" and short words stay; a whole word still ranks as whole', () => {
  assert.equal(JSON.stringify(pure.settingsSearchWords('Animations')), JSON.stringify(['animation']));
  assert.equal(JSON.stringify(pure.settingsSearchWords('screen readers')), JSON.stringify(['screen', 'reader']));
  assert.equal(JSON.stringify(pure.settingsSearchWords('access bus')), JSON.stringify(['access', 'bus']));
  assert.ok(pure.settingsMatch('animations', uiText('settings.kw.calm')));
  assert.ok(pure.settingsMatch('screen reader', uiText('settings.kw.reading')));
  assert.ok(pure.settingsMatch('screen readers', uiText('settings.kw.reading')));
  assert.equal(pure.settingsScore('captions', { label: 'Size', title: 'Live captions' }), 4, 'typed whole: a whole word of the card name');
  assert.equal(pure.settingsScore('animations', { label: 'Size', title: 'Animation' }), 4, 'its singular is a whole word too');
});

test('round 251 wiring: CONFIG, interface texts in English, the keys, the ⋯ item, the start line for keys, reduced transparency, and the part sizes', () => {
  const config = readRepo('src/js/01-config.js');
  assert.match(config, /zoomReading: \{ maxWidth: 1320, narrowWidth: 480, smallWidth: 800, minZoom: 1\.75, slideShare: \.4, smallHeight: 400, lowHeight: 260, lowShare: \.3 \}/);
  assert.match(config, /readAloud: 'readAloud',/);
  for (const key of ['phone.keyStart', 'speech.wordsKey', 'speech.speedButton', 'speech.speedLabel', 'speech.speedNow', 'keys.readAloud', 'zoomReading.tip']) assert.ok(uiText(key) && !/[À-ÖØ-öø-ÿ]/.test(uiText(key)), key + ' has an English text');
  assert.equal(uiText('phone.keyStart'), 'Press → to start');
  assert.match(readRepo('src/js/09-controls-input.js'), /readAloud: \['Alt\+R'\],/);
  assert.match(readRepo('src/js/16c-phone-menu.js'), /items\.push\(\['do:readAloud'/);
  assert.match(readRepo('src/js/16c-phone-view.js'), /isTouchScreen\(\) \? '<p class="phone-start">' \+ englishHtml\(ui\('phone\.tapStart'\)\)/);
  const print = readRepo('src/css/print.css');
  assert.match(print, /@media \(prefers-reduced-transparency: reduce\) \{\n  :is\(\.controls, \.controls \.chapter-bar, \.chapter-bar \.chapter-tip,[^\n]*backdrop-filter: none !important; \}/);
  for (const part of ['src/js/16c-read-aloud.js', 'src/js/16c-phone-view.js', 'src/js/16c-phone-menu.js', 'src/js/16c-zoom-reading.js', 'src/js/03c-interface.js', 'src/js/09-controls-bar.js', 'src/js/13-settings-panel.js', 'src/js/13-settings-panel-open.js', 'src/js/13-settings-panel-nav.js', 'src/css/zoom-reading.css', 'src/css/print.css'])
    assert.ok(statSync(new URL('../' + part, import.meta.url)).size < 38 * 1024, part + ' is under 38 KB');
});
