// The copy policy (COPY_POLICY, src/js/13-copy-policy.js) and the asset walk (assetRefsOf, src/js/15-images.js) on a small document:
// for every destination, no private sentinel survives where it must not, the author's own save keeps everything, and the files
// that only a removed thing used leave with it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, DATA_BLOCK_PIECES } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const base = load(['parseJsonOr', 'keptNamesOf', 'namesOf']);
const { applyCopyPolicy, copyDestinations, assetRefsOf, pruneAssetsOf, keepSpeakers } = load(
  [...DATA_BLOCK_PIECES, 'COPY_UNUSED_TEXTS', 'COPY_POLICY', 'copyDestinations', 'isEmptyData', 'applyCopyPolicy', 'NARRATION_LANGUAGE', 'narrationLanguagesOf', 'ASSET_ATTRIBUTES', 'ASSET_SELECTOR', 'escapeHtml', 'assetRefsOf', 'pruneAssetsOf', 'keepSpeakers'],
  { parseJsonOr: base.parseJsonOr, rehearsalAudio: { keptNamesOf: base.keptNamesOf } });

const FIXTURE = `
<div id="deck" data-rehearsal-audio='[{"id":"r1","asset":"audio/rehearsal.webm"}]' data-speaker-roles='{"Anna":"ROLES-private"}'
  data-routes='[{"name":"ROUTES-private"}]' data-talk-minutes="20" data-languages='[{"code":"nl","name":"LANGS-private"}]' data-optional-chapters="TALK-private" data-rid-next="4" data-editor-guides="GUIDES-private">
  <div id="stage">
    <section class="scene" data-name="a" data-speaker="SPEAKER-private" data-cues="CUES-private" data-rid="RID-private" data-editor-note="NOTE-private" data-review-ids="REVIEWIDS-private" data-editor-home="HOME-private" data-narration="audio/narration.webm" data-narration-tts="TTS-under-recording">
      <h1 data-sample="SAMPLE-private">Title</h1>
      <img data-asset="img/slide.png">
      <p data-from-table="MARK-private">12</p>
      <p data-needs="editor">NEEDS-EDITOR</p><p data-needs="presenter">NEEDS-PRESENTER</p>
      <aside class="speaker-notes"><p data-note-step="1">NOTES-private</p><p data-sample="">TIP-private</p></aside>
    </section>
    <section class="scene" data-name="b" data-narration-tts="TTS-kept" data-narration-captions-nl="audio/nl.vtt" data-narration-tts-nl="words"></section>
  </div>
  <template id="slideTemplates"><section data-name="template-title"><img data-asset="img/layout.png"></section></template>
  <script id="deckTables">{"t":"TABLE-private"}</script>
  <script id="deckBlocks">{"blocks":[{"html":"<img data-asset=\\"img/block.png\\">BLOCK-private"}]}</script>
  <script id="deckAnimations">{"fade":"ANIMATION-private"}</script>
  <script id="deckUiTexts">{"editor.save":"EDITORTEXT-private","cmd.x":"x","fx.set.a":"a","fx.hint.b":"b","chart.kindBar":"Bars","nav.next":"Next"}</script>
  <script id="deckUiTextsLang">{"nl":{"nav.next":"OLDLANG-gone"}}</script>
</div>`;

const ALL = ['OLDLANG-gone', 'REHEARSAL', 'ROLES-private', 'CUES-private', 'ROUTES-private', 'TALK-private', 'LANGS-private', 'GUIDES-private', 'RID-private', 'NOTE-private', 'REVIEWIDS-private', 'HOME-private',
  'SAMPLE-private', 'TIP-private', 'MARK-private', 'TTS-kept', 'TTS-under-recording', 'NOTES-private', 'SPEAKER-private', 'TABLE-private', 'BLOCK-private', 'ANIMATION-private', 'EDITORTEXT-private', 'slideTemplates', 'NEEDS-EDITOR', 'NEEDS-PRESENTER'];
