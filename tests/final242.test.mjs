// Unit tests of round 242's final fixes: a short new text is never language-checked (aiLanguageCheckable), "not longer" keeps the length (aiAskedOf),
// an ordinal names a text only after and / the (aiNamedTargets), more Dutch and French names of texts, the slide-language line stays out of an ideas request (firstPrompt),
// point and ask notes keep lists (aiFillNotes) and the shown translation (pointLanguage), a font shorthand's family (fontNamesIn), one phone click counter (phoneClickText).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const r = load(['aiLanguageCheckable', 'aiWordCount', 'aiAskedOf', 'aiWantsShorter', 'aiNamedTargets', 'AI_TARGET_WORDS', 'AI_ORDINALS']);

test('aiLanguageCheckable: 6 words or 40 letters; a short title is never checked', () => {
  assert.equal(r.aiLanguageCheckable('Presentaties die je leest'), false, 'four words: taken for Afrikaans by the detector');
  assert.equal(r.aiLanguageCheckable('Rythme : 120 à 160 mots'), false);
  assert.equal(r.aiLanguageCheckable('Een coach die meeluistert tijdens het oefenen'), true);
  assert.equal(r.aiLanguageCheckable('Internationalisation et responsabilisation'), true, '40 letters or more');
});

test('aiAskedOf: "niet langer dan nu" and "no longer than" keep the length (not a longer text)', () => {
  assert.equal(r.aiAskedOf('Herschrijf de teksten van deze dia voor managers: zakelijker en niet langer dan nu.'), 'rewrite');
  assert.equal(r.aiAskedOf('Rewrite it for managers, no longer than now'), 'rewrite');
  assert.equal(r.aiAskedOf('Ne le rends pas plus long'), 'rewrite');
  assert.equal(r.aiAskedOf('Make the notes longer'), 'longer');
  assert.equal(r.aiAskedOf('Maak de tekst langer'), 'longer');
});

test('aiNamedTargets: an ordinal names a text only after and / the, never "…and put it first"', () => {
  const plain = list => JSON.parse(JSON.stringify(list));
  assert.deepEqual(plain(r.aiNamedTargets('Shorten point 2 and put it first')), [{ kind: 'point', number: 2 }]);
  assert.deepEqual(plain(r.aiNamedTargets('Rewrite the title and put it first')), [{ kind: 'title', number: 0 }]);
  assert.deepEqual(plain(r.aiNamedTargets('Make the first point shorter and the second too')), [{ kind: 'point', number: 1 }, { kind: 'point', number: 2 }]);
  assert.deepEqual(plain(r.aiNamedTargets('Maak het eerste punt korter en het tweede ook')), [{ kind: 'point', number: 1 }, { kind: 'point', number: 2 }]);
});

test('aiNamedTargets: Dutch and French names of texts (koptekst, kopje, bolletje, opsommingsteken, intitulé, élément de la liste)', () => {
  const kinds = request => JSON.parse(JSON.stringify(r.aiNamedTargets(request).map(item => item.kind)));
  assert.deepEqual(kinds('Maak de koptekst korter'), ['title']);
  assert.deepEqual(kinds('Maak het kopje pakkender'), ['title']);
  assert.deepEqual(kinds('Herschrijf het derde bolletje'), ['point']);
  assert.deepEqual(kinds('Herschrijf het tweede opsommingsteken'), ['point']);
  assert.deepEqual(kinds('Raccourcis l’intitulé'), ['title']);
  assert.deepEqual(kinds('Raccourcis le premier élément de la liste'), ['point']);
  assert.deepEqual(kinds('Maak het onderschrift korter'), ['caption']);
});

