// Unit tests of round 339 (presenting with several windows): the broadcast overlay says what it shows when it is greeted.
import test from 'node:test';
import assert from 'node:assert/strict';
import { load, plain, until } from './helpers.mjs';

test('a greeted broadcast overlay answers whether a lower third is up, so the button does not turn to Show while it still shows', async () => {
  const sent = [];
  const { receive } = load([['receive', '12c-broadcast-overlay.js']], { sendToPeer: (type, payload) => sent.push([type, payload]), setTimeout });
  const overlay = { box: {}, visible: true, applyLook() {}, caption() {} };
  receive.call(overlay, { cmd: 'config', captions: false });
  await until(() => sent.length === 1);
  overlay.visible = undefined;   // (a window that has just been reloaded)
  receive.call(overlay, { cmd: 'config', captions: true });
  await until(() => sent.length === 2);
  assert.deepEqual(plain(sent), [['overlay-ack', { shown: true }], ['overlay-ack', { shown: false }]]);
});

test('an overlay window that waits for its first snapshot, as during a hold, still takes its settings and lower thirds', () => {
  const { ignoresPeerMessage } = load([['ignoresPeerMessage', '05-sync-messages.js']], { sync: { isAudience: true, waitingForSnapshot: true }, audienceIsHeld: () => false });
  assert.equal(ignoresPeerMessage('overlay'), false);
  assert.equal(ignoresPeerMessage('step'), true);
});

test('the open list of extra windows is drawn again when a window stops responding', () => {
  const panel = { querySelector: () => ({}) };
  const { renderRow } = load([['renderRow', '12c-extra-windows.js']], { presenter: { panel }, connectHub: { render() {} }, broadcastOverlay: { renderRow() {} } });
  let status = 'ok', drawn = 0;
  const windows = { rowKey: '', dialog: { hidden: false }, renderPrompterRow() {}, of: () => [], alive: () => [{}], isAudienceOutput: () => true, status: () => status, renderDialog: () => drawn++ };
  renderRow.call(windows);
  renderRow.call(windows);
  status = 'lost';
  renderRow.call(windows);
  assert.equal(drawn, 2);
});

test('the keyboard stays on its own window when the open list is drawn again, and never moves to another window', () => {
  const run = (held, open) => {
    const focused = [];
    const make = () => ({ children: [], append(...parts) { this.children.push(...parts); }, appendChild(part) { this.children.push(part); }, addEventListener() {}, focus() { focused.push(this); } });
    const listing = { rows: [], querySelectorAll: () => listing.rows.flatMap(row => row.children.slice(-1)), replaceChildren(...rows) { listing.rows = rows; } };
    const card = make(), before = ['a', 'b'].map(name => { const row = make(), button = make(); button.extraWindow = name; row.append(button); listing.rows.push(row); return button; });
    const parts = { '.second-open-list': listing, '.second-card': card };
    const element = { querySelector: selector => parts[selector] || (parts[selector] = { replaceChildren() {} }), querySelectorAll: () => [] };
    const { renderDialog } = load([['renderDialog', '12c-extra-windows.js']], { document: { createElement: make, activeElement: before[held] }, ui: key => key, Option: class {},
      deckLanguages: { code: '', originalCode: 'en', originalName: () => 'English', list: () => [] } });
    renderDialog.call({ dialog: element, chosenLayout: 'full', languageName: () => '', alive: () => open, isAudienceOutput: () => true, describe: () => 'window', status: () => 'lost', closeWindow() {} });
    assert.equal(focused.length, 1);
    return focused[0] === card ? 'card' : focused[0].extraWindow;
  };
  assert.equal(run(1, ['a', 'b']), 'b');
  assert.equal(run(1, ['b']), 'b', 'the window before it went: the same window keeps the keyboard');
  assert.equal(run(0, ['b']), 'card', 'its own window went: not the next one, a second Enter would close it');
});
