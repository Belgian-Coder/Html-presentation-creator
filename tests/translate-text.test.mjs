// Machine translation's pure helpers (round 192): placeholders for formatting and kept words, the glossary, the outdated hash, case and French spacing, the je/u check.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load } from './helpers.mjs';

const t = load(['TYPOGRAPHY_KEPT', 'frenchTypographyPiece', 'frenchTypography', 'TRANSLATE_KEEP_WHOLE', 'TRANSLATE_VOID', 'TRANSLATE_PLACEHOLDER', 'TRANSLATE_KEPT_PATTERNS',
  'translateDecode', 'translateEncode', 'translateEscapeRegExp', 'translateCaseLike', 'protectForTranslation', 'restoreTranslation', 'translateFirstLetter', 'translateMatchCase',
  'frenchTypographyHtml', 'translationHash', 'translationHashIsOld', 'translationStates', 'translationStatesFilled', 'translationStateText', 'translationStatus', 'glossaryParse', 'glossaryJson', 'glossaryLines', 'glossaryFromLines',
  'glossaryRules', 'registerCount', 'registerMismatch', 'formattingOnPlain']);

/** A fake translator: each word in `words` swapped, placeholders left as they are. */
const fake = words => text => text.replace(/[\p{L}]+/gu, word => words[word] || word);

test('protectForTranslation: formatting becomes <gN>, kept words <xN/>, and comes back whole', () => {
  const html = 'Words that <span class="highlight">hit</span> &amp; <b>stay</b><br>see belgian-coder.github.io/Html-presentation-creator';
  const { text, slots } = t.protectForTranslation(html);
  assert.equal(text, 'Words that <g1>hit</g1> & <g2>stay</g2><x3/>see <x4/>');
  const back = t.restoreTranslation(fake({ Words: 'Woorden', that: 'die', hit: 'raken', stay: 'blijven', see: 'zie' })(text), slots);
  assert.equal(back.ok, true);
  assert.equal(back.html, 'Woorden die <span class="highlight">raken</span> &amp; <b>blijven</b><br>zie belgian-coder.github.io/Html-presentation-creator');
});

test('protectForTranslation: addresses, files, keys, codes and inline code are kept; "A", "I" and "U" stay words', () => {
  const keep = html => { const { text, slots } = t.protectForTranslation(html); return JSON.parse(JSON.stringify([text, slots.map(slot => slot.html)])); };
  assert.deepEqual(keep('Source: this file, Presentation.html'), ['Source: this file, <x1/>', ['Presentation.html']]);
  assert.deepEqual(keep('Press E to edit, Ctrl+S to save'), ['Press <x2/> to edit, <x1/> to save', ['Ctrl+S', 'E']]);
  assert.deepEqual(keep('Mail info@example.com or https://example.com/a.'), ['Mail <x2/> or <x1/>.', ['https://example.com/a', 'info@example.com']]);
  assert.deepEqual(keep('Water is H2O in <code>a &lt; b</code>'), ['Water is <x2/> in <x1/>', ['<code>a &lt; b</code>', 'H2O']]);
  assert.deepEqual(keep('A plan I like for U'), ['A plan I like for U', []]);
  assert.deepEqual(keep('E-mail and press P.'), ['E-mail and press <x1/>.', ['P']]);
});

test('protectForTranslation: the glossary keeps names and puts its own word in, in the case of the original', () => {
  const rules = { keep: ['PowerPoint', 'Acme Cloud'], terms: [['slide', 'dia'], ['talk', 'presentatie']] };
  const { text, slots } = t.protectForTranslation('Slides of your talk in PowerPoint and Acme Cloud: one SLIDE', rules);
  assert.equal(text, 'Slides of your <x4/> in <x1/> and <x2/>: one <x3/>');   // ("Slides" is another word than "slide": the pair is for whole words)
  assert.deepEqual(JSON.parse(JSON.stringify(slots.map(slot => slot.html))), ['PowerPoint', 'Acme Cloud', 'DIA', 'presentatie']);
  assert.equal(t.restoreTranslation('Dia\'s van je <x4/> in <x1/> en <x2/>: één <x3/>', slots).html, 'Dia\'s van je presentatie in PowerPoint en Acme Cloud: één DIA');
  assert.equal(t.protectForTranslation('A Slide', { terms: [['slide', 'dia']] }).slots[0].html, 'Dia');
});

