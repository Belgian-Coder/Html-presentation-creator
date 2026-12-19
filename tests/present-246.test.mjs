// Round 246 slides and presenting: short words before the dot in the status strip (S1, S2), bridge lines kept out of what others read (S3),
// the private search's one-line texts (S4), the audience picture in the strip (S5), the French cover (S6), the strip's watcher after a reopen (S7),
// the live ring's contrast (S8), the notes' room in portrait (S9) and the bridge line at the right moment. The browser part is ui_flows present246.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, readRepo as read } from './helpers.mjs';
import * as minidom from './minidom.mjs';

const texts = read('src/data/ui-texts.html');

/** A fake strip: each chip's width at level 0 (words), 1 (short words) and 2 (dot); too tight when they do not fit in `room`. */
const fold = (room, widths) => {
  const { foldLevels } = load(['foldLevels']);
  return [...foldLevels(widths.length, levels => levels.reduce((sum, level, at) => sum + widths[at][level], 0) > room)];
};

test('S1 S2: a short strip gives the chips their short words before their dot, the least needed first, never a more needed one below a less needed one', () => {
  const offline = [70, 70, 24], black = [300, 60, 24];   // (least needed first: offline, then black)
  assert.deepEqual(fold(1000, [offline, black]), [0, 0]);   // (room for all words)
  assert.deepEqual(fold(248, [black]), [1]);   // (S2: 683 x 384 with black alone: "Black", not a dot)
  assert.deepEqual(fold(140, [offline, black]), [1, 1]);   // (S1: black keeps its short words while offline keeps its own)
  assert.deepEqual(fold(100, [offline, black]), [2, 1]);   // (offline folds to its dot first)
  assert.deepEqual(fold(40, [offline, black]), [2, 2]);
  assert.deepEqual(fold(10, []), []);
  for (let room = 40; room <= 420; room += 7) {   // (whatever the room: black never ends lower than offline)
    const [a, b] = fold(room, [offline, black]);
    assert.ok(b <= a, room + ': ' + [a, b]);
  }
  const states = read('src/js/10b-presenter-states.js');
  assert.match(states, /\['offline', 'captions', 'recording', 'coach', 'windows', 'camera', 'paused', 'over', 'rehearse', 'blank'\]/);
  assert.match(states, /const levels = foldLevels\(chips\.length, tooTight\);/);
  assert.match(read('src/js/10b-presenter-view-2.js'), /<span class="presenter-state-short" aria-hidden="true"/);
  for (const [key, words] of [['black', 'Black'], ['white', 'White'], ['offline', 'Offline'], ['captions', 'Captions'], ['camera', 'Camera'], ['recording', 'Recording'], ['coach', 'Coach'], ['windows', 'Windows'], ['rehearse', 'Rehearsing']])
    assert.match(texts, new RegExp('"states\\.short\\.' + key + '": "' + words + '"'));
  const css = (read('src/css/presenter.css') + read('src/css/presenter-side.css'));
  assert.match(css, /\.presenter-room \.presenter-state\.is-short \.presenter-state-word \{ position: absolute; width: 1px;/);   // (the whole words stay for a screen reader)
});

test('S3: bridge lines (→) stay out of what others read: reading version, PowerPoint notes, handout, cue sheets, narrated captions', () => {
  const { isBridgeLine } = load(['isBridgeLine']);
  assert.equal(isBridgeLine('→ Now the numbers'), true);
  assert.equal(isBridgeLine('  -> So, the money'), true);
  assert.equal(isBridgeLine('Press → to start.'), false);
  const line = text => ({ textContent: text, gone: false, querySelector: () => null, remove() { this.gone = true; } });
  const lines = [line('Hello.'), line('→ Next: the numbers'), line('Bye.')];
  const own = { querySelectorAll: selector => (selector === '[data-sample]' ? [] : lines.filter(each => !each.gone)), textContent: '' };
  const { notesWithoutSamples } = load(['isBridgeLine', 'dropBridgeLines', 'notesWithoutSamples']);
  assert.equal(notesWithoutSamples({ cloneNode: () => own }), own);
  assert.deepEqual(lines.map(each => each.gone), [false, true, false]);
  const bare = { querySelectorAll: () => [], querySelector: () => null, textContent: '→ only a bridge' };
  load(['isBridgeLine', 'dropBridgeLines']).dropBridgeLines(bare);
  assert.equal(bare.textContent, '');
  assert.equal(notesWithoutSamples(null), null);
  // every export for others goes through notesWithoutSamples; the print and cue sheet ask notesOf for readers
  assert.match(read('src/js/17-editor-reading-version.js'), /context\.notes \? notesWithoutSamples\(/);
  assert.match(read('src/js/17-editor-pptx.js'), /withNotes \? notesWithoutSamples\(/);
  assert.match(sourceOf('notesIn', '17-editor-export.js'), /return notesWithoutSamples\(own\);/);
  assert.match(sourceOf('notesOf', '10-stills-print.js'), /if \(forReaders\) dropBridgeLines\(own, forReaders === 'handout' \? isPresenterOnlyLine : isBridgeLine\);/);
  assert.match(read('src/js/10-stills-print.js'), /withNotes && notesOf\(scene, false, 'handout'\)/);
  assert.match(read('src/js/10b-presenter-view.js'), /notes: scene => notesOf\(scene, false, true\)/);
  assert.match(read('src/js/16-transcript-captions.js'), /text: ownNoteText\(item\) \}\)\)/);   // (round 247: ownNoteText drops a bridge line, also one after a <br>)
  // the presenter's own views keep them: the notes pane, the teleprompter and the phone
  assert.match(read('src/js/10b-presenter-preview.js'), /notes = notesOf\(scenes\[index\], true\)/);
  assert.doesNotMatch(read('src/js/12c-confidence-prompter.js'), /notesOf\(scene, false, true\)/);
  assert.doesNotMatch(read('src/js/17-editor-narration-record.js'), /function isBridgeLine/);   // (one copy, shared, in 03-helpers)
});

