// Round 333 (round 17 search, slides and talk versions): picks after a rename and in a hidden line, the order of the undo steps, Change layout,
// Ctrl+Z behind a window, Fit my talk, keys after a click in the slide list, listeners of the slide list.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const classes = (...names) => { const set = new Set(names); return { contains: name => set.has(name), add: name => set.add(name), remove: name => set.delete(name) }; };
/** A slide stub with attributes. */
const slide = (name, attributes = {}) => {
  const own = { 'data-name': name, ...attributes };
  return {
    own, isConnected: true, classList: classes('scene'),
    getAttribute: key => (key in own ? own[key] : null), setAttribute(key, value) { own[key] = String(value); }, removeAttribute(key) { delete own[key]; }, hasAttribute: key => key in own,
    get attributes() { return Object.entries(own).map(([key, value]) => ({ name: key, value })); },
    cloneNode() { return slide(own['data-name'], { ...own }); },
  };
};
/** Anything: every property is anything, every call answers anything. */
const anything = (own = {}) => new Proxy(function () {}, {
  get: (target, key) => (key in own ? own[key] : key === Symbol.toPrimitive ? () => '' : anything()), set: (target, key, value) => { own[key] = value; return true; }, apply: () => anything(),
});

test('A renamed slide stays picked and its folded chapter folded; a pick of one slide never stands for the open one', () => {
  const folds = new Set(['intro']);
  const context = load(['renameLinks', 'renameInRecords', ['pickedSlides', '17-editor-panel-picks.js'], 'deleteSlide'], {
    remapSlideRefs: () => [], editorRoutes: { renameSlide() {}, dropMissing() {} }, slideChapters: { folds: () => folds, remember() {} }, ui: key => key, showToast() {}, editorLanguages: { headingOf: () => '' },
  });
  const slides = [slide('welcome'), slide('agenda'), slide('end')], gone = [];
  const editor = { selected: slides[0], slidePicks: new Set(['intro', 'agenda']), model: { getElementById: () => ({ getAttribute: () => null }) }, changedNodes: new Set(), modelScenes: () => slides.filter(one => !gone.includes(one)),
    edit: run => run(), detachSlide: scene => gone.push(scene), select() {}, undoToast() {}, pickedSlides: context.pickedSlides, chapterMarks: () => () => {} };
  context.renameLinks.call(editor, 'intro', 'welcome');
  assert.deepEqual([...editor.slidePicks].sort(), ['agenda', 'welcome']);
  assert.deepEqual([...folds], ['welcome']);
  editor.slidePicks = new Set(['lost', 'agenda']);
  assert.equal(context.pickedSlides.call(editor), null);
  context.deleteSlide.call(editor);
  assert.deepEqual(gone.map(one => one.own['data-name']), ['welcome'], 'the open slide goes, not the other pick');
});

test('Leftover example points go as a step before a slide is added, duplicated, pasted or imported, so the last step is the new slide', () => {
  const stubs = { ui: key => key, showToast() {}, announce() {}, setTimeout() {}, editorCanvas: { finishTyping() {} }, editorTalkView: { joinActive() {}, joinCopies() {}, joinCut() {} }, editorLayoutChip: { show() {} },
    editorRoutes: { dropMissing() {} }, editorTables: {}, editorLanguages: {}, colorSettings: {}, remapSlideRefs() {}, document: {} };
  const names = ['clearSamplesFirst', 'saySamplesGone', 'addSlide', 'duplicateSlide', 'pasteSlides', ['insertForeignSlides', '17-editor-panel.js']];
  const context = load(names, { ...stubs, runSafely: (what, run) => { if (!['data tables', 'languages'].includes(what)) run(); } });
  const runs = {
    addSlide: editor => editor.addSlide(slide('template-x')),
    duplicateSlide: editor => editor.duplicateSlide(),
    pasteSlides: editor => editor.pasteSlides(),
    insertForeignSlides: editor => editor.insertForeignSlides([slide('other')], {}, {}, { getElementById: () => ({ getAttribute: () => '' }) }),
  };
  for (const [name, run] of Object.entries(runs)) {
    const steps = [], open = slide('open', { samples: 'yes' }), copied = [];
    let toastStep = null;
    const editor = { selected: open, passing: false, model: { querySelectorAll: () => [], getElementById: () => null }, changedNodes: new Set(), slideClipboard: [slide('cut')], modelScenes: () => [open], selectedIndex: () => 0,
      pickedSlides: () => null, edit(change) { steps.push('new slides'); change(); }, insertSlide(source) { copied.push(source.own.samples); return slide('new'); }, takeFilesAlong() {}, dropOwnMarks() {}, stepAt() {}, closeDialog() {}, welcomeNewSlide() {},
      dropLeftoverSamples(scene) { if (!scene.own.samples) return 0; delete scene.own.samples; steps.push('examples'); return 1; },
      select(scene) { if (this.selected !== scene && !this.passing) this.dropLeftoverSamples(this.selected); this.selected = scene; },
      undoToast() { toastStep = steps[steps.length - 1]; } };
    for (const each of ['clearSamplesFirst', 'saySamplesGone', 'addSlide', 'duplicateSlide', 'pasteSlides', 'insertForeignSlides']) editor[each] = context[each];
    run(editor);
    assert.deepEqual(steps, ['examples', 'new slides'], name);
    if (toastStep) assert.equal(toastStep, 'new slides', name);
    if (name === 'duplicateSlide') assert.deepEqual(copied, ['yes'], 'the copy keeps the example points, as before');
  }
});

