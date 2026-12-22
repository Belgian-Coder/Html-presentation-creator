// Round 321: unit tests of fixes in the viewer's controls: a full storage, the full-screen slide's keys, taps, two fingers, the slide filter, the what-if in the words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';

/** A localStorage that refuses writes of more than one byte while `state.full`. */
function quotaStorage(state) {
  const kept = new Map();
  return { getItem: key => (kept.has(key) ? kept.get(key) : null), removeItem: key => kept.delete(key),
    setItem(key, value) { if (state.full && value.length > 1) throw new Error('QuotaExceededError'); kept.set(key, value); } };
}

test('a full storage: the note stays in the notebook, the warning shows, a later write that succeeds clears it', () => {
  const state = { full: false }, toasts = [];
  const context = load(['storage', 'audienceNotebook'], { localStorage: quotaStorage(state), CONFIG: { storageKeys: { notebook: 'n' } }, scenes: [], showToast: text => toasts.push(text), ui: key => key,
    titleOf: () => '', readingView: { refreshMarks() {} }, phoneView: { paintMarks() {} } });
  const book = context.audienceNotebook, spot = { name: 'intro', step: 0 };
  book.change(spot, { note: 'first' });
  state.full = true;
  book.change(spot, { note: 'second' });
  assert.equal(book.items()[0].note, 'second');
  assert.equal(context.storage.blocked(), true);
  assert.equal(book.lost(), true);
  assert.deepEqual(toasts, ['notebook.notSaved']);
  context.storage.forget('n');   // (a storage event of another window)
  assert.equal(book.items()[0].note, 'second');
  state.full = false;
  book.change(spot, { note: 'third' });
  assert.equal(book.lost(), false);
  assert.equal(context.storage.blocked(), false);
  assert.equal(book.items()[0].note, 'third');
});

test('the slide full screen: no key reaches the talk or Go to; full screen still does', () => {
  let open = true;
  const nothing = () => false, base = { phoneSlideView: { isOpen: () => open }, projectorCheck: { isOpen: nothing }, techCheckKey: nothing, editorIsOpen: nothing, narratedPlay: { onKey: nothing },
    audienceIsHeld: nothing, isKey: (event, name) => event.key === 'f' && name === 'fullscreen', sync: { kind: {}, isAudience: false }, deck: { classList: { contains: nothing } } };
  const { keyTakenFirst } = load(['keyTakenFirst'], { ...base, hasPresenterView: nothing, talkEnd: { onKey: nothing }, document: { activeElement: null }, slideNumberEntry: { digits: '' }, textEditor: { isTyping: nothing },
    presenterFieldKey: nothing, settingsPanelKey: nothing, presenterSearchKey: nothing, presenterMoreKey: nothing, readAloud: { readsWords: nothing } });
  const key = name => ({ key: name, preventDefault() { throw new Error('the control keeps its key'); } });
  ['s', 'n', ' ', 'Enter', 'b', 'Home', 'ArrowUp', '3'].forEach(name => assert.equal(keyTakenFirst(key(name)), true, name));
  assert.equal(keyTakenFirst(key('f')), false);
  open = false;
  assert.equal(keyTakenFirst(key('s')), false);
  open = true;
  const { goToBox } = load(['goToBox'], { ...base, presenter: {}, settingsPanel: { isOpen: nothing }, location: { search: '' }, URLSearchParams });
  assert.equal(goToBox.available(), false);
  open = false;
  assert.equal(goToBox.available(), true);
});

/** touchView with a stubbed page; `calls` gets what it does. */
function touch(blank, calls) {
  return load(['touchView'], { picturePopout: { takesTap: () => true }, isBlank: () => blank, setBlank: () => calls.push('unblank'), clamp: (v, a, b) => Math.min(Math.max(v, a), b), ui: key => key, showToast() {} }).touchView;
}

