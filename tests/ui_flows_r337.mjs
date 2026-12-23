// ui_flows_r337.mjs: round 337: the first Save into the open file as Chrome and Edge do it: the save window empties the picked file at once, the work goes into it as this
//   presentation (same deck id), the page opens it again and nothing is asked or offered as a draft.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The part, with the helpers of ui_flows.mjs. */
export async function r337({ evaluate, waitFor, check, startEditor, press, page, folder }) {
  const file = join(folder, 'first-save.html');
  copyFileSync(page, file);
  if (!await startEditor(1366, 900, false, file, 'numbers')) { check(false, 'r337: the editor did not open'); return; }
  const idIn = text => (/id="deck"[^>]*data-deck-id="([^"]*)"/.exec(text) || [])[1], before = idIn(readFileSync(file, 'utf8')), count = `document.querySelectorAll('.editor-slide-list > li').length`, slides = await evaluate(count);
  // the file handle: its text is on disk; a write waits until this script has put it there
  await evaluate(`(() => { let text = ''; const handle = { kind: 'file', name: 'first-save.html', queryPermission: async () => 'granted', requestPermission: async () => 'granted', isSameEntry: async other => other === handle, getFile: async () => new File([text], 'first-save.html'),
    createWritable: async () => { const parts = []; return { write: async part => { parts.push(part); }, abort: async () => {}, close: async () => { text = await new Blob(parts).text(); await new Promise(landed => { window.__r337 = { text, landed }; }); } }; } }; window.showSaveFilePicker = async () => handle; window.__r337Old = true; })(); 1`);
  await evaluate(`(b => { b.dataset.action = 'duplicate-slide'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); })(document.createElement('button')); 1`);
  if (!check(await waitFor(`${count} === ${slides + 1}`, 4000), 'r337: the slide was not duplicated')) return;
  await evaluate(`document.querySelector('.editor-bar [data-action="save"]').click(); 1`);
  if (!check(await waitFor(`!!window.__r337`, 15000), 'r337: Save wrote nothing into the emptied file: ' + await evaluate(`[...document.querySelectorAll('.toast, .draft-ask-card')].map(e => e.textContent).join(' | ')`))) return;
  const written = await evaluate(`window.__r337.text`);
  writeFileSync(file, written);
  check(!!before && idIn(written) === before, 'r337: the first Save wrote a copy with another deck id: ' + before + ' ' + idIn(written));
  await evaluate(`window.__r337.landed(); 1`);
  if (!check(await waitFor(`!window.__r337Old && !!document.querySelector('.editor-canvas section.scene')`, 30000), 'r337: the page did not open the saved file again with the editor')) return;
  check(await waitFor(`${count} === ${slides + 1}`, 5000), 'r337: the saved page does not show the new slide');
  check(await evaluate(`!document.querySelector('.editor-status').classList.contains('is-unsaved') && ![...document.querySelectorAll('button')].some(b => b.getClientRects().length && /Continue with them/.test(b.textContent))`), 'r337: after the first Save the work is offered as a draft, or counts as unsaved');
}
