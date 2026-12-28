// Round 252 editor: every word of the speaker notes is a line (bare words, headings, quotes, divs, a list item's own words before its sub-list) and
// emptying the lines never deletes words the lines did not show; Word's "·<tab>" bullets in pasted notes; sub-points in Slides from an outline;
// rows of cells (| pipes, tabs, CSV with local decimal marks) found as a table, and whether they make a chart or a table.
// node --test tests/editor-252.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, pageStub } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

const CORE = '17-editor-core.js', OUTLINE = '17-editor-outline-pictures.js';
const DATA = ['dataParse', 'dataFormula', 'dataBody', 'dataNumber', 'dataDecimalMark', 'dataHasHeader', 'dataBlankCorner'];
const TABLES = ['tableMarkOf', 'tableRuleLine', 'tableCellsOf', 'tableOfCells', 'tableRunsOf', 'tableShowAs', 'tableChartText', 'dataDeckText', 'tableChartNumbers', 'dataSameScale', 'dataUnitText'];
const notes = load(['NOTE_LINE_TAGS', 'NOTE_BOX_TAGS', 'isNoteBlock', 'holdsNoteBlock', 'wrapLooseNoteWords', 'noteLineNodes', 'noteLinesOfNotes', ['noteLinesMatch', CORE], ['mergeSpeakerNotes', CORE]]);
const { notesPlainLine } = load(['notesPlainLine']);
const tables = load([...DATA, ...TABLES], { documentDecimalMark: () => '.', hasOwn: Object.hasOwn, ui: (key, vars) => (key === 'chart.seriesName' ? 'Series ' + vars.n : key) });
const outline = load(['documentDecimalMark', 'writtenDecimalSign', 'writtenLanguage', 'numberLanguage', 'parseWrittenNumber', ...DATA, ...TABLES, 'pastedTables',
  'notesBulletOf', 'notesInCapitals', 'notesCalm', 'notesPrepass', 'outlineWhenOf', 'outlineLooseFigure', 'OUTLINE_COMPARE_WORDS', 'OUTLINE_COLUMN_HEADS', 'OUTLINE_THANKS', 'outlineAutoKind', 'outlineVary', ['parse', OUTLINE], ['skipper', OUTLINE], ['addLine', OUTLINE], ['clean', OUTLINE], ['numberOf', OUTLINE], ['decide', OUTLINE], ['fitLayout', OUTLINE]],
  { ...pageStub('en'), MAX: 60, LAYOUTS: ['chapter', 'statement', 'quote', 'numbers', 'bignumber', 'cards', 'points', 'steps', 'timeline', 'agenda', 'compare', 'chart'] });

const aside = html => parseDocument('<aside class="speaker-notes">' + html + '</aside>').children[0];
const MIXED = '<h3>Heading line</h3>Bare words here<ul><li>Parent words<ul><li>Child one</li><li>Child two</li></ul></li></ul><blockquote>Quoted words</blockquote><div>Div words</div><p data-note-step="2">Para one</p>';

test('pasting cells preserves quotation marks around part of a cell', () => {
  const { tabRows } = load([['tabRows', '19-tools-paste.js']]);
  assert.deepEqual(plain(tabRows('"Best in class" award\t12\nNorth\t3')), [['"Best in class" award', '12'], ['North', '3']]);
});

test('the Chart or Table question keeps quotation marks around part of a cell', () => {
  const [run] = tables.tableRunsOf(['"Best in class" award\t12', 'North\t3']);
  assert.deepEqual(plain(run.rows), [['"Best in class" award', '12'], ['North', '3']]);
  const [csv] = tables.tableRunsOf(['"Smith, Ann" award,12', 'North,3']);
  assert.deepEqual(plain(csv.rows), [['"Smith, Ann" award', '12'], ['North', '3']]);
  assert.deepEqual(plain(tables.dataParse('"East\tWest" award\t12', true).rows), [['"East\tWest" award', '12']]);
  assert.deepEqual(plain(tables.dataParse('"Smith, Ann",1').rows), [['Smith, Ann', '1']]);
  assert.deepEqual(plain(tables.dataParse('"a ""b"" c"\t2').rows), [['a "b" c', '2']]);
});

