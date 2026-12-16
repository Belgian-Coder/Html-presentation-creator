// Unit tests of round 255 (slides, presenting, phone, settings): Go to… shows why a result matched and puts the slides first while presenting (21c-goto.js:
// goToWhy, goToResults), Glide off also stops the kept header, the before/after divider keeps 0 %, the chapter morph leaves parts of a block that rises in,
// the full-screen phone slide keeps Enter and Space for its buttons, the Keys drawer leaves out keys the presenter view does not have, the next speaker's
// opening line is quoted once, Settings › Quick (Easy reading a switch, no chips over the tiles, forced colours), Reset forgets the viewer's place. The browser parts are ui_flows slides255 and touch_flows phone255.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf, readRepo as read } from './helpers.mjs';

const go = load(['foldSearchText', 'settingsSearchWords', 'settingsMatch', 'settingsScore', ['goToResults', '21c-goto.js'], ['goToWhy', '21c-goto.js']]);

test('goToWhy: the words around the first word a typed word starts, whole words at a cut end; nothing for numbers or no match', () => {
  const why = plain(go.goToWhy('capt', 'Turn on live captions in the room, so everyone can follow every word of the talk.'));
  assert.equal(why.word, 'captions');
  assert.ok(why.before.endsWith('live ') && why.after.startsWith(' in the room'), JSON.stringify(why));
  assert.ok(why.after.endsWith('…') && !why.after.includes('ev…'), 'a cut end says so, after a whole word ' + why.after);
  assert.equal(plain(go.goToWhy('ÉLÈVES', 'Pour les élèves de la classe')).word, 'élèves', 'accents and case folded as the search folds them');
  assert.equal(go.goToWhy('12', 'slide 12 of 20'), null, 'a slide number is no word');
  assert.equal(go.goToWhy('zebra', 'no such word here'), null);
});

test('goToResults: while presenting the slides come first, unless a whole typed word names a setting; otherwise the best fit leads', () => {
  const slides = [{ index: 0, label: '1', number: 1, name: 'Welcome', chapter: 'Start', text: 'We add live captions later' }];
  const settings = [{ key: 'settings.captionsHeading', name: 'Live captions', page: 'Voice', text: 'Live captions', keys: ['S'] }];
  assert.deepEqual(plain(go.goToResults('captions', slides, settings, 0).map(group => group.kind)), ['setting', 'slide']);
  assert.deepEqual(plain(go.goToResults('capt', slides, settings, 0).map(group => group.kind)), ['setting', 'slide']);
  assert.deepEqual(plain(go.goToResults('capt', slides, settings, 0, null, true).map(group => group.kind)), ['slide', 'setting'], 'a few letters: the slides first');
  assert.deepEqual(plain(go.goToResults('captions', slides, settings, 0, null, true).map(group => group.kind)), ['setting', 'slide'], 'a whole word of its name: the setting');
});

test('Go to…: the page behind is inert while it is open, its cards are read after Settings was drawn once, and a result shows its matched word', () => {
  const open = sourceOf('open', '21c-goto.js'), close = read('src/js/21c-goto.js');
  assert.match(open, /this\.inerted = Array\.from\(deck\.children\)\.filter\(part => part !== this\.element && !part\.inert\);/);
  assert.match(close, /this\.inerted\.forEach\(part => \{ part\.inert = false; \}\);/);
  assert.match(sourceOf('settingSource', '21c-goto.js'), /if \(!settingsPanel\.rendered\) settingsPanel\.render\(\);/);
  assert.match(sourceOf('render', '13-settings-panel-2.js'), /this\.rendered = true;/);
  assert.match(sourceOf('render', '21c-goto.js'), /addNode\(main, 'span', 'goto-why'\)/);
  assert.match(read('src/css/settings-goto.css'), /\.goto-why > mark \{[^}]*text-decoration-line: underline;/);
});

test('Glide shared parts off: the kept header glides no more either; the chapter morph leaves the parts of a block that rises in with the slide', () => {
  assert.match(sourceOf('keepsHeader', '08-navigation.js'), /return !!leaving && chapterMorph\.isOn\(\) && /);
  assert.match(sourceOf('itemsOf', '08-chapter-morph.js'), /&& \(live \|\| !element\.parentElement\.closest\('\.reveal'\)\);/);
});

test('beforeAfterPlace: 0 % is a place (the arrow keys and the slider\'s value keep it), an empty value is the sheet\'s, then the middle', () => {
  const { beforeAfterPlace } = load([['beforeAfterPlace', '07-fx-text.js']]);
  assert.equal(beforeAfterPlace('0.00%', '50%'), 0);
  assert.equal(beforeAfterPlace('', ' 0%'), 0);
  assert.equal(beforeAfterPlace('', ''), 50);
  assert.equal(beforeAfterPlace('35.5%', '50%'), 35.5);
  assert.doesNotMatch(read('src/js/07-fx-text.js'), /getPropertyValue\('--ba-pos'\)\) \|\| /, 'no place read with || (0 would be lost)');
});

