// Round 336: AI helpers, commands and the slide list change only what was asked.
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

const text = file => readFileSync(new URL('../src/js/' + file, import.meta.url), 'utf8');

const ROUTE = ['AI_SLIDE_WORD', 'AI_NOT_A_DURATION', 'AI_NOT_A_LIST_COUNT', 'AI_NUMBER_WORDS', 'AI_NOT_A_COUNT', 'AI_SLIDE_NUMBER', 'AI_ORDINAL_WORDS', 'AI_SLIDE_END', 'aiAsksNewSlide', 'aiSlideOfRequest', 'aiSlideRef'];
const SLIDES = [{ name: 'a', title: 'Pricing' }, { name: 'b', title: 'Intro' }, { name: 'c', title: 'About slide 1' }, { name: 'd', title: 'Summary' }];

test('a slide asked for by its title is found by the whole title, not by a number in it', () => {
  const r = load(ROUTE);
  assert.equal(r.aiSlideOfRequest('delete the slide called About slide 1', SLIDES).number, 3);
  assert.equal(r.aiSlideRef('the slide called About slide 1', SLIDES, 1).number, 3);
  assert.equal(r.aiSlideRef('the slide called Pricing 2027', SLIDES, 1).missing, true);
  assert.equal(r.aiSlideRef('the slide called "Pricing"', SLIDES, 1).number, 1);
  assert.equal(r.aiSlideOfRequest('make the slide called Pricing punchier', SLIDES).number, 1);   // (a request about words still finds it)
});

test('a translation CSV without its translation column is refused, not read as the originals', () => {
  const source = text('17-editor-languages-3.js'), from = source.indexOf('    readFile(text) {');
  const context = vm.createContext({ LANGUAGE_NAMES: {}, deckLanguages: { PATTERN: /^[a-z]{2}(-[a-z]{2})?$/ }, hasOwn: (o, k) => Object.prototype.hasOwnProperty.call(o, k) });
  vm.runInContext('globalThis.reader = { ' + source.slice(from, source.indexOf('    /** The text of a translation file', from)) + ' };', context);
  context.reader.list = () => [];
  context.reader.parseCsv = value => value.split('\n').map(line => line.split(','));
  assert.equal(context.reader.readFile('slide,id,kind,original\na,a#1,text,Hello'), null);
  assert.equal(context.reader.readFile('slide,id,kind,original,french\na,a#1,text,Hello,Salut').entries[0].text, 'Salut');
});

test('Undo of one translation keeps the other languages states', () => {
  const stored = { nl: { hash: 'n2' }, fr: { hash: 'f2' } };
  let written = null;
  const context = load(['aiPutState'], { translationMarks: { of: () => Object.assign({}, stored), write: (element, states) => { written = states; } }, translationStates: value => JSON.parse(value) });
  context.aiPutState({}, 'fr', JSON.stringify({ fr: { hash: 'f1' } }));
  assert.deepEqual(plain(written), { nl: { hash: 'n2' }, fr: { hash: 'f1' } });
});

test('a translation corrected after the proposal is not overwritten', () => {
  assert.match(text('17-editor-ai-assistant-changes.js'), /readUnit\(element\) === item\.words && \(deckLanguages\.translationOf\(element, action\.language\) \|\| ''\) === \(item\.old \|\| ''\)/);
});

test('timing for named slides is not spread over the whole talk', () => {
  const run = request => {
    const source = text('17-editor-ai-assistant-answer.js'), from = source.indexOf('    fitTimes(');
    const scene = name => ({ getAttribute: key => (key === 'data-name' ? name : '30') });
    const context = vm.createContext({ aiTotalSeconds: () => 120, aiSlideOfRequest: value => (/slides 1 and 2/.test(value) ? {} : null), aiScaleTimes: named => named, editor: { presentedScenes: () => ['a', 'b', 'c'].map(scene) } });
    vm.runInContext('globalThis.fit = ({' + source.slice(from, source.indexOf('    /** A timing plan made by the app', from)) + '}).fitTimes;', context);
    return plain(context.fit.call({ sceneNamed: scene }, [{ type: 'setTime', slide: 'a', seconds: 60 }, { type: 'setTime', slide: 'b', seconds: 60 }], request, {})).map(action => action.slide);
  };
  assert.deepEqual(run('give slides 1 and 2 a total of 2 minutes'), ['a', 'b']);
  assert.deepEqual(run('a 2 minute talk'), ['a', 'b', 'c']);
});

test('no command runs over an open window, and F5 does not reload the page', () => {
  const dialog = { hidden: false };
  const context = vm.createContext({ editor: { element: { querySelector: () => dialog } } });
  const palette = text('20c-commands-palette.js'), from = palette.indexOf('    onKey(event, typing) {');
  vm.runInContext('globalThis.keys = { ' + palette.slice(from, palette.indexOf('    /** What the selection allows', from)) + ' };', context);
  const event = { key: '/', ctrlKey: false, metaKey: false, altKey: false, preventDefault() {} };
  context.keys.openPalette = () => assert.fail('opened over the window');
  assert.equal(context.keys.onKey(event, false), false);
  assert.match(text('20c-commands-menubar.js'), /\['F5', 'F7', 'F10'\]\.includes\(event\.key\)/);
});

test('a runtime file picked while storage is blocked is said to be unsaved', () => {
  assert.match(text('17-editor-ai-local.js'), /else \{ unsaved\.push\(file\.name\)/);
});

test('spelling Previous goes back over the wrap', () => {
  const source = sourceOf('spellStep');
  const selected = { at: 0 }, scenes = [0, 1, 2];
  const context = vm.createContext({ editor: { modelScenes: () => scenes, selectedIndex: () => selected.at, select: scene => { selected.at = scene; } }, editorCanvas: { finishTyping() {} }, ui: key => key });
  vm.runInContext('globalThis.commands = { ' + source.trim().replace(/,$/, '') + ' };', context);
  const commands = context.commands;
  commands.spell = { slide: 0, text: 0, start: 1, wrapped: true };
  commands.spellTexts = () => [{ isConnected: false }];
  let stopped = '';
  commands.stopSpelling = words => { stopped = words; };
  try { commands.spellStep(-1); } catch (error) { /* the rest of the step needs a page */ }
  assert.equal(stopped, '');
  assert.equal(selected.at, 2);
});

test('a new picture or logo drops the old credit', () => {
  assert.match(text('18-canvas-files.js'), /if \(isPicture\) dropPictureCredit\(media\)/);
  assert.match(text('18-canvas-files.js'), /dropPictureCredit\(logo\)/);
});

test('copies for others prune a small font block too', () => {
  assert.match(text('17-editor-save.js'), /!held\.some\(item => item\.element\.id === 'deckFonts'\)/);
});

test('narration captions, unfinished slides and the notes pane keep what was not asked about', () => {
  assert.match(text('20e-editor-transcript.js'), /editor\.changedNodes\.add\(entry\.scene\)/);
  assert.match(text('20e-editor-ready.js'), /editor\.deleteSlide\(\{ going \}\)/);
  assert.match(text('17-editor-slides-add.js'), /options && options\.going\) \|\| this\.pickedSlides\(\)/);
  assert.match(text('20f-editor-notes-pane.js'), /typingRecorded && same\) return;/);
});
