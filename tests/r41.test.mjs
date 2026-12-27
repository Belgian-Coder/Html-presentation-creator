// Cycle 2 of the factory: a locked translation is kept, a failed delete is said (B9, B10).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { load, plain, readRepo } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('translate the whole deck with Keep off: a locked element keeps the translation it has, and gets one only when it has none', async () => {
  const reviewed = { name: 'reviewed', locked: true, status: 'ok' }, empty = { name: 'empty', locked: true, status: 'missing' }, free = { name: 'free', locked: false, status: 'ok' };
  const stored = [], scene = {};
  const context = load([['aiEachPart', '17-editor-ai-deck.js'], ['translateDeck', '17-editor-ai-deck.js']], {
    ui: key => key, countText: () => '', draftStrip: { show() {} }, AbortController,
    editorLayers: { isLocked: element => element.locked },
    translationMarks: { status: element => element.status },
    deckLanguages: { readUnit: element => element.name + ' words', translationOf: element => element.status === 'missing' ? null : 'existing' },
    onDeviceAI: { usingLocal: () => true, translatorFor: async () => ({ translate: async text => text }) },
    editorLanguages: { nearCode: code => code, originalCode: () => 'en', list: () => [{ code: 'nl' }], nameOf: () => 'Nederlands', titleOf: () => 'One',
      rows: () => [reviewed, empty, free].map(element => ({ element, scene })), store: element => { stored.push(element.name); return true; } },
    editor: { edit: run => run(), model: { contains: () => true }, changedNodes: new Set(), isOpen: () => true },
  });
  const self = {
    plan: (items, keep) => ({ batches: [{ slide: scene, rows: items.map((item, at) => at) }], skipped: 0, kept: 0 }),
    translatePart: async row => row.element.name + ' vertaald', nameOf: code => code, errorText: error => String(error),
  };
  const show = {}, view = { alive: () => true, say() {}, busy() {} };
  await context.translateDeck.call(self, 'en', 'nl', false, view, { querySelector: () => show });
  assert.deepEqual(stored, ['empty', 'free']);
});

test('Delete the part downloaded: a delete that fails is not reported as done and the part stays', async () => {
  const context = load([['discard', '17-editor-ai-download.js']], { idbRun: async () => { throw new Error('quota'); }, IDBKeyRange: { bound() {} } });
  const self = { db: async () => ({}), paused: { small: { done: 5 } } };
  assert.equal(await context.discard.call(self, 'small'), false);
  assert.ok(self.paused.small);
});

test('Forget both files: a failed delete keeps the files shown and answers false', async () => {
  const files = { runtime: { name: 'local-ai-runtime.js' }, model: { name: 'm.gguf' } };
  const context = load([['forget', '17-editor-ai-local.js']], { AI_LOCAL: { store: 'files' }, idbRun: async () => { throw new Error('quota'); } });
  const self = { init: async () => {}, unload() {}, db: async () => ({}), forgetRuntime() {}, settle() {}, files, replaced: {}, modelName: 'm' };
  assert.equal(await context.forget.call(self), false);
  assert.equal(self.files, files);
});

test('Forget both files: one failed delete makes the whole answer false', async () => {
  const context = load([['discardAll', '17-editor-ai-download.js']]);
  const self = { job: null, forgetting: 0, stop() {}, redraw() {}, sources: { models: [{ id: 'a' }, { id: 'b' }] }, discard: async id => id !== 'a' };
  assert.equal(await context.discardAll.call(self, async () => true), false);
  self.discard = async () => true;
  assert.equal(await context.discardAll.call(self, async () => false), false);
  assert.equal(await context.discardAll.call(self, async () => true), true);
});