test('restoreTranslation: a lost, doubled or crossed placeholder is not ok; spaces and case in a placeholder are', () => {
  const { slots } = t.protectForTranslation('<b>a</b> and <i>b</i> c.html');
  assert.equal(t.restoreTranslation('<g1>a</g1> en <g2>b</g2>', slots).ok, false);   // (x3 lost)
  assert.equal(t.restoreTranslation('<g1>a</g1> en <g2>b</g2> <x3/> <x3/>', slots).ok, false);
  assert.equal(t.restoreTranslation('<g1>a <g2></g1>b</g2> <x3/>', slots).ok, false);
  const loose = t.restoreTranslation('< G1 >a</ g1 > en <g2>b</g2> <x3 />', slots);
  assert.equal(loose.ok, true);
  assert.equal(loose.html, '<b>a</b> en <i>b</i> c.html');
  assert.equal(t.restoreTranslation('x < y & z', []).html, 'x &lt; y &amp; z');
});

test('protectForTranslation dropTags: the words alone, kept words still kept', () => {
  const { text } = t.protectForTranslation('<b>Press</b> E<br>now', { dropTags: true });
  assert.equal(text, 'Press <x1/> now');
});

test('translateMatchCase: the first letter follows the original; a name in capitals stays', () => {
  assert.equal(t.translateMatchCase('Slides', 'glijbanen'), 'Glijbanen');
  assert.equal(t.translateMatchCase('layouts that move', 'Lay-outs die bewegen'), 'lay-outs die bewegen');
  assert.equal(t.translateMatchCase('your talk', 'PowerPoint-presentatie'), 'PowerPoint-presentatie');
  assert.equal(t.translateMatchCase('<span>Thank</span> you', '<span>bedankt</span>'), '<span>Bedankt</span>');
  assert.equal(t.translateMatchCase('26 slides', '26 dia\'s'), '26 dia\'s');
});

test('frenchTypographyHtml: spaces before ? ! : and apostrophes, only in the words (round 253: a no-break space before :)', () => {
  assert.equal(t.frenchTypographyHtml('<a href="https://x.fr/a">C\'est</a> prêt ?'), '<a href="https://x.fr/a">C’est</a> prêt ?');
  assert.equal(t.frenchTypographyHtml('<span style="--order: 1">Note :</span>'), '<span style="--order: 1">Note\u00a0:</span>');
});

test('frenchTypographyHtml: code, keys, formulas and drawings stay as written (round 226)', () => {
  assert.equal(t.frenchTypographyHtml("<code>a ? b : 'c'</code> et d'un ?"), "<code>a ? b : 'c'</code> et d’un\u202f?");
  assert.equal(t.frenchTypographyHtml("<kbd>?</kbd> <svg><text>a ? b</text></svg> l'ami !"), "<kbd>?</kbd> <svg><text>a ? b</text></svg> l’ami\u202f!");
  assert.equal(t.frenchTypographyHtml('<math>x : y</math> fin :'), '<math>x : y</math> fin\u00a0:');
});

test('translationHash and states: the same words give the same hash, a change another; :mt marks a machine translation', () => {
  assert.equal(t.translationHash('One <b class="x">file</b>'), t.translationHash('One&nbsp;<b>file</b> '));
  assert.notEqual(t.translationHash('One file'), t.translationHash('Two files'));
  const states = t.translationStates('nl:abc:mt fr:def');
  assert.deepEqual(JSON.parse(JSON.stringify(states)), { nl: { hash: 'abc', machine: true }, fr: { hash: 'def', machine: false } });
  assert.equal(t.translationStateText(states), 'fr:def nl:abc:mt');
  assert.equal(t.translationStateText({}), '');
  const hash = t.translationHash('Hello');
  assert.equal(t.translationStatus('Hello', null, undefined), 'missing');
  assert.equal(t.translationStatus('Hello', 'Hallo', undefined), 'done');   // (an older file: no state, taken as checked)
  assert.equal(t.translationStatus('Hello', 'Hallo', { hash, machine: true }), 'machine');
  assert.equal(t.translationStatus('Hello there', 'Hallo', { hash, machine: true }), 'outdated');
  assert.equal(t.translationStatus('Hello', 'Hallo', { hash, machine: false }), 'done');
});

test('translationHash: a mark of the older fingerprint (no link targets) still counts as up to date; a changed link target does not', () => {
  const html = 'See <a href="https://a.example/x">the site</a>', old = t.translationHash(html, false);
  assert.notEqual(old, t.translationHash(html));
  assert.equal(t.translationHashIsOld(html, old), true);
  assert.equal(t.translationStatus(html, 'Zie de site', { hash: old, machine: false }), 'done');
  assert.equal(t.translationStatus(html, 'Zie de site', { hash: old, machine: true }), 'machine');
  assert.equal(t.translationStatus('See <a href="https://a.example/x">the new site</a>', 'Zie de site', { hash: old, machine: false }), 'outdated');
  const fresh = t.translationHash(html);
  assert.equal(t.translationStatus('See <a href="https://b.example/y">the site</a>', 'Zie de site', { hash: fresh, machine: false }), 'outdated');
  assert.equal(t.translationHashIsOld('Plain words', t.translationHash('Plain words', false)), false);   // (no links: both fingerprints are the same)
});