test('S4 (round 247 S1): the private search shows a slide\'s texts with a space inside a block, " · " only between blocks', () => {
  const { shownText } = load(['INLINE_TEXT_TAGS', 'textJoinOf', 'shownTextBlocks', 'shownText']);
  const { parseDocument } = minidom;
  const doc = parseDocument('<section><h2>Who <b>overtakes</b> whom?</h2><p>\n  Example data </p><ul><li>  </li></ul><p>One</p></section>');
  assert.equal(shownText(doc.querySelector('section'), '', ' · '), 'Who overtakes whom? · Example data · One');
  assert.equal(shownText(parseDocument('<div></div>').querySelector('div'), '', ' · '), '');
});

test('S5: what the audience sees sits at the end of the status strip, never over the Next picture', () => {
  assert.match(sourceOf('presenterRoomHtml'), /presenterStatesHtml\(\) \+ audienceView\.html\(\) \+ '<\/div>'/);
  assert.doesNotMatch(sourceOf('presenterNextHtml'), /audienceView/);
  const css = read('src/css/presenter-routes.css');
  assert.match(css, /\.presenter-room > \.presenter-audience-inset:not\(\[hidden\]\) \{ flex: none; position: relative;/);
  assert.doesNotMatch(css + read('src/css/presenter-qa.css') + (read('src/css/presenter-phone-qa.css') + read('src/css/presenter-phone-tablet.css')), /presenter-next-row > \.presenter-audience-inset/);
});

test('S6 (round 247 S2): the cover keeps each "·" at the end of its line, never at the start of the next', () => {
  const slide = read('src/slides/title.html');
  assert.match(slide, /data-tr-fr="Diapos&nbsp;· Présentateur&nbsp;· <span class='highlight'>Éditeur<\/span>"/);   // (round 249 S6: short enough for one line, so no "·" ends a line either)
  assert.match(slide, /data-tr-nl="Dia’s&nbsp;· Presentator&nbsp;· <span class='highlight'>Editor<\/span>"/);
  assert.match(slide, />Slides&nbsp;· Presenter&nbsp;view&nbsp;· <span class="highlight">Editor<\/span>/);
  assert.doesNotMatch(slide, /·&nbsp;/);   // (a separator is bound to the word before it: a line may end in "·", never start with one)
  assert.doesNotMatch(slide, / · | <span class=.dot-sep.>/);
});

test('S7: the strip\'s size watcher is made again for every presenter view', () => {
  const setUp = sourceOf('setUp', '10b-presenter-states.js');
  assert.match(setUp, /if \(this\.resizer\) this\.resizer\.disconnect\(\);/);
  assert.match(setUp, /querySelectorAll\('\.presenter-room, \.presenter-room > \.presenter-states'\)\.forEach\(part => this\.resizer\.observe\(part\)\)/);
  assert.doesNotMatch(sourceOf('render', '10b-presenter-states.js'), /new ResizeObserver/);
});

test('S8 (round 303): the live ring is one calm 2 px teal line: 3:1 or more on the dark presenter background and on a white slide inside it, never the red of an alarm', () => {
  const css = (read('src/css/presenter.css') + read('src/css/presenter-side.css'));
  assert.match(css, /\.presenter-live-frame \{[^}]*box-shadow: inset 0 0 0 2px #1f9e8c; \}/);
  assert.doesNotMatch(css.match(/\.presenter-live-frame \{[^}]*\}/)[0], /#c62a2f|#ff9ea1/);
  const lum = hex => { const [r, g, b] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16) / 255).map(c => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)); return .2126 * r + .7152 * g + .0722 * b; };
  const ratio = (a, b) => (Math.max(lum(a), lum(b)) + .05) / (Math.min(lum(a), lum(b)) + .05);
  assert.ok(ratio('#1f9e8c', '#091316') >= 3 && ratio('#1f9e8c', '#071216') >= 3);
  assert.ok(ratio('#1f9e8c', '#ffffff') >= 3);   // (the line keeps its contrast against a light slide inside it)
  assert.ok(ratio('#176f63', '#091316') >= 3);   // (dimmer while the audience screen builds, still 3:1)
});