test('a transcript line that is only being said is not stored while the listening goes on (no words twice)', () => {
  const written = [];
  const context = load([['talkEnded', '16-transcript-rows.js']], { liveCaptions: { on: true }, sync: { isAudience: false }, showToast() {}, ui: key => key });
  const cut = vm.runInNewContext('({ ' + /\n {4}cut\(goesOn\)[\s\S]*?\n {4}\}/.exec(readRepo('src/js/16-transcript-keeper.js').replace(/\r/g, ''))[0] + ' }).cut', {});
  const session = { seq: 2, ms: 0 }, line = { text: '', interim: 'and then we', start: 0, end: 900, name: 'a', step: 0 };
  const self = { session, line, tick() {}, record: (kept, part, text) => ({ text, end: part.end }), write: (kept, record) => written.push(record.text), journal() {}, render() {}, translate() {}, exportLatest() {} };
  self.cut = cut;
  context.talkEnded.call(self);   // (the talk ends mid-sentence)
  assert.deepEqual(written, []);
  assert.equal(self.line, line);
  self.line = { text: 'thank you', interim: 'and one more', start: 0, end: 900, name: 'a', step: 0 };
  self.place = () => ({ name: 'a', step: 0 });
  context.talkEnded.call(self);
  assert.deepEqual(written, ['thank you']);
  assert.equal(self.line.interim, 'and one more');
});

test('copied slides too large for sessionStorage: the reload keeps the slides and marks them as without files', () => {
  let kept = '';
  const context = load([['holdSlideClipboard', '17-editor-slides-add.js']], {
    DECK_ID: 'd', hasOwn: (object, key) => Object.hasOwn(object, key), assetRefsOf: () => [{ name: 'img/a.png' }],
    sessionStorage: { setItem: (key, value) => { if (value.length > 200) throw new Error('quota'); kept = value; }, removeItem() {} },
  });
  const slide = { outerHTML: '<section></section>', getAttribute: () => null, querySelectorAll: () => [] };
  context.holdSlideClipboard.call({ slideClipboard: [slide], modelAssets: () => ({ 'img/a.png': 'x'.repeat(500) }), animations: () => ({}), slideClipboardMark: 'slides 1' });
  assert.equal(JSON.parse(kept).incomplete, true);
  assert.deepEqual(JSON.parse(kept).slides, ['<section></section>']);
});

test('a chart label with a | or a leading * survives the Rows field and the grid', () => {
  const { chartCells, chartWords, chartEscape } = load(['chartCells', 'chartWords', 'chartEscape']);
  const line = chartEscape('*North|West', true) + ': 5';
  assert.deepEqual([...chartCells(line)].length, 1);
  assert.equal(chartWords(chartEscape('*North|West', true)), '*North|West');
  const grid = load([['split', '19c-grid.js'], ['join', '19c-grid.js'], 'chartCells', 'chartWords', 'chartEscape', 'chartNoteSplit', 'chartCellText'], {
    editorCanvas: { chartLineSplit: text => text.split(': ') }, fxParts: text => text.split('|'), dataRealMinus: text => text,
  });
  const spec = { mode: 'pair', flag: '*', notes: true, chart: true };
  const row = grid.split(line, spec);
  assert.equal(row.flag, false);
  assert.equal(row.cells[0], '*North|West');
  assert.equal(grid.join(row, spec), line);
  const series = { mode: 'pipes', series: true, chart: true, notes: true };
  const typed = 'a\\|b | 1 | 2';
  assert.deepEqual([...grid.split(typed, series).cells], ['a|b', '1', '2']);
  assert.equal(grid.join(grid.split(typed, series), series), typed);
});

test('a linked chart: callouts and the highlight follow their rows when the table reorders or loses them', () => {
  const context = load(['dataLabelSources', 'dataRowMarks'], { chartText: node => node.textContent });
  const rowOf = (name, note, lit) => {
    const map = new Map(note ? [['data-note', note]] : []), classes = new Set(lit ? ['is-highlight'] : []);
    const cell = { get attributes() { return [...map].map(([key, value]) => ({ name: key, value })); }, removeAttribute: key => map.delete(key), setAttribute: (key, value) => map.set(key, value) };
    const head = { textContent: name, getAttribute: () => null };
    return { map, classes, querySelector: tag => (tag === 'th' ? head : cell), classList: { contains: key => classes.has(key), toggle: (key, on) => { if (on) classes.add(key); else classes.delete(key); } } };
  };
  const rows = [rowOf('North'), rowOf('South', 'why', true)];
  const write = context.dataRowMarks(rows, ['South', 'North']);
  rows.forEach(write);
  assert.equal(rows[0].map.get('data-note'), 'why');
  assert.ok(rows[0].classes.has('is-highlight'));
  assert.equal(rows[1].map.size, 0);
  assert.equal(rows[1].classes.size, 0);
});

