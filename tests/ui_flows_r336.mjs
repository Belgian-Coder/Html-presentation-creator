// ui_flows part r336 (round 336): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r336 node tests/ui_flows.mjs).
//   D1 Work that was not saved comes back: edit, reload, E, "Continue with them".
//   C1 Review comments come in once: the same file a second time adds nothing.
//   P1 A PowerPoint file becomes slides through its import window.
import { readFileSync } from 'node:fs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r336({ evaluate, waitFor, check, startEditor, page }) {
  const command = async (id, name) => {
    await evaluate(`document.getElementById('editorMenu-${id}').click(); 1`);
    const row = `document.querySelector('.editor-menubar-menu [data-command="${name}"]')`;
    if (await waitFor(`!!${row}`, 4000)) { await evaluate(`${row}.click(); 1`); return true; }
    return false;
  };
  /** The next file chooser gets this file instead of opening. */
  const give = (name, type, bytes) => evaluate(`(() => { const click = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () {
    if (this.type !== 'file') return click.call(this);
    HTMLInputElement.prototype.click = click;
    const data = new DataTransfer(); data.items.add(new File([Uint8Array.from(atob(${JSON.stringify(bytes.toString('base64'))}), c => c.charCodeAt(0))], ${JSON.stringify(name)}, { type: ${JSON.stringify(type)} }));
    this.files = data.files; this.dispatchEvent(new Event('change')); }; return 1; })()`);
  const count = `document.querySelectorAll('.editor-slides [data-slide-index], .editor-slide-list > *').length`;

  // ---- D1 ----
  if (!await startEditor(1366, 768, false, page, 'numbers')) { check(false, 'r336: the editor did not open'); return; }
  await evaluate(`(h => { h.focus(); const r = document.createRange(); r.selectNodeContents(h); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('insertText', false, 'Kept words 336'); h.blur(); return 1; })(document.querySelector('.editor-canvas section.scene h2'))`);
  check(await waitFor(`document.querySelector('.editor-canvas section.scene h2').textContent.includes('Kept words 336')`, 4000), 'r336 D1: the title was not typed');
  const stored = `new Promise(done => { const names = indexedDB.databases ? indexedDB.databases() : Promise.resolve([]); names.then(async list => { let found = false; for (const { name } of list) await new Promise(next => { const open = indexedDB.open(name); open.onerror = next; open.onsuccess = () => { const db = open.result, stores = [...db.objectStoreNames].filter(store => /draft/.test(store)); if (!stores.length) { db.close(); next(); return; } const ask = db.transaction(stores).objectStore(stores[0]).getAllKeys(); ask.onsuccess = () => { if (ask.result.length) found = true; db.close(); next(); }; ask.onerror = () => { db.close(); next(); }; }; }); done(found); }); })`;
  check(await waitFor(stored, 15000), 'r336 D1: no draft was written');
  await evaluate(`window.onbeforeunload = null; location.reload(); 1`);
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > .scene.is-active')`, 20000);
  await evaluate(`document.getElementById('btnEditor').click(); 1`);
  const again = `document.querySelector('.draft-ask [data-choice="restore"]')`;
  if (await waitFor(`!!${again}`, 15000)) {
    await evaluate(`${again}.click(); 1`);
    check(await waitFor(`document.querySelector('.editor-canvas section.scene h2')?.textContent.includes('Kept words 336')`, 15000), 'r336 D1: Continue with them did not bring the typed title back');
  } else check(false, 'r336 D1: the editor did not ask about the work that was not saved');

  // ---- C1 ----
  const comments = Buffer.from(JSON.stringify({ type: 'deck-review-comments', name: 'Anna', comments: [{ id: 'c336', slide: 'numbers', text: 'Check this number' }] }));
  const notes = `document.querySelectorAll('.editor-canvas [data-editor-note]').length`;
  await give('comments.json', 'application/json', comments);
  check(await command('file', 'review-import'), 'r336 C1: File has no Import review comments');
  check(await waitFor(`${notes} === 1`, 6000), 'r336 C1: the comment did not come in: ' + await evaluate(notes));
  await give('comments.json', 'application/json', comments);
  await command('file', 'review-import');
  check(await waitFor(`[...document.querySelectorAll('.toast')].some(toast => /nothing new|already/i.test(toast.textContent))`, 6000), 'r336 C1: no message that the same file holds nothing new: ' + await evaluate(`[...document.querySelectorAll('.toast')].map(toast => toast.textContent).join(' | ')`));
  check(await evaluate(notes) === 1, 'r336 C1: the same file added the comment again');

  // ---- P1 ----
  const slides = await evaluate(count);
  const pptx = readFileSync(new URL('./fixtures/office-sample.pptx', import.meta.url));
  // Rename one part in the zip directory so its slide reference no longer resolves.
  pptx.write('ppt/slides/slide9.xml', pptx.lastIndexOf('ppt/slides/slide2.xml'));
  await give('office-sample.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation', pptx);
  check(await command('file', 'import-office'), 'r336 P1: File has no PowerPoint import');
  const go = `document.querySelector('.office-import-go:not(:disabled)')`;
  if (await waitFor(`!!${go}`, 10000)) {
    check(await evaluate(`document.querySelector('.office-import-warn').innerText.includes('1 PowerPoint slide could not be read')`), 'r336 P1: no warning about the missing slide');
    await evaluate(`${go}.click(); 1`);
    check(await waitFor(`${count} > ${slides}`, 10000), 'r336 P1: no slide was added from the PowerPoint file (' + slides + ')');
  } else check(false, 'r336 P1: the import window did not open');
}