const SENTINEL = { REHEARSAL: 'audio/rehearsal.webm' };   // (a sentinel that is not its own text)
const VIEW = ['view', 'showPack', 'review', 'narrated'];   // (no editor)
// where each sentinel must NOT be (everywhere else it stays: the author's own save keeps everything)
const GONE = {
  REHEARSAL: [...VIEW, 'noPresenter', 'slidesOnly', 'preview', 'new'],
  'ROLES-private': [...VIEW, 'noPresenter', 'slidesOnly', 'new'], 'CUES-private': [...VIEW, 'noPresenter', 'slidesOnly', 'new'],
  'ROUTES-private': ['new', 'slidesOnly', 'review', 'narrated'],   // (round 249: a slides-only copy names no talk versions either)
  'TALK-private': ['new', 'slidesOnly', 'review', 'narrated'], 'ANIMATION-private': ['new'],
  'LANGS-private': ['new'],   // (a new deck starts in one language)
  'GUIDES-private': [...VIEW, 'new'], 'NOTE-private': [...VIEW, 'new'], 'REVIEWIDS-private': [...VIEW, 'new'], 'HOME-private': [...VIEW, 'new'], 'EDITORTEXT-private': VIEW, slideTemplates: VIEW,
  'RID-private': ['view', 'showPack', 'narrated', 'new'],   // (only a copy for review carries the ids)
  'SAMPLE-private': [...VIEW, 'slidesOnly', 'preview'], 'MARK-private': [...VIEW, 'new'], 'TABLE-private': [...VIEW, 'new'], 'BLOCK-private': [...VIEW, 'new'],
  'TIP-private': [...VIEW, 'slidesOnly', 'preview'],   // (a starter's example tip: only the author's own files keep it, to change it)
  'NOTES-private': ['slidesOnly', 'review', 'narrated'], 'SPEAKER-private': ['slidesOnly', 'review', 'narrated'],
  'TTS-under-recording': ['narrated', 'slidesOnly', 'review'],
  'TTS-kept': ['slidesOnly', 'review'],   // (round 237: a narration and its spoken words, in every language, leave a copy without notes and a copy for review; a narrated copy keeps them)
  'OLDLANG-gone': ['save', 'newFile', 'oneLanguage', ...VIEW, 'noPresenter', 'slidesOnly', 'preview', 'new'],   // (the Dutch and French interface table of an older file: no copy keeps it, the own save neither)
  'NEEDS-EDITOR': VIEW, 'NEEDS-PRESENTER': ['noPresenter', 'review', 'narrated'],   // (a key hint for a part the copy has not got)   // (a narrated copy: spoken words only where no recording plays)
};
const DESTINATIONS = {
  save: {}, newFile: { newFile: true }, oneLanguage: { newFile: true, language: 'de' }, view: { withoutEditor: true }, showPack: { withoutEditor: true, showPack: true },
  noPresenter: { withoutPresenter: true }, slidesOnly: { withoutNotes: true }, review: { review: true }, narrated: { narrated: true },
  preview: { previewCopy: true }, new: { newDeck: true },
};
const copyFor = options => {
  const doc = parseDocument(FIXTURE);
  applyCopyPolicy(doc, copyDestinations(options));
  return doc;
};

for (const [name, options] of Object.entries(DESTINATIONS)) {
  test('copy policy: ' + name, () => {
    const html = copyFor(options).outerHTML;
    for (const sentinel of ALL) {
      const must = (GONE[sentinel] || []).includes(name);
      assert.equal(html.includes(SENTINEL[sentinel] || sentinel), !must, sentinel + (must ? ' must be gone from ' : ' must stay in ') + name);
    }
    assert.ok(html.includes('chart.kindBar'), 'shared interface texts stay in every copy');
    assert.ok(html.includes('nav.next'));
  });
}

const FILES = () => ({ 'audio/rehearsal.webm': 'r', 'audio/narration.webm': 'n', 'img/slide.png': 's', 'img/layout.png': 'l', 'img/block.png': 'b', 'img/unused.png': 'u', 'audio/nl.vtt': 'v' });
const kept = options => plain(Object.keys(pruneAssetsOf(copyFor(options), FILES())).sort());

