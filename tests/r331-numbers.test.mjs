// Round 15 of the loop, second look: numbers with words beside them, cues, keyed gaps, an empty point that was not removed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, sourceOf } from './helpers.mjs';

test('a number with words or a sign beside it: only the number changes', () => {
  const { writeNumberText } = load(['writeNumberText'], {});
  const word = nodeValue => ({ nodeType: 3, nodeValue }), node = (...childNodes) => ({ nodeType: 1, childNodes, firstChild: childNodes[0], lastChild: childNodes[childNodes.length - 1] });
  const shown = item => (item.nodeType === 3 ? item.nodeValue : item.textContent !== undefined ? '=' + item.textContent : '<' + item.childNodes.map(shown).join('') + '>');
  const written = (...parts) => { const top = node(...parts); writeNumberText(top, '4'); return shown(top); };
  assert.equal(written(node(word('3')), word(' votes')), '<<4> votes>');
  assert.equal(written(word('Votes: '), node(word('3'))), '<Votes: <4>>');
  assert.equal(written(word('3')), '<4>');
  assert.equal(written(node()), '<=4>');
});

test('a production cue: "Light 1:50% red" has a kind, "Break at 14:30" is a time', () => {
  const { kindAndText } = load([['kindAndText', '10-speakers-cues.js']], {});
  assert.deepEqual(plain(kindAndText('Light 1:50% red').slice(1)), ['Light 1', '50% red']);
  assert.equal(kindAndText('Break at 14:30'), null);
});

test('small multiples: a gap with a name that starts with a digit keeps its place', () => {
  const { multiplesCells } = load(['commaPieces', 'multiplesCells'], { parseWrittenNumber: text => ({ value: parseFloat(text) }) });
  assert.deepEqual(plain(multiplesCells('2026 Q1: 12, 2026 Q2: -, 2026 Q3: 18', ['2026 Q1', '2026 Q2', '2026 Q3']).values), [12, null, 18]);
});

test('an empty new point that could not be removed costs no undo step', () => {
  const label = 'editor.historyNewPoint', history = [];
  const run = removes => { const editor = { history: ['a', { label }], takeStepBack() { this.history.pop(); } }; load([['dropFreshPoint', '18-editor-canvas-4.js']], { editor, ui: key => key }).dropFreshPoint.call({ removePoint() { if (removes) editor.history.push('gone'); } }, {}); history.push(editor.history.length); };
  run(true); run(false);
  assert.deepEqual(history, [1, 2]);
});

test('Form view: a right-click never presses a button that was drawn anew', () => {
  assert.match(sourceOf('setUp', '20g-editor-form.js'), /this\.pressed = event\.button === 0 \?/);
});