test('firstPrompt: the slide-language line stays out of an ideas request and a question; a rewrite keeps it', () => {
  const p = load([['firstPrompt', '17-editor-ai-assistant-answer.js']], {
    AI_LANGUAGE_ENGLISH: { nl: 'Dutch', fr: 'French', en: 'English' },
    aiActionsFor: () => ['rewrite'], aiIsQuestion: request => /\?$/.test(request), aiWantsIdeas: request => /ideas|ideeën/i.test(request),
  });
  const language = { code: 'nl', ask: 'nl', name: 'Nederlands' }, ctx = { text: 'CONTEXT', scope: 'slide' };
  assert.doesNotMatch(p.firstPrompt(ctx, 'Give me five ideas for this talk', language, ''), /Write every text for the slide/);
  assert.doesNotMatch(p.firstPrompt(ctx, 'How do I print this?', language, ''), /Write every text for the slide/);
  assert.match(p.firstPrompt(ctx, 'Rewrite this for managers', language, ''), /Write every text for the slide in Dutch/);
});

/** A tiny element for aiFillNotes: children, textContent (setting it empties), ownerDocument.createElement. */
function fakeAside(parts) {
  const make = (tag, text) => ({ tagName: tag, text, attributes: {}, setAttribute(name, value) { this.attributes[name] = value; }, get textContent() { return this.text; }, set textContent(value) { this.text = value; } });
  const aside = { children: parts.map(([tag, text]) => make(tag, text)), set textContent(value) { this.children = []; }, appendChild(child) { this.children.push(child); } };
  aside.ownerDocument = { createElement: tag => make(tag.toUpperCase(), '') };
  return aside;
}

test('aiFillNotes: notes after a list or a line with a line break keep the old parts and add the new lines after them', () => {
  const { aiFillNotes } = load(['noteLinesOf', 'aiFillNotes']);
  const aside = fakeAside([['P', 'Start with the question.'], ['UL', '\n  First idea\n  Second idea\n']]);
  const list = aside.children[1];
  aiFillNotes(aside, 'Start with the question.\nFirst idea Second idea\nThen say what the selected text means.');
  assert.equal(aside.children.length, 3);
  assert.equal(aside.children[1], list, 'the list stays itself');
  assert.equal(aside.children[2].textContent, 'Then say what the selected text means.');
  const again = fakeAside([['P', 'One line\nwith a break']]), kept = again.children[0];
  aiFillNotes(again, 'One line with a break\nA new line.');
  assert.equal(again.children[0], kept);
  assert.equal(again.children.length, 2);
  const other = fakeAside([['P', 'Old words']]);
  aiFillNotes(other, 'New words\nMore new words');
  assert.deepEqual(other.children.map(part => part.textContent), ['New words', 'More new words'], 'other notes take the place of the old ones');
});

test('aiFillNotes (round 251 review): "2: words" from the AI is a line at click 2, "\\2: words" the literal words; no backslash reaches the notes', () => {
  const { aiFillNotes } = load(['noteLinesOf', 'aiFillNotes']);
  const aside = fakeAside([['P', 'Old words']]);
  aiFillNotes(aside, 'Open with the question.\n2: Said at the second click.\n\\3: a time, not a click\n12 : twelve');
  assert.deepEqual(aside.children.map(part => [part.textContent, part.attributes['data-note-step'] || '']), [['Open with the question.', ''], ['Said at the second click.', '2'], ['3: a time, not a click', ''], ['twelve', '12']]);
  assert.ok(aside.children.every(part => !part.textContent.includes('\\')), 'no backslash in the notes');
  const kept = fakeAside([['P', 'Start here.']]), first = kept.children[0];
  aiFillNotes(kept, 'Start here.\n2: Then this at click 2.');
  assert.equal(kept.children[0], first, 'the old line stays');
  assert.deepEqual([kept.children[1].textContent, kept.children[1].attributes['data-note-step']], ['Then this at click 2.', '2']);
});

test('pointLanguage: the translation shown on the canvas first, else the first other language of the talk', () => {
  const stubs = shown => ({ aiBaseLanguage: code => String(code || '').split('-')[0], AI_LANGUAGE_ENGLISH: { nl: 'Dutch', fr: 'French', en: 'English' },
    editorLanguages: { originalCode: () => 'en', code: () => shown, list: () => [{ code: 'nl' }, { code: 'fr' }] } });
  assert.equal(load([['pointLanguage', '17-editor-ai-assistant-point.js']], stubs('fr')).pointLanguage(), 'fr');
  assert.equal(load([['pointLanguage', '17-editor-ai-assistant-point.js']], stubs('')).pointLanguage(), 'nl');
});