test('Duplicate while a text is being typed copies the slide with the new words, not the old one', () => {
  const before = slide('open'), after = slide('open', { words: 'typed' }), sources = [];
  const editor = { selected: before, changedNodes: new Set(), pickedSlides: () => null, clearSamplesFirst: () => 0, saySamplesGone() {}, edit: change => change(), insertSlide(source, at) { sources.push(source.own.words, at.own.words); return slide('new'); }, dropOwnMarks() {}, stepAt() {}, select() {}, undoToast() {} };
  const { duplicateSlide } = load(['duplicateSlide'], { ui: key => key, editorCanvas: { finishTyping() { editor.selected = after; } }, editorTalkView: { joinCopies() {} } });   // (the canvas puts a fresh slide in the place of the old one)
  duplicateSlide.call(editor);
  assert.deepEqual(sources, ['typed', 'typed']);
});

test('Example points go before the slides of an outline or a PowerPoint file come in', async () => {
  for (const [name, part] of [['insert', '17-editor-outline-build.js'], ['insert', '17-editor-office-import.js']]) {
    const steps = [], open = slide('open');
    const editor = { selected: open, history: [], modelAssets: () => ({}), modelScenes: () => [open], whenModelFree: async () => true, closeDialog() {}, clearSamplesFirst() { steps.push('examples'); return 1; }, saySamplesGone(gone) { steps.push('said ' + gone); },
      edit(change) { steps.push('new slides'); change(); }, insertSlide: () => slide('new'), select() {}, undoToast() {} };
    const { insert } = load([[name, part]], { editor, ui: key => key, runSafely: (what, run) => run(), countText: () => '', showToast() {}, CONFIG: { editor: {} }, writeAssetsOf() {}, editorCanvas: { finishTyping() {} }, editorRoutes: { dropMissing() {} },
      notesStart: { coverToFill: slides => ({ scene: null, slides }), showNotes() {} }, pastedTables: { keepPending() {} }, outlineLayouts: { linkAgenda() {} }, editorTalkView: { joinActive() {} } });
    await insert.call({ build: () => slide('new'), keepTables() {}, parse: () => ({}) }, [{}], { box: { isConnected: true, closest: () => ({ hidden: false }) } }, null, 'x.pptx');
    assert.deepEqual(steps, ['examples', 'new slides', 'said 1'], part);
  }
});

test('An example changed while the pictures of an import load is not replaced by it', async () => {
  for (const changed of [false, true]) {
    const detached = [], talks = [], open = slide('open');
    const editor = { selected: open, history: ['first'], modelAssets: () => ({}), modelScenes: () => [open], whenModelFree: async () => { if (changed) editor.history.push('typed'); return true; }, closeDialog() {}, clearSamplesFirst: () => 0, saySamplesGone() {},
      edit: change => change(), insertSlide: () => slide('new'), detachSlide: scene => detached.push(scene), select() {}, undoToast() {},
      model: { title: '', documentElement: { setAttribute() {} }, querySelector: () => ({ getAttributeNames: () => [] }), getElementById: () => ({ removeAttribute() {} }) }, dropTalkBlocks() {}, startTalk() { talks.push('new talk'); }, bindNewTalk() {} };
    const { insert } = load([['insert', '17-editor-office-import.js']], { editor, ui: key => key, runSafely: (what, run) => run(), countText: () => '', showToast() {}, CONFIG: { editor: {} }, writeAssetsOf() {}, editorCanvas: { finishTyping() {} }, editorRoutes: { dropMissing() {} }, editorTalkView: { joinActive() {} }, editorLanguages: { originalCode: () => 'en' }, notesLanguageOf: () => 'nl' });
    await insert.call({ build: () => slide('new'), keepTables() {} }, [{}], { box: { isConnected: true, closest: () => ({ hidden: false }) } }, null, 'x.pptx', true);
    assert.equal(detached.length, changed ? 0 : 1);
    assert.equal(talks.length, changed ? 0 : 1, 'the example that gives way is another talk (its own id), one that stays is not');
  }
});