test('a shorter-talk plan made before a slide was renamed is not applied', () => {
  const context = load([['printOf', '17-editor-ai-shorter.js'], ['apply', '17-editor-ai-shorter.js']], { ui: key => key });
  let applied = 0, said = '', removed = false, name = 'race';
  const self = { printOf: context.printOf, chapters: () => [{ slides: [{ name, seconds: 30 }] }], applyPlan: () => { applied++; } };
  self.plan = { print: self.printOf(self.chapters()), kept: [] };
  name = 'the-race';
  context.apply.call(self, { remove: () => { removed = true; } }, { say: text => { said = text; } });
  assert.deepEqual([applied, said, removed, self.plan], [0, 'ai.shorterStale', true, null]);
});

test('a typed number that changed nothing does not let the next one join an older undo step', () => {
  const editor = { stepSeq: 4, onPanelChange() {} }, input = { isConnected: true, value: '999', validity: { valid: true } };
  const context = load([['applyNumber', '20f-editor-touch-typing.js']], { editor, document: { activeElement: input } });
  const self = { live: null };
  context.applyNumber.call(self, input);
  assert.equal(self.live, null);
  editor.onPanelChange = () => { editor.stepSeq++; };
  input.value = '50';
  context.applyNumber.call(self, input);
  assert.equal(self.live.value, '50');
});

test('a kanban that is not on screen reads with every card in its last lane', () => {
  const { liveListHtml } = load([['liveListHtml', '16c-reading-tables.js']]);
  const lane = name => ({ name }), card = (name, path) => ({ name, getAttribute: () => path });
  const element = { matches: selector => selector === '.fx-kanban', querySelectorAll: selector => (selector.includes('fx-lane') ? [lane('To do'), lane('Doing'), lane('Done')] : selector.includes('fx-ghost') ? [] : [card('Plan', 'todo doing done')]) };
  const out = liveListHtml.call({ cx: {}, text: node => node.name, listHtml: lanes => lanes.map(([name, cards]) => name + ':' + cards.map(one => one[0]).join()).join(';') }, element);
  assert.equal(out, 'To do:;Doing:;Done:Plan');
});

test('what-if numbers written with a decimal comma show with a point in an English reading, and the other way round', () => {
  for (const [written, shown, value, expected] of [['nl', '.', '12,5 %', '12.5 %'], ['en', ',', '12.5 %', '12,5 %'], ['en', '.', '12.5 %', '12.5 %']]) {
    const comma = written === 'nl';
    const { whatIfLook } = load(['whatIfLook'], {
      parseWrittenNumber: () => ({ ok: true, value: 12.5, decimals: 1, mark: comma ? ',' : '.', group: '' }), writtenLanguage: () => written,
      documentDecimalMark: lang => (lang ? (lang === 'nl' ? ',' : '.') : shown), numberGroupMark: () => '',
      formatWrittenNumber: (number, like) => String(number).replace('.', like.mark),
    });
    assert.equal(whatIfLook(written === 'nl' ? '12,5 %' : written && value).format(12.5, 1), expected);
  }
});

test('with a chapter left out, the plan time the pace gauges read leaves out the time it bought', () => {
  const { planElapsedMs } = load([['planElapsedMs', '10-timer.js']], { presenterTimer: { elapsedMs: () => 120000 } });
  assert.equal(planElapsedMs.call({ planSlide: () => 2, skippedMs: () => 60000 }), 60000);
});

test('map pins: 8% and 9.5% from the left do not flip their label, 80% and up do; the cube turns by the place of its markers', () => {
  const css = readRepo('src/css/effects-charts-line-map.css');
  for (const single of ['--x:8%', '--x:9.', '--x: 8%', '--x: 9.']) assert.ok(css.includes('[style*="' + single + '"]'), single);
  assert.ok(!readRepo('src/css/effects-audience-fun.css').includes('.fx-cube.fx-live > [data-reveal-step="1"]'));
});

