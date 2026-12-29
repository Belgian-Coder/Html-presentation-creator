
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const translation = load([
  'TRANSLATE_KEEP_WHOLE', 'TRANSLATE_VOID', 'TRANSLATE_PLACEHOLDER', 'TRANSLATE_KEPT_PATTERNS',
  'translateDecode', 'translateEncode', 'translateEscapeRegExp', 'translateCaseLike',
  'protectForTranslation', 'restoreTranslation', 'translateFirstLetter', 'translateMatchCase',
  'TYPOGRAPHY_KEPT', 'frenchTypographyPiece', 'frenchTypography', 'frenchTypographyHtml',
  'machineTranslation',
], {
  aiDeck: { worthTranslating: words => !!words.trim() },
  glossaryRules: () => ({}),
  deckLanguages: { readUnit: element => element.html },
  editorLanguages: { toText: (kind, html) => html, fromText: (kind, text) => text },
});

test('22: French machine translation preserves code punctuation in literal rows', async () => {
  const { machineTranslation } = translation;
  machineTranslation.glossary = () => ({});
  const translate = text => text.replace('name', 'nom');
  const html = "user's name ? value : fallback";
  const result = await machineTranslation.part({ kind: 'xmp', element: { html } }, translate, 'fr');
  assert.equal(result, "user's nom ? value : fallback");
  assert.equal((await machineTranslation.piece(html, translate, {}, 'fr')).html, 'user’s nom\u202f? value\u00a0: fallback');
});

test('22: retry stores restored formatting even when the words match', () => {
  const values = new Map(), element = { html: '<b>Hello</b>' };
  const editor = { model: { contains: () => true }, history: [], changedNodes: new Set(), edit: change => change() };
  const { machineTranslation } = load(['machineTranslation', 'translateDecode'], {
    editor, deckLanguages: { readUnit: row => row.html, translationOf: row => values.get(row) ?? null },
    translationMarks: { status: () => 'machine' },
    editorLanguages: { list: () => [{ code: 'fr' }], store(row, code, value) { values.set(row, value); return true; } },
  });
  values.set(element, 'Bonjour');
  const job = { code: 'fr', before: new Map([[element, 'Bonjour']]) };
  const row = { kind: 'text', element };
  assert.equal(machineTranslation.storeLive(job, row, '<b>Bonjour</b>', element.html), true);
  assert.equal(values.get(element), '<b>Bonjour</b>');
  assert.equal(machineTranslation.storeLive(job, row, '<b>Bonjour</b>', element.html), false);
});

test('retry stores a changed space, and a changed alt text that only looks alike as HTML', () => {
  const values = new Map();
  const editor = { model: { contains: () => true }, history: [], changedNodes: new Set(), edit: change => change() };
  const { machineTranslation } = load(['machineTranslation', 'translateDecode'], {
    editor, deckLanguages: { readUnit: row => row.html, translationOf: row => values.get(row) ?? null },
    translationMarks: { status: () => 'machine' },
    editorLanguages: { list: () => [{ code: 'fr' }], store(row, code, value) { values.set(row, value); return true; } },
  });
  const retry = (kind, before, after) => {
    const element = { html: 'Original' };
    values.set(element, before);
    return machineTranslation.storeLive({ code: 'fr', before: new Map([[element, before]]) }, { kind, element }, after, element.html);
  };
  assert.equal(retry('text', 'Bonjour !', 'Bonjour\u00a0!'), true);
  assert.equal(retry('alt', 'A &amp; B', 'A & B'), true);
  assert.equal(retry('text', 'Bonjour&nbsp;!', 'Bonjour\u00a0!'), false, 'the same letters spelled another way');
  assert.equal(retry('text', '&nbsp;Bonjour', 'Bonjour'), true);
});

test('23: self-closing protected tags leave the rest of the sentence translatable', () => {
  const { protectForTranslation, restoreTranslation } = translation;
  for (const tag of ['<svg/>', '<math />', '<code/>', '<svg><svg/></svg>']) {
    const { text, slots } = protectForTranslation(tag + ' after');
    assert.equal(text, '<x1/> after', tag);
    assert.deepEqual({ ...restoreTranslation(text.replace('after', 'après'), slots) }, { html: tag + ' après', ok: true });
  }
});

test('23: an unclosed tag restores as a single slot while a complete pair keeps its formatting', () => {
  const { protectForTranslation, restoreTranslation } = translation;
  const { text, slots } = protectForTranslation('<b>first</b> <i>last');
  const restored = restoreTranslation(text.replace('first', 'premier').replace('last', 'dernier'), slots);
  assert.deepEqual({ ...restored }, { html: '<b>premier</b> <i>dernier', ok: true });
});

