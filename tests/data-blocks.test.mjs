// The one rule of the JSON data blocks (dataBlocks, src/js/01b-data-blocks.js; round 183): a block that cannot be read gives a safe
// default (the lines that can, for ASSETS and INTERFACE TEXTS), and every save writes its own text back byte for byte: the editor's
// buildCopy and serialize (src/js/17-editor-save.js) with the real applyGlobalSettingsTo, policy and pruning, and Save a copy without
// the editor (buildPresentationCopy, src/js/13-copy-policy.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const base = load(['parseJsonOr', 'hasOwn']);
const pieces = load([...DATA_BLOCK_PIECES], { parseJsonOr: base.parseJsonOr, document: parseDocument('') });

test('salvageJsonLines: the "key": "text" lines that can be read, nothing else', () => {
  const text = '{ "broken": ,\n{\n  "img/a.png": "data:a",\n  "img/b\\"q.png": "data:b",\n  "nested": {"x": 1},\n  "img/c.png": "data:c"\n}';
  assert.deepEqual(plain(pieces.salvageJsonLines(text)), { 'img/a.png': 'data:a', 'img/b"q.png': 'data:b', 'img/c.png': 'data:c' });
});

test('dataBlocks.parse: an empty block is fine, text that is not a JSON object is not', () => {
  const blocks = pieces.dataBlocks;
  assert.equal(blocks.parse('deckTables', '').ok, true);
  assert.equal(blocks.parse('deckTables', '\n{"tables": []}\n').ok, true);
  assert.equal(blocks.parse('deckTables', '{ "broken": ,').ok, false);
  assert.equal(blocks.parse('deckTables', '[1, 2]').ok, false);
  assert.equal(blocks.parse('deckThemes', 'null').ok, false);
});

test('dataBlocks.read: a broken block gives the fallback, a broken ASSETS or INTERFACE TEXTS block the lines that can be read', () => {
  const page = parseDocument('<script id="deckThemes">{ "broken": , {}</script><script id="deckAssets">{ "broken": ,\n  "img/a.png": "data:a",\n}</script><script id="deckAnimations"></script>');
  const blocks = pieces.dataBlocks;
  assert.equal(blocks.read('deckThemes', 'fallback', page), 'fallback');
  assert.deepEqual(plain(blocks.read('deckAssets', {}, page)), { 'img/a.png': 'data:a' });
  assert.equal(blocks.read('deckAnimations', 'empty', page), 'empty');
  assert.equal(blocks.read('deckTables', 'missing', page), 'missing');
  assert.deepEqual([...blocks.brokenIn(page).keys()], ['deckAssets', 'deckThemes']);
});

const BIG = 'x'.repeat(100001);   // (a block over the size buildCopy holds out of the clone as a marker)
/** A small file with every JSON data block (each valid); `big`: ASSETS and the translated texts over the held size. */
function fixture(big) {
  return `
<div id="deck" data-deck-id="deck-1">
  <div id="stage"><section class="scene" data-name="a"><img data-asset="img/slide.png"><img data-asset="img/master.png"></section></div>
  <template id="slideTemplates"><section data-name="template-title"></section></template>
  <script id="deckThemes">
{"active": "Dark", "themes": {"Dark": {"--color-background": "#000000"}, "Light": {"--color-background": "#ffffff"}}}
</script>
  <script id="deckUiTexts">
{
  "nav.next": "Next",
  "editor.save": "Save"
}
</script>
  <script id="deckAnimations">
{"fade": {"trigger": "slide"}}
</script>
  <script id="deckTextStyles">
{"lead": {"name": "Lead", "values": {}}}
</script>
  <script id="deckTables">
{"tables": [{"name": "sales", "columns": ["A"], "rows": [["1"]]}]}
</script>
  <script id="deckBlocks">
{"blocks": [{"name": "logo", "html": "<img data-asset=\\"img/master.png\\">"}]}
</script>
  <script id="deckAssets">
{
  "img/slide.png": "data:s",
  "img/master.png": "data:m",
  "img/unused.png": "data:u${big ? BIG : ''}"
}
</script>
</div>`;
}
const IDS = ['deckAssets', 'deckUiTexts', 'deckThemes', 'deckAnimations', 'deckTextStyles', 'deckTables', 'deckBlocks'];
/** The fixture with block `id` broken the way a hand edit breaks it. */
const broken = (id, big) => fixture(big).replace('<script id="' + id + '">\n', '<script id="' + id + '">\n{ "broken": , \n');
const textOf = (html, id) => (new RegExp('<script id="' + id + '">([\\s\\S]*?)</script>').exec(html) || [])[1];

