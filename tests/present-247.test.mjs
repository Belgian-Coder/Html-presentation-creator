// Round 247 slides and presenting: one way to join a slide's words (S1), the cover's separators (S2), the Next label's fixed room (S3),
// the hold chip's short words (S4), a folded chip's words on focus or a tap (S5), the Paused and Over chips (S6), the strip's buttons at the
// chip's size (S7), "After this slide:" in one piece (S8), the rehearsal legend (S9) and the bridge coach. The browser part is ui_flows present247.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, readRepo as read } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const texts = read('src/data/ui-texts.html');
const TEXT_PIECES = ['INLINE_TEXT_TAGS', 'textJoinOf', 'shownTextBlocks', 'shownText'];

/** Marks every element of a minidom tree as laid out (so the computed display decides), its display read from data-display (default block). */
function laidOut(root) {
  const walk = node => { (node.children || []).forEach(child => { if (child.tag) { child.isConnected = true; walk(child); } }); };
  walk(root);
  return { getComputedStyle: element => ({ display: element.getAttribute('data-display') || 'block' }) };
}

test('S1: words are joined as the slide shows them, by tag when nothing is laid out', () => {
  const { shownText, shownTextBlocks } = load(TEXT_PIECES);
  const text = html => shownText(parseDocument('<div>' + html + '</div>').querySelector('div'));
  assert.equal(text('line one<br>line two'), 'line one line two');
  assert.equal(text('Quick<b>silver</b>ish and CO<sub>2</sub>'), 'Quicksilverish and CO2');
  assert.equal(text('<h2>Title</h2><p>One</p><p>  </p><ul><li>a</li><li>b</li></ul>'), 'Title One a b');
  assert.deepEqual([...shownTextBlocks(parseDocument('<div><h2>Who <em>wins</em>?</h2><p>Data</p></div>').querySelector('div'))], ['Who wins?', 'Data']);
  assert.equal(shownText(parseDocument('<div><p>Seen</p><aside class="speaker-notes"><p>Notes</p></aside></div>').querySelector('div'), '.speaker-notes'), 'Seen');
  assert.equal(shownText(parseDocument('<div><h2>A</h2><p>B</p></div>').querySelector('div'), '', ' · '), 'A · B');
});

test('S1: the agenda card reads "01 See it layouts that move": flex and grid items stand apart, letters split into inline blocks stay one word', () => {
  const doc = parseDocument('<div class="agenda" data-display="grid"><button data-display="flex"><span data-display="block">01</span><b data-display="block">See it</b><small data-display="block">layouts that move</small></button></div>' +
    '<h1 data-display="block"><span class="split-word" data-display="inline-block"><span data-display="inline-block">H</span><span data-display="inline-block">i</span></span> <span data-display="inline">there</span></h1>');
  const { shownText } = load(TEXT_PIECES, laidOut(doc));
  assert.equal(shownText(doc.querySelector('.agenda'), '', ' · '), '01 See it layouts that move');
  assert.equal(shownText(doc.querySelector('h1')), 'Hi there');
});

test('S1: Ctrl+F, Ctrl+K and the slide headings use the one joining function', () => {
  assert.match(sourceOf('textsOf', '11b-private-preview.js'), /shownText\(scene, '\.speaker-notes, script, style, template, \[data-fx-runtime\], \[aria-hidden="true"\]', ' · '\)/);
  assert.match(sourceOf('buildEntries', '11b-private-preview.js'), /notes \? shownText\(notes\) : ''/);
  assert.match(sourceOf('wordsOf', '21c-goto.js'), /shownText\(scene, '\.speaker-notes, script, style, \[hidden\], \[data-fx-runtime\]'\)/);
  assert.match(sourceOf('slideHeadingOf'), /headingText\(/);   // (round 256: headingText joins through shownTextBlocks, and shownText when the style can change the words)
  assert.match(sourceOf('headingText'), /shownTextBlocks\(heading, null, /);
  assert.match(sourceOf('headingText'), /: shownText\(heading\);/);
  assert.doesNotMatch(read('src/js/11b-private-preview.js'), /function joinBlockTexts|function blockOfText|const INLINE_TEXT_TAGS/);
});

test('S2: the cover\'s separators end a line in en, nl and fr, never start one', () => {
  const slide = read('src/slides/title.html');
  assert.equal((slide.match(/&nbsp;· /g) || []).length, 9);
  assert.equal((slide.match(/&nbsp;<span class=.dot-sep.>·<\/span> /g) || []).length, 3);
  assert.doesNotMatch(slide, /·&nbsp;| · |\s<span class=.dot-sep./);
});

test('S3, S7, S8: the Next label keeps one width, the strip\'s buttons take the chip\'s size, "After this slide:" stays whole', () => {
  const panel = read('src/css/presenter-panel.css'), css = (read('src/css/presenter.css') + read('src/css/presenter-side.css'));
  assert.match(panel, /\.presenter-next-head \.presenter-label \{ min-width: calc\(var\(--next-chip-em\) \* var\(--fs-md\)\); min-height: calc\(var\(--fs-md\) \* 1\.3 \+ 8px\); \}/);
  assert.match(panel, /\.presenter-clicks \{ min-width: calc\(var\(--next-chip-em\) \* 1em\); box-sizing: border-box; font-variant-numeric: tabular-nums; \}/);
  assert.match(panel, /\.presenter-next-row \{ --next-chip-em: 8\.7; \}/);   // ("12 clicks left" fits: 8.70 em measured)
  assert.match(panel, /\.presenter-next-after \{ [^}]*white-space: nowrap; \}/);
  assert.match(css, /\.presenter-room \.presenter-state-stop \{ [^}]*font-size: \.92em; \}/);
});