test('pasting cells keeps tabs and rows after an unmatched quote', () => {
  const { tabRows } = load([['tabRows', '19-tools-paste.js']]);
  assert.deepEqual(plain(tabRows('"Open\t1\nNorth\t2')), [['"Open', '1'], ['North', '2']]);
});

test('pasting fully quoted cells preserves embedded newlines, tabs and escaped quotes', () => {
  const { tabRows } = load([['tabRows', '19-tools-paste.js']]);
  assert.deepEqual(plain(tabRows('"a\n\tb"\t"say ""hi"""\n\n')), [['a\n\tb', 'say "hi"']]);
});

test('notes (E1): every word is a line, read without changing the notes', () => {
  const box = aside(MIXED), before = box.outerHTML;
  assert.deepEqual(plain(notes.noteLinesOfNotes(box)), [{ step: 0, text: 'Heading line' }, { step: 0, text: 'Bare words here' }, { step: 0, text: 'Parent words' }, { step: 0, text: 'Child one' },
    { step: 0, text: 'Child two' }, { step: 0, text: 'Quoted words' }, { step: 0, text: 'Div words' }, { step: 2, text: 'Para one' }]);
  assert.equal(box.outerHTML, before);   // (reading wraps a copy)
});
test('notes (E1): loose words get a line of their own; formatting and nesting stay', () => {
  const box = notes.wrapLooseNoteWords(aside('\n  Bare <b>bold</b> words\n  <ul><li>Own <i>words</i><ul><li>Sub</li></ul></li></ul><blockquote><p>In a quote</p>Tail words</blockquote>\n'));
  assert.equal(box.outerHTML, '<aside class="speaker-notes">\n  <p>Bare <b>bold</b> words</p>\n  <ul><li><p>Own <i>words</i></p><ul><li>Sub</li></ul></li></ul><blockquote><p>In a quote</p><p>Tail words</p></blockquote>\n</aside>');
  assert.equal(notes.wrapLooseNoteWords(aside('<p>Already a line</p>')).outerHTML, '<aside class="speaker-notes"><p>Already a line</p></aside>');
});
test('notes (E1): emptying the lines that were shown deletes only those; a box left without words goes with them', () => {
  const box = aside(MIXED);
  notes.mergeSpeakerNotes(box, [{ step: 0, text: 'Child two' }, { step: 0, text: 'Div words' }]);
  assert.equal(box.outerHTML, '<aside class="speaker-notes"><ul><li><ul><li>Child two</li></ul></li></ul><div>Div words</div></aside>');
  const all = aside(MIXED);
  notes.mergeSpeakerNotes(all, []);
  assert.equal(all.textContent.trim(), '');   // (every word was a line the person emptied: nothing unseen was there)
});
test('notes (E1): nothing that was not shown is lost when lines are kept as they were', () => {
  const box = aside(MIXED);
  notes.mergeSpeakerNotes(box, plain(notes.noteLinesOfNotes(aside(MIXED))));
  assert.deepEqual(plain(notes.noteLinesOfNotes(box)).map(line => line.text), ['Heading line', 'Bare words here', 'Parent words', 'Child one', 'Child two', 'Quoted words', 'Div words', 'Para one']);
  assert.match(box.outerHTML, /<h3>Heading line<\/h3><p>Bare words here<\/p><ul><li><p>Parent words<\/p><ul><li>Child one<\/li>/);
});
test('notes (E4): Word bullets and tabs in pasted notes are left out', () => {
  assert.equal(notesPlainLine('·\tFirst point'), 'First point');
  assert.equal(notesPlainLine('o\tSub point'), 'Sub point');
  assert.equal(notesPlainLine('\tSymbol bullet'), 'Symbol bullet');
  assert.equal(notesPlainLine('Name\tRole\tTeam'), 'Name Role Team');
  assert.equal(notesPlainLine('open the door'), 'open the door');   // ("o" without a tab is a word)
  assert.equal(notesPlainLine('- a dash point'), '- a dash point');   // (a dash and a space stay: typed on purpose)
});

