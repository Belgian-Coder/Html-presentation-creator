// Unit tests of round 340 (export and import): the slide language in picture exports, skipped slides, Word pictures that could not be taken, the run report.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { load, plain } from './helpers.mjs';

test('a slide drawn as a picture breaks words as the live slide does: its box has the slide language before it is measured', () => {
  const made = [], node = () => ({ style: {}, dataset: {}, setAttribute() {}, getAttribute: () => '', appendChild() {}, classList: { add() {} } });
  const scene = { getAttribute: () => 'one', hasAttribute: () => false }, box = node();
  const { pictureBox } = load([['pictureBox', '17-editor-outline-pictures-2.js']], {
    editor: { modelAssets: () => ({}), model: { getElementById: () => node() }, modelScenes: () => [scene], modelStage: () => ({ querySelector: () => null }) },
    stillDeckBox: () => box, document: { createElement: node }, markHideLogo() {}, resolveAssets() {}, stepsOf: () => 0, editorCanvas: { stillCopyOf: node }, slideFooter: { apply() {} }, ui: key => key,
    editorLanguages: { originalCode: () => 'nl' }, fitHeroTitles: () => made.push(box.lang)
  });
  pictureBox.call({}, scene, {}, node());
  assert.deepEqual(made, ['nl']);
});

test('a translated slide copy marks the translated parts with their language', () => {
  const calls = [];
  const { showInCopy } = load([['showInCopy', '17-editor-languages-canvas.js']], { deckLanguages: { showIn: (...args) => calls.push(args) } });
  showInCopy.call({ code: () => 'fr' }, 'copy');
  assert.deepEqual(calls, [['copy', 'fr', true]]);
});

test('a skipped slide stays out of an exported talk, but the one chosen slide is saved also when skipped', () => {
  const slide = skip => ({ hasAttribute: name => skip && name === 'data-skip' });
  const shown = slide(false), skipped = slide(true);
  let choice = '';
  const part = { textContent: '', hidden: false, classList: { toggle() {} }, set innerHTML(value) {} };
  const box = { querySelector: selector => selector.startsWith('input') ? { value: choice } : selector === '.scope-backups' ? null : part, querySelectorAll: () => [] };
  const { bind } = load([['bind', '17-editor-export.js']], { ui: key => key, editorCopyReceipt: { refresh() {} }, editorRoutes: { routes: () => [] }, slideWordsHtml: () => '', slideHeadingOf: () => '', editorLanguages: { code: () => '', originalCode: () => 'en' } });
  const handle = bind.call({ scenesFor: chosen => (chosen === 'current' ? [skipped] : [shown, skipped]) }, box, { left: true });
  assert.equal(handle.picked().scenes.length, 1);
  assert.equal(handle.picked().skipped, 1);
  choice = 'current';
  assert.equal(handle.picked().scenes.length, 1);
  assert.equal(handle.picked().skipped, 0);
});

test('the run report for Excel never turns a slide title into a formula', () => {
  const { runReportToSpreadsheet } = load([['runReportToSpreadsheet', '13-files-import.js']], { formatForSpreadsheet: seconds => String(seconds) });
  const report = { slides: [{ number: 1, title: '=HYPERLINK("x")', plannedSeconds: 30, actualSeconds: 0, status: '' }, { number: 2, title: '-12 %', plannedSeconds: 30, actualSeconds: 0, status: '' }], totals: { actualSeconds: 0, plannedSecondsOfTimedSlides: 0, timedSlides: 0 } };
  const text = String.fromCharCode(...runReportToSpreadsheet(report).slice(1));
  assert.ok(text.includes('1\t\'=HYPERLINK("x")\t'), text);
  assert.ok(text.includes('2\t-12 %\t'), 'a signed number stays a number');
});

test('no command has its everyday words written twice (the later line silently wins)', () => {
  const text = readFileSync(new URL('../src/js/20c-commands-menu-table.js', import.meta.url), 'utf8');
  const body = text.slice(text.indexOf('const COMMAND_WORDS = {'), text.indexOf('\n  };', text.indexOf('const COMMAND_WORDS = {')));
  const keys = [...body.matchAll(/(?:^|[,{]\s*|\n\s*)'?([a-z][a-z0-9-]*)'?: '/g)].map(match => match[1]);
  assert.ok(keys.length > 40, String(keys.length));
  assert.deepEqual(keys.filter((key, at) => keys.indexOf(key) !== at), []);
});

test('a data table saved as CSV never holds a formula, and reads back as it was', () => {
  const { dataCsv, dataParse } = load(['dataFormula', 'dataCsv', 'dataParse']);
  const rows = [['Name', 'Change'], ['- Costs', '-5'], ['=A1', '+ 12 %'], ['"=x', '-€5']];
  const text = dataCsv(rows, ';');
  assert.ok(text.includes("'- Costs;-5"), text);
  assert.ok(text.includes("'=A1;+ 12 %"), text);
  assert.ok(text.includes('-€5'), text);
  assert.ok(!text.includes("'-€5"), 'a signed amount stays a number');
  assert.deepEqual(plain(dataParse(text).rows), rows);
});

test('the run report guards a title that starts with a quote before the formula sign', () => {
  const { runReportToSpreadsheet } = load([['runReportToSpreadsheet', '13-files-import.js']], { formatForSpreadsheet: seconds => String(seconds) });
  const report = { slides: [{ number: 1, title: '"=HYPERLINK(1)', plannedSeconds: 30, actualSeconds: 0, status: '' }], totals: { actualSeconds: 0, plannedSecondsOfTimedSlides: 0, timedSlides: 0 } };
  assert.ok(String.fromCharCode(...runReportToSpreadsheet(report).slice(1)).includes('1\t\'"=HYPERLINK(1)\t'));
});
