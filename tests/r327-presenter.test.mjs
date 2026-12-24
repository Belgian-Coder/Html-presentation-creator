// Round 327: unit tests of presenter window fixes: Hold released with no audience window keeps the camera; the slide totals of the extra windows; the time won back in a version
// with its own order; the lines of the notes; Next and Back behind a black screen; an unknown clicker button; observers of a closed presenter view; Tech check without slides.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo, sourceOf } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const notesOfHtml = html => { const notes = parseDocument('').createElement('aside'); notes.innerHTML = html; return notes; };
const slideWithNotes = html => { const notes = notesOfHtml(html); return { querySelector: () => notes }; };
const MIXED = '<h3>Heading</h3><p data-sample="">Tip</p>loose words<blockquote>A quote</blockquote><ul><li>point</li></ul>';
const MIXED_LINES = ['Heading', 'loose words', 'A quote', 'point'];

test('sendSnapshot: with no audience window a camera running here stays here', () => {
  let asked = 0, other = null;
  const { sendSnapshot } = load(['sendSnapshot'], {
    picturePopout: { snapshot: () => null },
    currentScene: () => ({ classList: { contains: () => false } }), state: { step: 0, currentIndex: 0 }, stepsOf: () => 0, sendToPeer() {}, postToWindow() {}, peerWindow: () => other,
    isBlank: () => false, isWhite: () => false, holdForSnapshot: () => null, agenda: {}, isMotionForced: () => false, isCalmMotion: () => false, runSeed: {}, talkRoutes: { activeId: () => '' },
    runSkips: new Set(), deckLanguages: {}, slideComponents: { mediaPlaces: () => [] }, talkEnd: {}, effectRuns: { list: () => [], apply() {} }, breakTimers: { endTimes: () => [] }, adjustableValues: { changedList: () => [] },
    liveCamera: { snapshot: () => { asked++; return null; } }, colorSettings: { kept: () => ({}) }, storage: { read: () => null }, CONFIG: { storageKeys: {} }, pointerTools: { send() {} }, ink: { sendAll() {} },
  });
  sendSnapshot();
  assert.equal(asked, 0);
  other = {};
  sendSnapshot();
  assert.equal(asked, 1);
});

/** The words the counters use, and a talk version of 4 slides out of 10 main slides and 2 backup slides. */
const counters = index => ({
  ui: (key, values = {}) => key + ' ' + Object.values(values).join('/'), mainSlideCount: 10, talkLength: () => 4, isBackupSlide: at => at >= 10,
  slideNumberText: at => (at >= 10 ? 'B' + (at - 9) : String(at + 1)), slideCounterText: at => 'Backup ' + (at - 9) + ' / 2', state: { currentIndex: index, step: 0 },
});

test('confidenceMonitor.refresh: the total is that of the talk version; a backup slide is named as the presenter view names it', () => {
  for (const [index, expected] of [[3, 'conf.slideOf 4/4'], [10, 'Backup 1 / 2']]) {
    let count = '';
    const { refresh } = load([['refresh', '12c-confidence-prompter.js']], Object.assign(counters(index), { currentScene: () => ({}) }));
    const stop = new Error('counted');
    assert.throws(() => refresh.call({ box: {}, colours: () => ({}), put: (name, value) => { if (name === 'count') { count = value; throw stop; } } }), /counted/);
    assert.equal(count, expected);
  }
});

test('prompter.refresh: the corner has the total of the talk version and changes with it on the same slide', () => {
  let total = 4;
  const stubs = Object.assign(counters(1), { DECK_ID: 'd', currentScene: () => ({}), stepsOf: () => 0, notesOf: () => '', talkLength: () => total, audienceFlag: { state: () => '', render() {} }, formatMinutesSeconds: String });
  const { prompter } = load(['prompter'], stubs);
  const where = {};
  Object.assign(prompter, { box: { querySelector: selector => (selector === '.pt-where' ? where : {}), clientWidth: 1, clientHeight: 1 }, body: {}, settings: {}, shown: {}, showPassage() {}, measure() {}, stale: () => false });
  prompter.refresh();
  assert.equal(where.textContent, 'prompter.where 2/4/0');
  total = 3;
  prompter.refresh();
  assert.equal(where.textContent, 'prompter.where 2/3/0');
  stubs.state.currentIndex = 11;
  prompter.refresh();
  assert.equal(where.textContent, 'Backup 2 / 2');
});

test('operatorDesk.payload: the total of the talk version, and words of its own for a backup slide', () => {
  const slide = index => load([['payload', '12c-operator-desk.js']], Object.assign(counters(index), {
    scenes: Array.from({ length: 12 }, () => ({})), stepsOf: () => 0, nextSlideIndex: () => -1, slideHeadingOf: () => 'H', titleOf: () => 'H', audienceHold: {}, productionCues: {},
  })).payload.call({ items: [], log: [] }).slide;
  assert.equal(slide(3).total, 4);
  assert.equal(slide(3).words, '');
  assert.equal(slide(10).words, 'Backup 1 / 2');
});

test('timeRecovery.recoveredMs: in a version with its own order, on a skipped slide outside it, the furthest slide counts', () => {
  const scenes = ['a', 'b', 'c', 'skipped'].map(name => ({ dataset: { name }, hasAttribute: key => name === 'skipped' && key === 'data-skip' })), [, b] = scenes;
  const { recoveredMs } = load(['runShowOrder', ['recoveredMs', '10b-presenter-recovery.js']], {
    scenes, mainSlideCount: 4, runSkips: new Set([b]), talkRoutes: { active: { slides: ['c', 'a', 'b'], order: true } }, paceTracker: { planSlide: () => 3, furthestIndex: 0 }, timePlan: { seconds: [10, 20, 30, 40] },
  });
  assert.equal(recoveredMs(), 20000);
});