/** The lines of a slide list. */
const listOf = (lines, hides) => ({ classList: classes(...(hides ? ['hides-off-version'] : [])), children: lines.map(names => ({ classList: classes(...names) })) });

test('Picked slides that the list hides are let go, and the arrow keys pass the hidden lines', () => {
  const slides = ['a', 'b', 'c', 'd'].map(name => slide(name));
  const view = { hide: true };
  const shownStep = (index, step) => { for (let at = index + step; at >= 0 && at < 4; at += step) if (!list.children[at].classList.contains('is-folded-away')) return at; return -1; };
  const list = listOf([['is-off-version'], ['is-off-version'], ['is-selected'], ['is-folded-away']], true);
  const context = load(['dropUnseenPicks', 'lineStep'], { editorTalkView: view, slideChapters: { shownStep } });
  const editor = { selected: slides[2], slidePicks: new Set(['a', 'b', 'c', 'd']), element: { querySelector: () => list } };
  const marks = [{ off: false }, { off: true }, { off: false }, { off: false }];
  assert.equal(context.dropUnseenPicks.call(editor, slides, ['', '', '', 'hidden'], marks), true);
  assert.deepEqual([...editor.slidePicks], ['a', 'c']);
  view.hide = false;   // (dimmed, not hidden: it can be seen, so it stays picked)
  editor.slidePicks = new Set(['b', 'c']);
  assert.equal(context.dropUnseenPicks.call(editor, slides, ['', '', '', ''], marks), false);
  assert.equal(context.lineStep.call(editor, -1, 1), 2, 'Home passes the left-out lines');
  assert.equal(context.lineStep.call(editor, 4, -1), 2, 'End passes the folded-away line');
});

/** A list of a layout: `inside` are the selector parts its ancestors answer to. */
const pointsList = (...inside) => {
  const list = { items: [], lastElementChild: { getAttribute: () => null }, closest: selector => (selector.split(',').some(part => inside.includes(part.trim())) ? {} : null), appendChild(point) { this.items.push(point); }, contains: () => false };
  return list;
};
const contentOf = (...lists) => ({ querySelector: selector => (selector === 'ul, ol' ? lists[0] || null : null), querySelectorAll: selector => (selector === 'ul, ol' ? lists : []), append() {} });

test('Extra points never go into a map, a line chart, an equation or the notes; a checklist takes them', () => {
  const context = load(['pointList', 'roomOf'], {});
  const room = list => context.pointList.call({ layoutContent: () => contentOf(...list) }, {});
  for (const inside of ['.speaker-notes', 'table', '[class*="fx-"]']) assert.equal(room([pointsList(inside)]), null, inside);
  const checklist = pointsList('[class*="fx-"]', '.fx-checklist'), plainList = pointsList();
  assert.equal(room([checklist]), checklist);
  assert.equal(room([pointsList('.speaker-notes'), plainList]), plainList);
  const editor = { layoutContent: () => contentOf(pointsList('[class*="fx-"]')), layoutPieces: () => [], layoutGroups: () => [] };
  editor.pointList = context.pointList;
  const found = load(['roomOf'], { editor }).roomOf.call({ room: new WeakMap() }, {});
  assert.equal(found.extendable, false);
});

test('Change layout keeps the slide\'s own transition, also the usual one, and a Backup layout still makes a backup slide', () => {
  const context = load(['remakeSlide'], { editorTools: { isSampleElement: () => false, isUntouchedExample: () => false, closeClickGaps() {} }, editorLanguages: {}, editorCanvas: {}, designIdeas: {} });
  const remake = (old, made) => context.remakeSlide.call({ layoutContent: () => contentOf(), layoutPieces: () => [], layoutGroups: () => [], isSampleHeading: () => false, insertSlide: () => made,
    carryClicks() {}, pointList: () => null, layoutLeftovers: () => [], carryPictures: () => 0, carryNotes() {}, homelessNotes: () => [], templateScenes: () => [] }, Object.assign(old, { querySelector: () => null, querySelectorAll: () => [], classList: [] }), {});
  const made = () => Object.assign(slide('x', { 'data-transition': 'fade', 'data-backup': '' }), { querySelector: () => null, querySelectorAll: () => [] });
  const usual = remake(slide('one'), made()).made;
  assert.deepEqual([usual.getAttribute('data-transition'), usual.hasAttribute('data-backup')], [null, true]);
  assert.equal(remake(slide('two', { 'data-transition': 'zoom' }), made()).made.getAttribute('data-transition'), 'zoom');
});

