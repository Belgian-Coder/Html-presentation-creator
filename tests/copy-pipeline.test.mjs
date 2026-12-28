// The copy pipeline end to end on a small document: buildCopy and serialize (src/js/17-editor-save.js) with the real policy and asset
// pruning, asserted on the written text: a big reusable master keeps its picture, a retained layout loses its private cues,
// New presentation drops the old deck's custom JavaScript while the author's own save keeps it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const base = load(['parseJsonOr', 'hasOwn']);
const context = load(
  ['markedPart', 'slideBannerOf', 'placeSlide', 'speakers', 'keepSpeakers', 'narrowToSlides', 'dropLeftOutData', 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy', 'giveNewDeckId', 'NARRATION_LANGUAGE', 'narrationLanguagesOf', 'ASSET_ATTRIBUTES', 'ASSET_SELECTOR', 'escapeHtml', 'assetRefsOf', 'pruneAssetsOf',
    'fontNamesIn', 'usedFontFaces', 'effectNamesIn', 'dropUnusedEffectCss',
    ...DATA_BLOCK_PIECES, 'readAssetsOf', 'assetLines', 'assetsBlockText', 'writeAssetsOf', 'salvageJsonLines', 'keepNewFilesOf', 'buildCopy', 'bakedLanguageOf', 'openLanguageOf', 'finishCopy', 'serialize'],
  {
    parseJsonOr: base.parseJsonOr, hasOwn: base.hasOwn, document: parseDocument(''), Node: { TEXT_NODE: 3, COMMENT_NODE: 8 }, DECK_ID: 'deck-1', Date, Math,
    root: {}, getComputedStyle: () => ({ getPropertyValue: () => '' }), copyThemeOnly: { on: () => false },
    rehearsalAudio: { keptNamesOf: () => [] },
    applyGlobalSettingsTo() {}, renumberSlideBanners() {}, editorRoutes: { writeIds() {} }, editorLanguages: { code: () => '', bake() {} },
    runSafely: (what, run) => run(), cloneWithEmptied: source => source.cloneNode(true), serializeDocument: copy => copy.outerHTML,
    remapSlideRefs: () => [],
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

for (const [where, kind, example] of [
  ['footer', 'EDITOR', '<!-- EDITOR-ONLY-START -->'],
  ['footer', 'PRESENTER', '/* PRESENTER-ONLY-START'],
  ['route', 'PRESENTER', '<!-- PRESENTER-ONLY-START -->'],
  ['layout', 'PRESENTER', '<!-- PRESENTER-ONLY-START -->'],
]) test('export keeps ' + kind + ' delimiters quoted in a ' + where, () => {
  const doc = parseDocument('<div id="deck"><div id="stage"><section class="scene" data-name="a">Slide A</section></div><template id="slideTemplates"><section><xmp></xmp></section></template><nav id="controls">Controls</nav><script id="program"></script></div>');
  const deck = doc.getElementById('deck');
  if (where === 'layout') doc.getElementById('slideTemplates').content.querySelector('xmp').textContent = example;
  else if (where === 'route') deck.setAttribute('data-routes', JSON.stringify([{ name: example, slides: ['a'] }]));
  else deck.setAttribute('data-footer-text', example + ' & ' + example);
  doc.getElementById('program').textContent = '<!-- EDITOR-ONLY-START -->real editor<!-- EDITOR-ONLY-END -->' +
    '<!-- PRESENTER-ONLY-START -->presenter controls<!-- PRESENTER-ONLY-END -->/* PRESENTER-ONLY-START */presenter code/* PRESENTER-ONLY-END */';
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  const out = self.serialize({ withoutEditor: kind === 'EDITOR', withoutPresenter: true });
  assert.ok(out.includes('Slide A') && out.includes('<nav id="controls">Controls</nav>'));
  assert.ok(out.includes(where === 'footer' ? example + ' & ' + example : example));
  assert.equal(out.includes('real editor'), kind !== 'EDITOR');
  assert.doesNotMatch(out, /presenter controls|presenter code|@@deck-/);
});

for (const [label, omitted, keep, expectedBlocks, expectedTables] of [
  ['an unused master needs the omitted slide’s nested blocks', ['Inner', 'Leaf'], [], ['Outer', 'Inner', 'Leaf'], ['Numbers']],
  ['a nested table is also on the omitted slide', ['Inner', 'Leaf'], ['Outer'], ['Outer', 'Inner', 'Leaf'], ['Numbers']],
  ['an omitted master alone uses a private table', [], [], ['Outer', 'Inner', 'Leaf'], ['Numbers']],
  ['an omitted outer master alone reaches a private cycle', ['Outer'], [], [], []],
  ['a retained slide shares an omitted nested dependency', ['Outer'], ['Inner'], ['Inner', 'Leaf'], ['Numbers']],
]) test('scoped copy when ' + label, () => {
  const doc = parseDocument('<div id="deck"><div id="stage"><section class="scene" data-name="a"></section><section class="scene" data-name="b"></section></div>' +
    '<script id="deckBlocks"></script><script id="deckTables"></script><script id="deckAssets">{"leaf.png":"picture"}</script></div>');
  const uses = names => names.map(name => '<p data-block="' + name + '"></p>').join('');
  doc.querySelector('[data-name="a"]').innerHTML = uses(keep);
  doc.querySelector('[data-name="b"]').innerHTML = uses([...omitted, 'Private']) + (keep.includes('Outer') ? '<p data-from-table="Numbers"></p>' : '');
  doc.getElementById('deckBlocks').textContent = JSON.stringify({ blocks: [
    { name: 'Outer', html: uses(['Outer', 'Inner']) },
    { name: 'Inner', html: uses(['Leaf']) },
    { name: 'Leaf', html: uses(['Inner']) + '<img data-asset="leaf.png" data-from-table="Numbers">' },
    { name: 'Private', html: '<p data-from-table="Salary"></p>' },
  ] });
  doc.getElementById('deckTables').textContent = JSON.stringify({ tables: [{ name: 'Numbers' }, { name: 'Salary', rows: [['Confidential']] }] });
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  const { copy } = self.finishCopy({ scope: { names: ['a'], version: true }, newFile: true });
  const data = id => JSON.parse(copy.getElementById(id).textContent);
  assert.deepEqual(data('deckBlocks').blocks.map(entry => entry.name), expectedBlocks);
  assert.deepEqual(data('deckTables').tables.map(entry => entry.name), expectedTables);
  assert.equal(!!data('deckAssets')['leaf.png'], expectedBlocks.includes('Leaf'));
  assert.doesNotMatch(copy.outerHTML, /Confidential/);
  assert.match(doc.outerHTML, /Confidential/);
});

test('a saved layout keeps its linked masters and tables when the source slide leaves', () => {
  const links = '<div data-block="Layout"><p data-from-table="Figures"></p></div>';
  const doc = parseDocument(`<div id="deck"><div id="stage"><section class="scene" data-name="a">A</section>
    <section class="scene" data-name="b">${links}</section></div>
    <template id="slideTemplates"><section class="scene" data-name="template-b">${links}</section></template>
    <script id="deckBlocks">{"blocks":[{"name":"Layout","html":"<p data-block='Nested'></p>"},{"name":"Nested","html":"text"}]}</script>
    <script id="deckTables">{"tables":[{"name":"Figures"}]}</script></div>`);
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  const { copy } = self.finishCopy({ scope: { names: ['a'] }, newFile: true });
  assert.deepEqual(JSON.parse(copy.getElementById('deckBlocks').textContent).blocks.map(entry => entry.name), ['Layout', 'Nested']);
  assert.deepEqual(JSON.parse(copy.getElementById('deckTables').textContent).tables.map(entry => entry.name), ['Figures']);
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

test('omitting slides removes unreadable private libraries without damaging the original', () => {
  const doc = parseDocument(`<div id="deck"><div id="stage">
    <section class="scene" data-name="a">Public</section>
    <section class="scene" data-name="b"><p data-from-table="Pay" data-block="Bill">Private</p></section>
    </div>
    <script id="deckTables">{"tables":[{"name":"Pay","rows":[["Confidential"]]},]}</script>
    <script id="deckBlocks">{"blocks":[{"name":"Bill","html":"secret.png"},]}</script>
    <script id="deckAssets">{"secret.png":"secret-image"}</script></div>`);
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  const out = self.serialize({ newFile: true, scope: { names: ['a'] } });
  assert.doesNotMatch(out, /Confidential|secret\.png|secret-image/);
  assert.match(self.serialize({ newFile: true }), /Confidential/);
  assert.match(doc.getElementById('deckBlocks').textContent, /secret\.png/);
});

test('a scoped copy drops the Office table containing omitted rows', () => {
  const doc = parseDocument(`<div id="deck"><div id="stage">
    <section class="scene" data-name="a">Public
      <span data-from-table="Pay" data-from-column="Pay" data-from-row="Public">123</span>
    </section>
    <section class="scene" data-name="b">Private</section>
    </div><script id="deckTables">{"tables":[]}</script></div>`);
  const { officeImport } = load(['officeImport'], { editorTables: {
    tables: () => [], freshName: String,
    fromLines: ([columns, ...rows]) => ({ columns, rows }),
    save: tables => { doc.getElementById('deckTables').textContent = JSON.stringify({ tables }); },
  } });
  const header = ['Name', 'Pay'];
  const plans = ['Public', 'Confidential'].map(name => ({
    title: 'Pay', table: { header, numbers: true, rows: [[name, '123']] },
  }));
  const scenes = Array.from(doc.querySelectorAll('section.scene'));
  officeImport.keepTables(plans, 'pay.docx', new Map(plans.map((plan, i) => [plan, scenes[i]])));
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  assert.match(self.serialize({ newFile: true }), /Confidential/);
  const copy = self.serialize({ newFile: true, scope: { names: ['a'] } });
  assert.doesNotMatch(copy, /Confidential|data-from-table|data-office-table/);
  assert.match(copy, /<span>123<\/span>/);
  assert.match(doc.outerHTML, /data-from-table="Pay"/);
});

test('editable and Show pack copies keep the selected version duration', () => {
  const { exportScope } = load(['exportScope'], { fileSlug: String });
  for (const prior of [null, '30']) {
    for (const [minutes, want] of [[5, '5'], [0, null]]) {
      const doc = parseDocument(FIXTURE);
      if (prior) doc.getElementById('deck').setAttribute('data-talk-minutes', prior);
      const self = { ...context, model: doc, browserSettingsInto: () => null };
      const scope = exportScope.scopeOf({
        scenes: [doc.querySelector('section.scene')],
        route: { name: 'Short', minutes },
      });
      for (const options of [{ newFile: true }, { withoutEditor: true, showPack: true }]) {
        const { copy } = self.finishCopy({ ...options, scope });
        assert.equal(copy.getElementById('deck').getAttribute('data-talk-minutes'), want);
      }
      assert.equal(doc.getElementById('deck').getAttribute('data-talk-minutes'), prior);
    }
  }
});


test('35: a scoped narrated copy counts only the transcripts added for retained slides', () => {
  const model = parseDocument('<div id="deck"><div id="stage">' +
    '<section class="scene" data-name="a"><aside class="speaker-notes">Notes</aside></section>' +
    '<section class="scene" data-name="b" data-transcript="previous"></section>' +
    '<section class="scene" data-name="c" data-transcript-fr="avant"></section></div></div>');
  const { transcriptSlides } = load(['transcriptSlides']);
  const count = doc => transcriptSlides({ querySelectorAll: () => doc.getElementById('stage').querySelectorAll('section.scene') });
  const self = { ...context, transcriptSlides: count, model, browserSettingsInto: () => null };
  context.editorNarration = { bakeTranscripts(copy) { copy.querySelector('[data-name="a"]').setAttribute('data-transcript', 'Notes'); } };
  try {
    const { left } = self.finishCopy({ narrated: true, notesTranscript: true, scope: { names: ['a'] } });
    assert.equal(left.transcripts, 1);
  } finally {
    delete context.editorNarration;
  }
});


test('44: saving with broken ASSETS ignores non-array rehearsal metadata', () => {
  const { keptNamesOf, putInto } = load(['keptNamesOf', 'putInto']);
  const before = context.rehearsalAudio;
  context.rehearsalAudio = { keptNamesOf, putInto };
  try {
    for (const metadata of ['{"asset":"voice.webm"}', 'null', '1']) {
      const doc = parseDocument('<div id="deck"><script id="deckAssets"></script></div>');
      const deck = doc.getElementById('deck');
      deck.setAttribute('data-rehearsal-audio', metadata);
      context.keepNewFilesOf(doc, { 'voice.webm': 'data:audio/webm;base64,AAAA' }, 'broken');
      assert.equal(deck.getAttribute('data-rehearsal-audio'), metadata);
    }
  } finally {
    context.rehearsalAudio = before;
  }
});

test('a scoped copy drops an Office table even when a kept slide or unused master links to it', () => {
  const doc = parseDocument(`<div id="deck"><div id="stage">
    <section class="scene" data-name="a"><p data-from-table="Pay">Public</p></section>
    <section class="scene" data-name="b" data-office-table="Pay">Private</section>
    </div>
    <script id="deckTables">{"tables":[{"name":"Pay","columns":["Name"],"rows":[["Public"],["Confidential"]]}]}</script>
    <script id="deckBlocks">{"blocks":[{"name":"Master","html":"<p data-from-table=\\"Pay\\">M</p>"}]}</script></div>`);
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  assert.doesNotMatch(self.serialize({ newFile: true, scope: { names: ['a'] } }), /Confidential/);
  assert.match(self.serialize({ newFile: true }), /Confidential/);
});
for (const split of [false, true]) test('a scoped copy drops renamed Office rows after importing slides into another deck, split ' + split, () => {
  const unrelated = { name: 'Pay', columns: ['Name'], rows: [['Local row']] };
  const imported = { name: 'Pay', columns: ['Name'], rows: [['Public'], ['Confidential']] };
  const doc = parseDocument(`<div id="deck"><div id="stage">
    <section class="scene" data-name="a"><span data-from-table="Pay">123</span></section>
    <section class="scene" data-name="b" data-office-table="Pay">Private</section>
    </div><script id="deckTables">{"tables":[]}</script></div>`);
  const foreign = parseDocument('<div id="stage">' + doc.getElementById('stage').innerHTML + '</div>');
  const { bringAlong, freshName, cleanName } = load(['bringAlong', 'freshName', 'cleanName'].map(name => [name, '19c-tables-changes.js']),
    { ui: key => key, editorBlocks: { list: () => [], save() {} } });
  let tables = [unrelated];
  const box = {
    bringAlong, freshName, cleanName,
    tables: other => other === foreign ? [imported] : tables.slice(),
    save: next => { tables = next; doc.getElementById('deckTables').textContent = JSON.stringify({ tables }); },
  };
  const slides = Array.from(doc.querySelectorAll('section.scene'));
  const bring = group => box.bringAlong(group, foreign, null, new Set(group.map(scene => scene.getAttribute('data-name'))));
  if (split) {
    bring([slides[1]]);
    bring([slides[0]]);
  } else bring(slides);
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  const copy = self.serialize({ newFile: true, scope: { names: ['a'] } });
  assert.doesNotMatch(copy, /Confidential/);
  assert.match(copy, /Local row/);
  assert.match(copy, /<span>123<\/span>/);
  const whole = self.serialize({ newFile: true });
  assert.match(whole, /Confidential/);   // (the slide with the Office rows is in the file, so its table is too, also when it was imported by itself)
});


for (const split of [false, true]) test('a scoped copy keeps its Office table when another imported one had the same cells, split ' + split, () => {
  const slides = '<section class="scene" data-name="a" data-office-table="Alpha">First</section>' +
    '<section class="scene" data-name="b" data-office-table="Beta">Second</section>';
  const foreign = parseDocument('<div id="stage">' + slides + '</div>');
  const doc = parseDocument('<div id="deck"><div id="stage">' + slides + '</div><script id="deckTables">{"tables":[]}</script></div>');
  const { bringAlong, freshName, cleanName } = load(['bringAlong', 'freshName', 'cleanName'].map(name => [name, '19c-tables-changes.js']),
    { ui: key => key, editorBlocks: { list: () => [], save() {} } });
  let tables = [];
  const box = {
    bringAlong, freshName, cleanName,
    tables: other => other ? ['Alpha', 'Beta'].map(name => ({ name, columns: ['Name'], rows: [['Same row']] })) : tables.slice(),
    save: next => { tables = next; doc.getElementById('deckTables').textContent = JSON.stringify({ tables }); },
  };
  const all = Array.from(doc.querySelectorAll('section.scene'));
  for (const group of split ? [[all[0]], [all[1]]] : [all]) box.bringAlong(group, foreign, null, new Set(group.map(scene => scene.getAttribute('data-name'))));
  const self = { ...context, model: doc, browserSettingsInto: () => null };
  const copy = self.serialize({ newFile: true, scope: { names: ['a'] } });
  assert.match(copy, /data-office-table="Alpha"/);
  assert.match(copy, /"name"\s*:\s*"Alpha"/);
  assert.doesNotMatch(copy, /Beta|Second/);
});