test('phone: Enter and Space on the full-screen slide\'s buttons press them (never Next), and a lifted live slide goes home before it is measured and left', () => {
  assert.match(sourceOf('keyTakenFirst', '09-controls-keys.js'), /\.phone-slide-view :is\(button, \[role="button"\]\)'\)\) return true;/);
  const go = sourceOf('goToSlide', '08-navigation.js');
  assert.ok(go.indexOf('phoneSlideView.putBack()') > 0 && go.indexOf('phoneSlideView.putBack()') < go.indexOf('slideMorph.capture('), 'putBack before the glide measures');
});

test('presenter Keys drawer: Read aloud and Go to… are left out and not reported missing', () => {
  const drawers = read('src/js/11-presenter-drawers.js');
  assert.match(drawers, /const PRESENTER_KEYLESS = \['notebook', 'bookmark', 'readAloud', 'goTo'\];/);
  assert.match(sourceOf('keyListHtml', '11-presenter-drawers.js'), /!PRESENTER_KEYLESS\.includes\(action\)/);
});

test('presenter: the next speaker\'s opening line is in the speaker box only, not again in the bridge line', () => {
  const run = handoff => {
    const line = { innerHTML: '', title: '', hidden: false, classList: { on: false, contains() { return this.on; }, toggle(name, on) { this.on = on; } } };
    const scene = lines => ({ querySelector: () => ({ lines }) });
    const context = load(['isBridgeLine', 'bridgeDue', 'drawNextWords'], {
      stepsOf: () => 0, timePlan: { durationMs: () => 0 }, paceTracker: { spentOn: () => 0 }, presenterTimer: { initialized: false }, CONFIG: { presenter: { bridgeDueMs: 5000 } },
      talkEnd: { element: null }, scenes: [scene(['Own notes.']), scene(['Hello, I am Ben.'])], nextSlideIndex: () => 1, isBackupSlide: () => false,
      notesLinesOf: notes => (notes ? notes.lines : []), bridgeSentence: () => '', firstNoteLine: text => text,
      chapterPlanFrom: () => ({ title: 'Intro', ms: 0, same: true }), formatMinutesSeconds: () => '0:00', ui: key => key,
      escapeHtml: text => text, slideWordsHtml: text => text, slideLangOf: () => 'en', speakers: { any: () => true, handoffAfter: () => (handoff ? { name: 'Ben', index: 1, away: 1 } : null) },
    });
    context.drawNextWords({ querySelector: () => line }, 0, 0);
    return line.innerHTML;
  };
  assert.equal(run(false), '<q>Hello, I am Ben.</q>');
  assert.equal(run(true), '', 'the speaker box says "Opens with" for it');
});

test('Settings › Quick: Easy reading is a switch both ways, the chips over the tiles hide on Quick, its tiles keep their state in forced colours; Language of the slides', () => {
  const quick = read('src/js/13-settings-quick.js');
  assert.match(quick, /kind === 'switch' \|\| kind === 'easy' \? ' role="switch" aria-checked="false"'/);
  assert.match(quick, /if \(kind === 'easy'\) \{ if \(this\.easyOn\(\)\) panel\.easyReadingOff\(\); else panel\.easyReading\(\); return; \}/);
  assert.match(sourceOf('easyReadingOff', '13-settings-panel-2.js'), /this\.undoToast\(ui\('settings\.easyOff'\)/);
  assert.match(sourceOf('renderStates', '13-settings-panel-nav.js'), /now\.classList\.toggle\('is-held', held\); now\.inert = held;/);
  assert.match(read('src/css/settings.css'), /\.settings-now\.is-held \{ visibility: hidden; \}/);
  const css = read('src/css/settings-quick.css');
  assert.match(css, /@media \(forced-colors: active\) \{[^@]*quick-tile\[role="switch"\]::after \{ forced-color-adjust: none; border-color: ButtonText;/);
  assert.match(read('src/data/ui-texts.html'), /"settings\.quickLanguageMore": "Language of the slides",/);
  assert.match(quick, /'<span class="sr-only"> ' \+ escapeHtml\(ui\('settings\.quickLanguageMore'\)\.replace/);
});

test('Reset everything kept in this browser names and forgets the viewer\'s place (quietly: its own message says it)', () => {
  assert.match(sourceOf('browserValues', '13-settings-panel-2.js'), /if \(viewerPlace\.kept\(\)\) fromBrowser\.push\(ui\('source\.place'\)\);/);
  assert.match(sourceOf('resetBrowser', '13-settings-panel-reset.js'), /if \(viewerPlace\.kept\(\)\) viewerPlace\.forget\(true\);/);
  assert.match(sourceOf('forget', '16c-viewer-place.js'), /if \(!quiet\) showToast\(ui\('place\.forgotten'\)\);/);
});

test('phone: "In this talk" keeps its small size on a tablet; Go on is the main action of the first screen; the Seen tick is a picture', () => {
  const css = read('src/css/phone-view-2.css') + read('src/css/phone-view-3.css');
  assert.equal((css.match(/> \.phone-text h2:not\(\.phone-chapters-title\) \{/g) || []).length, 2);
  assert.match(css, /\.phone-text \.phone-resume \{ min-height: 64px;[^}]*background-color: var\(--color-accent\);/);
  assert.match(css, /\.phone-text \.phone-start\[data-quiet\] \{/);
  assert.match(sourceOf('chaptersHtml', '16c-phone-view.js'), /'<span class="phone-chapter-tick" aria-hidden="true">' \+ uiIcon\('check'\) \+ '<\/span> '/);
});
