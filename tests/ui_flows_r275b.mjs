// ui_flows part r275b (round 275, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r275b node tests/ui_flows.mjs).
//   A1 Ready to present keeps a real table's "Row 0".."Row N" names.   A2 two slides with one name: a finding with Rename, one undo step.
//   A3 a picture whose file is missing: a finding with Delete / Choose a picture.   A5 "Saved to your Downloads folder" is said once; the Esc note goes when the editor closes.
import { readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

/** The part, with the helpers of ui_flows.mjs. */
export async function r275b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps)`);
  const palette = async text => {
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
    await key('k', 'KeyK', 75, 2); await sleep(300);
    await call('Input.insertText', { text }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900);
  };

  // a copy of the page with three more slides: a table named Row 0..39, a slide that repeats a name, a picture whose file is not there
  const copy = join(tmpdir(), 'deck-r275b.html');
  let html = readFileSync(resolve('Presentation.html'), 'utf8');
  const end = html.lastIndexOf('<!--', html.indexOf('END OF THE SLIDES: paste'));
  const rows = Array.from({ length: 40 }, (unused, n) => `<tr><td>Row ${n}</td><td>${n * 3}</td><td>${n % 7}</td></tr>`).join('');
  const extra = `<section class="scene" data-name="r275-table" data-title="Table"><h1>Table of rows</h1><table><thead><tr><th>A</th><th>B</th><th>C</th></tr></thead><tbody>${rows}</tbody></table></section>
<section class="scene" data-name="r275-table" data-title="Again"><h1>Same name again</h1></section>
<section class="scene" data-name="r275-broken" data-title="Broken"><h1>Missing picture</h1><img data-asset="img/not-there.png" alt="A missing picture"></section>
`;
  html = html.slice(0, end) + extra + html.slice(end);
  writeFileSync(copy, html);
  if (!await startEditor(1366, 900, false, copy, 'r275-table')) { problems.push('r275b: the editor did not open'); return; }

  // ---- A1: Ready to present keeps the table's names ----
  const cells = () => evaluate(`(t => t.length + ':' + (t[7] ? t[7].textContent : ''))(document.querySelectorAll('.editor-canvas section.scene td:first-child'))`);
  const before = await cells();
  await palette('Ready to present');
  if (!await waitFor(`!!document.querySelector('.editor-ready .editor-ready-summary')`, 15000)) { problems.push('r275b: Ready to present did not open'); return; }
  check(await cells() === before && /^40:Row 7$/.test(before), 'r275b A1: Ready to present changed the "Row N" names of a real table: ' + before + ' -> ' + await cells());
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-dialog [data-action="close-dialog"]')); 1`); await sleep(500);

  // ---- A2, A3: Check my slides lists both, each fix is one undo step ----
  await palette('Check my slides');
  await waitFor(`!!document.querySelector('.editor-check-item.is-dupname')`, 15000);
  const found = await evaluate(`({ dup: [...document.querySelectorAll('.editor-check-item.is-dupname')].map(e => e.textContent), missing: [...document.querySelectorAll('.editor-check-item.is-missing')].map(e => e.textContent) })`);
  check(found.dup.length === 1 && /r275-table/.test(found.dup[0]), 'r275b A2: no finding for the repeated slide name: ' + JSON.stringify(found));
  check(found.missing.length === 1 && /not-there/.test(found.missing[0]), 'r275b A3: no finding for the missing picture: ' + JSON.stringify(found));
  const s0 = await steps();
  await evaluate(`document.querySelector('.editor-check-item.is-dupname [data-fix="rename"]').click(); 1`); await sleep(700);
  check(await steps() === s0 + 1, 'r275b A2: Rename is not one undo step: ' + s0 + ' -> ' + await steps());
  check(await evaluate(`!document.querySelector('.editor-check-item.is-dupname')`), 'r275b A2: the slide did not get its own name');
  const s1 = await steps();
  await evaluate(`document.querySelector('.editor-check-item.is-missing [data-fix="delete"]').click(); 1`); await sleep(900);
  check(await steps() === s1 + 1 && await evaluate(`!document.querySelector('.editor-check-item.is-missing')`), 'r275b A3: Delete the picture is not one undo step, or the picture stays: ' + s1 + ' -> ' + await steps());

  // ---- A5: a refused save window says the Downloads folder once ----
  await evaluate(`window.__said = []; new MutationObserver(() => { const t = (document.getElementById('srAnnouncer') || {}).textContent; if (t) window.__said.push(t); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    window.showSaveFilePicker = async () => { throw new DOMException("Must be handling a user gesture", 'SecurityError'); }; 1`);
  await evaluate(`document.body.focus(); 1`);
  await key('s', 'KeyS', 83, 2); await sleep(2500);
  const said = await evaluate(`window.__said.filter(t => /Downloads/.test(t))`);
  check(said.length <= 1, 'r275b A5: the Downloads message is said ' + said.length + ' times: ' + JSON.stringify(said));
  // the first Esc says "Press Esc again"; the second one takes that note away before the question
  await sleep(4500);
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('Escape', 'Escape', 27); await sleep(500);
  const hint = await evaluate(`(document.querySelector('.toast') || {}).textContent || ''`);
  await key('Escape', 'Escape', 27); await sleep(500);
  check(/Press Esc again/.test(hint) && await evaluate(`!document.querySelector('.toast')`), 'r275b A5: the Esc note ("' + hint + '") stays after the second Esc');
}
