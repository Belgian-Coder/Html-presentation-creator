// Round 322: unit tests of animations and clicks: trigger changes, click numbers, effect lists, groups and Mine.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, readRepo } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const CANVAS = '18-canvas-element-animations.js';
const SHOWN = { SHOWN_BEFORE_CLICK: '[data-reveal-effect="highlight"]', SHOWN_BY_LAYOUT: '.fx-versus' };

/** The element that `html` is. */
function parsed(html) { return parseDocument(html).children[0]; }

/** The first <p> of a small slide, its attributes as given. */
function item(attributes) {
  const element = parsed('<p' + (attributes ? ' ' + attributes : '') + '></p>');
  element.classList = { remove() {}, toggle() {} };
  element.style = { removeProperty() {} };
  return element;
}

/** The canvas methods that give an element an animation, over `definitions`. */
function canvas(definitions, names, stubs = {}) {
  names = names.filter(name => readRepo('src/js/' + CANVAS).includes(' ' + name + '('));   // (a method the code does not have is left out, so the test fails on what it checks)
  const context = load(names.map(name => [name, CANVAS]), {
    ...SHOWN, editor: { animations: () => JSON.parse(JSON.stringify(definitions)), saveAnimations: next => { definitions = JSON.parse(JSON.stringify(next)); } },
    editorLayers: { setSpeed() {}, setEase() {} }, hasOwn: Object.hasOwn, EMPHASIS_EFFECTS: ['shake'], ...stubs,
  });
  const self = {};
  names.forEach(name => { self[name] = context[name]; });
  self.nextClickStep = () => 9;
  return { self, context };
}

test('Keyframe editor, When: On a click takes the effect that hides the element away', () => {
  const element = item('data-animation="a" data-reveal-step="1" data-reveal-effect="leave"');
  const { self, context } = canvas({ a: { trigger: 'slide' } }, ['changeAnimation', 'ownIfOthersLocked', 'setTriggerForAll', 'dropHidingEffect', 'clickAnimationOf', 'dropHoldingClick'], { CSS: { escape: text => text } });
  Object.assign(context.editor, { record() {}, changed() {}, renderPanel() {}, changedNodes: new Set(), model: { querySelectorAll: () => [] } });
  Object.assign(self, { selected: element, scene: { querySelectorAll: () => [element] }, writeBack() {} });
  element.closest = () => null;
  self.changeAnimation({ dataset: { animField: 'trigger' }, value: 'click' });
  assert.equal(element.getAttribute('data-reveal-effect'), null);
});

test('A slide animation given to an item a person put on a click: it keeps the click and plays then', () => {
  const asked = [];
  const { self } = canvas({ a: { trigger: 'slide' } }, ['chooseAnimation', 'dropHidingEffect', 'clickAnimationOf', 'dropHoldingClick']);
  self.setAnimationTrigger = (element, trigger) => asked.push(trigger);
  const element = item('data-reveal-step="2"');
  self.chooseAnimation(element, 'a');
  assert.deepEqual([element.getAttribute('data-reveal-step'), asked], ['2', ['click']]);
  self.chooseAnimation(element, 'a', true);   // (With the slide, chosen)
  assert.deepEqual([element.getAttribute('data-reveal-step'), asked.length], [null, 1]);
  const lit = item('data-reveal-step="2" data-reveal-effect="highlight"');
  self.chooseAnimation(lit, 'a', true);
  assert.equal(lit.getAttribute('data-reveal-step'), '2', 'a click that changes a shown element stays');
});