/** The editor's save pipeline with the page reading nothing of the broken block (no themes, no interface texts: what a broken file gives). */
function pipeline() {
  const blocks = load([...DATA_BLOCK_PIECES], { parseJsonOr: base.parseJsonOr, document: parseDocument('') });
  return load(
    ['COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy', 'giveNewDeckId', 'NARRATION_LANGUAGE', 'narrationLanguagesOf', 'ASSET_ATTRIBUTES', 'ASSET_SELECTOR', 'assetRefsOf', 'pruneAssetsOf',
      'readAssetsOf', 'assetLines', 'assetsBlockText', 'writeAssetsOf', 'salvageJsonLines', 'keepNewFilesOf', 'withoutUnusedFiles', 'applyGlobalSettingsTo', 'buildCopy', 'bakedLanguageOf', 'openLanguageOf', 'finishCopy', 'serialize', 'buildPresentationCopy', 'keepActiveThemeOnly', 'copyThemeNames', 'isDarkColor', 'effectNamesIn', 'dropUnusedEffectCss'],
    {
      parseJsonOr: base.parseJsonOr, hasOwn: base.hasOwn, dataBlocks: blocks.dataBlocks, Node: { TEXT_NODE: 3 }, DECK_ID: 'deck-1', Date, Math, JSON,
      rehearsalAudio: { keptNamesOf: () => [] }, renumberSlideBanners() {}, editorRoutes: { writeIds() {} }, editorLanguages: { code: () => '', bake() {} },
      themeLibrary: { all: () => ({}) }, colorSettings: { activeThemeName: () => '', hasOverrides: () => false, current: () => ({ '--color-background': '#000000' }), currentWithLook: () => ({ '--color-background': '#000000' }) },
      spotlightSettings: { current: () => ({}) }, interfaceTexts: { merged: () => ({}) }, isHexColor: () => true, ui: key => key,
      applySlideSettingsTo() {}, runSafely: (what, run) => run(), cloneWithEmptied: source => source.cloneNode(true), serializeDocument: copy => copy.outerHTML, markedPart: () => /(?!)/, copyThemeOnly: { on: () => true },
    });
}

for (const big of [false, true]) {
  for (const id of IDS) {
    test('a broken ' + id + ' block is saved byte for byte' + (big ? ' (big blocks held as markers)' : ''), () => {
      const context = pipeline(), file = broken(id, big), original = textOf(file, id);
      const model = parseDocument(file);
      const editor = { model, browserSettingsInto: () => null, buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf };
      context.dataBlocks.remember(model);
      for (const options of [{}, { savedAt: 'now' }, { newFile: true }, { withoutPresenter: true }]) {
        const saved = textOf(context.serialize.call(editor, options), id);
        if (id === 'deckAssets' && options.withoutPresenter) {   // (round 336: a copy for others: a new block of the files its slides use; nothing else of the damaged text, which may hold a private recording)
          const files = JSON.parse(saved), read = context.salvageJsonLines(original);
          assert.ok(Object.keys(files).length, 'the pictures in use stay');
          assert.ok(!('img/unused.png' in files), 'the unused file left the copy');
          Object.keys(files).forEach(name => assert.equal(files[name], read[name]));
        } else assert.equal(saved, original, id + ' with ' + JSON.stringify(options));
      }
      model.getElementById(id).textContent = '\n{}\n';   // (a change made to the block in the editor never replaces the text it had)
      assert.equal(textOf(context.serialize.call(editor, {}), id), original);
    });
  }
}

test('a block that can be read is written as before (themes and interface texts from the page, unused pictures dropped)', () => {
  const context = pipeline(), model = parseDocument(fixture(false));
  context.dataBlocks.remember(model);
  const html = context.serialize.call({ model, browserSettingsInto: () => null, buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf }, {});
  assert.ok(!html.includes('img/unused.png'));
  assert.ok(html.includes('"img/master.png"'));
  assert.equal(textOf(html, 'deckUiTexts'), '\n{}\n');   // (what interfaceTexts.merged gives here)
});

test('a shared copy still leaves out a private block that cannot be read', () => {
  const context = pipeline(), model = parseDocument(broken('deckTables'));
  context.dataBlocks.remember(model);
  assert.equal(textOf(context.serialize.call({ model, browserSettingsInto: () => null, buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf }, { withoutEditor: true }), 'deckTables'), '\n{}\n');
});

test('a broken deckBlocks block keeps every picture (what its masters use cannot be known)', () => {
  const context = pipeline(), model = parseDocument(broken('deckBlocks'));
  context.dataBlocks.remember(model);
  assert.ok(context.serialize.call({ model, browserSettingsInto: () => null, buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf }, {}).includes('img/unused.png'));
});

test('Save a copy without the editor (buildPresentationCopy) keeps a broken block byte for byte', () => {
  for (const id of IDS) {
    const file = broken(id), context = pipeline();
    context.originalHtml = () => file;
    context.DOMParser = class { parseFromString(text) { return parseDocument(text); } };
    context.giveNewDeckId = () => {};
    assert.equal(textOf(context.buildPresentationCopy(), id), textOf(file, id), id);
  }
});
