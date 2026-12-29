// ui_flows_b122.mjs: B122: the presenter view with only backup slides, Find on a translated chart, and Record a take with a canvas in place of the shared tab.
import { readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function b122(helpers) {
  await findInTranslation(helpers);
  await backupOnlyTalk(helpers);
  await recordTake(helpers);
}

/** Find with a translation shown. */
async function findInTranslation({ evaluate, waitFor, check, startEditor, page }) {
  if (!check(await startEditor(1366, 768, false, page, 'race'), 'b122: the editor did not open')) return;
  await evaluate(`(b => b && b.click())(document.querySelector('[data-action="language-menu"]')); 1`);
  await waitFor(`!!document.querySelector('[data-action="pick-language"][data-value="nl"]')`, 3000);
  await evaluate(`document.querySelector('[data-action="pick-language"][data-value="nl"]').click(); 1`);
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="edit"]').click(); 1`);
  await waitFor(`!!document.querySelector('[data-command="find-replace"]')`, 3000);
  await evaluate(`document.querySelector('[data-command="find-replace"]').click(); 1`);
  await waitFor(`!!document.querySelector('[data-find-field="find"]')?.getClientRects().length`, 4000);
  await evaluate(`(f => { f.value = '2'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('[data-find-field="find"]')); 1`);
  check(await waitFor(`/[0-9]/.test(document.querySelector('.editor-find-count').textContent)`, 3000), 'b122: Find counted nothing');
  const lit = await evaluate(`[...(CSS.highlights.get('editor-find') || [])].map(r => r.startContainer.textContent).join(' ')`);
  check(lit === '', 'b122: Find lights chart numbers it does not count: ' + lit);
}