test('Ctrl+Z does not change the talk behind a window that has no Done', () => {
  let undone = 0;
  const context = load(['windowAllowsUndo', 'onKeyDown'], { document: { activeElement: null }, settingsPanel: { isOpen: () => false }, editorTimeline: { onKey: () => false },
    editorCommands: { onKey: () => false, onAppKey: () => false }, editorTools: { onMenuKey: () => false, onZoomKey: () => false }, editorLayers: { onHistoryKey: () => false }, editorOutline: { on: false } });
  const press = (hidden, done, translate) => {
    const dialog = { hidden, querySelector: selector => (selector === '.editor-dialog-x' ? { hidden: !done || done === 'nothing left' } : selector.includes('close-dialog') ? { classList: { contains: () => !done } } : translate && selector === '.ai-deck-to' ? {} : null) };
    undone = 0;
    context.onKeyDown.call({ keysBackToSlide() {}, fieldUndoesItself: () => false, windowAllowsUndo: context.windowAllowsUndo, element: { querySelector: () => dialog }, undo: () => undone++, redo: () => undone++ }, { key: 'z', ctrlKey: true, preventDefault() {} });
    return undone;
  };
  assert.equal(press(false, false), 0, 'a window of choices');
  assert.equal(press(true, false), 1, 'no window');
  assert.equal(press(false, true), 1, 'Talk versions, Data tables, Overview …');
  assert.equal(press(false, 'nothing left'), 1, 'Make this file smaller hides its × once nothing is left');
  assert.equal(press(false, false, true), 1, 'the Translate window says Ctrl+Z takes it back');
});

test('Opening another window takes the note about the picked slides away', () => {
  let removed = 0;
  const note = { remove: () => removed++ };
  const dialog = anything({ hidden: false, querySelectorAll: selector => (selector.includes('[data-picked-note]') ? [note] : []), querySelector: () => anything({ querySelectorAll: () => [] }) });
  const stubs = { ui: key => key, uiIcon: () => '', performance: { now: () => 0 }, setTimeout() {}, aiDeck: {}, document: {} };
  for (const name of ['editorCommands', 'editorWelcome', 'editorTour', 'editorHelp', 'editorNarration', 'layoutPreview', 'editorTouch', 'modalWindow']) stubs[name] = anything();
  load([['openDialog', '17-editor-templates-dialog.js']], stubs).openDialog.call({ element: anything({ querySelector: () => dialog }), emptyGrid() {} }, 'Talk versions');
  assert.equal(removed, 1);
});

test('Fit my talk keeps the hidden and backup slides of the version it updates', () => {
  const slides = [slide('a'), slide('b', { 'data-skip': '' }), slide('c'), slide('d', { 'data-backup': '' })];
  for (const order of [true, false]) {
    const target = { id: 'v', name: 'Short', order, slides: ['a', 'b', 'c', 'd'] };
    let saved = null;
    const { applyFit, withUnplanned } = load(['applyFit', 'withUnplanned'], { rehearsals: { averages: () => ({}), saved: () => [] }, editor: { modelScenes: () => slides }, ui: key => key, showToast() {}, formatMinutesSeconds: () => '', talkRoutes: {}, hasOwn: () => false });
    applyFit.call({ current: () => ({}), fit: {}, fitMinutes: () => 5, routes: () => [target], fitTarget: () => 'v', fitScope: () => null, talkScenes: () => [], fitPlan: () => ({ kept: [slides[0]], after: 60 }),
      withUnplanned, placeFor: () => 0, save: routes => { saved = routes; } });
    assert.deepEqual(plain(saved[0].slides), ['a', 'b', 'd'], 'order ' + order);
  }
});

test('the assistant\'s shorter version keeps them too', () => {
  const slides = [slide('a'), slide('b', { 'data-skip': '' }), slide('c')], editor = { modelScenes: () => slides, edit: run => run() };
  const target = { id: 'v', name: '5 min', minutes: 5, order: false, slides: ['a', 'b', 'c'], times: { a: 20, b: 45, c: 60 } };
  const { withUnplanned } = load(['withUnplanned'], { editor });
  const { applyPlan } = load([['applyPlan', '17-editor-ai-shorter.js']], { editor, ui: key => key, talkRoutes: {}, timePlan: { forgetVersionTimes() {} }, editorRoutes: { routes: () => [target], withUnplanned, write() {} } });
  applyPlan({ target: 300, kept: [{ name: 'a', seconds: 300 }] });
  assert.deepEqual(plain(target.slides), ['a', 'b']);
  assert.deepEqual(plain(target.times), { b: 45, a: 300 }, 'the hidden slide keeps its own time in the version');
});