test('asset walk: every kind of reference, and nothing else', () => {
  const names = plain(assetRefsOf(parseDocument(FIXTURE)).map(ref => ref.name + ':' + ref.where).sort());
  assert.deepEqual(names, ['audio/narration.webm:slide', 'audio/nl.vtt:slide', 'audio/rehearsal.webm:recording', 'img/block.png:block', 'img/layout.png:template', 'img/slide.png:slide']);
});

test('pruning follows the policy: a file only a removed thing used leaves with it', () => {
  assert.deepEqual(kept({}), ['audio/narration.webm', 'audio/nl.vtt', 'audio/rehearsal.webm', 'img/block.png', 'img/layout.png', 'img/slide.png']);
  assert.deepEqual(kept({ withoutEditor: true }), ['audio/narration.webm', 'audio/nl.vtt', 'img/slide.png']);   // (the recording, the block master and the layout picture go)
  assert.deepEqual(kept({ newDeck: true }), ['audio/narration.webm', 'audio/nl.vtt', 'img/layout.png', 'img/slide.png']);   // (New presentation: no recording, no block master)
  assert.deepEqual(kept({ withoutNotes: true }), ['img/block.png', 'img/layout.png', 'img/slide.png']);   // (round 237: the narration and its Dutch captions go with the notes)
  assert.deepEqual(kept({ review: true }), ['img/slide.png']);
  assert.deepEqual(kept({ narrated: true }), ['audio/narration.webm', 'audio/nl.vtt', 'img/slide.png']);
  assert.deepEqual(kept({ previewCopy: true }), ['audio/narration.webm', 'audio/nl.vtt', 'img/block.png', 'img/layout.png', 'img/slide.png']);
});

test('blocks that cannot be read: a private recording and the picture of a slide left out still leave a copy; a file nobody can place stays', () => {
  const FIXTURE_BROKEN = FIXTURE.replace(/(<script id="deckBlocks">).*?(<\/script>)/, '$1{"blocks":[{"html":"<img data-asset=\\"img/block.png\\">BLOCK-private"$2');
  const left = options => { const source = parseDocument(FIXTURE_BROKEN), copy = parseDocument(FIXTURE_BROKEN); applyCopyPolicy(copy, copyDestinations(options)); return plain(Object.keys(pruneAssetsOf(copy, FILES(), source)).sort()); };
  const all = Object.keys(FILES()).sort();
  assert.deepEqual(left({}), all, 'the own file keeps everything');
  assert.deepEqual(left({ withoutPresenter: true }), all.filter(name => name !== 'audio/rehearsal.webm'));
});

test('a talk version that starts after the speaker was named keeps the speaker', () => {
  const scenes = ['one', 'two', 'three', 'backup'].map((name, at) => parseDocument('<section data-name="' + name + '"' + (at === 0 ? ' data-speaker="Anna"' : '') + (name === 'backup' ? ' data-backup' : '') + '></section>').children[0]);
  const whole = plain(base.namesOf.call({ clean: text => text }, scenes));
  assert.deepEqual(whole, ['Anna', 'Anna', 'Anna', 'Anna']);
  const speakerOf = new Map(scenes.map((scene, at) => [scene, whole[at]]));
  keepSpeakers([scenes[1], scenes[2], scenes[3]], speakerOf);   // the version: slides two and three, then the backup
  assert.equal(scenes[1].getAttribute('data-speaker'), 'Anna');
  assert.equal(scenes[2].getAttribute('data-speaker'), null);   // (the name is written once, where it first speaks)
  assert.equal(scenes[3].getAttribute('data-speaker'), null);   // (a backup slide has no speaker)
});

test('narration in another language: the plain names are not a language, the others give part and code', () => {
  const { narrationLanguagesOf: of } = load(['NARRATION_LANGUAGE', 'narrationLanguagesOf']);
  const scene = parseDocument('<section data-narration="a" data-narration-tts="b" data-narration-media="pause" data-narration-voice="v" data-narration-nl="c" data-narration-tts-nl="d" data-narration-steps-pt-br="1" data-narration-captions-fr="e"></section>').children[0];
  assert.deepEqual(plain(of(scene).map(item => item.part + '|' + item.code)), ['data-narration|nl', 'data-narration-tts|nl', 'data-narration-steps|pt-br', 'data-narration-captions|fr']);
});

