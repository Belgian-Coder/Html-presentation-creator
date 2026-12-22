// Round 325: fixes of the start, settings and slide-list search (Undo of Reset, Easy reading, a previewed theme, a moved slide's name, ...).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

/** A stand-in for any element or object: every property and call gives another one; `own` holds what the test sets. */
function anything(own = {}) {
  const target = function () {};
  return new Proxy(target, {
    get(_, key) {
      if (key in own) return own[key];
      if (key === Symbol.toPrimitive) return () => '';
      if (key === 'then') return undefined;
      return (own[key] = anything());
    },
    set(_, key, value) { own[key] = value; return true; },
    apply: () => anything(),
  });
}

/** Browser storage as the page's `storage`. */
function fakeStorage(start = {}) {
  const kept = new Map(Object.entries(start));
  return { kept, read: key => (kept.has(key) ? JSON.parse(JSON.stringify(kept.get(key))) : null), write(key, value) { if (value === null) kept.delete(key); else kept.set(key, value); } };
}
const CONFIG = { storageKeys: { estimates: 'est', talkMinutes: 'mins', easyReading: 'easy', theme: 'theme', colors: 'colors', themeAuto: 'auto' } };

/** The Reset of the Talk page with a talk version presented that has times of its own; `editorDeck` (its talk length) stands for an open editor. */
function talkReset({ editorDeck = null } = {}) {
  const storage = fakeStorage({ est: { a: 30 }, 'est:short': { a: 10 }, ...(editorDeck ? { mins: 20 } : {}) });
  const file = { minutes: editorDeck, written: [] };
  let undo = null;
  const timePlan = {
    routeKey: id => 'est:' + id,
    reset() { storage.write('est', null); storage.write('est:short', null); },
    setMany(times) { const key = storage.read('est:short') ? 'est:short' : 'est'; storage.write(key, Object.assign(storage.read(key) || {}, times)); },
    load() {},
    talkMinutes: () => file.minutes || 0,
  };
  const names = ['resetTalk', 'talkChanged'];
  try { sourceOf('keptVersionTimes'); names.push('keptVersionTimes'); } catch (error) { /* older source */ }
  const context = load(names, {
    storage, timePlan, CONFIG, talkRoutes: { list: [{ id: 'short' }], active: { id: 'short' } }, ui: key => key, updatePresenterView() {},
    showToast: (text, x, action) => { undo = action.run; }, editorIsOpen: () => editorDeck !== null, deck: { dataset: { talkMinutes: '12' } },
    editor: { writeTalkMinutes: minutes => { file.minutes = minutes; file.written.push(minutes); }, writeEstimates() {} },
  });
  const panel = { extrasNow: () => [], extrasChanged: () => false, putExtras() {}, render() {}, markUndoToast() {}, keptVersionTimes: context.keptVersionTimes, talkChanged: context.talkChanged };
  return { storage, file, panel, reset: () => context.resetTalk.call(panel), undo: () => undo() };
}

test('Undo of Reset talk gives the full talk and each version their own browser times back', () => {
  const made = talkReset();
  made.reset();
  assert.equal(made.storage.kept.size, 0);
  made.undo();
  assert.deepEqual(plain(Object.fromEntries(made.storage.kept)), { est: { a: 30 }, 'est:short': { a: 10 } });
});

test('Reset talk with the editor open puts the talk length of the file back, and Undo the one before', () => {
  const made = talkReset({ editorDeck: 25 });
  made.reset();
  assert.equal(made.file.minutes, 12);
  made.undo();
  assert.equal(made.file.minutes, 25);
});

