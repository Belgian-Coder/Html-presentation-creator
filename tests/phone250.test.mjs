// Unit tests of round 250's phone, settings and reading work: Light or Dark comes back to the theme used before (comfortTheme, P2), the settings search
// folds colour / color and grey / gray (foldSearchText, P4), the words beside the slide at high zoom (zoomReadingApplies, zoomReadingPlace), the agenda said once (P5),
// the lying phone's Colours button (P6), the forced colours ring of a Settings field (P1), and the part sizes. The browser: tests/ui_flows.mjs zoom250, tests/touch_flows.mjs phone250.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { load, readRepo, uiText } from './helpers.mjs';

const pure = load(['comfortTheme', 'foldSearchText', 'settingsSearchWords', 'settingsMatch', ['zoomReadingApplies', '16c-zoom-reading.js'], ['zoomReadingPlace', '16c-zoom-reading.js']]);

test('comfortTheme: Light after Dark comes back to the light theme used before, else the file\'s theme of that kind, else the built-in one', () => {
  const darkNames = new Set(['Dark', 'Night', 'Nocturne']);
  const now = extra => Object.assign({ auto: null, active: 'Dark', usable: ['Light', 'Dark', 'Editorial', 'Swiss', 'Night', 'Nocturne'], dark: name => darkNames.has(name) }, extra);
  assert.equal(pure.comfortTheme('light', now({ kept: { light: 'Editorial', dark: 'Dark' } })), 'Editorial', 'Editorial, Dark, Light: Editorial again');
  assert.equal(pure.comfortTheme('dark', now({ active: 'Editorial', kept: { light: 'Swiss', dark: 'Nocturne' } })), 'Nocturne', 'the dark theme used last');
  assert.equal(pure.comfortTheme('light', now({ kept: { light: 'Gone' } })), 'Light', 'a kept theme no longer there is skipped');
  assert.equal(pure.comfortTheme('light', now({ kept: { light: 'Night' } })), 'Light', 'a kept theme of the other kind is skipped');
  assert.equal(pure.comfortTheme('light', now({ file: 'Swiss' })), 'Swiss', 'nothing kept: the file\'s own theme when it is that kind');
  assert.equal(pure.comfortTheme('light', now({ file: 'Night' })), 'Light', 'the file\'s theme of the other kind: the built-in one');
  assert.equal(pure.comfortTheme('light', now({ active: 'Swiss', kept: { light: 'Editorial' } })), 'Swiss', 'a light theme on screen stays');
  assert.equal(pure.comfortTheme('dark', now({ auto: { light: 'Swiss', dark: 'Night' }, kept: { dark: 'Nocturne' } })), 'Night', 'Match the system\'s side first');
});

test('foldSearchText: colour is color and grey is gray, so both spellings find the same settings; other words stay', () => {
  assert.equal(pure.foldSearchText('Colours and Grey'), 'colors and gray');
  assert.equal(pure.foldSearchText('colour'), pure.foldSearchText('color'));
  assert.equal(pure.foldSearchText('Greyscale'), 'grayscale');
  assert.equal(pure.foldSearchText('Watercolour'), 'watercolour', 'only a word that starts so');
  assert.ok(pure.settingsMatch('colour', 'Theme colors'));
  assert.ok(pure.settingsMatch('color', 'Theme colours'));
  assert.ok(pure.settingsMatch('grey', 'gray background'));
});

test('the settings search finds Reading by text size, font size, larger and zoom', () => {
  const words = uiText('settings.kw.reading');
  for (const query of ['text size', 'font size', 'larger', 'zoom', 'low vision']) assert.ok(pure.settingsMatch(query, words), query);
});

test('zoomReadingApplies: a zoomed-in mouse window at most 640 px wide with the switch on, never a narrow window at 100 %, a frame, a finger, the presenter view, the editor, a narrated, review or extra window', () => {
  const view = extra => Object.assign({ on: true, fine: true, coarse: false, width: 640, zoom: 2.13, framed: false, follows: false, presenter: false, narrated: false, review: false, editing: false }, extra);
  assert.equal(pure.zoomReadingApplies(view(), 640, 1.75), true);
  assert.equal(pure.zoomReadingApplies(view({ width: 341, zoom: 4 }), 640, 1.75), true, '400% on a 1366 laptop');
  assert.equal(pure.zoomReadingApplies(view({ width: 683, zoom: 2 }), 640, 1.75), false, '200% on a 1366 laptop is wide enough');
  assert.equal(pure.zoomReadingApplies(view({ width: 500, zoom: 1.02 }), 640, 1.75), false, 'a narrow window at 100 % is no zoom');
  assert.equal(pure.zoomReadingApplies(view({ width: 500, zoom: 1.5 }), 640, 1.75), false, '150 % is not enough');
  assert.equal(pure.zoomReadingApplies(view({ zoom: undefined }), 640, 1.75), false, 'no zoom signal: off');
  for (const off of [{ on: false }, { fine: false }, { coarse: true }, { framed: true }, { follows: true }, { presenter: true }, { narrated: true }, { review: true }, { editing: true }]) assert.equal(pure.zoomReadingApplies(view(off), 640, 1.75), false, JSON.stringify(off));
  assert.equal(pure.zoomReadingPlace(342, 192), 'beside');
  assert.equal(pure.zoomReadingPlace(400, 700), 'under');
  assert.equal(pure.zoomReadingPlace(500, 500), 'under');
});