test('a dragged group stops together at the slide edge: no selected element leaves the slide', () => {
  const style = () => { const set = {}; return { set, style: { setProperty: (name, value) => { set[name] = value; } } }; };
  const { dragMoveBy, keepOnSlide } = load([['dragMoveBy', '18-canvas-drag.js'], ['keepOnSlide', '18-canvas-drag.js']], { CONFIG: { stage: { width: 1920, height: 1080 }, editor: { keepOnSlidePx: 40 } } });
  const element = Object.assign(style(), { offsetWidth: 200, offsetHeight: 100 }), other = style();
  const drag = { element, start: { left: 1500, top: 500 }, sceneBox: { left: 0, top: 0 }, others: [], anchors: [], followers: [{ other, x: 100, y: 500, w: 200, h: 100, origin: { left: 0, top: 0 } }] };
  dragMoveBy.call({ keepOnSlide, showGuides() {} }, drag, { shiftKey: false }, -1400, 0, true);
  assert.equal(other.set['--x'], '-160px');
  assert.equal(element.set['--x'], '1240px');
});

test('Remove language: its word pairs and je or u leave the glossary, unless another language shares them (B16)', () => {
  const context = load([['dropGlossaryLanguage', '17-editor-languages.js'], ['glossaryParse', '17-editor-translate-text.js'], ['glossaryJson', '17-editor-translate-text.js']]);
  const glossary = JSON.stringify({ keep: ['Acme'], terms: { nl: [['slide', 'dia']], fr: [['slide', 'diapo']] }, register: { nl: 'je' } });
  const deck = parseDocument('<div id="deck"></div>'), node = deck.getElementById('deck');
  node.setAttribute('data-glossary', glossary);
  context.dropGlossaryLanguage(deck, 'nl', ['nl-be']);
  assert.equal(node.getAttribute('data-glossary'), glossary);
  context.dropGlossaryLanguage(deck, 'nl', ['fr']);
  assert.deepEqual(JSON.parse(node.getAttribute('data-glossary')), { keep: ['Acme'], terms: { fr: [['slide', 'diapo']] } });
});

test('Save one language: an untranslated callout and a short description are marked with the original language (B16)', () => {
  const copy = parseDocument('<div id="deck"></div><div id="stage"><section class="scene"><td data-note="Best month">12</td><td data-note="+5 %">12</td><img alt="Ei"><p>35 s</p></section></div>');
  copy.documentElement = { getAttribute: () => 'en', setAttribute() {} };
  const { bake } = load([['bake', '17-editor-languages-canvas.js']], { deckLanguages: { originalCode: 'en', showIn() {}, showNarration() {}, translationOf: () => null }, NARRATION_LANGUAGE: /^$/, bakeBlockMasters() {}, productionCues: {} });
  const [best, five] = copy.querySelectorAll('td'), picture = copy.querySelector('img'), seconds = copy.querySelector('p');
  bake.call({ unitsOf: () => [{ element: best, kind: 'note' }, { element: five, kind: 'note' }, { element: picture, kind: 'alt' }, { element: seconds, kind: 'text' }] }, copy, 'nl');
  assert.deepEqual([best, five, picture, seconds].map(element => element.getAttribute('lang')), ['en', null, 'en', null]);
});

test('a one-language copy saved again in another language: the words translated now lose the mark the first copy gave them, a mark of the author stays (B16)', () => {
  const context = load([['showIn', '04b-languages.js']]);
  const page = parseDocument('<div id="stage"><img alt="An egg" lang="en" data-lang-left="" data-tr-fr="Un œuf"><p lang="la" data-tr-fr="Bonjour">Salve</p></div>');
  const self = { translationOf: (element, code) => element.getAttribute('data-tr-' + code), writeUnit() {} };
  context.showIn.call(self, page.getElementById('stage'), 'fr');
  assert.equal(page.querySelector('img').getAttribute('lang'), null);
  assert.equal(page.querySelector('p').getAttribute('lang'), 'la');
});

test('a drawn chart callout carries the language of its cell (B16)', () => {
  const { chartNotesOf, chartNotesSvg } = load([['chartNotesOf', '07-components-charts-3.js'], ['chartNotesSvg', '07-components-charts-3.js']], { escapeHtml: text => text });
  const items = chartNotesOf([{ values: [{ note: 'Best month', noteStep: 0, noteLang: 'en' }, { note: 'Beste', noteStep: 0 }] }]);
  const [first, second] = chartNotesSvg(items, -1, false).split('</g>');
  assert.match(first, / lang="en" /);
  assert.doesNotMatch(second, / lang=/);
});

