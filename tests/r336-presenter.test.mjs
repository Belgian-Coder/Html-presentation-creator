// Round 336, presenter and copies: keys on presenter buttons, held keys, a hold with a second window, lower thirds, screens,
// the coach's pace, review drafts, the private preview, Stream Deck pictures, operator cues, the microphone test.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo, sourceOf, uiText } from './helpers.mjs';

const no = () => false;
/** keyTakenFirst with everything before the focused control saying "not mine". */
function keys(active) {
  return load(['keyTakenFirst'], {
    projectorCheck: { isOpen: no }, techCheckKey: no, editorIsOpen: no, deck: { classList: { contains: no } }, phoneSlideView: { isOpen: no }, narratedPlay: { onKey: no }, audienceIsHeld: no,
    sync: { kind: {} }, hasPresenterView: no, talkEnd: { onKey: no }, slideNumberEntry: { digits: '' }, textEditor: { isTyping: no }, presenterFieldKey: no, settingsPanelKey: no,
    presenterSearchKey: no, presenterMoreKey: no, readAloud: { readsWords: no }, document: { activeElement: active },
  }).keyTakenFirst;
}
/** A focused element that matches a selector list naming `part`. */
const inside = part => ({ matches: selector => selector.includes(part), closest: () => null });
const press = key => ({ key, code: key, preventDefault() {} });

test('Enter on a button of the rehearsal sheet, the status strip, Extra windows, Back to and a message presses it', () => {
  for (const part of ['.rehearsal-sheet button', '.presenter-room', '.presenter-window-pop', '.qa-return', '.toast button'])
    assert.equal(keys(inside(part))(press('Enter')), true, part);
  assert.equal(keys(inside('.toast button'))(press(' ')), false, 'Space is let go by a message button');
  assert.equal(keys(inside('.presenter-window-pop select'))(press('ArrowDown')), true, 'a list takes its arrows');
});

test('a held tool key or B toggles once', () => {
  const did = [];
  const { toolKey, commandKey } = load(['toolKey', 'commandKey'], {
    isKey: (event, name) => event.name === name, pointerTools: { toggleSpotlight: () => did.push('spot'), resize: () => did.push('bigger') },
    setBlank: () => did.push('blank'), isBlank: no, isWhite: no, updatePresenterView() {},
  });
  toolKey({ name: 'spotlight', repeat: true });
  assert.equal(commandKey({ name: 'blank', repeat: true, preventDefault() {} }), true);
  assert.deepEqual(did, []);
  toolKey({ name: 'bigger', repeat: true });
  assert.deepEqual(did, ['bigger']);
});

test('Delete the rehearsals names the voice recordings it takes with it', () => {
  const source = sourceOf('renderView', '10-rehearsal-view.js');
  assert.match(source, /some\(run => run\.audio && !inFile\.has\(run\.audio\)\)/);
  assert.match(source, /'rehearse\.confirmClearVoice' : 'rehearse\.confirmClear'/);
  assert.match(uiText('rehearse.confirmClearVoice'), /voice recordings/);
});

test('after a reload the message says that voice and coach have stopped', () => {
  const resume = audio => {
    const said = [];
    const { resumeAfterReload } = load([['resumeAfterReload', '10-rehearsals.js']], {
      currentScene: () => ({ dataset: { name: 'a' } }), state: { step: 0 }, presenterTimer: { elapsedMs: () => 0 }, performance: { now: () => 0 },
      storage: { write() {} }, CONFIG: { storageKeys: {} }, ui: key => key, showToast: text => said.push(text),
    });
    resumeAfterReload.call({ allowed: () => true, saved: () => [], stored: () => [], takeBackVisit() {}, renderButton() {} }, { run: { kind: 'rehearsal', slides: {}, audio } });
    return said[0];
  };
  assert.equal(resume('rec-1'), 'rehearse.resumed rehearse.resumedNoVoice');
  assert.equal(resume(undefined), 'rehearse.resumed');
});