test('A preset given to an item on a click is stored under a name of its own: the next item gets the preset with the slide', () => {
  let saved = {};
  const { self, context } = canvas({}, ['chooseAnimation', 'dropHidingEffect', 'clickAnimationOf', 'dropHoldingClick'], { ANIMATION_PRESETS: { rise: { trigger: 'slide', duration: 600 } } });
  const save = context.editor.saveAnimations;
  context.editor.saveAnimations = next => { saved = plain(next); save(next); };
  self.setAnimationTrigger = () => assert.fail('the click version is ready at once');
  const clicked = item('data-reveal-step="2"'), plainItem = item(''), other = item('data-reveal-step="3"');
  [clicked, plainItem, other].forEach(element => self.chooseAnimation(element, 'preset:rise'));
  assert.deepEqual([clicked, plainItem, other].map(element => element.getAttribute('data-animation')), ['rise-2', 'rise', 'rise-2']);
  assert.deepEqual([saved.rise.trigger, saved['rise-2'].trigger, plainItem.getAttribute('data-reveal-step')], ['slide', 'click', null]);
});

test('A typed click number moves the click a video appears on, and its play click with it', () => {
  const { setClickNumber } = load([['setClickNumber', '18-canvas-element-place.js'], 'revealStepOf', 'playStepOf', 'clamp']);
  const typed = (html, number) => {
    const element = parsed(html);
    element.matches = () => html.startsWith('<video') && element.hasAttribute('data-play-step');
    Object.defineProperty(element, 'dataset', { get: () => ({ revealStep: element.getAttribute('data-reveal-step') || '', playStep: element.getAttribute('data-play-step') || '' }) });
    setClickNumber(element, number);
    return [element.getAttribute('data-reveal-step'), element.getAttribute('data-play-step')].map(Number);
  };
  assert.deepEqual(typed('<video data-reveal-step="3" data-play-step="4"></video>', 1), [1, 2]);
  assert.deepEqual(typed('<video data-play-step="4"></video>', 2), [0, 2]);
  assert.deepEqual(typed('<p data-reveal-step="3"></p>', 5), [5, 0]);
});

/** A code window stub: its rows and what the settings write. */
function codeWindow(steps) {
  const rows = steps.map(step => { const row = item(step ? 'data-reveal-step="' + step + '"' : ''); Object.defineProperty(row, 'dataset', { get: () => ({ revealStep: row.getAttribute('data-reveal-step') || '' }) }); return row; });
  return { rows, querySelectorAll: () => rows };
}

test('Code window: language and highlighted lines keep the clicks of the lines', () => {
  let settings, written;
  const context = load(['revealStepOf', 'codeHighlightGroups', 'codeHighlightText', 'codeRowSteps']);
  const block = codeBlock();
  new Function('effectSettings', 'fxTextSetting', 'fxFirstStep', 'revealStepOf', 'codeRowSteps', 'codeHighlightText', 'codeHighlightGroups', 'codeSetLanguage', 'codeRewrite', 'codeWriteRows', 'codeTextOf', 'codeRowText', 'CODE_LANGUAGES', 'ui', block)(
    (name, list) => { settings = list; }, () => ({}), () => 1, context.revealStepOf, context.codeRowSteps, context.codeHighlightText, context.codeHighlightGroups,
    () => {}, (el, groups, first) => { written = el.rows.map((row, at) => { const group = groups.findIndex(lines => lines.includes(at + 1)); return group < 0 ? 0 : first + group; }); }, (el, code, steps) => { written = [...steps]; }, () => 'a\nb', () => 'a', {}, key => key);
  const setting = key => settings.find(entry => entry.key === key);
  setting('language').write(codeWindow([3, 1]), 'js');
  assert.deepEqual(written, [3, 1]);
  const el = codeWindow([1, 3]);
  setting('highlight').write(el, '1, 2');
  assert.deepEqual(el.rows.map(row => row.getAttribute('data-reveal-step')), ['1', '3']);
});

/** The effectSettings('code', …) call as written. */
function codeBlock() {
  const lines = readRepo('src/js/07-effect-settings-code.js').split(/\r?\n/);
  const from = lines.findIndex(line => line.startsWith("  effectSettings('code'"));
  const to = lines.findIndex((line, at) => at > from && line.startsWith('  ], '));
  return lines.slice(from, to + 1).join('\n');
}

