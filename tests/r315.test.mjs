// Round 315: unit tests of small fixes: every function the script calls exists; a version's planned times follow a renamed slide; lines drawn on a slide
// stay with it; a full event log is drawn again; Dutch and French numbers with a minus; translations of nl-BE beside nl-NL; a chart callout found and replaced
// as plain text; a take of the narration goes to the slide and language it was recorded for; the file check finds the data blocks by their tag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { jsParts, load, plain, readRepo } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('every function the script calls by name is defined somewhere (a wrong name only fails when its line runs)', () => {
  const source = jsParts.map(part => part.text).join('\n') + readRepo('src/shell/unpack.js');
  const code = source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[\s;{}(,])\/\/.*$/gm, '$1');
  const known = new Set(code.match(/(?<=[^\w$.](?:function\*?|const|let|class)\s+)[\w$]+/g));   // declared
  for (const list of code.match(/(?<=(?:const|let)\s*)[{[][^=;]*[}\]](?=\s*=)/g) || []) for (const name of list.match(/[\w$]+/g) || []) known.add(name);   // taken out of an object or a list
  for (const list of code.match(/\([^()]*(?:\([^()]*\)[^()]*)*\)(?=\s*(?:=>|\{))|[\w$]+(?=\s*=>)/g) || []) for (const name of list.match(/[\w$]+/g) || []) known.add(name);   // parameters
  for (const name of code.match(/(?<=,\s*)[\w$]+(?=\s*=[^=])/g) || []) known.add(name);   // const a = 1, b = …
  for (const name of code.match(/^\s*(?:async\s+)?[\w$]+(?=\()/gm) || []) known.add(name.trim().replace(/^async\s+/, ''));   // methods (and calls at the start of a line, see below)
  const calls = new Set(code.match(/(?<![\w$.'"`\-#@&])[a-z][a-z\d]*[A-Z][\w$]*(?=\()/g));
  const browser = new Set(['matchMedia', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'getComputedStyle', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback',
    'queueMicrotask', 'getSelection', 'createImageBitmap', 'addEventListener', 'removeEventListener', 'encodeURIComponent', 'decodeURIComponent', 'isNaN', 'isFinite', 'parseFloat', 'parseInt', 'encodeURI', 'preventDefault', 'skewX', 'rotateY', 'translateZ']);   // (the last ones: words in a comment, CSS in a text)
  assert.ok(calls.size > 800, 'the calls are found (' + calls.size + ')');
  assert.deepEqual([...calls].filter(name => !known.has(name) && !browser.has(name)), []);
  assert.ok(!/\bshowStepOf\b/.test(code), 'the name that started this');
});

test('renameSlide: a version\'s own planned time follows the slide\'s new name', () => {
  const { editorRoutes } = load(['parseJsonOr', 'hasOwn', 'editorRoutes'], { editor: { modelScenes: () => ['intro', 'fresh', 'end'].map(name => ({ getAttribute: () => name })) } });
  const attributes = {};
  editorRoutes.deckElement = () => ({ getAttribute: key => attributes[key] ?? null, setAttribute: (key, value) => { attributes[key] = value; } });
  editorRoutes.routes = () => [{ id: 'v1', name: 'Short', slides: ['intro', 'old'], times: { intro: 20, old: 75 } }, { id: 'v2', name: 'Long', slides: ['old', 'end'], times: { fresh: 9, end: 5 } }];
  editorRoutes.renameSlide('old', 'fresh');
  assert.deepEqual(JSON.parse(attributes['data-routes']), [{ id: 'v1', name: 'Short', slides: ['intro', 'fresh'], times: { intro: 20, fresh: 75 } }, { id: 'v2', name: 'Long', slides: ['fresh', 'end'], times: { end: 5 } }]);
});

test('ink: a line still being drawn is kept and sent for the slide it was drawn on, also when the talk moves on or the pen goes off', () => {
  const sent = [], kept = [], frames = [];
  const state = { currentIndex: 0, step: 0 };
  const { ink } = load(['ink'], { state, sync: {}, sendToPeer: (type, payload) => sent.push(payload), requestAnimationFrame: run => frames.push(run), setTimeout: () => 0, announce() {}, ui: key => key, isTouchScreen: () => false, pointerTools: {}, presenterHint() {} });
  ink.keep = index => kept.push(index);
  ink.chipShows = () => true;
  const line = { kind: 'pen', step: 0, points: [[1, 1], [9, 9]] };
  ink.strokes.set(0, [line]); ink.drawing = line; ink.pointer = 7; ink.drawnOn = 0;
  state.currentIndex = -1;   // (a slide that starts again)
  ink.end();                 // (what goToSlide does first)
  state.currentIndex = 1;    // the other slide, before the message goes
  ink.send();
  frames.forEach(run => run());
  assert.deepEqual(kept, [0]);
  assert.deepEqual(plain(sent), [{ slideIndex: 0, strokes: [line] }, { slideIndex: 1, strokes: [] }]);
  ink.mode = 'pen'; ink.drawing = line; ink.pointer = 7; ink.drawnOn = 1;
  ink.toggle('pen');
  assert.equal(ink.drawing, null);
  assert.equal(ink.pointer, null);
  assert.match(readRepo('src/js/08-navigation.js'), /ink\.end\(\);[^\n]*\n\s*state\.currentIndex = index;/, 'goToSlide ends the line before it changes the slide');
});

test('the event log: a full log keeps its length, and its list is drawn again', () => {
  const { presenterLog } = load(['presenterLog'], { sync: {}, presenter: { panel: {} }, presenterTimer: { elapsedMs: () => 0 }, DECK_ID: 'x', sessionStorage: { getItem: () => null, setItem() {} }, parseJsonOr: () => [], ui: key => key, audienceHold: {} });
  presenterLog.MAX = 3;
  let draws = 0;
  presenterLog.render = () => { if (presenterLog.shown === presenterLog.entries.length) return; presenterLog.shown = presenterLog.entries.length; draws++; };
  for (let at = 0; at < 6; at++) presenterLog.add('hold', at % 2);
  assert.equal(presenterLog.entries.length, 3);
  assert.equal(draws, 6);
});

test('a cell of a Dutch or French sheet: a thousands point after a minus; 0.125 is a decimal in every language', () => {
  const ctx = load(['dataBody', 'dataLoneMark', 'dataDecimalMark', 'dataNumber']);
  assert.deepEqual(plain(ctx.dataNumber('-1.234', true)), { moved: '', value: -1234, text: '-1234' });
  assert.equal(ctx.dataNumber('-1.234', false).value, -1.234);
  assert.equal(ctx.dataNumber('0.125', true).value, 0.125);
  assert.equal(ctx.dataNumber('0,125', false).value, 0.125);
  assert.equal(ctx.dataLoneMark('0.125'), false);
  assert.equal(ctx.dataDecimalMark(['0.125', '3'], ','), '.');
  assert.equal(ctx.dataDecimalMark(['1.234', '2.345', '0.125', '3'], '.'), '.', 'one cell that says it decides for the others');
});

test('importText: a file for nl-BE goes to nl-BE, also when nl-NL stands first; the one shown wins when neither is exact', () => {
  const asked = [];
  const make = (target, code) => {
    const { importText } = load([['importText', '17-editor-languages-3.js']], { ui: (key, values) => key + (values && values.file ? ' ' + values.file : ''), showToast() {}, askToConfirm: words => { asked.push(words); return false; } });
    const self = { target, list: () => [{ code: 'nl-nl', name: 'NL' }, { code: 'nl-be', name: 'BE' }], nameOf: code => code, readFile: () => ({ code, entries: [] }), markLiterals: data => data, rows: () => [], say(words) { self.said = words; } };
    importText.call(self, 'x', 'file.csv');
    return self;
  };
  assert.equal(make('nl-be', 'nl-be').target, 'nl-be');
  assert.deepEqual(asked, [], 'the exact language is the one shown: nothing to ask');
  make('nl-nl', 'nl-be');
  assert.deepEqual(asked, ['editor.transImportOther BE']);
  asked.length = 0;
  make('nl-be', 'nl');
  assert.deepEqual(asked, []);
  assert.equal(make('nl-be', 'fr').said, 'editor.transImportLanguage');
});

test('Find and replace: a chart callout is plain text, in the translation and in the original', () => {
  const doc = parseDocument('<section data-name="a" data-title="T"><table><tbody><tr><td data-note="">4</td></tr></tbody></table></section>');
  const scene = doc.querySelector('section'), cell = doc.querySelector('td');
  cell.setAttribute('data-note', 'R&D peak');
  cell.setAttribute('data-tr-nl', 'R&D piek');
  let code = 'nl';
  const { editorFind } = load(['editorFind'], { NodeFilter: { SHOW_TEXT: 4 }, editor: { model: { createTreeWalker: () => ({ nextNode: () => false }), createElement: () => { throw new Error('a callout read as markup'); } } }, deckLanguages: { translationOf: (element, lang) => element.getAttribute('data-tr-' + lang) },
    editorLayers: { isLocked: () => false },
    editorLanguages: { code: () => code, unitsOf: () => [{ element: cell, kind: 'note' }], store: (element, lang, value) => element.setAttribute('data-tr-' + lang, value) } });
  const [translated] = editorFind.spotsOf(scene);
  translated.replace(/piek/g, () => 'top');
  assert.equal(cell.getAttribute('data-tr-nl'), 'R&D top');
  code = '';
  const callout = editorFind.spotsOf(scene).find(spot => spot.get() === 'R&D peak');
  assert.ok(callout, 'the original callout is found');
  callout.replace(/peak/g, () => 'high');
  assert.equal(cell.getAttribute('data-note'), 'R&D high');
});

test('narration: a take is written on the slide and language it was made for, while the window shows another', async () => {
  const slides = ['one', 'two'].map(name => { const all = { 'data-name': name }; return { all, getAttribute: key => all[key] ?? null, hasAttribute: key => key in all, setAttribute: (key, value) => { all[key] = value; }, removeAttribute: key => { delete all[key]; } }; });
  let free;
  const { editorNarration } = load(['hasOwn', 'editorNarration'], { editor: { modelScenes: () => slides, whenModelFree: () => new Promise(done => { free = done; }), modelAssets: () => ({}), edit: change => change() },
    deckLanguages: { narrationName: (name, lang) => name + (lang ? '-' + lang : '') }, ui: key => key, showToast() {}, addAsset: () => 'audio/x.webm', writeAssetsOf() {}, assetRefsOf: () => [] });
  Object.assign(editorNarration, { name: 'one', lang: 'nl', draw() {}, stopPlayer() {} });
  const take = editorNarration.target();
  editorNarration.name = 'two'; editorNarration.lang = '';   // (Next slide, another language, while the sound was read)
  editorNarration.keep('data:audio/webm;base64,AA==', 3, [1.5], 'label', take);
  free(true);
  await new Promise(done => setImmediate(done));
  assert.equal(slides[0].all['data-narration-nl'], 'audio/x.webm');
  assert.equal(slides[0].all['data-narration-steps-nl'], '1.5');
  assert.deepEqual(Object.keys(slides[1].all), ['data-name']);
  assert.deepEqual([editorNarration.name, editorNarration.lang], ['two', ''], 'the window stays where it was');
});

test('sameAsLoaded finds the data blocks by their tag, not by words on a slide', () => {
  const { fileBlockAt } = load(['fileBlockAt']);
  const page = '<p>&lt;script id="deckAssets"&gt; or id="deckAssets"</p>\n<script type="application/json" id="deckAssets">{}</script>';
  assert.equal(fileBlockAt(page, 'deckAssets'), page.indexOf('<script'));
});

test('block lookup reaches the real tags in the built presentation', () => {
  const { fileBlockAt } = load(['fileBlockAt']);
  const page = readRepo('Presentation.html');
  for (const id of ['deckUiTexts', 'deckFonts', 'deckAssets']) {
    const at = fileBlockAt(page, id);
    assert.ok(at > page.indexOf('<!-- ==================== END OF THE SLIDES'));
    assert.equal(page.slice(at, page.indexOf('>', at)).includes('id="' + id + '"'), true);
  }
});

for (const action of ['compare', 'pack']) test(action + ' the real blocks after a saved layout quoting tags', async () => {
  const fake = '<script type="application/json" id="deckUiTexts">{}</script><script id="deckAssets">{}</script><style id="deckFonts">fake</style>';
  const tail = '<script type="application/json" id="deckUiTexts">{"real":true}</script><script id="deckAssets">{"p":"img"}</script><style id="deckFonts">real</style>';
  const tree = parseDocument('<template id="slideTemplates"><section><template><p>Nested</p></template><xmp></xmp></section></template>' + tail);
  tree.getElementById('slideTemplates').content.querySelector('xmp').textContent = '</section></template>' + fake;
  const boundary = '<!-- END OF THE SLIDES -->', before = boundary + tree.getElementById('slideTemplates').outerHTML;
  const { sameAsLoaded, packedTextsOf } = load(['fileBlockAt', 'sameAsLoaded', 'packedTextsOf'], {
    originalTree: tree, pageText: text => text, CompressionStream, Response, Blob, btoa,
    DOMParser: class {
      parseFromString(text) { return { documentElement: { outerHTML: '<#document>' + text.slice(boundary.length) + '</#document>' } }; }
    },
  });
  if (action === 'compare') {
    assert.equal(sameAsLoaded(before + tail), true);
    assert.equal(sameAsLoaded(before + tail.replace('img', 'other')), false);
    assert.equal(sameAsLoaded(before + tail.replace('>real<', '>changed<')), false);
  } else {
    const out = await packedTextsOf(before + tail);
    assert.ok(out.startsWith(before));
    assert.match(out.slice(before.length), /^<script type="application\/x-gzip-base64"/);
  }
});

test('sameAsLoaded compares the actual assets and fonts after slide examples', () => {
  const page = '<xmp><script id="deckAssets">{}</script><style id="deckFonts">fake</style></xmp><!-- END OF THE SLIDES --><script id="deckAssets">{"p":"img"}</script><style id="deckFonts">real</style>';
  const tree = parseDocument('<xmp></xmp><script id="deckAssets">{"p":"img"}</script><style id="deckFonts">real</style>');
  tree.querySelector('xmp').textContent = '<script id="deckAssets">{}</script><style id="deckFonts">fake</style>';
  const { sameAsLoaded } = load(['fileBlockAt', 'sameAsLoaded'], { originalTree: tree, pageText: text => text, DOMParser: class {
    parseFromString(text) { return { documentElement: { outerHTML: '<#document>' + text.replace('<!-- END OF THE SLIDES -->', '') + '</#document>' } }; }
  } });
  assert.equal(sameAsLoaded(page), true);
  assert.equal(sameAsLoaded(page.replace('img', 'other')), false);
});

test('Retake: cancelling the question to share the tab leaves the take whole; the end goes only when the recording can start', async () => {
  const calls = [];
  const { takeRecorder } = load(['takeJoinPlan', 'takeRetakeCut', 'takeRecorder'], { scenes: [{ dataset: { name: 'a' } }, { dataset: { name: 'b' } }], VIDEO_SIZES: { 1080: [1920, 1080] }, videoCanRecord: () => true, ui: key => key, showToast: words => calls.push(words),
    videoShareThisTab: () => { calls.push('asked'); return Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })); } });
  const segments = [{ id: 's1', ms: 5000 }, { id: 's2', ms: 4000 }];
  Object.assign(takeRecorder, { phase: 'list', segments, options: { height: 1080 }, display: null, closeCard() {}, release() {}, showList() { calls.push('list'); this.phase = 'list'; }, forget: async ids => { calls.push(['forget', ...ids]); }, ask: async () => null });
  takeRecorder.retake({ name: 'b', segment: 0, at: 2000 });
  assert.deepEqual(calls, ['asked'], 'the browser is asked right in the click');
  await new Promise(done => setImmediate(done));
  assert.deepEqual(calls, ['asked', 'list', 'take.denied']);
  assert.equal(takeRecorder.segments, segments);
  assert.deepEqual(plain(takeRecorder.segments), [{ id: 's1', ms: 5000 }, { id: 's2', ms: 4000 }]);
});

test('a stale retake warns without changing the open card', async () => {
  const words = [];
  const { takeRetakenElsewhere } = load(['takeRetakenElsewhere'], { showToast: key => words.push(key), ui: key => key });
  const take = notes => ({ segments: [{ id: 's1', session: 's1' }], leftInStore: [], ask: async (mode, make) => ({ value: make({ getAll: () => notes }, { getAllKeys: () => ({ result: notes.map(note => [note.id, 0]) }) }) }), stored: async () => assert.fail('the store is left alone'), showList: () => assert.fail('keep the card') });
  assert.equal(await takeRetakenElsewhere(take([{ id: 's1', session: 's1', ms: 9 }, { id: 'x', session: 'x', ms: 9 }])), false, 'a take of its own is another take');
  assert.equal(await takeRetakenElsewhere(take([{ id: 's1', session: 's1', ms: 9 }, { id: 's2', session: 's1', ms: 9 }])), true);
  assert.deepEqual(words, ['take.changedElsewhere']);
});
