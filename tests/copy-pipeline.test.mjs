// The copy pipeline end to end on a small document: buildCopy and serialize (src/js/17-editor-save.js) with the real policy and asset
// pruning, asserted on the written text: a big reusable master keeps its picture, a retained layout loses its private cues,
// New presentation drops the old deck's custom JavaScript while the author's own save keeps it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const base = load(['parseJsonOr', 'hasOwn']);
const context = load(
  ['markedPart', 'slideBannerOf', 'placeSlide', 'narrowToSlides', 'dropLeftOutData', 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy', 'giveNewDeckId', 'NARRATION_LANGUAGE', 'narrationLanguagesOf', 'ASSET_ATTRIBUTES', 'ASSET_SELECTOR', 'escapeHtml', 'assetRefsOf', 'pruneAssetsOf',
    'fontNamesIn', 'usedFontFaces', 'effectNamesIn', 'dropUnusedEffectCss',
    ...DATA_BLOCK_PIECES, 'readAssetsOf', 'assetLines', 'assetsBlockText', 'writeAssetsOf', 'salvageJsonLines', 'keepNewFilesOf', 'buildCopy', 'bakedLanguageOf', 'openLanguageOf', 'finishCopy', 'serialize'],
  {
    parseJsonOr: base.parseJsonOr, hasOwn: base.hasOwn, document: parseDocument(''), Node: { TEXT_NODE: 3, COMMENT_NODE: 8 }, DECK_ID: 'deck-1', Date, Math,
    root: {}, getComputedStyle: () => ({ getPropertyValue: () => '' }), copyThemeOnly: { on: () => false },
    rehearsalAudio: { keptNamesOf: () => [] },
    applyGlobalSettingsTo() {}, renumberSlideBanners() {}, editorRoutes: { writeIds() {} }, editorLanguages: { code: () => '', bake() {} },
    runSafely: (what, run) => run(), cloneWithEmptied: source => source.cloneNode(true), serializeDocument: copy => copy.outerHTML,
    speakers: { namesOf: list => list.map(() => '') }, keepSpeakers() {}, remapSlideRefs: () => [],
  });

const BIG = 'x'.repeat(100001);   // (a block master text over the size that buildCopy keeps out of the copy as a marker)
const FIXTURE = `
<div id="deck" data-deck-id="deck-1">
  <div id="stage"><section class="scene" data-name="a"><img data-asset="img/slide.png"></section></div>
  <template id="slideTemplates"><section data-name="template-title" data-cues="LAYOUTCUE-private"><img data-asset="img/layout.png"></section></template>
  <script id="deckBlocks">{"blocks":[{"html":"<img data-asset=\\"img/master.png\\">","pad":"${BIG}"}]}</script>
  <script id="deckAssets">{"img/slide.png":"s","img/layout.png":"l","img/master.png":"m","img/unused.png":"u"}</script>
  <script type="text/plain" id="deckCustomJs">CUSTOMJS-private</script>
</div>`;

const written = options => context.serialize.call({ model: parseDocument(FIXTURE), browserSettingsInto: () => null, buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf }, options);

test('export cuts the real optional code without treating slide examples or custom code as delimiters', () => {
  const doc = parseDocument('<div id="deck"><style id="deckCustomCss"></style><script id="deckCustomJs"></script><div id="stage"><section class="scene" data-name="a"><xmp></xmp></section><section class="scene" data-name="b">Second</section></div><script id="deckThemes">{ "example": "/* PRESENTER-ONLY-START" }</script><script id="program"></script></div>');
  const css = '/* EDITOR-ONLY-START example */ .scene { color: red }', js = '/* PRESENTER-ONLY-START */' + BIG;
  const example = '<!-- EDITOR-ONLY-START -->';
  doc.querySelector('xmp').textContent = example;
  doc.getElementById('deckCustomCss').textContent = css;
  doc.getElementById('deckCustomJs').textContent = js;
  doc.getElementById('program').textContent = BIG + '<!-- EDITOR-ONLY-START -->real editor<!-- EDITOR-ONLY-END -->/* EDITOR-ONLY-START */real code/* EDITOR-ONLY-END *//* PRESENTER-ONLY-START */real presenter/* PRESENTER-ONLY-END */';
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  const out = self.serialize({ withoutEditor: true, withoutPresenter: true, withoutNotes: true });
  assert.ok(out.includes('<xmp>' + example + '</xmp>') && out.includes('Second'));
  assert.ok(out.includes(css) && out.includes(js));
  assert.ok(out.includes('"example": "/* PRESENTER-ONLY-START"'));
  assert.doesNotMatch(out, /real editor|real code|real presenter/);
});