test('Effect lists: the first click is the earliest one, in whatever order the items stand', () => {
  const { fxFirstStep } = load([['fxFirstStep', '07-effect-settings.js']]);
  assert.equal(fxFirstStep([item(''), item('data-reveal-step="4"'), item('data-reveal-step="3"')]), 3);
});

test('Effect lists: an added row is new, without the translations, comment or review id of the row it copies', () => {
  const list = parsed('<ul><li data-rid="r1" data-editor-note="n" data-tr-nl="een" data-sample="">one</li></ul>');
  const { fxWriteItems } = load([['fxWriteItems', '07-effect-settings.js'], ...(hasCopyHelper() ? [['fxNewCopy', '07-effect-settings.js']] : [])], {
    Node: { TEXT_NODE: 3, ELEMENT_NODE: 1 },
    editorCanvas: {
      freshCopy: node => { const copy = node.cloneNode(true); ['data-rid', 'data-editor-note'].forEach(name => copy.removeAttribute(name)); return copy; },
      stripTranslations: node => node.removeAttribute('data-tr-nl'),
    },
    editorTools: { unmarkSample: node => node.removeAttribute('data-sample') },
  });
  const kept = fxWriteItems(Array.from(list.children), ['one', 'two'], () => {});
  assert.deepEqual(plain(kept[1].attributes), []);
  assert.equal(kept[0].getAttribute('data-tr-nl'), 'een');
});

/** Whether the list writer has its copy helper (the old code has none). */
function hasCopyHelper() { return readRepo('src/js/07-effect-settings.js').includes('function fxNewCopy'); }

test('Emoji rain: an emptied field goes back to the built-in emojis', () => {
  const source = readRepo('src/js/07-effect-settings-2.js').split(/\r?\n/).find(line => line.includes("setAttribute('data-emojis'"));
  const write = new Function('return ({ ' + source.slice(source.indexOf('write('), source.lastIndexOf(' },')) + ' }).write;')();
  const element = item('data-emojis="x"');
  write(element, '');
  assert.equal(element.getAttribute('data-emojis'), null);
});

test('Element tab: clicks above 20 stay', () => {
  const { nextClickStep } = load([['nextClickStep', '18-canvas-element-place.js']], { stepsOf: () => 25 });
  assert.equal(nextClickStep.call({}, {}), 26);
  const { placeAndAppearChanges } = load([['placeAndAppearChanges', '18-canvas-element-place.js']], { clamp: (value, low, high) => Math.min(high, Math.max(low, value)) });
  const element = item('');
  placeAndAppearChanges.call({ setClickNumber: (target, number) => target.setAttribute('data-reveal-step', number) }, { element, value: '30' }).step();
  assert.equal(element.getAttribute('data-reveal-step'), '30');
  assert.match(readRepo('src/js/18-canvas-element-sections.js'), /max="40" data-element-field="step"/);
});

test('Closing click gaps renumbers both the click a video appears on and the one it plays on', () => {
  const video = item('data-reveal-step="3" data-play-step="5"');
  video.closest = () => null;
  const { closeClickGaps, followClicks } = load([['closeClickGaps', '19-tools-groups.js'], ['followClicks', '19-tools-groups.js']], { ownStepsOf: () => 0 });
  closeClickGaps.call({ followClicks }, { querySelectorAll: selector => (selector.startsWith('.speaker') ? [] : [video]), hasAttribute: () => false, attributes: [] });
  assert.deepEqual([video.getAttribute('data-reveal-step'), video.getAttribute('data-play-step')], ['1', '2']);
});