test('Easy reading uses High contrast also while matching the system, and a second press keeps the first theme to go back to', () => {
  const storage = fakeStorage({ auto: { light: 'Light', dark: 'Dark' } });
  let calm = false;
  const colorSettings = {
    auto: () => storage.read('auto'),
    name: () => (storage.read('auto') ? storage.read('auto').light : storage.read('theme')),
    chooseSide(name) { storage.write('auto', { ...storage.read('auto'), dark: name }); },
    useTheme(name) { storage.write('auto', null); storage.write('theme', name); },
    set() {},
  };
  const context = load(['easyReading'], {
    storage, CONFIG, colorSettings, calmMotion: { isOn: () => calm, set: on => { calm = on; } }, themeLibrary: { colorsOf: () => ({}) }, fontPairingTokens: () => ({}), FONT_PAIRINGS: [['x', 'Red Hat Text']], ui: key => key,
    settingsQuick: { easyOn: () => !!storage.read('easy') && calm && colorSettings.name() === 'High contrast' },
  });
  const panel = { themeState: () => [storage.read('theme'), null, storage.read('auto')], render() {}, undoToast() {}, putThemeState() {} };
  context.easyReading.call(panel);
  assert.equal(colorSettings.name(), 'High contrast');
  context.easyReading.call(panel);
  assert.deepEqual(plain(storage.read('easy')), { theme: [null, null, { light: 'Light', dark: 'Dark' }], calm: false });
});

test('A theme tried in New presentation goes back when From my notes takes the window\'s place', () => {
  let tried = null, click = null;
  const grid = anything({ whenClosed: null, whenReplaced: null, querySelectorAll: () => [] });
  const dialog = anything({ hidden: false, querySelector: selector => (selector === '.editor-template-grid' ? grid : anything({ querySelectorAll: () => [] })), querySelectorAll: () => [] });
  const strip = anything({ addEventListener: (type, run) => { if (type === 'click') click = run; }, querySelectorAll: () => [] });
  const stubs = {
    document: { createElement: tag => (tag === 'div' ? strip : anything()) }, ui: key => key, uiIcon: () => '', fitHeroTitles() {}, performance: { now: () => 0 }, setTimeout() {},
    colorSettings: { activeThemeName: () => 'Dark', tryOut: name => { tried = name; return () => { tried = null; }; } },
    themeLibrary: { usableNames: () => ['Dark', 'Light'], labelOf: name => name, demoHtml: () => '', colorsOf: () => ({}) },
    aiDeck: {}, requestAnimationFrame() {},
  };
  for (const name of ['editorCommands', 'editorWelcome', 'editorTour', 'editorHelp', 'editorNarration', 'layoutPreview', 'editorTouch', 'modalWindow']) stubs[name] = anything();
  const context = load(['addStarterThemes', ['openDialog', '17-editor-templates-dialog.js']], stubs);
  context.addStarterThemes.call({}, grid);
  click({ target: { closest: () => ({ dataset: { theme: 'Light' }, setAttribute() {} }) }, stopPropagation() {} });
  assert.equal(tried, 'Light');
  context.openDialog.call({ element: anything({ querySelector: () => dialog }), emptyGrid() {} }, 'From my notes');
  assert.equal(tried, null);
});

/** A slide with a name, in a list. */
const slide = name => ({ name, getAttribute: key => (key === 'data-name' ? name : null), setAttribute(key, value) { if (key === 'data-name') name = value; }, cloneNode: () => slide(name), hasAttribute: () => false });

test('A cut and pasted slide keeps its name, so links to it go on working', () => {
  const slides = [slide('pricing'), slide('end')];
  const context = load(['slugOf', 'freeSlideName', 'pasteSlides'], { editorTalkView: { joinCut() {} }, ui: key => key });
  const editor = {
    slideClipboard: [slide('pricing-3')], slideClipboardMemberships: [{ routes: [], optional: false }], selected: slides[1],
    modelScenes: () => slides, pickedSlides: () => null, edit: run => run(), dropOwnMarks() {}, stepAt() {}, select() {}, undoToast() {},
    insertSlide(source) { const made = source.cloneNode(); made.setAttribute('data-name', context.freeSlideName(source.getAttribute('data-name'), { querySelectorAll: () => slides })); slides.push(made); return made; },
  };
  context.pasteSlides.call(editor);
  assert.equal(slides[2].getAttribute('data-name'), 'pricing-3');
});

