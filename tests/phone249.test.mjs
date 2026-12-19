// Unit tests of round 249's phone work: the ⋯ sheet's Reading comfort row (comfortTheme, phoneTextScaleAfter, the row's markup and keys), the what-if's
// "label : value" in French (labelledValue), the lying phone's key hint, and the part sizes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { load, readRepo, uiText } from './helpers.mjs';

const pure = load(['labelledValue', 'phoneTextScaleAfter', 'comfortTheme']);
const LIMITS = { minScale: .85, maxScale: 1.6, scaleStep: .15 };

test('labelledValue: French puts a no-break space before the colon, other languages none; no label gives the value alone', () => {
  assert.equal(pure.labelledValue('Secondes par diapositive', '35 s', 'fr'), 'Secondes par diapositive : 35 s');
  assert.equal(pure.labelledValue('Secondes', '35 s', 'fr-BE'), 'Secondes : 35 s');
  assert.equal(pure.labelledValue('Seconds per slide', '35 s', 'en'), 'Seconds per slide: 35 s');
  assert.equal(pure.labelledValue('Seconden', '35 s', 'nl'), 'Seconden: 35 s');
  assert.equal(pure.labelledValue('', '35 s', 'fr'), '35 s');
  assert.equal(pure.labelledValue('Seconds', '35 s', undefined), 'Seconds: 35 s');
});

test('phoneTextScaleAfter: one step up or down, kept within the limits, rounded, and 1 when nothing is kept', () => {
  assert.equal(pure.phoneTextScaleAfter(1, 1, LIMITS), 1.15);
  assert.equal(pure.phoneTextScaleAfter(1.15, 1, LIMITS), 1.3);
  assert.equal(pure.phoneTextScaleAfter(1, -1, LIMITS), 0.85);
  assert.equal(pure.phoneTextScaleAfter(0.85, -1, LIMITS), 0.85);
  assert.equal(pure.phoneTextScaleAfter(1.6, 1, LIMITS), 1.6);
  assert.equal(pure.phoneTextScaleAfter(1.55, 1, LIMITS), 1.6);
  assert.equal(pure.phoneTextScaleAfter(NaN, 1, LIMITS), 1.15);
  let scale = 1;
  for (let i = 0; i < 10; i++) scale = pure.phoneTextScaleAfter(scale, 1, LIMITS);
  for (let i = 0; i < 10; i++) scale = pure.phoneTextScaleAfter(scale, -1, LIMITS);
  scale = pure.phoneTextScaleAfter(scale, 1, LIMITS);
  assert.equal(scale, 1, 'up to the end, down to the end and one up is 1 again, with no float creep');
});

test('comfortTheme: Light or Dark takes Match the system\'s side, else the theme on screen of that kind, else the built-in one, else the first of that kind', () => {
  const darkNames = new Set(['Dark', 'Night', 'High contrast']);
  const now = extra => Object.assign({ auto: null, active: 'Dark', usable: ['Light', 'Dark', 'Swiss', 'Night'], dark: name => darkNames.has(name) }, extra);
  assert.equal(pure.comfortTheme('light', now({ auto: { light: 'Swiss', dark: 'Night' } })), 'Swiss');
  assert.equal(pure.comfortTheme('dark', now({ auto: { light: 'Swiss', dark: 'Night' } })), 'Night');
  assert.equal(pure.comfortTheme('dark', now({ active: 'Night' })), 'Night', 'a dark theme on screen stays');
  assert.equal(pure.comfortTheme('light', now({ active: 'Swiss' })), 'Swiss', 'a light theme on screen stays');
  assert.equal(pure.comfortTheme('light', now({ active: 'Night' })), 'Light', 'the built-in Light');
  assert.equal(pure.comfortTheme('light', now({ active: 'Night', usable: ['Night', 'Swiss'] })), 'Swiss', 'no built-in Light: the first light one');
  assert.equal(pure.comfortTheme('light', now({ active: 'Night', usable: ['Night'] })), 'Night', 'no light theme at all: the one on screen');
  assert.equal(pure.comfortTheme('dark', now({ active: null, usable: [] })), null);
});

test('the comfort row: menu radios and items out of the Tab order, a left and right rove in the row, the sheet stays open, English texts, no var() in a shorthand', () => {
  const menu = readRepo('src/js/16c-phone-menu.js');
  assert.match(menu, /role="menuitemradio" tabindex="-1" data-comfort="/);
  assert.match(menu, /role="menuitem" tabindex="-1" data-comfort-size="/);
  assert.match(menu, /\['ArrowLeft', 'ArrowRight'\]\.includes\(event\.key\) && document\.activeElement\.closest\('\.phone-comfort'\)/);
  assert.match(menu, /if \(comfort\) \{ this\.comfortPress\(comfort, event\); return; \}/, 'a comfort press never reaches closeMenu');
  assert.match(menu, /this\.menu\.innerHTML = lying \? this\.comfortHtml\(true\) : this\.comfortHtml\(\) \+ items\.map/, 'the row is first: the top of the sheet, the first item focused');
  for (const key of ['phone.comfortLook', 'phone.comfortAuto', 'phone.comfortLight', 'phone.comfortDark', 'phone.comfortSize', 'phone.textSmaller', 'phone.textBigger', 'phone.textSizeNow']) assert.ok(uiText(key), key + ' has an interface text');
  const css = (readRepo('src/css/phone-view-2.css') + readRepo('src/css/phone-view-3.css')).split('\n').filter(line => /phone-comfort|comfort-reveal|phone-menu-rule/.test(line));
  assert.ok(css.length >= 8);
  for (const line of css) assert.doesNotMatch(line, /(?<![\w-])(border|border-color|border-radius|outline|transition|animation|background|font|margin|padding|inset):[^;]*var\(/, 'no var() inside a shorthand: ' + line.slice(0, 80));
  assert.match(css.join('\n'), /min-height: 44px/);
  assert.match((readRepo('src/css/phone-view.css') + readRepo('src/css/phone-view-actions.css')), /--fs-lg: calc\(1\.125rem \* var\(--pts\)\)/, 'the words\' sizes follow the kept scale');
});

test('the lying phone: the key hint waits while the title\'s own "Swipe left to start" shows, and sits clear of the bar', () => {
  assert.match(readRepo('src/js/21b-viewer-keys.js'), /querySelectorAll\('\.hero \.on-touch'\)\]\.some\(line => line\.getClientRects\(\)\.length && line\.textContent\.trim\(\)\)\) \{ this\.hintWaits = true; return; \}/);
  assert.match((readRepo('src/css/controls-touch.css') + readRepo('src/css/controls-screens.css')), /\(max-height: 500px\) \{ \.fullscreen-hint\.is-keys \{ bottom: calc\(84px \+ env/);
});

test('round 249 parts stay under 38 KB', () => {
  for (const part of ['js/16c-phone-view.js', 'js/16c-phone-view-words.js', 'js/16c-phone-menu.js', 'js/16c-phone-marks.js', 'js/16c-phone-play.js', 'js/21b-viewer-keys.js', 'css/phone-view.css', 'css/phone-view-actions.css', 'css/phone-view-2.css', 'css/controls-touch.css', 'css/controls-screens.css']) {
    assert.ok(statSync(new URL('../src/' + part, import.meta.url)).size < 38 * 1024, part + ' is 38 KB or more');
  }
});
