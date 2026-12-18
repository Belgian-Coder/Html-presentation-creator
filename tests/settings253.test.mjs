// Unit tests of round 253's settings, phone and a11y work: the Quick page of Settings (QUICK_TILES, quickTilesFor, quickGridMove), one short line per card with the rest
// in a closed How it works fold (P1), the viewer's own words (P2), the phone's "In this talk" (talkChapters, P3), the Easy reading search words (P5), the end of the talk said
// on every Next (P6) and the part sizes. The browser: tests/touch_flows.mjs settings253.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { load, readRepo, uiText } from './helpers.mjs';

/** Equal as JSON (the helpers run in another realm: their arrays are not this realm's). */
const same = (actual, expected, message) => assert.equal(JSON.stringify(actual), JSON.stringify(expected), message);
const pure = load(['QUICK_TILES', 'quickTilesFor', 'quickGridMove', 'talkChapters', 'foldSearchText', 'settingsSearchWords', 'settingsMatch']);
const ids = tiles => tiles.map(tile => tile[0]);

test('quickTilesFor: the presenter\'s file and a copy for viewing each get their own tiles, in the table\'s order', () => {
  same(ids(pure.quickTilesFor(pure.QUICK_TILES, true)), ['language', 'captions', 'theme', 'easy', 'calm', 'length', 'rehearse', 'tech', 'print'], 'the presenter (round 304: the Talk version tile is for a copy for viewing; the presenter has the version button)');
  same(ids(pure.quickTilesFor(pure.QUICK_TILES, false)), ['version', 'language', 'captions', 'theme', 'size', 'easy', 'calm', 'readAloud', 'reading', 'notes'], 'a viewer (round 254: with Live captions)');
  same(ids(pure.quickTilesFor(pure.QUICK_TILES, false, ['language', 'size', 'readAloud'])), ['version', 'captions', 'theme', 'easy', 'calm', 'reading', 'notes'], 'a file without languages, no words under the slide, no speech');
});

test('QUICK_TILES: every tile names an interface text, and a switch or button names its control', () => {
  const markup = readRepo('src/markup/settings.html');
  for (const [id, , key, who, kind, target] of pure.QUICK_TILES) {
    assert.ok(uiText(key), id + ': its name ' + key + ' is an interface text');
    assert.ok(['presenter', 'viewer', 'both'].includes(who), id + ': for whom');
    if (kind === 'switch' || kind === 'button') assert.ok(markup.includes('id="' + target + '"'), id + ': its control #' + target + ' is in the settings markup');
    if (kind === 'card') assert.ok(markup.includes('data-ui="' + target + '"'), id + ': its card ' + target + ' is in the settings markup');
  }
});

test('quickGridMove: Left and Right go along round the ends, Up and Down to the nearest tile of the next row, Home and End', () => {
  // two columns: a b / c (a tile of three choices, its buttons lower in the tile) / d e; a tall row: f beside g (a tile of choices whose buttons sit low)
  const box = (x, top, bottom) => ({ x, top, bottom });
  const boxes = [box(100, 0, 64), box(300, 0, 64), box(60, 110, 154), box(200, 110, 154), box(340, 110, 154), box(100, 170, 234), box(300, 170, 234)];
  assert.equal(pure.quickGridMove(boxes, 0, 'ArrowRight'), 1);
  assert.equal(pure.quickGridMove(boxes, 6, 'ArrowRight'), 0, 'round the end');
  assert.equal(pure.quickGridMove(boxes, 0, 'ArrowLeft'), 6, 'round the start');
  assert.equal(pure.quickGridMove(boxes, 1, 'ArrowDown'), 4, 'the nearest of the row below');
  assert.equal(pure.quickGridMove(boxes, 3, 'ArrowUp'), 0, 'the middle button goes up to the nearer one');
  const tall = [box(100, 0, 115), box(300, 60, 104), box(400, 60, 104), box(100, 125, 190)];
  assert.equal(pure.quickGridMove(tall, 0, 'ArrowDown'), 3, 'a tall tile goes down to the row under it, not to the low buttons beside it');
  assert.equal(pure.quickGridMove(tall, 1, 'ArrowDown'), 3, 'a low button goes down to the next row');
  assert.equal(pure.quickGridMove(boxes, 4, 'ArrowDown'), 6);
  assert.equal(pure.quickGridMove(boxes, 6, 'ArrowDown'), 6, 'no row below: it stays');
  assert.equal(pure.quickGridMove(boxes, 0, 'ArrowUp'), 0, 'no row above: it stays');
  assert.equal(pure.quickGridMove(boxes, 4, 'Home'), 0);
  assert.equal(pure.quickGridMove(boxes, 2, 'End'), 6);
  assert.equal(pure.quickGridMove([], 0, 'ArrowDown'), -1, 'no tiles');
});

test('talkChapters: one entry per run of slides with the same chapter title, with its first slide and count', () => {
  same(pure.talkChapters([{ title: 'Welcome', index: 0 }, { title: 'Welcome', index: 1 }, { title: 'Numbers', index: 2 }, { title: 'Welcome', index: 4 }]),
    [{ title: 'Welcome', index: 0, count: 2 }, { title: 'Numbers', index: 2, count: 1 }, { title: 'Welcome', index: 4, count: 1 }], 'a title that comes back later is a chapter of its own');
  same(pure.talkChapters([]), [], 'no slides');
});