/** The moves a drop in the slide list makes: slides 1 to 4, `picked` picked, `from` dragged and dropped before `to` (4 = the end). */
function drop(picked, from, to) {
  const all = [slide('1'), slide('2'), slide('3'), slide('4')], handlers = [], moves = [];
  const list = { addEventListener: (type, run) => handlers.push([type, run]), querySelectorAll: () => [] };
  const item = at => ({ dataset: { index: String(at) }, contains: () => false, classList: { contains: () => false, add() {} }, offsetHeight: 20, getBoundingClientRect: () => ({ top: 0 }),
    querySelector: () => ({ offsetWidth: 10, cloneNode: () => ({ classList: { add() {} }, style: {}, dataset: {}, remove() {} }) }) });
  const context = load(['setUpSlideDrag'], { setTimeout() {}, slideChapters: {} });
  const editor = { modelScenes: () => all, pickedSlides: () => (picked ? picked.map(at => all[at]) : null), moveSlide: (scene, target) => moves.push(target), element: { appendChild() {} } };
  context.setUpSlideDrag.call(editor, list);
  const run = (type, at, clientY) => handlers.filter(([name]) => name === type).forEach(([, handler]) => handler({ target: { closest: () => item(at) }, clientY, preventDefault() {}, dataTransfer: { setData() {}, setDragImage() {} } }));
  run('dragstart', from, 0);
  run('drop', Math.min(to, 3), to > 3 ? 15 : 0);
  return moves.length;
}

test('Dropping picked slides where they already are moves nothing; a real move still moves', () => {
  for (const to of [1, 2, 3]) assert.equal(drop([1, 2], 1, to), 0, 'before slide ' + (to + 1));
  assert.equal(drop([2, 3], 2, 4), 0, 'past the end');
  assert.equal(drop([1, 2], 1, 0), 1);
  assert.equal(drop([0, 2], 0, 0), 1, 'picks with a gap are gathered');
  assert.equal(drop(null, 1, 2), 0);
  assert.equal(drop(null, 1, 4), 1);
});

test('Delete unfinished slides passes by the open slide without dropping its example lines', () => {
  const slides = [slide('a'), slide('b')].map(each => Object.assign(each, { isConnected: true })), left = [];
  const editor = { selected: slides[0], passing: false, modelScenes: () => slides, deleteSlide() {}, select(scene) { if (!this.passing && scene !== this.selected) left.push(this.selected); this.selected = scene; } };
  const context = load(['deleteUnfinished'], { editor, ui: key => key, showToast() {} });
  context.deleteUnfinished.call({ unfinishedSlides: () => [slides[1]], draw() {} });
  assert.deepEqual([left.length, editor.passing, editor.selected], [0, false, slides[0]]);
});

test('A first coach mark that is skipped closes the slide list it opened', () => {
  let closed = 0;
  const context = load(['showCoach'], {
    COACH_MARKS: [['.a', 'a'], ['.b', 'b']], editor: { isOpen: () => true }, editorTour: { firstVisible: () => null },
    editorCommands: { dockOf: () => ({ classList: { contains: () => false } }), openDock() {}, closeDock: () => closed++ },
  });
  const welcome = { openedDock: false, endCoach() {}, showCoach: context.showCoach };
  welcome.showCoach(0);
  assert.deepEqual([welcome.openedDock, closed], [false, 1]);
});

test('The first steps pill adds its page listeners once, however often it is drawn anew', () => {
  let added = 0;
  const names = [['update', '20e-editor-first-run.js']];
  try { sourceOf('listen', '20e-editor-first-run.js'); names.push(['listen', '20e-editor-first-run.js']); } catch (error) { /* older source */ }
  const context = load(names, {
    document: { createElement: () => anything({ dataset: {} }), addEventListener: () => added++ }, ui: key => key, uiIcon: () => '', escapeHtml: text => text, FIRST_RUN_STEPS: [], FIRST_RUN_SLIDES: 3, runSafely: (what, run) => run(),
    editor: { element: { querySelector: () => null }, modelScenes: () => [] },
  });
  const pill = { active: true, ended: () => false, listen: context.listen };
  context.update.call(pill);
  context.update.call(pill);
  assert.equal(added, 2);
});