test('Save one language of a talk version counts the untranslated texts of its slides only (B16)', () => {
  const context = load([['unfinished', '17-editor-languages-3.js'], ['countedRows', '17-editor-languages-3.js']], { outputScope: { current: () => null, serializeScope: () => ({ names: ['one'] }) } });
  const row = name => ({ element: {}, scene: { getAttribute: () => name } });
  const self = { rows: () => [row('one'), row('two')], twinsOf: () => new Map(), progress: (code, rows) => ({ done: 0, total: rows.length }), target: 'nl', box: {}, twinFollowers: new Set(), once: rows => rows };
  self.countedRows = context.countedRows;
  assert.equal(context.unfinished.call(self, 'nl').total, 1);
});

test('Find and replace: the words replaced are no longer an example, an unchanged part keeps its mark (B17)', () => {
  const unmarked = [];
  const context = load([['blockSpot', '20-editor-find.js']], { editorTools: { unmarkSample: element => unmarked.push(element) }, editorLayers: { isLocked: () => false } });
  const first = { nodeValue: 'Your ', parentElement: { name: 'kept' } }, second = { nodeValue: 'headline', parentElement: { name: 'changed' } };
  const spot = context.blockSpot({}, [first, second]);
  spot.replace(/headline/g, () => 'headline');
  assert.equal(unmarked.length, 0);
  spot.replace(/headline/g, () => 'numbers');
  assert.deepEqual(unmarked.map(element => element.name), ['changed']);
});

test('Texts drawer: a changed example text loses its mark, the same words keep it (B17)', () => {
  const { writeTextItem } = load([['writeTextItem', '14-texts.js']], { emptiedTexts: new Set() });
  const removed = [];
  const marked = { removeAttribute: name => removed.push(name) };
  const item = value => ({ kind: 'text', original: 'Your headline', node: { nodeValue: value }, element: { closest: selector => (selector === '[data-sample]' ? marked : null) } });
  writeTextItem(item('Your headline'), 'Your headline');
  assert.deepEqual(removed, []);
  writeTextItem(item('Your headline'), 'Sales grew');
  assert.deepEqual(removed, ['data-sample']);
});

test('a presenter that finds its held audience window again keeps it held, however long it was away (B45)', () => {
  const restored = [], toasts = [];
  const context = load([['takeOverHold', '12b-hold-log.js']], { presenter: { panel: null }, showToast: text => toasts.push(text), ui: key => key });
  let renders = 0;
  const audienceHold = { on: false, message: 'Back at 2', restore(hold) { restored.push(hold); this.on = hold.on; }, render() { renders++; }, takeOverHold: context.takeOverHold };
  audienceHold.takeOverHold({ view: '' });   // (not held)
  audienceHold.takeOverHold(undefined);
  assert.equal(restored.length, 0);
  audienceHold.takeOverHold({ held: true, holdMessage: 'Back at 2' });
  audienceHold.takeOverHold({ held: true, holdMessage: 'Another' });   // (held already: what the presenter has wins)
  assert.deepEqual(plain(restored), [{ on: true, message: 'Back at 2' }]);
  assert.deepEqual(toasts, ['hold.note']);
  audienceHold.on = false; audienceHold.released = true;   // (released here before the windows linked again)
  audienceHold.takeOverHold({ held: true, holdMessage: 'Back at 2' });
  assert.equal(restored.length, 1);
  const greeting = load([['heldForGreeting', '10-presenter-bridges.js']], { audienceHold, audienceIsHeld: () => true });
  assert.deepEqual(plain(greeting.heldForGreeting()), { held: true, holdMessage: 'Back at 2' });
});

test('the hold is taken over before the found window gets its snapshot (B45)', () => {
  const calls = [], audience = {};
  const context = load([['handlePeerMessage', '05-sync-messages.js']], { MESSAGE_SOURCE: 'talk', SYNC_ORIGIN: '*', sync: { isAudience: false }, extraWindowMessage: () => false, peerWindow: () => null,
    isGreeting: () => true, isOwnAudienceWindow: () => true, adoptAudienceHold: greeting => calls.push(['adopt', greeting.held]), answerProtocolMessage: () => { calls.push(['snapshot']); return true; } });
  context.handlePeerMessage({ source: audience, origin: 'null', data: { source: 'talk', type: 'presence', payload: { held: true } } });
  assert.deepEqual(plain(calls), [['adopt', true], ['snapshot']]);
});