test('round 237: a copy without notes or for review keeps no narration attribute in any language; a narrated copy keeps them all', () => {
  const left = options => plain(copyFor(options).querySelectorAll('section.scene').flatMap(scene => scene.attributes.map(a => a.name).filter(name => /^data-(narration|transcript)/.test(name))));
  for (const options of [{ withoutNotes: true }, { review: true }, { withoutEditor: true, withoutNotes: true }]) assert.deepEqual(left(options), [], JSON.stringify(options));
  assert.deepEqual(left({ narrated: true }), ['data-narration', 'data-narration-tts', 'data-narration-captions-nl', 'data-narration-tts-nl']);   // (slide a: its recording, the spoken words under it gone; slide b: all of its own)
  assert.ok(left({ withoutEditor: true }).includes('data-narration-tts-nl'), 'a copy without the editor that keeps the notes keeps its narration (Settings › Play narrated)');
});

test('round 237: the interface texts of a copy are read through dataBlocks; a broken table is never rewritten', () => {
  const doc = parseDocument('<div id="deck"><script id="deckUiTexts">{"editor.save": "x", "nav.next": "Next",}</script></div>');
  applyCopyPolicy(doc, copyDestinations({ withoutEditor: true }));
  assert.match(doc.getElementById('deckUiTexts').textContent, /"editor\.save": "x", "nav\.next": "Next",\}/);
});

test('round 336: a narrated copy drops the spoken words where a recording in the same language plays, each language by itself', () => {
  const doc = parseDocument('<div id="deck"><div id="stage"><section class="scene" data-name="a" data-narration-tts="words" data-narration-nl="audio/nl.webm" data-narration-tts-nl="PRIVATE-nl" data-narration-tts-fr="mots"></section></div></div>');
  applyCopyPolicy(doc, copyDestinations({ narrated: true }));
  assert.deepEqual(plain(doc.querySelector('section.scene').attributes.map(a => a.name).filter(name => /tts/.test(name))), ['data-narration-tts', 'data-narration-tts-fr']);
});

test('round 336: a new presentation keeps nothing of the old glossary, guides or review ids', () => {
  const doc = parseDocument('<div id="deck" data-glossary="GLOSSARY" data-editor-guides="GUIDES" data-rid-next="4"><div id="stage"></div></div>');
  applyCopyPolicy(doc, copyDestinations({ newDeck: true }));
  assert.deepEqual(plain(doc.getElementById('deck').attributes.map(a => a.name)), ['id']);
});

test('round 336: an ASSETS block that cannot be read keeps only the files a copy for others names', () => {
  const { withoutUnusedFiles } = load(['withoutUnusedFiles', 'salvageJsonLines', 'assetsBlockText', 'assetLines'], { parseJsonOr: base.parseJsonOr, assetRefsOf: () => [{ name: 'img/a.png' }] });
  // a picture whose closing quote is gone stands right before a private recording
  const text = '{\n  "img/a.png": "data:image/png;base64,AA",\n  "img/b.png": "data:image/png;base64,BB\n  "audio/rehearsal.webm": "data:audio/webm;base64,PRIVATE",\n  "cut": "data:audio/webm;base64,PRIVATE';
  assert.deepEqual(JSON.parse(withoutUnusedFiles(text, {})), { 'img/a.png': 'data:image/png;base64,AA' });
});

test('round 336: a copy without notes keeps the click of a chart callout', () => {
  const doc = parseDocument('<div id="deck"><div id="stage"><section class="scene" data-name="a"><figure class="chart"><p data-note-step="2">Callout</p></figure><aside class="speaker-notes"><p data-note-step="1">x</p></aside></section></div></div>');
  applyCopyPolicy(doc, copyDestinations({ withoutNotes: true }));
  assert.deepEqual([doc.querySelector('figure p').getAttribute('data-note-step'), doc.querySelector('.speaker-notes')], ['2', null]);
});
