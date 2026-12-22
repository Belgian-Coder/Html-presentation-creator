// Round 14 of the loop: what the reviews of round 13 found.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';
import { parseDocument } from './minidom.mjs';

test('a black screen: Next and Back only bring the slide back, on every way that moves the talk by hand', () => {
  const log = []; let blank = true;
  const { moveUnlessBlank } = load([['moveUnlessBlank', '09-controls-bar.js']], { isBlank: () => blank, setBlank: on => { blank = on; log.push('show'); }, updatePresenterView() {} });
  moveUnlessBlank(() => log.push('move')); moveUnlessBlank(() => log.push('move'));
  assert.deepEqual(log, ['show', 'move']);
  const moves = /(?<!moveUnlessBlank\(|function )\bgo(Next|Back)\(\)/;
  [['end', '09-controls-touch.js'], ['tappedOwn', '09-controls-touch.js'], ['spokenNext', '16-voice-follow.js']].forEach(([name, file]) => {
    const source = sourceOf(name, file);
    assert.match(source, /moveUnlessBlank\(/, name);
    assert.doesNotMatch(source, moves, name);
  });
});

test('charts: a word before one number is no unit; a sign further on is', () => {
  const { chartSampleText } = load(['chartSampleText', 'chartUnits'], {});
  assert.equal(chartSampleText(['40', '55', 'approx 60'], ''), '40');
  assert.equal(chartSampleText(['', '0', '€120'], ''), '€120');
  assert.equal(chartSampleText(['0', '12 kg', '14 kg'], ''), '12 kg');
});

test('a list written with ", ": the grid and the chart read the same values', () => {
  const { commaPieces } = load([['commaPieces', '07-fx-analysis.js']], {});
  const { split } = load([['split', '19c-grid.js']], { chartRowParse: text => ({ label: 'A', values: text }), commaPieces });
  const { multiplesCells } = load([['multiplesCells', '07-fx-analysis.js']], { commaPieces, parseWrittenNumber: text => ({ value: parseFloat(text) }) });
  ['12, 15 18', '12 15, 18', '1 200, 1 500', '120 135 150', '12 15 18', '42 %, 55 %'].forEach(text =>
    assert.deepEqual(plain(split(text, { mode: 'values' }).cells).slice(1), plain(multiplesCells(text, []).tokens), text));
  assert.deepEqual(plain(commaPieces('120 135 150')), ['120', '135', '150']);
});

test('two pictures chosen one after the other: each lands in its own place', () => {
  const at = html => {
    const scene = parseDocument('<html><body><section>' + html + '</section></body></html>').querySelector('section');
    const { placeOf } = load([['placeOf', '18-canvas-files.js']], {});
    return replay => placeOf.call({ scene, elementAtPath: path => scene.children[path[0]] || null }, Object.assign({ tag: '.image-placeholder' }, replay));
  };
  const hole = id => '<div class="image-placeholder" id="' + id + '"></div>', second = { index: 1, of: 3, path: [1] };
  assert.equal(at(hole('a') + hole('b') + hole('c'))(second).id, 'b');
  assert.equal(at('<div class="image-frame"></div>' + hole('b') + hole('c'))(second).id, 'b');
  assert.equal(at(hole('a') + '<div class="image-frame"></div>' + hole('c'))(second), null);
  assert.equal(at('<p>new</p>' + hole('a') + hole('b') + hole('c'))(second).id, 'b');
});

test('a background still loading: it goes on the slide as Undo made it anew; a deleted slide is said', () => {
  const said = [], scene = name => ({ getAttribute: () => name }), old = scene('intro'), now = scene('intro');
  const run = scenes => load([['slideNow', '19-tools-panel-2.js']], { editor: { modelScenes: () => scenes }, editorCanvas: { importLost: name => said.push(name) }, ui: key => key }).slideNow(old, 'sea.jpg');
  assert.equal(run([scene('x'), now]), now);
  assert.equal(run([scene('x')]), null);
  assert.deepEqual(said, ['sea.jpg']);
  ['setBackgroundPicture', 'setBackgroundVideo'].forEach(name => assert.match(sourceOf(name, '19-tools-panel-2.js'), /const scene = this\.slideNow\(slide, fileName\)/));
});