test('on a touch screen the − and + of an adjustable number keep their larger size (B45)', () => {
  const css = readRepo('src/css/effects-charts.css');
  const base = css.indexOf('.fx-adjust button { width: 32px'), touch = css.indexOf('@media (hover: none)');
  assert.ok(base >= 0 && touch > base, 'the base size must come before the touch size, or it wins');
});

test('Texts drawer: a changed translation of an example text loses the example mark too (B17)', () => {
  const real = parseDocument('<section class="scene" data-name="a"><h2 data-tr-nl="Uw titel">Your <span data-sample="" data-sample-was="headline">headline</span></h2></section>').querySelector('section');
  const app = load([['writeTranslations', '14-texts.js'], ['unmarkTranslated', '04b-languages.js']], {
    deckLanguages: { parse: () => [{ code: 'nl' }], originalCode: 'en', code: 'nl', showIn() {}, readUnit: unit => unit.textContent },
    cloneWithEmptied: scene => parseDocument(scene.outerHTML).querySelector('section'), collectTextItems: () => [],
    itemsShownIn: ([shown]) => [{ legacy: 'a#1', element: shown.querySelector('h2') }], translatedUnit: element => element, asLanguage: (code, run) => run(),
    writeTextItem: item => { item.element.textContent = 'Groei'; item.element.removeAttribute('data-sample'); },
  });
  app.writeTranslations.call({ changeKeyOf: () => 'a#1' }, { getElementById: () => null }, [real], { 'a#1': { text: 'Groei' } }, () => true, new Map());
  const heading = real.querySelector('h2');
  assert.equal(heading.getAttribute('data-tr-nl'), 'Groei');
  assert.equal(real.querySelector('[data-sample], [data-sample-was]'), null);
});

test('a held audience window still takes a new theme and changed slide texts', () => {
  const { ignoresPeerMessage } = load([['ignoresPeerMessage', '05-sync-messages.js']], { sync: { isAudience: true, waitingForSnapshot: false }, audienceIsHeld: () => true });
  assert.equal(ignoresPeerMessage('look'), false);
  assert.equal(ignoresPeerMessage('texts'), false);
  assert.equal(ignoresPeerMessage('goto'), true);
});

test('a typed or imported translation drops the example marks; a machine one and a copy of the original keep them (B55)', () => {
  const run = (value, how) => {
    const slide = parseDocument('<section class="scene"><ul data-sample=""><li><b data-sample="">One</b></li></ul></section>').querySelector('section');
    const item = slide.querySelector('li');
    const app = load([['store', '17-editor-languages.js'], ['unmarkTranslated', '04b-languages.js']], {
      translationMarks: { ATTRIBUTE: 'data-trans-state', note() {} }, deckLanguages: { readUnit: element => element.innerHTML },
    });
    app.store.call({ sameHtml: (a, b) => a === b }, item, 'nl', value, how);
    return slide.querySelectorAll('[data-sample]').length;
  };
  assert.equal(run('Een'), 0);
  assert.equal(run('Een', 'machine'), 2);
  assert.equal(run('<b data-sample="">One</b>'), 2);
});

test('a translation typed on the canvas does not bring an inner example mark back (B56)', () => {
  const slide = parseDocument('<section class="scene"><h2 data-tr-orig=\'Your <span data-sample="">headline</span>\'>Uw titel</h2></section>').querySelector('section');
  const app = load([['restoreFromCanvas', '17-editor-languages-canvas.js'], ['unmarkTranslated', '04b-languages.js']], {
    translationMarks: { note() {} }, deckLanguages: { readUnit: element => element.innerHTML, translationOf: () => null, writeUnit: (element, html) => { element.innerHTML = html; } },
  });
  app.restoreFromCanvas.call({ code: () => 'nl', sameShown: (a, b) => a === b, textOnly: () => true }, slide);
  assert.equal(slide.querySelector('h2').getAttribute('data-tr-nl'), 'Uw titel');
  assert.equal(slide.querySelector('[data-sample]'), null);
});