/** appearGroup over two members and the other click items of the slide; `refuses`: they are locked. */
function appear(members, others, refuses = false) {
  const set = (element, mode) => { if (mode === 'click' && !element.getAttribute('data-reveal-step')) element.setAttribute('data-reveal-step', 9); };
  const step = name => element => Number(element.getAttribute(name)) || 0;
  const { appearGroup, followClicks } = load([['appearGroup', '19-tools-groups.js'], ['followClicks', '19-tools-groups.js']], {
    editorCanvas: { scene: { querySelectorAll: selector => (selector.startsWith('.speaker') ? [] : [...members, ...others]), hasAttribute: () => false, attributes: [] }, change: run => run(), setAppear: set, nextOrder: () => 0 },
    editorLayers: { refuses: () => refuses }, revealStepOf: step('data-reveal-step'), playStepOf: step('data-play-step'), ownStepsOf: () => 0,
    clamp: (value, low, high) => Math.min(high, Math.max(low, value)), showToast() {}, ui: key => key,
  });
  members.forEach(member => { member.classList = { contains: () => false }; member.contains = other => other === member; member.querySelectorAll = () => []; });
  others.forEach(other => { other.contains = node => node === other; });
  appearGroup.call({ group: members, readingOrder: list => list, followClicks }, 'clicks');
}

test('Group, one per click: the later videos move both their numbers; a member video keeps its own distance', () => {
  const first = item('data-reveal-step="1" data-play-step="2"'), second = item(''), later = item('data-reveal-step="2" data-play-step="3"');
  appear([first, second], [later]);
  const marks = element => [element.getAttribute('data-reveal-step'), element.getAttribute('data-play-step')];
  assert.deepEqual([marks(first), marks(later)], [['1', '2'], ['4', '5']]);
});

test('Group, one per click: a video that played before its new click waits until it shows', () => {
  const text = item(''), video = item('data-play-step="1"');
  appear([text, video], []);
  assert.deepEqual([text.getAttribute('data-reveal-step'), video.getAttribute('data-reveal-step'), video.getAttribute('data-play-step')].map(Number), [1, 2, 2]);
});

test('Group Appear leaves locked elements alone', () => {
  const first = item(''), second = item('');
  appear([first, second], [], true);
  assert.equal(first.getAttribute('data-reveal-step'), null);
});

test('Ungroup: a member keeps its own layer when the turned group had none', () => {
  const box = item('data-group=""'), child = item('');
  Object.assign(box, { style: { rotate: '10deg', zIndex: '', getPropertyValue: () => '' }, classList: { contains: () => false }, children: [child], remove() {}, closest: () => box, offsetWidth: 10, offsetHeight: 10 });
  Object.assign(child, { matches: () => false, before() {}, style: { zIndex: '-1', removeProperty(name) { if (name === 'z-index') this.zIndex = ''; } } });
  box.before = () => {};
  const { ungroupSelection } = load([['ungroupSelection', '19-tools-groups.js']], {
    editorCanvas: { selected: box, scene: { contains: () => true }, change: run => run(), freeValue: () => 0, isFree: () => false },
    editorLayers: { refuses: () => false, speedOf: () => '', easeOf: () => '' }, editor: {}, ui: key => key, showToast() {},
  });
  ungroupSelection.call({});
  assert.equal(child.style.zIndex, '-1');
});

test('Mine: a deck animation with a delay is not taken for the saved one', () => {
  let definitions = { bounce: { trigger: 'slide', delay: 1500 } };
  const chosen = [];
  const { applyMine } = load([['applyMine', '20b-motion-mine.js']], {
    editorCanvas: { selected: item(''), change: run => run(), chooseAnimation: (element, name) => chosen.push(name), previewAnimation() {} },
    editor: { animations: () => ({ ...definitions }), saveAnimations: next => { definitions = next; } },
    editorLayers: { refuses: () => false }, animationName: name => name, hasOwn: Object.hasOwn, ui: key => key,
  });
  applyMine.call({ myAnimations: () => ({ bounce: {} }), cleanDefinition: definition => definition && { trigger: 'slide', delay: 0 } }, 'bounce');
  assert.deepEqual(chosen, ['bounce-2']);
});