test('the switch, its texts and its wiring: Settings › Talk › Reading view and notes, on by default, English texts', () => {
  assert.match(readRepo('src/markup/settings.html'), /<section id="readingSection"[^]*?<input type="checkbox" id="zoomReading"><span><b data-ui="settings\.zoomReading"><\/b><small data-ui="settings\.zoomReadingHint"><\/small><\/span><\/label>\n {8}<details class="settings-fold settings-how"><summary data-ui="settings\.howItWorks"><\/summary><p class="settings-note" data-ui="readview\.settingsNoteMore"><\/p><\/details>\n {6}<\/section>/);   // (round 253: the card's How it works fold follows the switch)
  assert.match(readRepo('src/js/13-settings-panel-open.js'), /byId\('zoomReading'\)\.addEventListener\('change', event => zoomReading\.set\(event\.target\.checked\)\)/);
  assert.match(readRepo('src/js/13-settings-panel-2.js'), /byId\('zoomReading'\)\.checked = zoomReading\.isOn\(\);/);
  assert.match(readRepo('src/js/16c-zoom-reading.js'), /isOn\(\) \{ return storage\.read\(CONFIG\.storageKeys\.zoomReading\) !== false; \}/, 'on until turned off');
  for (const key of ['settings.zoomReading', 'settings.zoomReadingHint', 'zoomReading.tip']) assert.ok(uiText(key) && !/[À-ÿ]/.test(uiText(key)), key + ' has an English text');
  assert.match(readRepo('src/js/21-audience-window.js'), /size\.width\) \* zoomReading\.share\(\) : container\.clientWidth;/, 'beside the words the slide takes its share of the width');
});

test('P5: the agenda becomes buttons in the words and the slide\'s own is hidden; P6: the lying Colours button opens the colour choices only; P1: the field ring is a real outline (round 295)', () => {
  const view = readRepo('src/js/16c-phone-view-words.js');   // (round 253: the words half of phoneView)
  assert.match(view, /keep: node => node\.matches\(KEEP\) && !said\.has\(node\),/);
  assert.match(view, /this\.markNumbered\(\);\n {6}this\.agendaButtons\(scene\);/);
  assert.match(readRepo('src/js/16c-phone-marks.js'), /button\.addEventListener\('click', \(\) => item\.click\(\)\);/);
  assert.match(readRepo('src/markup/controls.html'), /<button id="btnComfort" data-ui-aria-label="phone\.comfortLook" data-ui-title="phone\.comfortLook" aria-haspopup="menu" aria-expanded="false"><\/button>/);
  assert.match(readRepo('src/js/16c-phone-menu.js'), /if \(lookOnly\) return '<div class="phone-comfort" role="none">/);
  assert.match((readRepo('src/css/phone-view.css') + readRepo('src/css/phone-view-actions.css')), /#btnPhoneMore, #btnComfort, \.phone-menu,/, 'hidden unless a lying phone shows it');
  assert.match(readRepo('src/css/settings-rehearsals.css'), /\[type="number"\]\)\):focus-visible \{ outline-width: 2px; outline-style: solid; outline-color: var\(--color-accent-text, var\(--color-accent\)\); outline-offset: 1px; border-color: var\(--color-accent\);/);
  const css = readRepo('src/css/zoom-reading.css');
  for (const [, name, value] of css.matchAll(/(?<![\w-])(border|border-color|border-radius|outline|transition|animation|background|font|margin|padding|inset)\s*:\s*([^;{}]*)/g)) assert.ok(!value.includes('var(') || /^var\([^()]*(\([^()]*\))?[^()]*\)$/.test(value.trim()), 'no var() inside a shorthand: ' + name + ': ' + value);
  assert.match(css, /@media \(forced-colors: active\)/);
  assert.match(css, /prefers-reduced-motion: no-preference/, 'the circle only with motion');
});

test('round 250 parts stay under 38 KB', () => {
  for (const part of ['js/16c-phone-view.js', 'js/16c-phone-menu.js', 'js/16c-phone-marks.js', 'js/16c-zoom-reading.js', 'js/13-settings-panel.js', 'js/13-settings-panel-open.js', 'js/13-settings-panel-2.js', 'css/phone-view.css', 'css/phone-view-actions.css', 'css/phone-view-2.css', 'css/zoom-reading.css', 'css/settings-rehearsals.css', 'markup/settings.html']) {
    assert.ok(statSync(new URL('../src/' + part, import.meta.url)).size < 38 * 1024, part + ' is 38 KB or more');
  }
});