test('P5: "bigger text", "font size", "text size" and "big text" find Easy reading', () => {
  const words = uiText('settings.kw.easy');
  for (const query of ['bigger text', 'font size', 'text size', 'big text']) assert.ok(pure.settingsMatch(query, words), query);
});

test('P1: every card says what it does in one line of at most 12 words (also a viewer\'s line); the rest is in a closed How it works fold after its controls', () => {
  const markup = readRepo('src/markup/settings.html').replace(/<!--[\s\S]*?-->/g, '');
  const cards = markup.split(/<section\b/).slice(1).map(card => card.split('</section>')[0]);
  let checked = 0;
  for (const card of cards) {
    const first = /^[^]*?<\/h3>\s*(?:<label class="check-field head-switch"[^]*?<\/label>\s*)?<p class="settings-note"[^>]*?data-ui="([^"]+)"(?: data-ui-viewer="([^"]+)")?/.exec(card);
    if (!first) continue;
    for (const key of [first[1], first[2]].filter(Boolean)) {
      const words = uiText(key).split(/\s+/).filter(Boolean).length;
      assert.ok(words <= 12, key + ' has ' + words + ' words');
    }
    checked++;
    const fold = card.indexOf('settings-how');
    if (fold >= 0) {
      assert.ok(!/<details class="settings-fold settings-how" open/.test(card), 'a How it works fold starts closed');
      assert.ok(!/<(input|select|button)\b/.test(card.slice(fold).replace(/<details[^]*?<\/details>/, '')), 'nothing to set after the How it works fold: the first control of a card is never its summary');
    }
  }
  assert.ok(checked >= 22, 'the cards were found: ' + checked);
  assert.equal((markup.match(/data-ui="settings\.howItWorks"/g) || []).length >= 20, true, 'the long descriptions have their fold');
});

test('P2: a copy for viewing has words of its own, and none of them speaks of the presenter view or the projector', () => {
  const markup = readRepo('src/markup/settings.html'), keys = [...markup.matchAll(/data-ui-viewer="([^"]+)"/g)].map(found => found[1]);
  assert.ok(keys.includes('lang.noteViewer') && keys.includes('route.noteViewer') && keys.includes('settings.captionsNoteViewer'), 'language, talk version and captions');
  for (const key of keys) {
    const text = uiText(key);
    assert.ok(text, key + ' is an interface text');
    assert.ok(!/presenter view|projector|your words|you speak/i.test(text), key + ': ' + text);
  }
  assert.match(readRepo('src/js/13-settings-panel-open.js'), /\[data-ui-viewer\]/, 'build() puts the viewer\'s words on');
});

test('P6: Next on the closing grid says "End of the talk" each time; P4: a side note in small print is a part of its own', () => {
  assert.equal(uiText('stage.talkEndAgain'), 'End of the talk. Every slide of the talk');
  const end = readRepo('src/js/08-talk-end.js');
  assert.match(end, /if \(this\.element\) \{ if \(!automatic\) announce\(ui\('stage\.talkEndAgain'\)/, 'a second Next is said too');
  assert.match(readRepo('src/js/08-navigation.js'), /inline\.matches\('small'\)/, 'textOf takes a <small> as its own part');
});

test('round 253 parts stay under 38 KB', () => {
  for (const part of ['src/js/13-settings-panel.js', 'src/js/13-settings-panel-open.js', 'src/js/13-settings-panel-nav.js', 'src/js/13-settings-quick.js', 'src/js/16c-phone-view.js', 'src/js/16c-phone-menu.js', 'src/js/08-navigation.js', 'src/js/08-talk-end.js', 'src/markup/settings.html', 'src/css/settings-quick.css', 'src/css/phone-view-2.css']) {
    assert.ok(statSync(new URL('../' + part, import.meta.url)).size < 38 * 1024, part + ' is under 38 KB');
  }
});

test('round 253 review: a switch tile that cannot turn here (Calm motion held on by the system) opens its own card, never Live captions', () => {
  const opened = [], section = { id: 'calmCard' }, input = { id: 'calmMotion', closest: selector => (selector === 'section' ? section : null) };
  const { settingsQuick } = load(['QUICK_TILES', 'settingsQuick'], {
    byId: id => (id === 'calmMotion' ? input : { id, click() {} }),
    settingsPanel: { reveal: target => opened.push(target), headOf: key => ({ head: key }) },
  });
  settingsQuick.press({ dataset: { quick: 'calm' }, getAttribute: () => null });   // (no role=switch: paint took it off, the input is disabled)
  same(opened, [{ id: 'calmCard' }], 'the Calm motion card');
  opened.length = 0;
  settingsQuick.press({ dataset: { quick: 'length' }, getAttribute: () => null });
  same(opened, [{ head: 'settings.timesHeading' }], 'a card tile still opens its card');
});