/** A talk of backup slides only. */
async function backupOnlyTalk({ check, press, freshPage, waitFor, page, folder, errors }) {
  const text = readFileSync(page, 'utf8');
  const file = join(folder, 'b122.html');
  writeFileSync(file, text.replace(/<section (?=[^>]*class="scene)/g, '<section data-backup '));
  try {
    const before = errors.length;
    if (check(await freshPage(pathToFileURL(file).href + '?presenter'), 'b122: the backup-only deck did not open')) {
      await press('p');
      check(await waitFor(`!!document.querySelector('.presenter-tools')?.getClientRects().length`, 10000), 'b122: the presenter view did not open');
      await press('ArrowRight');
      await new Promise(done => setTimeout(done, 3000));   // (fixed: the presenter view ticks)
      check(errors.length === before, 'b122: a talk of backup slides only gives errors: ' + errors.slice(before).join(' | '));
    }
  } finally { unlinkSync(file); }
}

/** Record a take with a canvas in place of the shared tab. */
async function recordTake({ call, evaluate, waitFor, check, press, freshPage, page, folder }) {
  const text = readFileSync(page, 'utf8');
  const added = await call('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 180;
    const paint = canvas.getContext('2d'); setInterval(() => { paint.fillStyle = '#' + Math.floor(Math.random() * 0xfff).toString(16).padStart(3, '0'); paint.fillRect(0, 0, 320, 180); }, 40);
    if (!navigator.mediaDevices) return;
    navigator.mediaDevices.getDisplayMedia = async () => canvas.captureStream(30);
    navigator.mediaDevices.getUserMedia = async () => { throw new DOMException('no', 'NotFoundError'); };
    const begin = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function (slice) { window.beginTake = () => begin.call(this, slice); }; })()` });
  const copy = join(folder, 'b122-take.html');   // (Record a take opens a preview copy: the mark it reads)
  writeFileSync(copy, text.replace('<div class="deck" id="deck"', '<div class="deck" id="deck" data-preview-copy'));
  try {
    if (!check(await freshPage(pathToFileURL(copy).href + '#?take=720&format=webm&camera='), 'b122: the recording tab did not open')) return;
    const start = `document.querySelector('.take-card .video-card-buttons button')`;
    if (!check(await waitFor(`!!${start}`, 15000), 'b122: no Start card')) return;
    const COUNT = `document.querySelector('.take-bar.is-counting .take-count')?.textContent`;
    // Cancel in the page while the count is still visible, even when the worker is busy.
    const cancelAtFirstNumber = button => evaluate(`new Promise(resolve => {
      const observer = new MutationObserver(() => {
        const number = ${COUNT};
        if (!number) return;
        observer.disconnect();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
        resolve(number);
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
      ${button}.click();
    })`);
    check(await cancelAtFirstNumber(start) === '3', 'i28: the first count did not begin at 3');
    if (!check(await evaluate(`!document.querySelector('.take-bar') && !!${start}`), 'i28: Esc did not cancel the count')) return;
    await evaluate(`window.counts = []; new MutationObserver(() => { const n = ${COUNT}; if (n && n !== counts.at(-1)) counts.push(n); }).observe(document.documentElement, { childList: true, subtree: true }); ${start}.click(); 1`);
    if (!check(await waitFor(`typeof window.beginTake === 'function'`), 'b122: the recorder did not start')) return;
    check(await evaluate(`counts.join() === '3,2,1'`), 'i28: wrong countdown: ' + await evaluate(`counts.join()`));
    check(await evaluate(`!!document.querySelector('.take-bar:not(.is-counting)')`), 'i28: the count stays in the bar');
    const TIME = `document.querySelector('.take-time')?.textContent`;   // (the recorder begins late here: no time counts before it, I25)
    check(await evaluate(`getComputedStyle(document.querySelector('.take-bar')).position === 'fixed'`), 'b122: the take bar shows without its styles');
    check(await evaluate(`/Starting/.test(${TIME})`), 'b122: the bar counts before anything records: ' + await evaluate(TIME));
    await evaluate(`window.beginTake(); delete window.beginTake; 1`);
    check(await waitFor(`/^[0-9]+:[0-9]+$/.test(${TIME})`, 20000), 'b122: the bar never counted');
    const STORED = `indexedDB.databases().then(list => Promise.all(list.filter(item => item.name.endsWith('-deck-takes')).map(item => new Promise((done, fail) => { const open = indexedDB.open(item.name); open.onerror = () => fail(open.error);
      open.onsuccess = () => { const all = open.result.transaction('chunks').objectStore('chunks').getAll(); all.onsuccess = () => { open.result.close(); done(all.result.reduce((sum, piece) => sum + piece.blob.size, 0)); }; }; })))).then(sizes => sizes.reduce((sum, size) => sum + size, 0))`;
    if (!check(await waitFor(`${STORED}.then(bytes => bytes > 1000)`, 20000), 'b122: the take records no video')) return;   // (a first recording takes some seconds to start on a slow machine, B142)
    const RECORDING = `!!document.querySelector('.take-stop')?.getClientRects().length`;
    await press('z');
    await press('Escape');   // (B159: Esc ends the zoom, the take goes on)
    check(await evaluate(`${RECORDING} && !document.querySelector('.stage.is-zoomed')`), 'b159: Esc with the zoom on stopped the take or left the zoom');
    // I27: Pause stops the clock and holds the clicker back; Space goes on at the same slide
    const PLACE = `document.querySelector('.scene.is-active').dataset.name`, before = await evaluate(PLACE);
    await evaluate(`document.querySelector('.take-pause').click(); 1`);
    check(await waitFor(`!!document.querySelector('.take-bar.is-paused') && /Resume/.test(document.querySelector('.take-pause').textContent)`, 3000), 'i27: Pause does not show as paused');
    const pausedAt = await evaluate(TIME);
    await press('PageDown');
    await new Promise(done => setTimeout(done, 2200));   // (fixed: the clock stands still)
    check(await evaluate(TIME) === pausedAt, 'i27: the time runs on while paused');
    check(await evaluate(PLACE) === before, 'i27: a clicker moved the slide while paused');
    await press(' ');
    check(await waitFor(`!document.querySelector('.take-bar.is-paused') && ${TIME} !== ${JSON.stringify(pausedAt)}`, 6000), 'i27: Space did not resume the take');
    check(await evaluate(PLACE) === before, 'i27: the take resumed on another slide');
    await press('ArrowRight');
    await new Promise(done => setTimeout(done, 1200));   // (fixed: the second slide must be in the take)
    await evaluate(`document.querySelector('.take-stop').click(); 1`);
    check(await waitFor(`!!document.querySelector('.take-slides li')`, 10000), 'b122: the stopped take lists no slide');
    const bytes = await evaluate(STORED);
    check(bytes > 0, 'b122: the take stored no video ' + bytes);
    await evaluate(`document.querySelector('.take-slides li button').click(); 1`);   // (B157: a slide came after it)
    check(await evaluate(`/Record over later slides/.test(document.querySelector('.take-card h2')?.textContent)`), 'b157: Retake from the first slide did not ask');
    await evaluate(`document.querySelectorAll('.take-card .video-card-buttons button')[1].focus(); 1`);   // (review 24: Enter is the button's, not the talk's Next)
    for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) });
    check(await waitFor(`document.querySelectorAll('.take-slides li').length === 2`, 3000), 'b157: Enter on Keep the take did not bring the list back');
    check(await evaluate(`[...document.querySelectorAll('.take-slide-name')].every(name => name.textContent.trim())`), 'i26: a slide of the take has no name');
    const retake = `[...document.querySelectorAll('.take-slides li button')].pop()`;
    check(await cancelAtFirstNumber(retake) === '3', 'i28: the retake did not begin at 3');
    check(await waitFor(`document.querySelectorAll('.take-slides li').length === 2`, 3000), 'i28: a cancelled retake changed the take');
    await evaluate(`document.querySelectorAll('.take-card .video-card-buttons button')[1].click(); 1`);
  } finally {
    if (added?.result?.identifier) await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
    unlinkSync(copy);
  }
}