test('I42: a machine translation keeps French spacing in a title, a picture description and a callout', async () => {
  const { fromText } = load([['fromText', '17-editor-languages.js']]);
  const { machineTranslation } = load([
    'TRANSLATE_KEEP_WHOLE', 'TRANSLATE_VOID', 'TRANSLATE_PLACEHOLDER', 'TRANSLATE_KEPT_PATTERNS',
    'translateDecode', 'translateEncode', 'translateEscapeRegExp', 'translateCaseLike',
    'protectForTranslation', 'restoreTranslation', 'translateFirstLetter', 'translateMatchCase',
    'TYPOGRAPHY_KEPT', 'frenchTypographyPiece', 'frenchTypography', 'frenchTypographyHtml',
    'machineTranslation',
  ], {
    aiDeck: { worthTranslating: words => !!words.trim() }, glossaryRules: () => ({}),
    deckLanguages: { readUnit: element => element.html }, editorLanguages: { fromText },
  });
  machineTranslation.glossary = () => ({});
  for (const kind of ['title', 'alt', 'note']) {
    const result = await machineTranslation.part({ kind, element: { html: 'Station: open?' } }, async () => ' Gare :\n entrée ? ', 'fr');
    assert.equal(result, 'Gare\u00a0: entrée\u202f?', kind);
  }
});


test('a new slide of a chapter takes the French name its other slides have, whatever their spaces', () => {
  const slide = (title, french) => {
    const values = new Map([['data-title', title], ...(french ? [['data-tr-fr', french]] : [])]);
    return { localName: 'section', getAttribute: name => values.get(name) ?? null, setAttribute: (name, value) => values.set(name, value) };
  };
  const older = slide('What next?', 'Et ensuite ?'), added = slide('What next?'), other = slide('Ready?');
  const { store, sameWords, chapterOf } = load([['store', '17-editor-languages.js'], ['sameWords', '17-editor-languages.js'], ['chapterOf', '17-editor-languages.js']], {
    editor: { modelScenes: () => [older, added, other] },
    deckLanguages: { readUnit: scene => scene.getAttribute('data-title'), translationOf: (scene, code) => scene.getAttribute('data-tr-' + code) },
    translationMarks: { ATTRIBUTE: 'data-trans-state', note() {} },
  });
  store.call({ sameWords, chapterOf }, added, 'fr', 'Et ensuite\u202f?', 'machine');
  store.call({ sameWords, chapterOf }, other, 'fr', 'Prêt\u202f?', 'machine');
  assert.equal(added.getAttribute('data-tr-fr'), 'Et ensuite ?');
  assert.equal(other.getAttribute('data-tr-fr'), 'Prêt\u202f?');
});

test('a translated slide that joins a chapter takes the French name of that chapter', () => {
  const slide = (title, french) => {
    const values = new Map([['data-title', title], ['data-tr-fr', french]]);
    return { localName: 'section', getAttribute: name => values.get(name) ?? null, setAttribute: (name, value) => values.set(name, value) };
  };
  const older = slide('What next?', 'Et ensuite ?'), joined = slide('What next?', 'Introduction');
  const { store, sameWords, chapterOf } = load([['store', '17-editor-languages.js'], ['sameWords', '17-editor-languages.js'], ['chapterOf', '17-editor-languages.js']], {
    editor: { modelScenes: () => [older, joined] },
    deckLanguages: { readUnit: scene => scene.getAttribute('data-title'), translationOf: (scene, code) => scene.getAttribute('data-tr-' + code) },
    translationMarks: { ATTRIBUTE: 'data-trans-state', note() {} },
  });
  store.call({ sameWords, chapterOf }, joined, 'fr', 'Et ensuite\u202f?', 'machine');
  assert.equal(joined.getAttribute('data-tr-fr'), 'Et ensuite ?');
  store.call({ sameWords, chapterOf }, joined, 'fr', 'Et ensuite\u202f?', 'machine');
  assert.equal(joined.getAttribute('data-tr-fr'), 'Et ensuite\u202f?', 'a retry that changes only the space is stored');
});

test('I42: importing a French translation keeps U+00A0 updates in a title, a picture description and a callout', () => {
  const { fromText, sameWords, sameShown } = load([
    ['fromText', '17-editor-languages.js'],
    ['sameWords', '17-editor-languages.js'],
    ['sameShown', '17-editor-languages.js'],
  ], { document: { createElement: () => ({ innerHTML: '' }) } });
  const { importText } = load([['importText', '17-editor-languages-3.js']], {
    editor: { nextLabel: null, changedNodes: new Set(), edit: change => change() },
    deckLanguages: { readUnit: element => element.orig, translationOf: element => element.fr ?? null },
    ui: key => key, showToast() {}, askToConfirm: () => true,
  });
  for (const kind of ['title', 'alt', 'note']) {
    const element = { orig: 'Station: open?', fr: 'Gare : entrée ?' };
    const stored = [];
    importText.call({
      target: 'fr', markLiterals: data => data,
      readFile: () => ({ code: 'fr', entries: [{ id: 's#1', slide: 's', kind, original: element.orig, text: 'Gare\u00a0: entrée\u00a0?' }] }),
      list: () => [{ code: 'fr', name: 'Français' }], nameOf: () => 'Français', say() {},
      rows: () => [{ id: 's#1', scene: { getAttribute: () => 's' }, element, kind }],
      sameWords, toText: (_kind, value) => value, fromText, sameShown, cleanHtml: value => value,
      store: (_el, _code, value) => { stored.push(value); },
    }, 'ignored', 'fr.xlf');
    assert.deepEqual(stored, ['Gare\u00a0: entrée\u00a0?'], kind);
  }
});