test('notesLinesOf: headings, quotes, lists and loose words are lines; a starter tip is not', () => {
  const { notesLinesOf } = load(['notesLinesOf']);
  assert.deepEqual(plain(notesLinesOf(notesOfHtml(MIXED))), MIXED_LINES);
});

test('phoneRemoteHost.notesText: the phone gets every line of the notes', () => {
  const { notesText } = load([['notesText', '12d-phone-remote.js'], 'notesLinesOf']);
  assert.deepEqual(plain(notesText(slideWithNotes(MIXED))), MIXED_LINES);
});

test('earTalk.sentences: Listen reads every line of the notes, never a starter tip', () => {
  const { sentences } = load([['sentences', '10b-presenter-view-3.js'], 'notesLinesOf'], {
    readingText: { read: () => ({ html: '', title: '' }) }, document: { createElement: () => ({}) }, speechSentences: text => text.split('\n').map(line => ({ text: line })),
  });
  const notes = notesOfHtml(MIXED);
  const scene = { querySelector: () => notes, querySelectorAll: () => notes.querySelectorAll('p, li') };
  assert.deepEqual(plain(sentences.call({ words: () => [] }, scene)).map(sentence => sentence.text), MIXED_LINES);
});

test('speakers.openingLine: the first line of the notes, also a heading before a paragraph', () => {
  const { openingLine } = load([['openingLine', '10-speakers-cues.js'], 'notesLinesOf'], {
    document: parseDocument(''), notesOf: () => '<h3>Welcome all</h3><p>Then this</p>', scenes: [{}], CONFIG: { speakers: { openingLetters: 80 } },
  });
  assert.equal(openingLine(0), 'Welcome all');
});

test('Coming up: the tooltip takes the first line of the notes, whatever it is written in', () => {
  assert.match(readRepo('src/js/10b-presenter-upnext.js'), /noteTip = index => \{ const words = \(notesLinesOf\(/);
});

test('phoneRemoteHost.receive: Next or Back behind a black screen only shows the slide again', () => {
  for (const kind of ['next', 'back']) {
    const did = [];
    let black = true;
    const { receive } = load([['receive', '12d-phone-remote.js']], {
      remoteCodec: { action: () => ({ kind }) }, scenes: [], CONFIG: { stage: {} }, editorIsOpen: () => false, isBlank: () => black, setBlank: on => { black = on; did.push('blank ' + on); },
      presenterTimer: { initialized: false, init: () => did.push('clock') }, goNext: () => did.push('next'), goBack: () => did.push('back'), updatePresenterView() {},
    });
    const host = { sendState: () => did.push('state') };
    receive.call(host, '{"t":"x"}');
    assert.deepEqual(did, ['blank false', 'state']);
  }
});

test('presenter view: its Next and Back buttons show a black screen\'s slide again first', () => {   // (the rule itself: r328-review)
  const source = sourceOf('wirePresenterTools');
  assert.match(source, /'\.presenter-phone-back, \.presenter-nav-back', \(\) => moveUnlessBlank\(goBack\)/);
  assert.match(source, /'\.presenter-phone-next, \.presenter-nav-next', \(\) => moveUnlessBlank\(goNext\)/);
});

test('spotlightRemote.gestures: a button that is not Next or Back does nothing', () => {
  const ran = [];
  const { gestures } = load([['gestures', '12e-spotlight.js']], { hidDevices: { settings: () => ({}), run: name => ran.push(name) }, deviceLog: { add() {} } });
  gestures.call({}, {}, [{ type: 'tap', button: 'other' }, { type: 'tap', button: 'back' }]);
  assert.deepEqual(ran, ['back']);
});

test('upNextStrip.setUp: closing the view disconnects its observer, and a late frame does nothing', () => {
  let notify, frame, disconnected = 0, fitted = 0;
  const presenter = { cleanups: [], panel: null }, strip = { addEventListener() {} }, panel = { querySelector: () => strip };
  const { setUp } = load([['setUp', '10b-presenter-upnext.js']], {
    presenter, ResizeObserver: class { constructor(callback) { notify = callback; } observe() {} disconnect() { disconnected++; } }, requestAnimationFrame: run => { frame = run; },
  });
  presenter.panel = panel;
  setUp.call({ clear() {}, fit: () => fitted++ }, panel);
  notify([{ contentRect: { width: 10, height: 10 } }]);
  presenter.panel = null;
  presenter.cleanups.forEach(run => run());
  frame();
  assert.equal(disconnected, 1);
  assert.equal(fitted, 0);
});

test('the preview and the Chapters drawer disconnect their observers when the view closes', () => {
  assert.match(readRepo('src/js/10b-presenter-view-3.js'), /scaleNextSlidePreview\(true\)\); watch\.observe\(.*presenter\.cleanups\.push\(\(\) => watch\.disconnect\(\)\)/);
  assert.match(readRepo('src/js/11-presenter-drawers.js'), /placeChapters\(panel\)\); watch\.observe\(card\).*presenter\.cleanups\.push\(\(\) => watch\.disconnect\(\)\)/);
});

test('techCheck.captionsStep: a presentation without slides skips the step', async () => {
  const { captionsStep } = load([['captionsStep', '12-tech-check.js']], { liveCaptions: { on: true }, scenes: [], ui: key => key });
  const result = await captionsStep.call({ captionPreview: () => { throw new TypeError('no slide'); } });
  assert.equal(result.status, 'skip');
});