test('editable copies omit only the tables, masters and files exclusive to excluded slides', () => {
  const doc = parseDocument(`<div id="deck"><div id="stage">
    <section class="scene" data-name="a"><p data-from-table="Shared" data-block="Both">First</p></section>
    <section class="scene" data-name="b"><p data-from-table="Shared" data-block="Both">Second</p><p data-from-table="Pay" data-block="Offer">Private</p><p data-from-table="InMaster">3</p></section>
    </div><script id="deckTables">{"tables":[{"name":"Shared"},{"name":"Pay","pad":"${BIG}"},{"name":"Unused"},{"name":"InMaster"}]}</script>
    <script id="deckBlocks">{"blocks":[{"name":"Both","html":"hello"},{"name":"Offer","html":"<img data-asset='secret.png'>"},{"name":"Spare","html":"<img data-asset='spare.png' data-from-table='InMaster'>"}]}</script>
    <script id="deckAssets">{"secret.png":"secret","spare.png":"spare"}</script></div>`);
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  for (const withoutPresenter of [false, true]) {
    const options = { scope: { names: ['a'], version: true }, newFile: true, withoutPresenter };
    const out = self.serialize(options);
    assert.ok(!out.includes('Pay') && !out.includes('Offer') && !out.includes('secret.png'));
    assert.ok(out.includes('Shared') && out.includes('Both') && out.includes('Unused') && out.includes('Spare') && out.includes('"spare.png"'));
    const receipt = self.finishCopy(options);
    assert.ok(receipt.left.said.includes('deckTables'));
    assert.deepEqual(JSON.parse(receipt.copy.getElementById('deckTables').textContent).tables.map(table => table.name), ['Shared', 'Unused', 'InMaster']);
  }
  assert.ok(self.serialize({ newFile: true }).includes('secret.png'));
  assert.ok(self.serialize({ newFile: true }).includes('Pay'));
});

test('save keeps the picture only a big reusable master uses, and drops the unused one', () => {
  const html = written({});
  assert.ok(html.includes('"img/master.png"'));
  assert.ok(!html.includes('img/unused.png'));
});

test('a layout kept in a copy without presenter view has no production cues', () => {
  assert.ok(written({}).includes('LAYOUTCUE-private'));
  assert.ok(!written({ withoutPresenter: true }).includes('LAYOUTCUE-private'));
});

test('New presentation: no custom JavaScript from the old deck, while Save as keeps it', () => {
  assert.ok(written({ newFile: true }).includes('CUSTOMJS-private'));
  assert.ok(!written({ newDeck: true }).includes('CUSTOMJS-private'));
});

test('New presentation gets a deck id of its own from the shared finalizer (it passes only newDeck)', () => {
  assert.ok(written({ savedAt: 'now' }).includes('data-deck-id="deck-1"'));
  assert.ok(!written({ newDeck: true }).includes('data-deck-id="deck-1"'));
});

test('export without editor keeps fonts named only in a held large deckCustomCss block', () => {
  const fonts = "@font-face { font-family: 'Literata'; src: url(l); }\n@font-face { font-family: 'Unused'; src: url(u); }" + ' '.repeat(100001);
  const custom = '.scene p { font-family: "Literata", serif; }' + ' '.repeat(100001);
  const doc = parseDocument(`<style id="deckFonts">${fonts}</style><style id="deckCustomCss">${custom}</style><div id="deck" data-deck-id="deck-1"><div id="stage"><section class="scene" data-name="a"><p>Hi</p></section></div></div>`);
  const html = context.serialize.call({ model: doc, browserSettingsInto: () => null, buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf }, { withoutEditor: true });
  assert.ok(html.includes("font-family: 'Literata'"));
  assert.ok(!html.includes("font-family: 'Unused'"));
});

test('a picture swapped in the presenter window goes into a copy to share with its file; a draft does not take it', () => {
  const self = { model: parseDocument(FIXTURE), browserSettingsInto(copy) { copy.querySelector('section.scene img').setAttribute('data-asset', 'img/new.png'); return Object.assign({ 'img/new.png': 'n' }, context.readAssetsOf(this.model)); },
    buildCopy: context.buildCopy, finishCopy: context.finishCopy, bakedLanguageOf: context.bakedLanguageOf, openLanguageOf: context.openLanguageOf };
  const copy = context.serialize.call(self, { newFile: true });
  assert.ok(copy.includes('"img/new.png"') && copy.includes('data-asset="img/new.png"') && !copy.includes('"img/slide.png"'));
  assert.ok(!context.serialize.call(self).includes('img/new.png'));
});
