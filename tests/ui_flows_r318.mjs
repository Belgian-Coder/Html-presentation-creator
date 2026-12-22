// ui_flows part r318 (round 318): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r318 node tests/ui_flows.mjs).
//   L1 A language in the address behind the slide (#numbers?lang=nl): Settings goes back to the original language, and it stays.
//   N1 A tall window, its slide list folded: New slide stands in the top bar (and only then).
//   N2 New presentation on a phone: a tap on a starter brings the button that makes the talk into view.
//   E1 Share and export: the line under "Slides to output" shows only when the backup slides make a difference to the chosen pill.
//   E2 A click on the handle of an element (no move) keeps Redo.
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { quiet } from './quiet.mjs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r318({ call, evaluate, waitFor, press, check, freshPage, startEditor, page }) {
  const url = pathToFileURL(page).href;
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });

  // ---- L1 ----
  await freshPage(url + '#numbers?lang=nl');
  check(await waitFor(`document.documentElement.lang === 'nl'`, 8000), 'r318 L1: the address does not open Dutch');
  await press('s');
  check(await waitFor(`!!document.querySelector('#slideLanguage')`, 5000), 'r318 L1: Settings has no language choice');
  await evaluate(`(s => { s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('#slideLanguage')); 1`);
  check(await waitFor(`document.documentElement.lang === 'en' && !/lang=/.test(location.href)`, 10000), 'r318 L1: back to the original language does not hold: ' + await evaluate(`document.documentElement.lang + ' ' + location.search + location.hash`));
  await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);

  // ---- N1 and N2: adding a slide in a tall window, starting a talk on a phone ----
  const inView = selector => `(e => { if (!e || !e.getClientRects().length) return false; const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight + 1 && r.left >= 0 && r.right <= innerWidth; })(document.querySelector(${JSON.stringify(selector)}))`;
  if (!await startEditor(1080, 1920, false, page, 'numbers')) { check(false, 'r318 N1: the editor did not open'); return; }
  check(await waitFor(inView('.editor-bar-slide'), 3000), 'r318 N1: a tall window (slide list folded) shows no New slide button');
  const rows = await evaluate(`new Set([...document.querySelectorAll('.editor-bar button')].filter(b => b.getClientRects().length).map(b => Math.round((r => r.top + r.height / 2)(b.getBoundingClientRect()) / 20))).size`);
  check(rows === 1, 'r318 N1: the top bar of a tall window takes ' + rows + ' rows');
  await evaluate(`document.querySelector('.editor-bar-slide').click(); 1`);
  check(await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .editor-template-grid button')`, 5000), 'r318 N1: New slide in the bar opens no layouts');
  if (!await startEditor(1366, 768, false, page, 'numbers')) { check(false, 'r318 N1: the editor did not open'); return; }
  check(await evaluate(`!document.querySelector('.editor-bar-slide').getClientRects().length`), 'r318 N1: New slide shows twice (the bar and the slide list)');
  if (!await startEditor(440, 956, true, page, 'numbers')) { check(false, 'r318 N2: the editor did not open'); return; }
  await evaluate(`document.querySelector('[data-action="touch-more"]').click(); 1`);
  await waitFor(`!!document.querySelector('.editor-more-menu [data-more="menu:file"]')`, 3000);
  await evaluate(`document.querySelector('.editor-more-menu [data-more="menu:file"]')?.click(); 1`);
  await waitFor(`!!document.querySelector('.editor-menubar-menu [data-command="new"]')`, 3000);
  await evaluate(`document.querySelector('.editor-menubar-menu [data-command="new"]')?.click(); 1`);
  if (!await waitFor(`!!document.querySelector('.starter-tile[data-starter]') && !!document.querySelector('.new-how-card.is-main')`, 8000)) { check(false, 'r318 N2: New presentation does not open on a phone'); return; }
  await quiet(evaluate, 1500);
  check(!await evaluate(inView('.new-how-card.is-main')), 'r318 N2: the window opens at its end');
  await evaluate(`document.querySelector('.starter-tile[data-starter]').click(); 1`);
  check(await waitFor(inView('.new-how-card.is-main'), 3000), 'r318 N2: after a tap on a starter the button that makes the talk is out of sight');

  // ---- E2 ----
  const file = join(tmpdir(), 'r318-backup.html');   // (the shipped file with its last slide as a backup slide)
  const text = readFileSync(page, 'utf8'), last = text.lastIndexOf('<section class="scene', text.lastIndexOf('END OF THE SLIDES'));
  writeFileSync(file, text.slice(0, last) + '<section data-backup class="scene' + text.slice(last + '<section class="scene'.length));
  try {
    if (!await startEditor(1366, 768, false, file, 'numbers')) { check(false, 'r318: the editor did not open'); return; }
    const middle = selector => evaluate(`(e => { if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })(document.querySelector(${JSON.stringify(selector)}))`);
    const mouse = (type, at) => call('Input.dispatchMouseEvent', { type, x: at.x, y: at.y, button: 'left', buttons: type === 'mouseReleased' ? 0 : 1, clickCount: 1 });
    const click = async at => { await mouse('mouseMoved', at); await mouse('mousePressed', at); await mouse('mouseReleased', at); };
    const redoButton = `document.querySelector('.editor-bar [data-action="redo"]')`;
    await click(await middle('.editor-canvas h2'));
    check(await waitFor(`!!document.querySelector('.editor-canvas .editor-move')`, 4000), 'r318 E2: a click on the title selects nothing with a handle');
    await evaluate(`document.querySelector('[data-command="duplicate"], [data-action="duplicate"]')?.click(); 1`);
    check(await waitFor(`document.querySelectorAll('.editor-canvas h2').length === 2`, 4000), 'r318 E2: Duplicate made no second title');
    await evaluate(`document.querySelector('[data-command="undo"], [data-action="undo"]').click(); 1`);
    check(await waitFor(`document.querySelectorAll('.editor-canvas h2').length === 1 && !!${redoButton} && !${redoButton}.disabled`, 4000), 'r318 E2: nothing to redo after Undo');
    await click(await middle('.editor-canvas h2'));
    await waitFor(`!!document.querySelector('.editor-canvas .editor-move')`, 4000);
    await click(await middle('.editor-canvas .editor-move'));
    await quiet(evaluate, 1000);
    check(await evaluate(`!${redoButton}.disabled`), 'r318 E2: a click on the move handle, without a move, took Redo away');

    // ---- E1 ----
    await evaluate(`document.getElementById('editorMenu-file').click(); 1`);
    await waitFor(`!!document.querySelector('.editor-menubar-menu [data-command="share-export"]')`, 3000);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="share-export"]').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.share-scope-count')`, 8000)) { check(false, 'r318 E1: Share and export has no "Slides to output"'); return; }
    const line = `(c => ({ words: c.textContent, seen: !c.classList.contains('sr-only') && c.getClientRects().length > 0 }))(document.querySelector('.share-scope-count'))`;
    await evaluate(`document.querySelector('.share-scope-radio[value=""]').click(); 1`);
    const more = await evaluate(line);
    await evaluate(`document.querySelector('.share-scope-backups-box').click(); 1`);
    const same = await evaluate(line);
    check(more.seen && more.words, 'r318 E1: with a backup slide the line does not say what each file holds ' + JSON.stringify(more));
    check(!same.seen && same.words, 'r318 E1: the line says again what the chosen pill says ' + JSON.stringify(same));
  } finally { unlinkSync(file); }
}