test('glossary: lines in and out, one language\'s pairs, JSON kept small and checked', () => {
  const glossary = t.glossaryFromLines(t.glossaryParse(''), 'nl', 'PowerPoint\n# a comment\nslide = dia\ntalk → presentatie\n\nAcme');
  assert.deepEqual(JSON.parse(JSON.stringify(glossary)), { keep: ['PowerPoint', 'Acme'], terms: { nl: [['slide', 'dia'], ['talk', 'presentatie']] }, register: {} });
  assert.equal(t.glossaryLines(glossary, 'nl'), 'PowerPoint\nAcme\nslide = dia\ntalk = presentatie');
  assert.equal(t.glossaryLines(glossary, 'fr'), 'PowerPoint\nAcme');
  glossary.register.nl = 'je';
  const json = t.glossaryJson(glossary);
  assert.deepEqual(JSON.parse(JSON.stringify(t.glossaryParse(json))), JSON.parse(JSON.stringify(glossary)));
  assert.equal(t.glossaryJson(t.glossaryParse('{"keep": [], "terms": {"nl": []}}')), '');
  assert.deepEqual(JSON.parse(JSON.stringify(t.glossaryParse('{"keep": ["x", 3], "terms": {"nl": [["a"], ["b", "c"]]}, "register": {"nl": "jij"}}'))), { keep: ['x'], terms: { nl: [['b', 'c']] }, register: {} });
  assert.deepEqual(JSON.parse(JSON.stringify(t.glossaryRules(glossary, 'nl-BE'))), { keep: ['PowerPoint', 'Acme'], terms: [['slide', 'dia'], ['talk', 'presentatie']] });
});

test('registerCount and registerMismatch: je/u in Dutch, tu/vous in French', () => {
  assert.deepEqual(JSON.parse(JSON.stringify(t.registerCount('Je hele presentatie en uw publiek', 'nl'))), { informal: 1, formal: 1 });
  assert.equal(t.registerMismatch('Dank u', 'nl', 'je'), true);
  assert.equal(t.registerMismatch('Dank je', 'nl', 'je'), false);
  assert.equal(t.registerMismatch('Merci à vous', 'fr', 'vous'), false);
  assert.equal(t.registerMismatch('Je vais t’aider', 'fr', 'vous'), true);
  assert.equal(t.registerMismatch('Dank u', 'nl', ''), false);
  assert.deepEqual(JSON.parse(JSON.stringify(t.registerCount('You and your', 'en'))), { informal: 0, formal: 0 });
});

test('numberedJoin and numberedSplit: short texts of a slide go together and come back in order, or not at all', () => {
  const n = load(['numberedJoin', 'numberedSplit', 'shortForBatch', 'TRANSLATE_KEEP_WHOLE', 'TRANSLATE_VOID', 'TRANSLATE_KEPT_PATTERNS', 'translateDecode', 'translateEncode', 'translateEscapeRegExp', 'translateCaseLike', 'protectForTranslation']);
  assert.equal(n.numberedJoin(['See it', 'Present it', 'Share it']), '1. See it 2. Present it 3. Share it');
  assert.deepEqual(JSON.parse(JSON.stringify(n.numberedSplit('1. Zie het; 2. Presenteer het. 3. Deel het.', ['See it', 'Present it', 'Share it.']))), ['Zie het', 'Presenteer het', 'Deel het.']);
  assert.equal(n.numberedSplit('1. Zie het 3. Deel het', ['See it', 'Share it']), null);
  assert.equal(n.numberedSplit('Zie het, deel het', ['See it', 'Share it']), null);
  assert.equal(n.numberedSplit('1. Zie het 2. Deel het 3. Meer', ['See it', 'Share it']), null);
  assert.equal(n.shortForBatch(n.protectForTranslation('See it')), true);
  assert.equal(n.shortForBatch(n.protectForTranslation('Press E')), false);   // (a kept key: alone, with its placeholder)
  assert.equal(n.shortForBatch(n.protectForTranslation('A much longer sentence that says quite a lot of things')), false);
});