test('upright phone remote: the pad keeps the screen\'s height and a new slide starts its notes at the top', () => {
  assert.match(readRepo('src/css/phone-remote.css'), /@media not all and \(orientation: landscape\)[^{]*\{ \.remote-page \[data-screen="pad"\]:not\(\[hidden\]\) \{ height:/);
  const parts = {}, find = selector => parts[selector] ||= { scrollTop: 0, replaceChildren() {}, setAttribute() {} };
  const { renderState } = load([['renderState', '12d-phone-remote-pad.js']], { ui: key => key, markInterface() {}, document: { createElement: () => ({}) } });
  const pad = { element: { querySelector: find }, pulse: { index: 0 }, buzzed: {}, renderClock() {} };
  find('.remote-notes').scrollTop = 80;
  renderState.call(pad, { index: 0 });
  assert.equal(find('.remote-notes').scrollTop, 80, 'the same slide keeps its place');
  renderState.call(pad, { index: 1 });
  assert.equal(find('.remote-notes').scrollTop, 0);
});

test('the coach measures silences in talk time: a paused clock is no long pause', () => {
  let talk = 0, wall = 0;
  const presenterTimer = { paused: false, elapsedMs: () => talk };
  const { rehearsalCoach } = load(['rehearsalCoach'], { presenterTimer, performance: { now: () => wall }, rehearsals: { place: { name: 'a' } }, CONFIG: { coach: { longPauseMs: 5000 } }, coachWords: text => text.split(' ') });
  Object.assign(rehearsalCoach, { listening: true, slides: {}, recent: [], heardAt: 0, renderHint() {} });
  talk = wall = 1000;
  rehearsalCoach.heard('one two', '');
  presenterTimer.paused = true;
  wall += 180000;
  rehearsalCoach.heard('said during the break', '');
  presenterTimer.paused = false;
  talk = 2000;
  wall += 1000;
  rehearsalCoach.heard('three', '');
  assert.equal(rehearsalCoach.slides.a.pauses, 0);
  assert.equal(rehearsalCoach.slides.a.words, 3);
});

test('a second window counts as an audience for the hold chip and the Esc guard', () => {
  const windows = [{ view: 'second' }];
  const { presenterStates } = load([['presenterStates', '10b-presenter-states.js']], {
    audienceHold: { on: true, message: '' }, audienceConnection: { status: () => 'closed' }, soloMirror: no, qaPreview: { isOpen: no }, ui: key => key,
    extraWindows: { alive: () => windows, isAudienceOutput: item => item.view === 'second' },
  });
  assert.equal(presenterStates.room(), 'held');
  assert.equal(presenterStates.holdWords(), 'presenter.heldNoMessage');
  assert.equal(presenterStates.holdShortWords(), 'states.short.held');
  windows.length = 0;
  assert.equal(presenterStates.holdWords(), 'states.holdNoWindow');
  assert.match(sourceOf('running', '09-controls-keys.js'), /extraAudienceOpen\(\)/);
});

test('lower thirds wait while the audience is held and come at the release', () => {
  const shown = [], state = { currentIndex: 1 }, audienceHold = { on: true };
  const { broadcastOverlay } = load(['broadcastOverlay'], {
    DECK_ID: 'test', sync: {}, state, audienceHold, scenes: ['A', 'B', 'C'], titleOf: title => title, speakers: { of: () => '' }, isBackupSlide: no, talkPosition: index => index,
  });
  Object.assign(broadcastOverlay, { lastIndex: 0, options: { auto: 'chapter' }, loadOptions() {}, windows: () => [{}], linesFor: (index, custom) => [index, custom], show: lines => shown.push(lines) });
  broadcastOverlay.check();
  broadcastOverlay.fromCue({ index: 1, cue: { text: 'Anna' } });
  assert.deepEqual(plain(shown), []);
  audienceHold.on = false;
  broadcastOverlay.check();
  assert.deepEqual(plain(shown), [[1, 'Anna']]);
});

test('"Leave where it is" is kept for the audience window', () => {
  let stored = {};
  const { screenPlacement } = load(['screenPlacement', 'chooseScreen'], { CONFIG: { storageKeys: {} }, storage: { read: () => stored, write: (key, value) => { stored = value; } } });
  Object.assign(screenPlacement, { details: { screens: [{ isInternal: true }, { isInternal: false }] }, names: ['Laptop', 'Projector'], currentIndex: () => 0 });
  assert.equal(screenPlacement.targetOf(''), 1);
  screenPlacement.remember('', '');
  assert.equal(screenPlacement.targetOf(''), -1);
  assert.equal(screenPlacement.targetOf('', true), 1, 'asked by the person: it moves');
});

test('a review comment half typed stays with its slide', () => {
  let name = 'a';
  const { keepDraft } = load([['keepDraft', '22b-review.js']]);
  const review = { slideName: () => name, draft: 'about a', draftSlide: 'a', drafts: {} };
  name = 'b';
  keepDraft.call(review);
  assert.equal(review.draft, '');
  name = 'a';
  keepDraft.call(review);
  assert.equal(review.draft, 'about a');
});

test('another tab of the review copy saves comments: this tab reads them', () => {
  const did = [];
  const { handleStorageChange } = load(['handleStorageChange'], {
    settingsPanel: { isOpen: no }, hasEditor: no, editorIsOpen: no,
    storage: { forget() {}, memory: new Map() }, clicker: {}, CONFIG: { storageKeys: {} }, colorSettings: {},
    reviewMode: { bar: {}, storageKey: part => 'x-review.' + part, loadSaved: () => did.push('load'), refresh: () => did.push('draw') },
  });
  handleStorageChange({ key: 'x-review.comments' });
  assert.deepEqual(did, ['load', 'draw']);
});

test('Next, Back and a slide choice from the screen, a phone or a device close the private preview', () => {
  let closed = 0, open = true;
  const { closePrivatePreview } = load(['closePrivatePreview'], { hasPresenterView: () => true, qaPreview: { isOpen: () => open, closeAll: () => { closed++; open = false; } } });
  closePrivatePreview();
  closePrivatePreview();
  assert.equal(closed, 1);
  assert.match(sourceOf('wirePresenterTools'), /presenter-nav-next'\)\.forEach\(button => button\.addEventListener\('click', closePrivatePreview\)\)/);
  assert.match(sourceOf('receive', '12d-phone-remote.js'), /closePrivatePreview\(\)/);
  assert.match(sourceOf('run', '12e-hid-devices.js'), /closePrivatePreview\(\)/);
  assert.match(sourceOf('press', '12e-stream-deck.js'), /closePrivatePreview\(\)/);
});

test('Stream Deck keys are drawn again after the editor closes', () => {
  let editing = true;
  const drawn = [];
  const { hidDevices } = load(['STREAM_DECK_DEFAULT_KEYS', 'hidDevices'], {
    scenes: [{}], mainSlideCount: 1, editorIsOpen: () => editing, settingsPanel: { isOpen: no }, streamDeck: { update: (entry, changed, edited) => drawn.push(edited) },
  });
  hidDevices.entries = [{ kind: 'streamdeck' }];
  hidDevices.update();
  editing = false;
  hidDevices.update();
  hidDevices.update();
  assert.deepEqual(drawn, [false, true, false]);
});

test('operator log: a cue jumped past after its stand by is missed', () => {
  const noted = [];
  const { operatorDesk } = load(['operatorDesk'], { DECK_ID: 'test' });
  operatorDesk.note = (item, event) => noted.push(event);
  operatorDesk.moved({ id: 'c', cue: {} }, 'standby', 'done');
  assert.deepEqual(noted, ['missed']);
});

test('microphone test: this computer is checked first, and speech over the internet is said', async () => {
  const said = [];
  const liveCaptions = { on: false, isSupported: () => true, machine: { local: 'unsupported' }, checkLocal: async () => { said.push('checked'); } };
  const { toggleTest } = load([['toggleTest', '16-microphone.js']], { liveCaptions, ui: key => key, setTimeout: () => 0, releaseMicrophone() {}, listenToLevel: () => () => {} });
  const box = { isConnected: true, closest: () => null, querySelector: () => ({ style: { setProperty() {} } }) };
  await toggleTest.call({ test: null, renderPickers() {}, preview: (where, text) => said.push(text), list: async () => {}, open: async () => ({}), listenOnce: () => said.push('listen'), stopTest() {} }, box);
  assert.deepEqual(said.slice(-3), ['checked', 'mic.saySomething captions.state.server', 'listen']);
});

test('the notebook keeps the last words when the page is left', () => {
  assert.match(sourceOf('build', '16c-notebook.js'), /addEventListener\('pagehide', \(\) => \{ if \(this\.isOpen\(\)\) this\.flushNote\(\); \}\)/);
});