test('S4: the hold chip takes short words ("Held", "Held: “…”") once the others are folded and its own words are still cut', () => {
  const fold = sourceOf('fold', '10b-presenter-states.js');
  assert.match(fold, /if \(hold && !hold\.hidden && cut\(holdWord\)\) \{ holdWord\.textContent = this\.holdShortWords\(\); hold\.title = holdWord\.title; \}/);
  assert.match(fold, /holdWord\.textContent = holdWord\.title/);   // (each fold starts from the whole words)
  const short = sourceOf('holdShortWords', '10b-presenter-states.js');
  ['states.short.held', 'states.short.heldNoWindow', 'states.short.heldSays'].forEach(key => { assert.match(short, new RegExp(key.replace(/\./g, '\\.'))); assert.match(texts, new RegExp('"' + key.replace(/\./g, '\\.') + '": "')); });
  assert.match(texts, /"states\.short\.heldNoWindow": "Held, no audience window"/);
  assert.match(texts, /"states\.short\.heldSays": "Held: “\{message\}”"/);
});

test('S5: a folded or shortened chip takes the keyboard and shows its words in a tip on focus or a tap; Esc hides them', () => {
  const setUp = sourceOf('setUp', '10b-presenter-states.js'), tip = sourceOf('showTip', '10b-presenter-states.js'), fold = sourceOf('fold', '10b-presenter-states.js');
  assert.match(setUp, /chip\.matches\(':focus-visible'\)\) this\.showTip\(panel, chip\)/);
  assert.match(setUp, /event\.key === 'Escape' && this\.tipFor\) \{ event\.preventDefault\(\); event\.stopPropagation\(\); this\.showTip\(panel, null\); \}/);
  assert.match(setUp, /this\.showTip\(panel, this\.tipFor === tipped \? null : tipped\)/);
  assert.match(fold, /if \(chip\.title\) \{ chip\.tabIndex = 0;/);
  assert.match(tip, /tip\.setAttribute\('role', 'tooltip'\)/);
  assert.match(tip, /document\.addEventListener\('pointerdown', away, true\)/);
  assert.match((read('src/css/presenter.css') + read('src/css/presenter-side.css')), /\.presenter-state-tip \{ position: fixed;/);
});

test('S6: "Timer paused" with Resume and "Over by 0:14" chips in the strip, the time in its own fixed box', () => {
  const current = sourceOf('current', '10b-presenter-states.js');
  assert.match(current, /paused: presenterTimer\.paused && !presenterTimer\.waitingForFirstAdvance && presenterTimer\.elapsedMs\(\) > 0/);
  assert.match(current, /over: this\.overMs\(\) > 0/);
  assert.match(sourceOf('presenterStatesHtml'), /item\('paused', '', true\) \+ item\('over', '<span class="presenter-over-time"><\/span>'\)/);
  assert.match(read('src/js/10b-presenter-states.js'), /paused: \(\) => \{ if \(presenterTimer\.paused\) presenterTimer\.togglePause\(\); \}/);
  assert.match(read('src/js/10b-presenter-states.js'), /FOLD_ORDER: \[[^\]]*'paused', 'over'/);
  assert.match((read('src/css/presenter.css') + read('src/css/presenter-side.css')), /\.presenter-over-time \{ flex: none; min-width: 4\.2ch; font-variant-numeric: tabular-nums; \}/);
  ['states.paused', 'states.short.paused', 'states.over', 'states.short.over', 'states.overSaid', 'states.resumeTip'].forEach(key => assert.match(texts, new RegExp('"' + key.replace(/\./g, '\\.') + '": "')));
  const { overMs } = load([['overMs', '10b-presenter-states.js']], {
    talkEnd: { element: null }, presenterTimer: { initialized: true, waitingForFirstAdvance: false }, paceTracker: { plannedTotalMs: () => 60000 },
    plannedTimeLeftMs: () => -14000, countdownText: left => ({ over: left <= -1000 }),
  });
  assert.equal(overMs(), 14000);
});

