// Round 308 A: the editor's helpers. Ctrl+K finds the everyday phrases first (paletteSort, bestFirst), one name "Fit my talk",
// the AI assistant routes a talk length and a new talk without a model, the Translations window names its marks in words,
// short rows on the keys sheet, a greyed Fit my talk choice says why, and Check my slides in plain words.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf, UI_TEXTS } from './helpers.mjs';

const ctx = load(['commandScore', 'paletteSort', 'rankScore', 'matchRows', 'matchedRows', 'bestFirst', 'COMMANDS', 'COMMAND_WORDS']);
// like the app without a model: Picture from the web and every AI command (its model must first be downloaded) carry the internet mark (needsInternet)
const online = id => id === 'insert-web-picture' || /^ai-/.test(id) && id !== 'ai-skill';
const UI = JSON.parse(UI_TEXTS.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
const text = key => UI[key] ?? key;
const extras = sourceOf('extraCommands');
const extraIds = [...extras.matchAll(/^\s+'?([a-z-]+)'?: \['/gm)].map(match => match[1]);
const extraLabels = Object.fromEntries([...extras.matchAll(/'([a-z-]+)', '(cmd\.[A-Za-z]+)'/g)].map(match => [match[1], match[2]]));
const rows = [...plain(ctx.COMMANDS).map(command => [command[0], command[1]]), ...extraIds.filter(id => id !== 'find').map(id => [id, extraLabels[id]])]
  .map(([id, key]) => ({ id, label: text(key), words: ctx.COMMAND_WORDS[id] || '', group: 'edit', reason: '', internet: online(id) }));
// the slides of the example deck that a search could find instead ("Go to 26. Make it your own talk")
rows.push({ id: 'go-own', group: 'go', label: 'Go to 26. Make it your own talk', words: 'Make it your own own talk', reason: '' });
rows.push({ id: 'go-pictures', group: 'go', label: 'Go to 12. Pictures that tell the story', words: 'Pictures pictures', reason: '' });
const search = { rankScore: ctx.rankScore, matchRows: ctx.matchRows, matchedRows: ctx.matchedRows, bestFirst: ctx.bestFirst };
const first = query => (search.matchRows(rows, query)[0] || {}).id;

test('Ctrl+K: everyday phrases find the right command first', () => {
  const expected = {
    'shorter version': 'talk-length', 'shorten talk': 'talk-length', 'leave out chapters': 'talk-length', 'time slot': 'talk-length', 'fit my talk': 'talk-length', 'shorter': 'talk-length',
    'translate slide': 'translations', 'speaker view': 'play', 'presenter view': 'play',
    'add picture': 'insert-image', 'picture': 'insert-image', 'image': 'insert-image', 'photo': 'insert-image',
    'make a talk': 'new', 'create my talk': 'new', 'new presentation': 'new',
    'Reusable blocks…': 'reusable-blocks', 'Reusable blocks...': 'reusable-blocks', 'Fit my talk…': 'talk-length', 'translate': 'ai-translate',
  };
  for (const [query, id] of Object.entries(expected)) assert.equal(first(query), id, query);
});

test('Ctrl+K: a command that needs the internet comes after the offline one of a near fit, and still first when it is asked for', () => {
  const ids = search.matchedRows(rows, 'picture').map(row => row.id);   // (the scores alone, without the everyday phrases)
  assert.ok(ids.includes('insert-image') && ids.indexOf('insert-web-picture') > ids.indexOf('insert-image'), ids.join(' '));
  assert.equal(first('picture from the web'), 'insert-web-picture');
  const sorted = plain(ctx.paletteSort([{ row: { id: 'web', internet: true, reason: '' }, score: 760 }, { row: { id: 'own', reason: '' }, score: 640 }], 'x').map(row => row.id));
  assert.deepEqual(sorted, ['own', 'web']);
});

test('Ctrl+K: a phrase\'s command that cannot run now never jumps ahead of one that can', () => {
  const greyed = rows.map(row => (row.id === 'talk-length' ? { ...row, reason: 'not now' } : row));
  assert.notEqual(search.matchRows(greyed, 'shorter version')[0].id, 'talk-length');
});

test('one name: Fit my talk in the command, the menu row, the window and the Talk versions block', () => {
  assert.equal(text('fitTalk.title'), 'Fit my talk');
  assert.equal(text('fit.title'), 'Fit my talk');
  assert.equal(text('cmd.talkLength'), 'Fit my talk…');
  assert.equal(text('menu.rowTalkLength'), 'Fit my talk…');
  assert.doesNotMatch(text('editor.statusTimeTooltip'), /time slot/);
  assert.match(text('fitTalk.spread'), /^Stretch slide times to \{minutes\} min$/);
});

test('Fit my talk: a greyed choice says why', () => {
  const f = load(['fitTalkChoice', 'fitTalkWhyOff']);
  assert.equal(f.fitTalkWhyOff('limit', 14 * 60, 15), 'fitTalk.offFits');
  assert.equal(f.fitTalkWhyOff('minus10', 15 * 60, 15), 'fitTalk.offHalf');
  assert.equal(f.fitTalkWhyOff('minus5', 30 * 60, 15), '');
  assert.equal(f.fitTalkWhyOff('limit', 25 * 60, 15), '');
  for (const key of ['fitTalk.offFits', 'fitTalk.offHalf', 'fitTalk.offNote']) assert.ok(UI[key], key);
});

test('AI assistant without a model: a talk length is a talk version, a shorter talk opens Fit my talk, a new talk is Slides from my notes', () => {
  const s = load(['aiShorterAsk', 'aiTotalSeconds', 'aiTalkShorterAsked']);
  assert.deepEqual(plain(s.aiShorterAsk('make my talk 5 minutes')), { fit: 300 });
  assert.deepEqual(plain(s.aiShorterAsk('Maak mijn presentatie 10 minuten')), { fit: 600 });
  assert.equal(s.aiShorterAsk('make this slide 5 minutes'), null);
  for (const asked of ['Make my talk shorter', 'shorten the presentation', 'maak mijn presentatie korter', 'make my talk a bit shorter please']) assert.equal(s.aiTalkShorterAsked(asked), true, asked);
  for (const other of ['make this slide shorter', 'make the title shorter', 'make the notes shorter']) assert.equal(s.aiTalkShorterAsked(other), false, other);
  const t = load(['AI_TALK_NUMBERS', 'aiDraftsTalk']);
  assert.ok(t.aiDraftsTalk('create my talk about coffee'));
  assert.ok(t.aiDraftsTalk('Make a talk about coffee'));
  assert.equal(t.aiDraftsTalk('make my talk about 5 minutes'), null, 'a length, not a topic');
  assert.match(sourceOf('routeTo'), /if \(route\.fitTalk\) \{ run\.say\(ui\('ai\.fitTalkOpened'\)\); if \(!fitTalk\.isOpen\(\)\) fitTalk\.open\(\)/, 'a second ask never closes it (open() toggles)');
  assert.match(sourceOf('routeFor'), /aiTalkShorterAsked\(request\)\) Object\.assign\(route, \{ fitTalk: true/);
});

test('Translations: a mark is named in words, never by its tag or class', () => {
  const t = load(['formattingChipName']);
  assert.equal(t.formattingChipName('highlight'), 'editor.transMarkHighlight');
  assert.equal(t.formattingChipName('/key-cap'), 'editor.transMarkKey');
  assert.equal(t.formattingChipName('b'), 'editor.transMarkBold');
  assert.equal(t.formattingChipName('dot-sep'), 'editor.transMarkSeparator');
  assert.equal(t.formattingChipName('↵'), 'editor.transMarkLineBreak');
  assert.equal(t.formattingChipName('some-class'), 'editor.transMarkOther');
  const field = sourceOf('chipField');
  assert.match(field, /chip\.textContent = pair \? '' : labels\[at\]/, 'a pair of marks shows no tag name');
  assert.doesNotMatch(field, /chip\.title = part\.raw/, 'the tooltip is words, not the raw tag');
  assert.doesNotMatch(text('editor.transChipsHint'), /\bb is bold\b/);
});

test('keys sheet: every row is one short line; the rest is a tooltip', () => {
  const k = load(['shortcutParts']);
  const keys = Object.keys(UI).filter(key => /^editor\.key_\w+Text$/.test(key));
  const long = keys.map(key => [key, k.shortcutParts(text(key))[0]]).filter(([, line]) => line.length > 60);
  assert.deepEqual(long, []);
  assert.deepEqual(plain(k.shortcutParts('New slide after this one (Shift: before it)')), ['New slide after this one (Shift: before it)', '']);
  assert.equal(k.shortcutParts(text('editor.key_ctrlMText'))[0], 'New slide after this one');
  assert.equal(k.shortcutParts(text('editor.key_ctrlVText'))[0], 'Paste a copied element, a picture or text');
});

test('Check my slides: plain words, one button name', () => {
  for (const key of ['editor.checkTopHeavy', 'editor.checkSummaryHeavy', 'editor.checkSummaryHeavies', 'editor.checkByEye', 'editor.checkGroupEye', 'editor.checkSummaryEye', 'editor.checkSummaryEyes']) {
    assert.doesNotMatch(text(key), /top-heavy|by eye/i, key);
  }
  assert.equal(UI['editor.checkShow'], undefined);
  assert.doesNotMatch(sourceOf('checkHtml', '19-tools-check-result.js'), /editor\.checkShow/);
});

test('AI assistant: "my talk" is a new talk only with a create verb and a topic, never an edit of the talk there is', () => {
  const t = load(['AI_TALK_NUMBERS', 'aiDraftsTalk']);
  for (const edit of ['make my presentation for Monday more formal', 'maak mijn presentatie voor morgen korter', 'make my talk on time', 'prepare my presentation for the board',
    'plan my talk for tomorrow', 'make my talk about the customer, not the product', 'fais ma présentation sur le café', 'make my talk about coffee', 'maak mijn presentatie over klimaat',
    'create my talk about coffee, but shorter', 'write my talk for the board', 'create my talk about 5 minutes', 'build my deck for 10 minutes']) assert.equal(t.aiDraftsTalk(edit), null, edit);
  for (const draft of ['create my talk about coffee', 'schrijf een presentatie over koffie', 'Schrijf mijn presentatie over koffie', 'écris ma présentation sur le café', 'maak mijn nieuwe presentatie over koffie',
    'Make a talk about coffee', 'please write my presentation about the moon']) assert.deepEqual(plain(t.aiDraftsTalk(draft)), { slides: 0 }, draft);
});

test('AI assistant: "5 minutes longer" is no 5-minute talk; "20 minutes long" is; more ways to ask for a shorter talk', () => {
  const s = load(['aiShorterAsk', 'aiTotalSeconds', 'aiTalkShorterAsked']);
  for (const longer of ['make my talk 5 minutes longer', 'maak mijn presentatie 10 minuten langer', 'make my talk 5 minutes more', 'maak mijn presentatie 5 minuten meer', 'make my talk 5 minutes extra',
    'rends ma présentation 5 minutes plus longue', 'rends ma présentation 5 minutes de plus']) assert.equal(s.aiShorterAsk(longer), null, longer);
  assert.deepEqual(plain(s.aiShorterAsk('make my talk 20 minutes long')), { fit: 1200 });
  for (const asked of ['raccourcir ma présentation', 'kun je mijn presentatie korter maken', 'Can you shorten my talk?', 'mijn presentatie wat korter maken']) assert.equal(s.aiTalkShorterAsked(asked), true, asked);
  assert.equal(s.aiTalkShorterAsked('make my talk longer'), false);
});

test('Translations: only a closed pair of marks marks the words between them; an empty pair shows no brackets', () => {
  const field = sourceOf('chipField');
  assert.match(field, /if \(matched\) depth = /, 'an unclosed mark never marks the rest of the line');
  assert.match(field, /is-empty/);
});