test('an imported French chapter name is the same on every slide, also when the first slide had none', () => {
  const slide = french => {
    const values = new Map([['data-title', 'What next?'], ...(french ? [['data-tr-fr', french]] : [])]);
    return { localName: 'section', getAttribute: name => values.get(name) ?? null, setAttribute: (name, value) => values.set(name, value) };
  };
  const slides = [slide(), slide('Et ensuite ?')], name = 'Et ensuite\u202f?';
  const { store, sameWords, chapterOf, fromText, importText } = load([
    ['store', '17-editor-languages.js'], ['sameWords', '17-editor-languages.js'], ['chapterOf', '17-editor-languages.js'],
    ['fromText', '17-editor-languages.js'], ['importText', '17-editor-languages-3.js'],
  ], {
    editor: { nextLabel: null, changedNodes: new Set(), modelScenes: () => slides, edit: change => change() },
    deckLanguages: { readUnit: scene => scene.getAttribute('data-title'), translationOf: (scene, code) => scene.getAttribute('data-tr-' + code) },
    translationMarks: { ATTRIBUTE: 'data-trans-state', note() {} }, unmarkTranslated() {}, ui: key => key, showToast() {},
  });
  importText.call({
    target: 'fr', store, sameWords, chapterOf, fromText, sameHtml: () => false, toText: (_kind, value) => value,
    markLiterals: data => data, list: () => [{ code: 'fr', name: 'Français' }], say() {},
    readFile: () => ({ code: 'fr', entries: slides.map((_slide, at) => ({ id: 's' + at + '#1', kind: 'title', original: 'What next?', text: name })) }),
    rows: () => slides.map((element, at) => ({ id: 's' + at + '#1', scene: element, element, kind: 'title' })),
  }, 'ignored', 'fr.xlf');
  assert.deepEqual(slides.map(scene => scene.getAttribute('data-tr-fr')), [name, name]);
});

test('renaming a partly translated chapter gives every slide the requested French spacing', () => {
  const document = parseDocument('<section data-title="What next?"></section><section data-title="What next?" data-tr-fr="Et ensuite ?"></section>');
  const slides = Array.from(document.querySelectorAll('section'));
  const name = 'Et ensuite\u202f?';
  const { editorLanguages, renameRun } = load([
    'noteLinesOf', 'escapeHtml', 'editorLanguages', ['renameRun', '20f-editor-chapters.js'],
  ], {
    document, chapterRunAt: () => 0, ui: key => key,
    editor: { modelScenes: () => slides, edit: work => work(), changed() {} },
    deckLanguages: { readUnit: s => s.getAttribute('data-title'), translationOf: (s, code) => s.getAttribute('data-tr-' + code) },
    translationMarks: { ATTRIBUTE: 'data-trans-state', note() {} }, unmarkTranslated() {},
  });
  editorLanguages.code = () => 'fr';
  editorLanguages.sameHtml = () => false;
  renameRun.call({ runs: () => [{ first: 0, last: 1 }], folds: () => new Set() }, slides[0], name);
  assert.deepEqual(slides.map(s => s.getAttribute('data-tr-fr')), [name, name]);
});

test('restoreFromCanvas keeps non-breaking space edits in picture descriptions and chart callouts', () => {
  const { restoreFromCanvas } = load([['restoreFromCanvas', '17-editor-languages-canvas.js']], {
    deckLanguages: {
      readUnit: element => element.getAttribute(element.localName === 'img' ? 'alt' : 'data-note') || '',
      writeUnit: (element, value) => element.setAttribute(element.localName === 'img' ? 'alt' : 'data-note', value),
      translationOf: (element, code) => element.getAttribute('data-tr-' + code),
    },
    unmarkTranslated() {},
    translationMarks: { note() {} },
  });
  const doc = parseDocument('<section><img alt="Gare\u00a0: entrée\u202f?" data-tr-orig="Station: open?" data-tr-fr="Gare : entrée ?"><td data-note="Gare\u00a0: entrée\u202f?" data-tr-orig="Station: open?" data-tr-fr="Gare : entrée ?"></td></section>');
  const copy = doc.querySelector('section');
  restoreFromCanvas.call({ code: () => 'fr' }, copy);
  assert.equal(copy.querySelector('img').getAttribute('data-tr-fr'), 'Gare\u00a0: entrée\u202f?');
  assert.equal(copy.querySelector('img').getAttribute('alt'), 'Station: open?');
  assert.equal(copy.querySelector('td').getAttribute('data-tr-fr'), 'Gare\u00a0: entrée\u202f?');
  assert.equal(copy.querySelector('td').getAttribute('data-note'), 'Station: open?');
});