test('round 194: the hash counts where links and pictures point, not other attributes', () => {
  assert.notEqual(t.translationHash('See <a href="https://a.be">the site</a>'), t.translationHash('See <a href="https://b.be">the site</a>'));
  assert.notEqual(t.translationHash('Logo <img src="a.png">'), t.translationHash('Logo <img src="b.png">'));
  assert.notEqual(t.translationHash('Logo <img data-asset="img/a.png">'), t.translationHash('Logo <img data-asset="img/b.png">'));
  assert.equal(t.translationHash('See <a class="x" href="https://a.be">the site</a>'), t.translationHash("See <a href='https://a.be' title=\"y\">the site</a>"));
  assert.equal(t.translationHash('One <b class="x">file</b>'), t.translationHash('One <b>file</b>'));   // (texts without links keep their hash)
});
test('round 194: unmarked translations get a state: checked, made from the original as it is now; marked ones stay', () => {
  const hash = t.translationHash('Hello');
  const states = t.translationStatesFilled({ fr: { hash: 'old', machine: true } }, ['nl', 'fr'], hash);
  assert.deepEqual(JSON.parse(JSON.stringify(states)), { fr: { hash: 'old', machine: true }, nl: { hash, machine: false } });
  assert.equal(t.translationStatus('Hello', 'Hallo', states.nl), 'done');
  assert.equal(t.translationStatus('Hello there', 'Hallo', states.nl), 'outdated');   // (an edit after opening shows as changed)
  assert.equal(t.translationStateText(t.translationStatesFilled({}, ['nl'], hash)), 'nl:' + hash);
});
test('round 194: translationStatus takes a cached hash', () => {
  let asked = 0;
  const hash = html => { asked++; return t.translationHash(html); };
  assert.equal(t.translationStatus('Hello', 'Hallo', { hash: t.translationHash('Hello'), machine: true }, hash), 'machine');
  assert.equal(asked, 1);
});

test('round 194: formatting goes on the plain translation (Chrome\'s real answers from Dutch): the sentence reads as without marks', () => {
  const nl = t.protectForTranslation('Dit is geen <i>gewone</i> presentatie: alles zit in één bestand.', {});
  assert.equal(t.formattingOnPlain('Ce n\'est pas une présentation ordinaire : tout est dans un seul fichier.', 'Ce n\'est pas <g1> ordinaire </g1> Présentation : tout est dans un seul fichier.', nl.slots),
    'Ce n\'est pas une présentation <i>ordinaire</i> : tout est dans un seul fichier.');
  assert.equal(t.formattingOnPlain('This is not an ordinary presentation: everything is in one file.', 'This is not <g1> ordinary </g1> presentation: everything is in one file.', nl.slots),
    'This is not an <i>ordinary</i> presentation: everything is in one file.');
  const two = t.protectForTranslation('Klik op <b>Opslaan</b> en daarna op <b class="x">Delen</b>.', {});
  assert.equal(t.formattingOnPlain('Cliquez sur Enregistrer, puis sur Partager.', 'Cliquez sur <G1>Enregistrer</g1> puis sur <G2>Partager</g2>.', two.slots), 'Cliquez sur <b>Enregistrer</b>, puis sur <b class="x">Partager</b>.');
  const sales = t.protectForTranslation('De <b>omzet</b> steeg.', {});
  assert.equal(t.formattingOnPlain('Sales increased.', 'The <g1> turnover </g1> increased.', sales.slots), null);   // (other words: the placeholders' answer)
  assert.equal(t.formattingOnPlain('A very good idea for your team, very.', 'A <g1>very</g1> good idea for your team, very.', t.protectForTranslation('Een <b>heel</b> goed idee', {}).slots), null);   // (found twice)
  assert.equal(t.formattingOnPlain('Une très bonne idée.', 'Une <g1><g2>très</g2></g1> bonne idée.', t.protectForTranslation('<b><i>heel</i></b>', {}).slots), null);
});

test('round 194: restoreTranslation moves spaces out of a part and refuses an empty one', () => {
  const two = t.protectForTranslation('De <b>omzet</b> steeg met 12% dankzij <b>nieuwe klanten</b>.', {});
  assert.deepEqual(JSON.parse(JSON.stringify(t.restoreTranslation('The <g1> turnover </g1> increased by 12% thanks to <g2> new customers </g2>.', two.slots))), { html: 'The <b>turnover</b> increased by 12% thanks to <b>new customers</b>.', ok: true });
  assert.equal(t.restoreTranslation('Le chiffre d\'affaires <g1> </g1> a augmenté de 12 % grâce à <g2> de nouveaux clients </g2>.', two.slots).ok, false);
});
