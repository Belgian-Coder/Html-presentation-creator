// Round 13 of the loop: the same mistakes in other places (the data grid, the reading version, several dropped photos, the teleprompter).
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('edit data: values with a space in them stay whole between commas or semicolons', () => {
  const { split } = load([['split', '19c-grid.js']], { chartRowParse: text => ({ label: 'Sales', values: text }), commaPieces: load([['commaPieces', '07-fx-analysis.js']], {}).commaPieces });
  const cells = text => plain(split(text, { mode: 'values' }).cells).slice(1);
  assert.deepEqual(cells('1 200, 1 500'), ['1 200', '1 500']);
  assert.deepEqual(cells('42 %, 55 %'), ['42 %', '55 %']);
  assert.deepEqual(cells('1 200; 1 500'), ['1 200', '1 500']);
  assert.deepEqual(cells('12 15 18'), ['12', '15', '18']);
  assert.deepEqual(cells('12, 15, 18'), ['12', '15', '18']);
  assert.deepEqual(cells('1,5 2,5'), ['1,5', '2,5']);
});

test('reading version: the change keeps its unit when only the second number has one', () => {
  const { chartChange } = load(['chartChange', 'chartUnits', 'chartSampleText'], { chartPointsText: diff => diff + ' pts', chartAmount: (value, sample) => sample.replace(/\d+/, value) });
  assert.equal(chartChange({ values: [0, 12], tokens: ['0', '€12'] }), '+€12');
});

test('several photos dropped, then another slide opened: they go on the slide they were dropped on; with that slide gone they are named', async () => {
  const run = async there => {
    const said = [], started = [];
    const { pasteGallery } = load([['pasteGallery', '19-tools-clipboard.js']], { editorLayers: { refusesInto: () => false }, editor: { selected: { getAttribute: () => 'first' } },
      editorCanvas: { scene: {}, readFile: (file, done) => done('data'), importLost: names => said.push(names) }, galleryChoice: { start: (pictures, slide) => started.push(slide) } });
    pasteGallery.call({ backToSlide: () => there, galleryHere: () => null }, [{ name: 'a.jpg' }, { name: 'b.jpg' }]);
    await new Promise(done => setTimeout(done, 0));
    return { said, started };
  };
  assert.deepEqual(await run(true), { said: [], started: ['first'] });
  assert.deepEqual(await run(false), { said: ['a.jpg, b.jpg'], started: [] });
});

test('teleprompter: words outside a paragraph are read out in their place, a starter tip is not', () => {
  const passage = html => {
    const document = parseDocument('<html><body><section><aside class="speaker-notes">' + html + '</aside></section></body></html>');
    const { passageOf } = load([['passageOf', '12c-confidence-prompter.js']], { document });
    return plain(passageOf(document.querySelector('section'), 0).parts.map(part => part.textContent.trim()));
  };
  assert.deepEqual(passage('Start <b>here</b><p>Then this.</p>and end'), ['Start here', 'Then this.', 'and end']);
  assert.deepEqual(passage('<p>One</p>\n<ul><li>Two</li></ul>'), ['One', 'Two']);
  assert.deepEqual(passage('<p data-sample="x">Tip</p>'), []);
});

test('presenter view: Rehearsal started is said by its chip, also when the panel drew just before (the chip was not there yet)', () => {
  const word = { textContent: 'Rehearsing', dataset: { ui: 'states.rehearse' } }, chip = { hidden: true, querySelector: () => word, getClientRects: () => (chip.hidden ? [] : [{}]) };
  const { noteOnChip } = load([['noteOnChip', '10b-presenter-states.js']], { announce() {}, ui: key => key, CONFIG: { presenterNoteMs: 1 }, setTimeout: () => 1, clearTimeout() {} });
  const states = { render: () => { chip.hidden = false; }, fold() {}, saidNow: () => false };
  assert.equal(noteOnChip.call(states, { querySelector: () => chip }, 'rehearse', 'Rehearsal started'), true);
  assert.equal(word.textContent, 'Rehearsal started');
});