test('fontNamesIn: the family of a font shorthand is named too (round 242)', () => {
  const { fontNamesIn } = load(['fontNamesIn']);
  const names = fontNamesIn('<h1 style="font: italic 700 2.4rem/1.1 Space Grotesk, serif">');
  assert.ok(names.has('Space Grotesk'));
  assert.ok(fontNamesIn('font: 18px Fraunces').has('Fraunces'));
  assert.ok(!fontNamesIn('Interactive charts').has('Inter'));
});

test('phoneClickText: one wording for every phone counter and the notebook (round 243: the slide\'s parts, "part 1 of 5" before the first click)', () => {
  const ui = (key, values) => ({ 'phone.clickOf': 'part {n} of {total}' })[key].replace(/\{(\w+)\}/g, (whole, name) => values[name]);
  const { phoneClickText } = load(['phoneClickText'], { ui });
  assert.equal(phoneClickText(2, 4), 'part 3 of 5');
  assert.equal(phoneClickText(4, 4), 'part 5 of 5');
  assert.equal(phoneClickText(0, 4), 'part 1 of 5');
  assert.equal(phoneClickText(9, 4), 'part 5 of 5', 'never past the last');
});

test('aiTrimToAsked: one new slide when one is asked; no new point that repeats part of another', () => {
  const t = load(['aiTrimToAsked', 'aiAsksNewSlide']);
  const slide = title => ({ type: 'addSlide', layout: 'formula', title, texts: ['a', 'b'] });
  const plain = list => JSON.parse(JSON.stringify(list));
  assert.equal(t.aiTrimToAsked([slide('A'), slide('B')], 'Maak na deze dia een dia die werken met en zonder de assistent vergelijkt.').length, 1);
  assert.equal(t.aiTrimToAsked([slide('A'), slide('B')], 'Add two slides about the risks').length, 2);
  assert.equal(t.aiTrimToAsked([slide('A'), slide('B')], 'Add slides about the risks').length, 2);
  const points = [{ type: 'addPoint', after: 't1', text: 'Il faut un compte en ligne.' }, { type: 'addPoint', after: 't2', text: 'Un compte en ligne.' }, { type: 'addPoint', after: 't3', text: 'Un compte en ligne.' }, { type: 'addPoint', after: 't4', text: 'Autre chose' }];
  assert.deepEqual(plain(t.aiTrimToAsked(points, 'Ajoute une idée reçue de plus à la liste : « il faut un compte en ligne ».').map(action => action.text)), ['Il faut un compte en ligne.', 'Autre chose']);
});

test('aiNamedTargets: a request about columns or blocks names no single text (every row counts as asked)', () => {
  const plain = list => JSON.parse(JSON.stringify(list));
  assert.deepEqual(plain(r.aiNamedTargets('Affiche la colonne « Avant » au premier clic et la colonne « Maintenant » au clic suivant. Le titre reste sans clic.')), []);
  assert.deepEqual(plain(r.aiNamedTargets('Toon de kolom Vroeger bij de eerste klik. De titel verschijnt meteen.')), []);
  assert.deepEqual(plain(r.aiNamedTargets('Make the title shorter')), [{ kind: 'title', number: 0 }]);
});

test('aiWithMenuPath: an answer that names none of the fitting menu items gets the best one on its own line', () => {
  const { aiWithMenuPath } = load(['aiWithMenuPath']);
  const best = [{ path: 'File › Share and export… › Print or save as PDF…' }, { path: 'File › Print…' }];
  assert.equal(aiWithMenuPath('Gebruik File › Share en export… en selecteer Print of save as PDF…', best), 'Gebruik File › Share en export… en selecteer Print of save as PDF…\nFile › Share and export… › Print or save as PDF…');
  assert.equal(aiWithMenuPath('Choose File › Share and export... › Print or save as PDF...', best), 'Choose File › Share and export... › Print or save as PDF...', 'three dots are the same item');
  assert.equal(aiWithMenuPath('Use File › Print…', best), 'Use File › Print…');
  assert.equal(aiWithMenuPath('No idea', []), 'No idea');
});
