// ui_flows part r259b (round 259, fixer B, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r259b node tests/ui_flows.mjs).
//   Present ▾ lists Ready to present… and Rehearse; Ctrl+K "fit my talk" finds Talk length first; Alt+↓ right after a click on a thumbnail moves the slide;
//   Ready to present opens one window with a summary line and a preview button, its safe fixes are at most one undo step, a letter on a selected table cell replaces its words, Tab in a list passes an example line, Tab off the last table cell and leaving it drops the empty row. (A picture described by its file name: tests/picture-view-box.test.mjs.)
import { quiet } from './quiet.mjs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r259b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
  const click = async selector => {
    const at = await evaluate(`(e => { if (!e || !e.getClientRects().length) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${selector})`);
    if (!at) return false;
    await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await sleep(600);
    return true;
  };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(800); };
  const undoSteps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const order = () => evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].map(li => li.querySelector('.editor-slide-title')?.textContent || '')`);

  if (!await startEditor(1366, 900, false)) { problems.push('r259b: the editor did not open'); return; }

  // ---- E7: Present ▾ lists Ready to present… and Rehearse ----
  await click(`document.querySelector('[data-action="present-menu"]')`);
  const rows = await evaluate(`[...document.querySelectorAll('.editor-present-menu [data-command], .editor-present-menu button')].map(e => e.textContent.trim())`);
  check(rows.some(text => /^Ready to present/.test(text)) && rows.some(text => /^Rehearse/.test(text)), 'r259b: E7 Present ▾ does not list Ready to present… and Rehearse: ' + JSON.stringify(rows));
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- E8: "fit my talk" finds the talk length window first ----
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: 'fit my talk' }); await sleep(700);
  const first = await evaluate(`(() => { const row = document.querySelector('.editor-palette .palette-row'); return row ? row.textContent.trim() : ''; })()`);
  check(/^Fit my talk…/.test(first), 'r259b: E8 Ctrl+K "fit my talk" does not rank Fit my talk (the talk length window) first: ' + first);
  await key('Escape', 'Escape', 27); await sleep(400);

  // ---- E5: Alt+↓ right after a click on a thumbnail moves that slide ----
  const before = await order();
  await click(`document.querySelectorAll('.editor-slide-list > li')[1]`);
  await key('ArrowDown', 'ArrowDown', 40, 1); await sleep(500);
  const after = await order();
  check(before.length > 3 && after[1] === before[2] && after[2] === before[1], 'r259b: E5 Alt+↓ after a click on a thumbnail did not move the slide: ' + JSON.stringify({ before: before.slice(0, 4), after: after.slice(0, 4) }));
  check(await evaluate(`!!document.querySelector('.editor-slide-number[title*="Alt+"]')`), 'r259b: E5 the slide number has no tooltip about Alt+↑ / Alt+↓');
  await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(500);

  // ---- feature: Ready to present ----
  const steps0 = await undoSteps();
  await command('Ready to present');
  await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .editor-ready')`, 8000);
  const window1 = await evaluate(`(w => w ? { title: document.querySelector('#editorDialogTitle').textContent, summary: w.querySelector('.editor-ready-summary').textContent, preview: !!w.querySelector('[data-ready="preview"]'), text: w.textContent } : null)(document.querySelector('.editor-dialog:not([hidden]) .editor-ready'))`);
  check(window1 && window1.title === 'Ready to present' && /ready|left for you/.test(window1.summary) && window1.preview, 'r259b: feature: the Ready to present window is not as expected: ' + JSON.stringify(window1));
  check(await undoSteps() <= steps0 + 1, 'r259b: feature: the safe fixes are more than one undo step: ' + steps0 + ' -> ' + await undoSteps());
  check(await evaluate(`document.activeElement && document.activeElement.classList.contains('editor-ready-summary')`), 'r259b: feature: the keyboard is not on the summary line');
  await key('Escape', 'Escape', 27); await sleep(400);

  // ---- E3, E9: a table (Insert table): a letter on a selected cell replaces its words; a row added by Tab and left empty goes again ----
  await command('Insert table'); if (!(await waitFor(`!!document.querySelector('.editor-canvas table.data-table')`, Math.max(3 * 900, 2000)) && (await quiet(evaluate, 900), true))) { problems.push('r259b: Insert table made no table'); return; }
  const cells = () => evaluate(`[...document.querySelectorAll('.editor-canvas table.data-table tr')].map(r => r.cells.length ? r.cells[0].textContent.trim() : '')`);
  const rowsBefore = (await cells()).length;
  check(rowsBefore >= 3, 'r259b: the race slide has no table: ' + rowsBefore);
  await click(`document.querySelectorAll('.editor-canvas table.data-table tbody tr')[0].cells[0]`);
  await key('Escape', 'Escape', 27); await sleep(300);
  await call('Input.insertText', { text: 'Zed' }); await sleep(100);
  await press('Z'); await sleep(500);
  const typed = await evaluate(`document.querySelector('.editor-canvas table.data-table tbody tr').cells[0].textContent.trim()`);
  check(/^Z/.test(typed) && typed.length < 5, 'r259b: E3 a letter on a selected table cell did not replace its words: ' + typed);
  await key('Escape', 'Escape', 27); await sleep(300);
  const stepsRow = await undoSteps();
  await click(`(() => { const rows = document.querySelectorAll('.editor-canvas table.data-table tr'); return rows[rows.length - 1].cells[rows[rows.length - 1].cells.length - 1]; })()`);
  await press('Tab'); await sleep(700);
  check((await cells()).length === rowsBefore + 1, 'r259b: E9 Tab off the last cell did not add a row: ' + (await cells()).length);
  check(await evaluate(`!!document.activeElement.closest && !!document.activeElement.closest('table.data-table')`), 'r259b: E9 the keyboard is not in the new row after Tab');
  await click(`document.querySelector('.editor-canvas h1, .editor-canvas h2')`); await sleep(900);
  check((await cells()).length === rowsBefore && await undoSteps() === stepsRow, 'r259b: E9 an untouched new row stayed or left an undo step: ' + JSON.stringify({ rows: (await cells()).length, was: rowsBefore, steps: await undoSteps(), stepsRow }));

  // ---- feature + E1: an inserted list holds example points; Tab passes an example line; Ready to present removes the examples in one undo step ----
  await command('Insert list'); await sleep(900);
  const list = await evaluate(`(l => l ? JSON.stringify([...l.children].map(li => [li.textContent.trim(), li.matches('[data-sample], .is-sample-text') || !!li.querySelector('[data-sample], .is-sample-text')])) : null)(document.querySelector('.editor-canvas ul:not([class]):last-of-type, .editor-canvas .content ul'))`);
  const points = `[...[...document.querySelectorAll('.editor-canvas ul')].pop().children]`;
  await click(`${points}[1]`);
  await press('Tab'); await sleep(500);
  check(await evaluate(`!${points}[1].hasAttribute('data-level')`), 'r259b: E1 Tab on an example line indented it (it should pass on to the next text)');
  await click(`${points}[1]`);
  await call('Input.insertText', { text: 'Second' }); await sleep(300);
  await press('Tab'); check(await waitFor(`${points}[1].getAttribute('data-level') === '2'`, Math.max(3 * 600, 2000)),  'r259b: E1 Tab on a point you wrote did not indent it'); await quiet(evaluate, 600);
  await press('Escape'); await sleep(300);
  const stepsList = await undoSteps();
  await command('Ready to present');
  await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .editor-ready')`, 8000);
  const ready = await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .editor-ready').textContent`);
  check(/Removed \d+ example text/.test(ready), 'r259b: feature: the example points were not removed: ' + ready.slice(0, 300));
  check(await undoSteps() === stepsList + 1, 'r259b: feature: the safe fixes are not exactly one undo step: ' + stepsList + ' -> ' + await undoSteps());
  check(await evaluate(`${points}.some(li => /Second/.test(li.textContent))`), 'r259b: feature: the point you wrote is gone');
  await evaluate(`document.querySelector('[data-ready="preview"]').click(); 1`); await sleep(1200);
  check(await evaluate(`!document.querySelector('.editor-dialog:not([hidden]) .editor-ready')`), 'r259b: feature: the preview button did not close the window');
  await key('Escape', 'Escape', 27); await sleep(500);
}
