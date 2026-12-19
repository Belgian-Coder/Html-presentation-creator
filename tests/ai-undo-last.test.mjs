// Unit tests of the AI plain command "undo" (src/js/17-editor-ai-commands-run.js, aiCommands.undoLast): it never takes back an older change silently, and says success only when the step went.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, englishUi } from './helpers.mjs';

/** An undoLast with a fake editor: `history` (steps), and `undo` that pops the top unless `stuck`. */
function setup({ history, last, stuck = false, buttons = [] }) {
  const editor = { history, undo() { if (!stuck) this.history.pop(); } };
  const said = [];
  const ctx = load([['undoLast', '17-editor-ai-commands-run.js']], { editor, ui: englishUi });
  const self = { last, panelUndoButtons: () => buttons };
  return { run: () => ctx.undoLast.call(self, { say: text => said.push(text) }), said, self, editor };
}

test('undo says Another change came after when the command step is not on top, and undoes nothing', () => {
  const step = {}, later = {};
  const t = setup({ history: [step, later], last: { step, text: 'Hid slide 3' } });
  t.run();
  assert.equal(t.editor.history.length, 2);
  assert.match(t.said[0], /Another change came after/);
});

test('undo takes back the command step on top and says so', () => {
  const step = {};
  const t = setup({ history: [{}, step], last: { step, text: 'Hid slide 3' } });
  t.run();
  assert.equal(t.editor.history.length, 1);
  assert.equal(t.said[0], 'Undone: Hid slide 3');
});

test('undo does not report success when the step is still there', () => {
  const step = {};
  const t = setup({ history: [step], last: { step, text: 'Hid slide 3' }, stuck: true });
  t.run();
  assert.match(t.said[0], /Another change came after/);
});

test('undo through a panel button says success only when the button went', () => {
  const gone = { isConnected: false, click() {} }, stays = { isConnected: true, click() {} };
  const a = setup({ history: [], last: null, buttons: [gone] }); a.run();
  assert.match(a.said[0], /^Undone/);
  const b = setup({ history: [], last: null, buttons: [stays] }); b.run();
  assert.match(b.said[0], /Another change came after/);
  const c = setup({ history: [], last: null }); c.run();
  assert.match(c.said[0], /nothing to undo/i);
});