test('S9: a portrait tablet gives Coming up one line of titles, the notes the room', () => {
  assert.match((read('src/css/presenter-phone-qa.css') + read('src/css/presenter-phone-tablet.css')), /\.presenter-side > \.presenter-upnext \{ min-height: 0; height: 52px; justify-content: flex-start; \}/);
  assert.match(read('src/js/10b-presenter-upnext.js'), /strip\.classList\.toggle\('is-compact', !this\.room && height >= 46\)/);
});

test('the bridge line lights up at the slide\'s last click or in its last seconds', () => {
  const { bridgeDue } = load(['bridgeDue'], { CONFIG: { presenter: { bridgeDueMs: 5000 } } });
  assert.equal(bridgeDue({ steps: 3, left: 0, plannedMs: 60000, spentMs: 1000, timing: false }), true);   // (the last click)
  assert.equal(bridgeDue({ steps: 3, left: 1, plannedMs: 60000, spentMs: 1000, timing: true }), false);
  assert.equal(bridgeDue({ steps: 0, left: 0, plannedMs: 60000, spentMs: 1000, timing: true }), false);   // (no clicks: only the time says)
  assert.equal(bridgeDue({ steps: 0, left: 0, plannedMs: 60000, spentMs: 55000, timing: true }), true);
  assert.equal(bridgeDue({ steps: 0, left: 0, plannedMs: 60000, spentMs: 90000, timing: true }), true);
  assert.equal(bridgeDue({ steps: 0, left: 0, plannedMs: 60000, spentMs: 59000, timing: false }), false);   // (the timer does not run yet)
  assert.equal(bridgeDue({ steps: 0, left: 0, plannedMs: 0, spentMs: 9000, timing: true }), false);
  assert.match(read('src/js/10b-presenter-preview.js'), /line\.classList\.toggle\('is-due', due\)/);
  assert.match(read('src/css/presenter-panel.css'), /\.presenter-next-words\.is-due q\.is-bridge \{ color: [^}]*background-color: [^}]*\}/);
  assert.doesNotMatch(read('src/css/presenter-panel.css').match(/\.presenter-next-words\.is-due q\.is-bridge \{[^}]*\}/)[0], /font-size|padding|font-weight|margin/);   // (nothing moves)
});
