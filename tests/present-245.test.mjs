// Round 245 slides and presenting: the status strip for the room (S1, S2, S3), Esc with any audience window (S4), the bridge line (S5, S6, S7),
// the private search's notes outside the listbox and its English labels (S8, S9), the part headers (S10) and the rehearsal ghost. The browser part is ui_flows present245.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, sourceOf, readRepo as read } from './helpers.mjs';

const texts = read('src/data/ui-texts.html');

test('S1 S2: one status strip above the slide holds the hold message once; nothing of it lies over the slide or the Next picture', () => {
  const html = sourceOf('presenterPanelHtml');
  assert.match(html, /presenterRoomHtml\(\) \+ presenterNotesHtml\(\)/);
  assert.doesNotMatch(sourceOf('presenterNextHtml'), /presenterStatesHtml/);
  assert.match(sourceOf('presenterRoomHtml'), /class="presenter-room"><span class="presenter-room-tag" hidden><\/span>' \+ readyLight\.html\(\) \+ presenterStatesHtml\(\)/);
  assert.equal(sourceOf('frameHtml', '10b-presenter-live.js').match(/'(.*)'/)[1], '<div class="presenter-live-frame" aria-hidden="true" hidden></div>');   // (the ring only: no tag, corner picture or words over the slide)
  assert.doesNotMatch(read('src/js/12b-hold-log.js'), /presenter-hold-said/);
  const css = (read('src/css/presenter.css') + read('src/css/presenter-side.css'));
  assert.doesNotMatch(css, /presenter-live-held|presenter-live-tag|data-blank-label|data-white-label/);
  assert.match(css, /\.presenter-room > \.presenter-esc-chip \{ position: absolute;/);   // ("Esc again" at the strip's end, not over the slide)
  const phone = (read('src/css/presenter-phone-qa.css') + read('src/css/presenter-phone-tablet.css'));
  assert.match(phone, /grid-template-rows: var\(--pv-strip-row\) var\(--pm-h\) auto minmax\(140px, 1fr\); grid-template-areas: "room" "slide" "side" "notes";/);   // (round 292: the notes row keeps 140 px at least; the 22vh slide gives it its room, ui_flows r292a T9 measures 120 px clear of the bar, present250 S9 that the side column needs no scrolling)
  assert.match(phone, /grid-template-rows: var\(--pv-strip-row\) var\(--pm-h\) minmax\(0, 1fr\); grid-template-areas: "room side" "slide side" "notes side";/);
  assert.match(phone, /\.presenter-room \{ grid-area: 3 \/ 1 \/ 4 \/ -1; \}/);
  assert.match(read('src/js/09-controls-keys.js'), /presenter\.panel\.querySelector\('\.presenter-room'\)/);
});

test('S3: the hold chip says whether an audience window shows it; HELD only with an audience window', () => {
  const words = ({ status, solo = false, message = '' }) => {
    const { presenterStates } = load([['presenterStates', '10b-presenter-states.js']], { audienceHold: { on: true, message }, audienceConnection: { status: () => status }, soloMirror: () => solo, qaPreview: { isOpen: () => false }, ui: (key, values) => key + (values ? JSON.stringify(values) : '') });
    return [presenterStates.holdWords(), presenterStates.room()];
  };
  assert.deepEqual(words({ status: 'closed' }), ['states.holdNoWindow', '']);
  assert.deepEqual(words({ status: 'connected' }), ['presenter.heldNoMessage', 'held']);
  assert.deepEqual(words({ status: 'connected', message: 'Back at 11' }), ['presenter.heldSays{"message":"Back at 11"}', 'held']);
  assert.deepEqual(words({ status: 'closed', solo: true }), ['states.holdSolo', '']);
  assert.match(texts, /"states\.holdNoWindow": "Hold screen on \(no audience window\)"/);
});

test('S4: Esc asks twice while any audience window is open, answering or not', () => {
  for (const [status, open] of [['closed', false], ['connecting', true], ['not-responding', true], ['other-slide', true], ['connected', true]]) {
    const { audienceWindowOpen } = load(['audienceWindowOpen'], { hasPresenterView: () => true, audienceConnection: { status: () => status } });
    assert.equal(audienceWindowOpen(), open, status);
  }
  const { audienceWindowOpen } = load(['audienceWindowOpen'], { hasPresenterView: () => false, audienceConnection: { status: () => 'connected' } });
  assert.equal(audienceWindowOpen(), false);
});

test('S5: the bridge line takes a written transition (a notes line that starts with →), else nothing', () => {
  const { bridgeSentence } = load(['firstNoteLine', 'bridgeSentence']);
  assert.equal(bridgeSentence(['Some notes.', '→ Which brings us to the numbers.']), 'Which brings us to the numbers.');
  assert.equal(bridgeSentence(['  ->   So, the money. ']), 'So, the money.');
  assert.equal(bridgeSentence(['Press → to start.', 'Nothing else.']), '');   // (an arrow inside a line is no transition)
  assert.equal(bridgeSentence([]), '');
  const long = bridgeSentence(['→ ' + 'word '.repeat(80)]);
  assert.ok(long.length <= 201 && long.endsWith('…'), long);
});

test('S5 S6 S7: the bridge line: the time as a chip, "After this slide:" while clicks are left, a title with separators', () => {
  const run = (left, ownLines, nextLines) => {
    const line = { innerHTML: '', title: '', hidden: false, classList: { on: false, contains() { return this.on; }, toggle(name, on) { this.on = on; } } };   // (round 246: the line is lit when its bridge is due)
    const scene = lines => ({ querySelector: () => (lines ? { lines } : null) });
    const context = load(['isBridgeLine', 'bridgeDue', 'drawNextWords'], {
      stepsOf: () => 0, timePlan: { durationMs: () => 0 }, paceTracker: { spentOn: () => 0 }, presenterTimer: { initialized: false }, CONFIG: { presenter: { bridgeDueMs: 5000 } },
      talkEnd: { element: null }, scenes: [scene(ownLines), scene(nextLines)], nextSlideIndex: () => 1, isBackupSlide: () => false,
      notesLinesOf: notes => (notes ? notes.lines : []), bridgeSentence: lines => ((lines.find(l => l.startsWith('→')) || '').slice(2)), firstNoteLine: text => text.split('. ')[0],
      chapterPlanFrom: () => ({ title: 'Intro', ms: 65000, same: true }), formatMinutesSeconds: () => '1:05', ui: (key, values) => (key === 'presenter.chapterLeft' ? values.time + ' planned left in this chapter' : key === 'presenter.afterThisSlide' ? 'After this slide:' : key),
      escapeHtml: text => text, slideWordsHtml: text => text, slideLangOf: () => 'en', speakers: { any: () => false, handoffAfter: () => null },
    });
    context.drawNextWords({ querySelector: () => line }, 0, left);
    return line;
  };
  const plain = run(0, ['Own notes.'], ['Next notes. More.']);
  assert.equal(plain.innerHTML, '<span class="presenter-next-plan">1:05 planned left in this chapter</span><q>Next notes</q>');
  assert.equal(plain.title, '1:05 planned left in this chapter · Next notes');   // (S7: never "chapterNext notes" run together)
  const clicks = run(3, ['Own notes.'], ['Next notes.']);
  assert.match(clicks.innerHTML, /<span class="presenter-next-after">After this slide:<\/span><q>Next notes\.?<\/q>/);
  assert.equal(clicks.title, '1:05 planned left in this chapter · After this slide: Next notes.');
  const bridged = run(0, ['Own notes.', '→ On to the money'], ['Next notes.']);
  assert.match(bridged.innerHTML, /<q class="is-bridge">On to the money<\/q>/);
  const panel = read('src/css/presenter-panel.css');
  assert.match(panel, /\.presenter-next-words \{[^}]*-webkit-line-clamp: 2;[^}]*height: calc\(2em \* 1\.35\);/);   // (two lines where there is room, its height kept)
  assert.match(panel, /\.presenter-next-words\[hidden\] \{ visibility: hidden; \}/);
  assert.match(panel, /\.presenter-next-plan \{ display: inline-block;[^}]*border-radius: var\(--r-pill\);/);
});

test('S8 S9: the private search keeps its notes outside the listbox, closes the list without matches, and marks its English labels', () => {
  const setUp = sourceOf('setUp', '11b-private-preview.js');
  assert.match(setUp, /'<p class="qa-empty" hidden><\/p>' \+[^\n]*\n\s*'<div class="qa-results" id="qaResults" role="listbox"/);
  const results = sourceOf('renderResults', '11b-private-preview.js');
  assert.match(results, /input\.setAttribute\('aria-expanded', String\(!searched \|\| count > 0\)\);/);
  assert.doesNotMatch(results + sourceOf('renderAll', '11b-private-preview.js'), /list\.innerHTML = '<p|addNode\(list, 'p', 'qa-empty'/);
  assert.match(results, /'<small><span' \+ english \+ '>' \+ escapeHtml\(ui\('qa\.foundIn_' \+ match\.kind\)\) \+ ' ·<\/span> '/);
  assert.match(results, /const english = slidesNotEnglish\(\) \? ' lang="en"' : '';/);
});

test('S10: the bridges part names audienceConnection among the names it uses', () => {
  assert.match(read('src/js/10-presenter-bridges.js').split('\n')[1], /^\/\/@ uses: .*\baudienceConnection\b.*\(from .*12-checks/);
});

test('the rehearsal ghost: the run\'s time before this slide, the difference in words, the run named by its day', () => {
  const { ghostArrivalMs, ghostDeltaText, ghostRunName } = load(['ghostArrivalMs', 'ghostDeltaText', 'ghostRunName'], { formatMinutesSeconds: s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'), ui: (key, values) => key + (values ? ' ' + Object.values(values).join(' ') : '') });
  const slides = { a: { ms: 1000 }, b: { ms: 30000 }, c: { ms: 45000 }, d: { ms: 20000 } };
  assert.equal(ghostArrivalMs(['a', 'b', 'c', 'd'], slides, 'a'), 0);
  assert.equal(ghostArrivalMs(['a', 'b', 'c', 'd'], slides, 'c'), 31000);
  assert.equal(ghostArrivalMs(['a', 'c', 'd'], slides, 'd'), 46000);   // (a talk version without b: only the slides of this talk count)
  assert.equal(ghostArrivalMs(['a', 'b', 'x'], slides, 'x'), null);   // (the run never showed x)
  assert.equal(ghostArrivalMs(['a', 'b'], slides, 'c'), null);   // (not in this talk)
  assert.equal(ghostDeltaText(40000), '+0:40');
  assert.equal(ghostDeltaText(-72000), '−1:12');
  assert.equal(ghostDeltaText(3000), '0:00');
  const now = new Date(2026, 11, 14, 15, 0).getTime();
  assert.equal(ghostRunName(new Date(2026, 11, 14, 9, 0).getTime(), now), 'presenter.ghostToday');
  assert.equal(ghostRunName(new Date(2026, 11, 13, 22, 0).getTime(), now), 'presenter.ghostYesterday');
  assert.equal(ghostRunName(new Date(2026, 11, 8, 10, 0).getTime(), now), 'presenter.ghostDay Tuesday');
  assert.equal(ghostRunName(new Date(2026, 11, 3, 10, 0).getTime(), now), 'presenter.ghostDate Dec 3');
  for (const key of ['presenter.ghost', 'presenter.ghostReady', 'presenter.ghostTip', 'presenter.ghostToday', 'presenter.ghostYesterday', 'presenter.ghostDay', 'presenter.ghostDate']) assert.ok(texts.includes('"' + key + '"'), key);
  assert.match(sourceOf('presenterTopHtml'), /'<div class="presenter-ghost-wrap" hidden><div class="presenter-ghost" hidden><\/div><button type="button" class="presenter-ghost-skip" data-ui="presenter.ghostSkip" hidden><\/button><\/div>'/);
  assert.match(sourceOf('drawLine', '10b-presenter-glance.js'), /this\.refresh\(panel\);\s*if \(panel\.ghostRun === undefined\) \{ panel\.ghostRun = this\.current\(panel\); line\.hidden = !panel\.ghostRun;/);   // (chosen again only when a run is kept, never by Start or Next)
});

test('the planned total returns when the current version loses its rehearsal', () => {
  const { drawLine } = load([['drawLine', '10b-presenter-glance.js']], {
    state: { currentIndex: -1 }, ui: key => key,
  });
  const classes = new Set();
  const sub = {
    classList: {
      add: key => classes.add(key),
      toggle: (key, on) => on ? classes.add(key) : classes.delete(key),
    },
    appendChild: child => { child.parentElement = sub; },
  };
  const wrap = { classList: { add() {} }, querySelector: () => ({}) };
  const line = { parentElement: wrap };
  const panel = { querySelector: s => s === '.presenter-ghost' ? line : sub };
  for (const run of [null, {}, null, {}]) {
    panel.ghostRun = undefined;
    drawLine.call({ refresh() {}, current: () => run, clearSkip() {} }, panel);
    assert.equal(classes.has('has-ghost'), !!run);
  }
});