test('Points that go to the notes keep the translated notes, also when one point has no translation', () => {
  const page = parseDocument('<aside id="notes" data-tr-nl="<p>Oud</p>"><p>Old</p></aside><p id="a" data-tr-nl="Een">One</p><p id="b">Two</p><aside id="plain"><p>Old</p></aside>'), get = id => page.getElementById(id);
  const { addToNotes } = load(['addToNotes']);
  for (const id of ['notes', 'plain']) { get(id).insertAdjacentHTML = () => {}; addToNotes(get(id), [get('a'), get('b')]); }
  assert.equal(get('notes').getAttribute('data-tr-nl'), '<p>Oud</p><p>Een</p><p>Two</p>');
  assert.equal(get('plain').getAttribute('data-tr-nl'), '<p>Old</p><p>Een</p><p>Two</p>', 'the translated point is not lost in notes nobody translated');
});

test('B181: Change layout keeps literal tags as words in original and translated notes', () => {
  const deckLanguages = load(['escapeHtml', 'translationOf', 'closesXmp', 'xmpText', 'readUnit']);
  const { addToNotes } = load(['addToNotes'], { deckLanguages });
  const notes = parseDocument('<aside id="notes" data-tr-fr="<p>Avant</p>"></aside>').getElementById('notes');
  let html;
  notes.insertAdjacentHTML = (_, value) => { html = value; };
  const original = '<i>Example</i>', translation = '<b>Voorbeeld</b>';
  addToNotes(notes, [{
    localName: 'xmp', innerHTML: original, textContent: original, matches: () => false,
    attributes: [{ name: 'data-tr-nl', value: translation }],
    getAttribute: name => name === 'data-tr-nl' ? translation : null,
  }]);
  assert.equal(html, '<p>&lt;i&gt;Example&lt;/i&gt;</p>');
  assert.equal(notes.getAttribute('data-tr-nl'), '<p>&lt;b&gt;Voorbeeld&lt;/b&gt;</p>');
  assert.equal(notes.getAttribute('data-tr-fr'), '<p>Avant</p>' + html);
});

test('Right after a click on a slide: Ctrl+A, Shift+arrows, Alt+Shift+arrows and the menu key are the slide list\'s', () => {
  const keys = [], line = { getClientRects: () => [1], focus() {} };
  const { listKeyAfterClick } = load([['listKeyAfterClick', '17-editor-keys.js']], { editorCanvas: { selected: null } });
  const press = (key, more) => listKeyAfterClick.call({ element: { querySelector: () => ({ querySelector: () => line }) },
    onSlideListKey: event => keys.push([event.key, event.ctrlKey, event.shiftKey, event.altKey].map(value => (value === true ? 1 : value === false ? 0 : value)).join(' ')) }, { key, preventDefault() {}, stopPropagation() {}, ...more });
  for (const [key, more] of [['a', { ctrlKey: true }], ['ArrowDown', { shiftKey: true }], ['ArrowUp', { shiftKey: true, altKey: true }], ['F10', { shiftKey: true }], ['ContextMenu', {}]]) assert.equal(press(key, more), true, key);
  assert.deepEqual(keys, ['a 1 0 0', 'ArrowDown 0 1 0', 'ArrowUp 0 1 1', 'F10 0 1 0', 'ContextMenu 0 0 0']);
  for (const [key, more] of [['a', {}], ['F10', {}], ['Home', { shiftKey: true }]]) assert.equal(press(key, more), false, key);
});

test('Opening slide after slide leaves one set of listeners on the slide list', () => {
  const listeners = new Set();
  const { showOpenLine } = load(['showOpenLine'], { cancelAnimationFrame() {}, clearTimeout() {}, setTimeout: () => 1, requestAnimationFrame() {}, motion: {}, editorFilmstrip: { active: () => false } });
  const list = { querySelector: () => ({}), addEventListener: (type, run) => listeners.add(run), removeEventListener: (type, run) => listeners.delete(run) };
  const editor = { element: { querySelector: () => null }, selected: null };
  for (let times = 0; times < 5; times++) showOpenLine.call(editor, list, false);
  assert.equal(listeners.size, 1);
});