test('a tap on a black screen, or the second tap on a zoomed slide, keeps its click off what is under it', () => {
  const calls = [];
  assert.equal(touch(true, calls).tapped(10, 10, 1000), true);
  assert.deepEqual(calls, ['unblank']);
  const view = load(['touchView'], { picturePopout: { takesTap: () => false }, isBlank: () => false }).touchView;
  view.zoom = 2;
  view.fit = () => calls.push('fit');
  assert.equal(view.tapped(10, 10, 5000), false);
  assert.equal(view.tapped(10, 10, 5100), true);
  assert.deepEqual(calls, ['unblank', 'fit']);
});

test('a pinch that starts with both fingers on one point has a size', () => {
  const view = touch(false, []);
  view.paint = () => {};
  view.hinted = true;
  view.beginPinch([{ clientX: 5, clientY: 5 }, { clientX: 5, clientY: 5 }]);
  assert.equal(view.gesture.size, 1);
});

test('the progress bar: a second finger neither takes nor ends the scrub', () => {
  const went = [], segments = [{}, {}, {}];
  const { phoneScrub } = load(['phoneScrub'], { performance, segmentAt: x => segments[x], chapterBarButtons: () => segments, state: { currentIndex: 0 }, goToSlide: index => went.push(index), showToast() {}, ui: key => key, slideNumberText: String, deck: { classList: { remove() {} } } });
  phoneScrub.showBubble = () => {};
  const finger = (pointerId, x) => ({ pointerId, isPrimary: pointerId === 1, clientX: x, clientY: 0 });
  phoneScrub.begin(finger(1, 1));
  phoneScrub.begin(finger(2, 2));
  phoneScrub.move(finger(2, 2));
  phoneScrub.end(finger(2, 2), false);
  assert.equal(phoneScrub.active, true);
  assert.deepEqual(went, []);
  phoneScrub.end(finger(1, 1), false);
  assert.deepEqual(went, [1]);
});

test('a sheet pull: a second finger on the handle neither moves nor ends it', () => {
  const listeners = [], done = [];
  const handle = { setPointerCapture() {}, addEventListener: (type, run, options) => listeners.push({ type, run, signal: options && options.signal }) };
  const sheet = { style: {}, classList: { add() {}, remove() {}, contains: () => false } };
  const { pullSheet } = load(['pullSheet'], { AbortController });
  pullSheet(handle, sheet, dy => done.push(dy));
  const fire = (type, pointerId, y) => listeners.filter(one => one.type === type && !(one.signal && one.signal.aborted)).forEach(one => one.run({ type, pointerId, isPrimary: pointerId === 1, clientY: y, timeStamp: 0, target: { closest: () => null } }));
  fire('pointerdown', 1, 0);
  fire('pointerdown', 2, 500);
  fire('pointermove', 1, 100);
  fire('pointermove', 2, 900);
  fire('pointerup', 2, 900);
  assert.deepEqual(done, []);
  fire('pointerup', 1, 100);
  assert.deepEqual(done, [100]);
});

test('Esc empties the slide filter and leaves the keyboard in it', () => {
  const field = { value: 'num', tagName: 'INPUT', matches: () => true, closest: () => null }, shown = [];
  const list = { visibleButtons: () => [], element: { classList: { contains: () => true }, contains: () => true }, filterText: 'num', applyFilter() {}, showCurrent: keep => shown.push(keep), close() {} };
  const context = load([['onKey', '09-controls-modal.js']], { document: { activeElement: field } });
  context.onKey.call(list, { key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(field.value, '');
  assert.deepEqual(plain(shown), [true]);
});

test('the words: a what-if slider held on a slide the talk has left holds nothing', () => {
  const { draw } = load([['draw', '16c-phone-view-words.js']], { currentScene: () => ({ dataset: { name: 'next' } }), root: { hasAttribute: () => false }, document: { activeElement: null },
    readingText: { read() { throw new Error('drawn'); } }, state: { step: 0 }, stepsOf: () => 0 });
  const view = slide => ({ on: true, wiHeld: true, box: { dataset: { slide }, contains: () => false } });
  assert.doesNotThrow(() => draw.call(view('next')));
  const moved = view('what-if');
  assert.throws(() => draw.call(moved), /drawn/);
  assert.equal(moved.wiHeld, false);
});