test('table text (feature): Markdown pipes; |---| closes the header', () => {
  const [run] = plain(tables.tableRunsOf(['| Region | Sales |', '|---|---:|', '| North | 12 |', '| South | 9 |']));
  assert.deepEqual([run.start, run.end, run.mark, run.columns, run.rows, run.numeric], [0, 4, '|', ['Region', 'Sales'], [['North', '12'], ['South', '9']], [false, true]]);
  assert.deepEqual(plain(tables.tableRunsOf(['Region | Sales', 'North | 12', 'South | 9']))[0].columns, ['Region', 'Sales']);   // (no outer pipes, no rule: the header is found by its words)
  assert.deepEqual(plain(tables.tableCellsOf('| a \\| b | c |', '|')), ['a | b', 'c']);
});
test('table text (feature): tabs, CSV and semicolons; local decimal marks', () => {
  const tabbed = plain(tables.tableRunsOf(['Year\tUs\tThem', '2024\t1.234,5\t900', '2025\t2.000,25\t1.100,5']))[0];
  assert.equal(tabbed.comma, true);
  assert.equal(plain(tables.tableChartText(tables.tableRunsOf(['Year\tUs\tThem', '2024\t1.234,5\t900', '2025\t2.000,25\t1.100,5'])[0], [1, 2])), '| Us | Them\n2024 | 1234.5 | 900\n2025 | 2000.25 | 1100.5');
  const csv = plain(tables.tableRunsOf(['Region,Sales', 'North,12.5', 'South,9']))[0];
  assert.deepEqual([csv.mark, csv.rows, csv.comma], [',', [['North', '12.5'], ['South', '9']], false]);
  const semi = tables.tableRunsOf(['Region;Sales', 'North;12,5', 'South;9,25'])[0];
  assert.equal(tables.tableChartText(semi, [1]), 'North: 12.5\nSouth: 9.25');
  assert.deepEqual(plain(tables.tableRunsOf(['"Smith, J.",4', '"Jones, K.",7']))[0].rows, [['Smith, J.', '4'], ['Jones, K.', '7']]);
});
test('table text (feature): words with commas, points and single lines are no table', () => {
  assert.deepEqual(plain(tables.tableRunsOf(['Apples, pears and plums', 'Ours, theirs, and the rest'])), []);   // (CSV needs a column of numbers)
  assert.deepEqual(plain(tables.tableRunsOf(['- North | 12', '- South | 9'])), []);   // (points stay points)
  assert.deepEqual(plain(tables.tableRunsOf(['| only | one |'])), []);
  assert.deepEqual(plain(tables.tableRunsOf(['a | b', 'c | d | e'])), []);   // (not the same number of cells)
});
test('table text (feature): a chart for numbers (bars across for long labels), a table for words', () => {
  const show = lines => plain(tables.tableShowAs(tables.tableRunsOf(lines)[0]));
  assert.deepEqual(show(['| Region | Sales |', '|---|---|', '| North | 12 |', '| South | 9 |']), { kind: 'chart', chart: 'bar', series: [1] });
  assert.equal(show(['| Region | Sales |', '|---|---|', '| North-west and the islands | 12 |', '| South | 9 |']).chart, 'hbar');
  assert.equal(show(['| Name | Role | Team |', '|---|---|---|', '| Ann | Lead | Red |', '| Bo | Dev | Blue |']).kind, 'table');
  assert.equal(show(['| Name | Role | Team | Age |', '|---|---|---|---|', '| Ann | Lead | Red | 31 |', '| Bo | Dev | Blue | 29 |']).kind, 'table');   // (mostly words)
  assert.equal(tables.tableChartText(tables.tableRunsOf(['A\t1\t2', 'B\t3\t4'])[0], [1, 2]), '| Series 1 | Series 2\nA | 1 | 2\nB | 3 | 4');   // (no header: the series get names)
});