test('S9: the run\'s colours have a legend, and every run\'s block and bar says its difference to the plan', () => {
  const view = read('src/js/10-rehearsal-view.js');
  assert.match(sourceOf('drawLegend', '10-rehearsal-view.js'), /\['ahead', 'rehearse\.legendAhead'\], \['ontime', 'rehearse\.legendOnTime'\], \['behind', 'rehearse\.legendBehind'\]/);
  assert.match(view, /strip\(this\.whenText\(other\.at\), slide => msOf\(other, slide\), false, true\);/);
  assert.match(view, /withDiff && slide\.planSeconds \? ' \(' \+ ui\('rehearse\.diffToPlan'/);
  assert.match(view, /row\.title = labelValue\(label, formatMinutesSeconds\(ms \/ 1000\)\) \+ \(runAt !== undefined && slide\.planSeconds \? ' \(' \+ ui\('rehearse\.diffToPlan'/);
  assert.match(texts, /"rehearse\.legendOnTime": "Within \{margin\} of the plan"/);
});

test('the bridge coach: a slide left before its → line was due is noted with clicks left or how early; a due bridge is not', () => {
  const { bridgeLeftEarly } = load(['bridgeDue', 'bridgeLeftEarly'], { CONFIG: { presenter: { bridgeDueMs: 5000 } } });
  assert.deepEqual({ ...bridgeLeftEarly({ steps: 0, step: 0, plannedMs: 30000, spentMs: 10000 }) }, { left: 0, ms: 15000 });
  assert.equal(bridgeLeftEarly({ steps: 0, step: 0, plannedMs: 30000, spentMs: 26000 }), null);   // (in its last 5 s: due)
  assert.deepEqual({ ...bridgeLeftEarly({ steps: 3, step: 1, plannedMs: 30000, spentMs: 4000 }) }, { left: 2, ms: 21000 });   // (a jump with clicks left)
  assert.equal(bridgeLeftEarly({ steps: 3, step: 3, plannedMs: 30000, spentMs: 4000 }), null);   // (the last click: due)
  assert.equal(bridgeLeftEarly({ steps: 0, step: 0, plannedMs: 0, spentMs: 4000 }), null);   // (no clicks, no plan: never due, never noted)
  assert.match(sourceOf('follow', '10-rehearsals.js'), /this\.noteBridge\(\); this\.endVisit\(\);/);
  assert.match(sourceOf('drawPicked', '10-rehearsal-view.js'), /this\.drawBridges\(holder, run, slides\);/);
  ['rehearse.bridgesHeading', 'rehearse.bridgeLine', 'rehearse.bridgeEarly', 'rehearse.bridgeClickLeft', 'rehearse.bridgeClicksLeft'].forEach(key => assert.match(texts, new RegExp('"' + key.replace(/\./g, '\\.') + '": "')));
});

test('review 7: a folded chip is a named group that takes the keyboard, and points to the tip only while its words show there', () => {
  const element = () => { const attrs = new Map(); return { attrs, style: {}, hidden: false, offsetWidth: 80, setAttribute: (k, v) => attrs.set(k, String(v)), getAttribute: k => (attrs.has(k) ? attrs.get(k) : null), removeAttribute: k => attrs.delete(k),
    getBoundingClientRect: () => ({ left: 10, bottom: 40 }), contains: () => false }; };
  let tip = null;
  const panel = { querySelector: () => tip, appendChild: child => { tip = child; } };
  const ctx = load([['showTip', '10b-presenter-states.js']], { document: { createElement: element, addEventListener() {}, removeEventListener() {} }, innerWidth: 390, Math });
  const states = { tipFor: null, tipOff: null, showTip: ctx.showTip };
  const a = Object.assign(element(), { title: 'Audience window offline' }), b = Object.assign(element(), { title: 'Black screen' });
  states.showTip(panel, a);
  assert.equal(a.getAttribute('aria-describedby'), 'presenterStateTip');
  assert.equal(tip.id, 'presenterStateTip');
  assert.equal(tip.getAttribute('role'), 'tooltip');
  states.showTip(panel, b);
  assert.equal(a.getAttribute('aria-describedby'), null, 'the chip whose words no longer show');
  assert.equal(b.getAttribute('aria-describedby'), 'presenterStateTip');
  states.showTip(panel, null);
  assert.equal(b.getAttribute('aria-describedby'), null, 'the tip hidden: no chip points to it');
  const fold = sourceOf('fold', '10b-presenter-states.js');
  assert.match(fold, /if \(chip\.title\) \{ chip\.tabIndex = 0; chip\.setAttribute\('role', 'group'\); \}/, 'a focusable folded chip has a role (named by its title)');
  assert.match(fold, /\['title', 'tabindex', 'role', 'aria-describedby'\]\.forEach\(name => chip\.removeAttribute\(name\)\)/, 'an unfolded chip loses them again');
});