test('outline (E5): an indented point is a sub-point of the one before; the list keeps its levels', () => {
  const result = plain(outline.parse('## Plan\n- First\n  - detail a\n  - detail b\n- Second\n\t- detail c\n- Third'));
  const slide = result.slides[0];
  assert.deepEqual([slide.kind, slide.title, slide.points, slide.levels], ['points', 'Plan', ['First', 'detail a', 'detail b', 'Second', 'detail c', 'Third'], [0, 1, 1, 0, 1, 0]]);
  assert.deepEqual(plain(outline.parse('## Plan\n- a\n- b\n- c')).slides[0].kind, 'cards');   // (no sub-points: as before)
  const asked = plain(outline.parse('## Steps\nlayout: steps\n- one\n  - under one\n- two')).slides[0];
  assert.deepEqual([asked.kind, asked.points, asked.levels], ['steps', ['one', 'under one', 'two'], []]);   // (a layout asked for: the sub-point is a point of its own, never lost)
});
test('outline (E6 and the feature): a table under a title is a chart or a table slide', () => {
  const result = plain(outline.parse('# Results\n## Sales by region\n| Region | Sales |\n|---|---|\n| North | 12 |\n| South | 9 |\nnotes: say the total\n## Team\n| Name | Role |\n|---|---|\n| Ann | Lead |\n| Bo | Dev |\n- a point after it'));
  assert.deepEqual(result.slides.map(slide => slide.kind + ':' + slide.title), ['chapter:Results', 'chart:Sales by region', 'table:Team', 'points:Results']);
  assert.deepEqual([result.slides[1].table.rows, result.slides[1].plan.series, result.slides[1].notes], [[['North', '12'], ['South', '9']], [1], ['say the total']]);
  outline.pastedTables.choose(outline.parse('## Sales by region\n| Region | Sales |\n|---|---|\n| North | 12 |\n| South | 9 |').slides[0], 'table');
  assert.equal(outline.parse('## Sales by region\n| Region | Sales |\n|---|---|\n| North | 12 |\n| South | 9 |').slides[0].kind, 'table');   // (the Table button: kept while the outline is typed)
});
test('notes in another language (final review 3): a translation is read and written by the same lines as the notes', () => {
  const box = html => parseDocument('<aside>' + (html || '') + '</aside>').children[0];
  const tr = load(['NOTE_LINE_TAGS', 'NOTE_BOX_TAGS', 'isNoteBlock', 'holdsNoteBlock', 'wrapLooseNoteWords', 'noteLineNodes', 'noteLinesOfNotes', ['noteLinesOf', CORE], ['noteLinesText', CORE], ['noteLinesMatch', CORE], ['mergeSpeakerNotes', CORE],
    'notesHtmlLines', 'notesHtmlMerged'], { notesBoxOf: box });
  const NL = '<h3>Kop</h3>Losse woorden<blockquote>Citaat</blockquote><ul><li><p>Ouder</p><ul><li>Kind</li></ul></li></ul><p data-note-step="2">Alinea</p>';
  assert.deepEqual(plain(tr.notesHtmlLines(NL)), ['Kop', 'Losse woorden', 'Citaat', 'Ouder', 'Kind', '2: Alinea']);   // (every word shown, the <li><p> once)
  const kept = tr.notesHtmlMerged(NL, 'Kop\nLosse woorden\nCitaat\nOuder\n2: Alinea\nNieuw');   // ("Kind" emptied, a new line typed)
  assert.deepEqual(plain(tr.notesHtmlLines(kept)), ['Kop', 'Losse woorden', 'Citaat', 'Ouder', '2: Alinea', 'Nieuw']);
  assert.match(kept, /^<h3>Kop<\/h3><p>Losse woorden<\/p><blockquote>Citaat<\/blockquote><ul><li><p>Ouder<\/p><\/li><\/ul><p data-note-step="2">Alinea<\/p><p>Nieuw<\/p>$/);
  assert.equal(tr.notesHtmlMerged(NL, ''), '');
  assert.equal(tr.notesHtmlMerged(null, 'Eerste\n3: Later'), '<p>Eerste</p><p data-note-step="3">Later</p>');
});
