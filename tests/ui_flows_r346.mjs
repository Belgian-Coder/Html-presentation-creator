// ui_flows_r346.mjs: round 346: ?view=obs is a clean slide window for OBS: no controls, the camera box where data-cam says, C swaps the camera for a key colour.
import { pathToFileURL } from 'node:url';
import { sourceOf } from './helpers.mjs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r346({ evaluate, waitFor, check, press, freshPage, startEditor, page }) {
  if (!check(await freshPage(pathToFileURL(page).href + '?view=obs#numbers'), 'r346: the OBS window did not open')) return;
  const box = `(e => e && !e.hidden && JSON.stringify(e.getBoundingClientRect()))(document.querySelector('.obs-cam'))`;
  if (!check(await waitFor(box, 15000), 'r346: no camera box in the OBS window')) return;
  check(await evaluate(`[...document.querySelectorAll('.controls, .fullscreen-hint')].every(e => getComputedStyle(e).display === 'none')`), 'r346: controls show in the OBS window');
  check(await evaluate(`(r => r.right > innerWidth * .8 && r.bottom > innerHeight * .8 && Math.abs(r.width - innerHeight * .32) < 2)(document.querySelector('.obs-cam').getBoundingClientRect())`), 'r346: the default camera is not the medium circle at the bottom right');
  await press('c');
  check(await waitFor(`getComputedStyle(document.querySelector('.obs-cam')).backgroundColor === 'rgb(0, 177, 64)'`, 5000), 'r346: C did not make the key colour opening');
  await evaluate(`document.getElementById('deck').setAttribute('data-cam', 'off'); 1`);
  check(await waitFor(`getComputedStyle(document.querySelector('.obs-cam')).display === 'none'`, 5000), 'r346: with the camera off the box still shows');
  await evaluate(`document.getElementById('deck').setAttribute('data-cam', 'border-shadow'); 1`);
  check(await waitFor(`(s => s.display !== 'none' && s.outlineStyle === 'solid' && s.boxShadow !== 'none')(getComputedStyle(document.querySelector('.obs-cam')))`, 5000), 'r346: no border and shadow around the opening');
  await evaluate(`document.getElementById('deck').removeAttribute('data-cam'); 1`);
  // I13: the test picture says the window's size, and warns below 1920 x 1080
  const size = `(e => getComputedStyle(e).display !== 'none' && (e.classList.contains('is-small') ? 'small ' : 'fine ') + e.textContent)(document.querySelector('.obs-size'))`;
  const scale = ratio => evaluate(`Object.defineProperty(window, 'devicePixelRatio', { value: ${ratio}, configurable: true }); window.dispatchEvent(new Event('resize')); 1`);
  check(await evaluate(`getComputedStyle(document.querySelector('.obs-size')).display === 'none'`), 'r346: the window size shows without the test picture');
  await scale(.5);
  await press('t');
  check(await waitFor(`(t => t && t.startsWith('small ') && t.includes('1920 × 1080'))(${size})`, 5000), 'r346: a small window gets no warning beside the test picture');
  await scale(4);
  check(await waitFor(`(t => t && t.startsWith('fine Window:'))(${size})`, 5000), 'r346: a large window is called small');
  await press('t');
  await scale(1);
  await press('c');   // (Add me later: the same opening, plus the sync mark and the cutout list)
  await press('s');
  await press('ArrowRight');
  const rows = `(JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(key => key.endsWith('-deck.obsWindow')) || '') || 'null') || {}).rows`;
  check(await waitFor(`(${rows} || []).length >= 1 && (${rows} || [])[0].box.width > 0`, 5000), 'r346: the sync mark started no cutout list');
  check(await evaluate(`getComputedStyle(document.querySelector('.obs-cam')).backgroundColor === 'rgb(0, 177, 64)' && !document.querySelector('.obs-cam span').textContent`), 'r346: Add me later shows words in the opening or no key colour');
  // F5: R records camera and microphone into the browser's store (a canvas stands in for them; no tone: a Mac without sound output keeps the audio clock at 0, and the recorder then writes nothing); the presenter view saves it
  const takes = `new Promise((done, fail) => { const open = indexedDB.open('deck-tools-camera'); open.onerror = () => fail(open.error);
    open.onsuccess = () => { if (!open.result.objectStoreNames.contains('takes')) { open.result.close(); done([]); return; }
      const all = open.result.transaction('takes').objectStore('takes').getAll(); all.onsuccess = () => { open.result.close(); done(all.result); }; }; })`;
  await evaluate(`(() => { const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 180;
    const paint = canvas.getContext('2d'); setInterval(() => { paint.fillStyle = '#' + Math.floor(Math.random() * 0xfff).toString(16).padStart(3, '0'); paint.fillRect(0, 0, 320, 180); }, 40);
    navigator.mediaDevices.getUserMedia = async () => new MediaStream(canvas.captureStream(30).getVideoTracks()); })()`);
  await press('r');
  check(await waitFor(`${takes}.then(list => list.some(take => take.bytes > 0))`, 10000), 'r346: R recorded nothing into the store');
  await press('s');
  await press('c');   // (ignored while the camera records)
  await press('r');
  check(await waitFor(`${takes}.then(list => list.some(take => take.bytes > 0 && take.marks.length === 1 && !take.downloaded))`, 10000), 'r346: the stopped recording lost its sync mark');
  check(await evaluate(`getComputedStyle(document.querySelector('.obs-cam')).backgroundColor === 'rgb(0, 177, 64)'`), 'r346: C left Add me later while the camera recorded');
  // Use real IndexedDB connections. Closing only the owner simulates a crash before the last metadata write.
  const recovered = await evaluate(`(async () => {
    const navigator = {}, CONFIG = { cameraOwnerWaitMs: 1500 };
    ${sourceOf('openIdb')}
    ${sourceOf('obsRecorder')}
    const take = { id: 'camera-test-' + Date.now() };
    const release = await obsRecorder.hold(take);
    try {
      if (await obsRecorder.ownerGone(take.id)) return false;
    } finally { release(); }
    return obsRecorder.ownerGone(take.id);
  })()`);
  check(recovered, 'r346: the fallback must distinguish a live camera from a closed one');
  // F11: Y is YouTube mode: an opening, the slide above a band for subtitles, and the mark after a countdown; the normal way is kept
  const pane = `document.querySelector('.obs-pane').getBoundingClientRect().bottom < innerHeight * .9`;
  await press('c');   // (normal mode: from Add me later back to the window)
  await press('y');
  check(await waitFor(`${pane} && getComputedStyle(document.querySelector('.obs-cam')).backgroundColor === 'rgb(0, 177, 64)'`, 5000), 'r346: YouTube mode shows no opening above a subtitle band');
  const take = `(JSON.parse(sessionStorage.getItem(Object.keys(sessionStorage).find(key => key.endsWith('-deck.obsWindow'))) || 'null') || {}).take`;
  const before = await evaluate(take);
  await press('s');
  check(await waitFor(`!!document.querySelector('.obs-count')`, 2000), 'r346: the mark has no countdown in YouTube mode');
  check(await evaluate(`${take} === ${before}`), 'r346: the take started before the countdown ended');
  check(await waitFor(`!document.querySelector('.obs-count') && ${take} === ${before} + 1`, 6000), 'r346: the countdown made no mark');
  await press('e');
  check(await waitFor(`document.querySelectorAll('.obs-end i').length === 3 && !document.querySelector('.obs-check')`, 3000), 'r346: E shows no end screen, or the checklist stayed after the mark');
  await press('e');
  check(await waitFor(`!document.querySelector('.obs-end')`, 3000), 'r346: E did not close the end screen');
  await press('y'); await press('y'); await press('e');   // (the checklist is up again: the end screen closes it)
  check(await waitFor(`!!document.querySelector('.obs-end') && !document.querySelector('.obs-check')`, 3000), 'r346: the checklist covers the end screen');
  await press('e');
  await press('y');
  check(await waitFor(`!(${pane}) && !!document.querySelector('.obs-cam video') && getComputedStyle(document.querySelector('.obs-cam')).backgroundColor !== 'rgb(0, 177, 64)'`, 5000), 'r346: leaving YouTube mode did not bring the normal camera back');
  await press('c'); await press('c');   // (Add me later again, as the next lines expect)
  await press('c');   // (back to the camera in the window: the kept choice must not change the next part)
  // F7: with Zoom on each click a click item (text, chart, picture) zooms to itself, one set to never does not, and off is no zoom
  if (!check(await freshPage(pathToFileURL(page).href + '#numbers'), 'r346: the talk did not open for the zoom')) return;
  await evaluate(`(() => { const scene = document.querySelector('.scene.is-active');
    scene.querySelectorAll('[data-reveal-step]').forEach(element => element.removeAttribute('data-reveal-step'));
    [['p', 1, 80], ['svg', 2, 700], ['img', 3, 1300], ['p', 4, 80]].forEach(([tag, step, left]) => {
      const made = tag === 'svg' ? document.createElementNS('http://www.w3.org/2000/svg', 'svg') : document.createElement(tag);
      const box = document.createElement('div');
      box.style.cssText = 'position:absolute;left:' + left + 'px;top:600px;width:220px;height:160px';
      box.setAttribute('data-reveal-step', step);
      if (step === 4) box.setAttribute('data-zoom-in', 'off');
      box.appendChild(made);
      scene.appendChild(box);
    });
    document.getElementById('deck').setAttribute('data-auto-zoom', 'on'); })()`);
  const zoom = `[document.querySelector('.stage').style.getPropertyValue('--step-zoom'), document.querySelector('.stage').style.getPropertyValue('--step-zoom-shift')].join(' ')`;
  const seen = [];
  for (let step = 1; step <= 3; step++) {
    await press('ArrowRight');
    check(await waitFor(`${zoom}.startsWith('1.8 ') && !${JSON.stringify(seen)}.includes(${zoom})`, 5000), 'r346: click ' + step + ' did not zoom to its own part');
    seen.push(await evaluate(zoom));
  }
  await press('ArrowRight');
  check(await waitFor(`${zoom}.startsWith('1 ')`, 5000), 'r346: a part set to never zoom was zoomed');
  await evaluate(`document.getElementById('deck').removeAttribute('data-auto-zoom'); 1`);
  await press('ArrowLeft');
  check(await waitFor(`${zoom}.startsWith('1 ')`, 5000), 'r346: Zoom on each click stayed on after it was switched off');
  // the editor: Camera in OBS for the talk and for one slide, and Check my slides names a camera over words
  if (!check(await startEditor(1366, 900, false, page, 'numbers'), 'r346: the editor did not open')) return;
  const choose = (field, value) => evaluate(`(e => { if (!e) return false; e.value = '${value}'; e.dispatchEvent(new Event('change', { bubbles: true })); return true; })(document.querySelector('[data-slide-field="${field}"]'))`);
  if (!check(await waitFor(`!!document.querySelector('[data-slide-field="camTalk"]')`, 10000), 'r346: the Slide tab has no Camera in OBS field')) return;
  check(await choose('camTalk', 'bottom-left'), 'r346: the talk field is missing');
  check(await waitFor(`document.querySelector('[data-slide-field="camTalk"]').value === 'bottom-left'`, 5000), 'r346: the talk camera was not kept');
  check(await choose('camSlide', 'half'), 'r346: the slide field is missing');
  check(await waitFor(`document.querySelector('[data-slide-field="camSlide"]').value === 'half'`, 5000), 'r346: the slide camera was not kept');
  check(await evaluate(`!!document.querySelector('[data-slide-field="camSize"]')`), 'r346: the corner size is gone while the talk camera is in a corner');
  check(await choose('camTalk', 'full'), 'r346: the talk field is missing');
  check(await waitFor(`!document.querySelector('[data-slide-field="camSize"]') && !document.querySelector('[data-slide-field="camShape"]') && !document.querySelector('[data-slide-field="camFrame"]')`, 5000), 'r346: size, shape or frame shows for half and full screen');
  check(await choose('camTalk', 'beside-left'), 'r346: the talk field is missing');
  check(await waitFor(`!document.querySelector('[data-slide-field="camSize"]') && !!document.querySelector('[data-slide-field="camFrame"]')`, 5000), 'r346: a side panel does not show shape and frame only');
  check(await choose('zoomTalk', 'on'), 'r346: the Zoom on each click field is missing');
  check(await waitFor(`document.querySelector('[data-slide-field="zoomTalk"]').value === 'on'`, 5000), 'r346: Zoom on each click was not kept');
  check(await choose('zoomSlide', 'off'), 'r346: the slide zoom field is missing');
  check(await waitFor(`document.querySelector('[data-slide-field="zoomSlide"]').value === 'off'`, 5000), 'r346: the slide was not left out of the zoom');
  // F12: the presenter view saves the take's description and its subtitles, 0:00 at the sync mark
  const deckId = await evaluate(`(document.querySelector('#deck').dataset.deckId || 'deck').replace(/[^\\w-]/g, '') || 'deck'`);
  if (!check(await freshPage(pathToFileURL(page).href + '#numbers'), 'r346: the talk did not open again')) return;
  await evaluate(`(async () => {
    const deckId = ${JSON.stringify(deckId)};
    const start = Date.now() - 60000, name = document.querySelector('section.scene').dataset.name;
    sessionStorage.setItem(deckId + '-deck.obsWindow-peer', JSON.stringify({ take: 1, start, rows: [{ take: 1, time: 0, name, slide: '1' }] }));
    const db = await new Promise((done, fail) => { const open = indexedDB.open(deckId + '-deck-transcripts', 1);
      open.onupgradeneeded = () => { open.result.createObjectStore('sessions', { keyPath: 'id' }); open.result.createObjectStore('lines', { keyPath: ['id', 'seq'] }); };
      open.onsuccess = () => done(open.result); open.onerror = () => fail(open.error); });
    const tx = db.transaction(['sessions', 'lines'], 'readwrite');
    tx.objectStore('sessions').put({ id: 'f12', at: start - 5000, lang: 'en', ms: 30000, count: 1 });
    tx.objectStore('lines').put({ id: 'f12', seq: 0, start: 7000, end: 9000, text: 'Hello from the take', tr: {}, name });
    await new Promise(done => { tx.oncomplete = done; });
    db.close();
    window.__saved = [];
    HTMLAnchorElement.prototype.click = function () { const file = this.download; fetch(this.href).then(r => r.text()).then(text => window.__saved.push({ file, text })); };
  })()`);
  await press('p');
  check(await waitFor(`(b => b && (b.click(), true))(document.querySelector('.presenter-connect'))`, 10000), 'r346: no Connect in the presenter view');
  for (const id of ['obs-description', 'obs-subtitles']) {
    await evaluate(`document.querySelector('.presenter-connect').click()`);
    check(await waitFor(`(b => b && b.offsetParent !== null && (b.click(), true))(document.querySelector('[data-connect-run="${id}"]'))`, 5000), 'r346: Connect has no ' + id);
  }
  check(await waitFor(`window.__saved.some(f => f.file.endsWith('.srt') && f.text.includes('00:00:02,000 --> ') && f.text.includes('Hello from the take'))`, 5000), 'r346: the subtitles are not timed from the sync mark');
  check(await waitFor(`window.__saved.some(f => /description\.txt$/.test(f.file) && f.text.split('\\n')[0].length > 0)`, 5000), 'r346: no description file');
  // F6: a retake mark is in both marker files (A needs an open OBS window: the mark is put in the store here)
  await evaluate(`sessionStorage.setItem(${JSON.stringify(deckId)} + '-deck.obsMarks', JSON.stringify([{ at: Date.now() - 10000, kind: 'retake' }])); 1`);
  await evaluate(`document.querySelector('.presenter-connect').click()`);
  // B63, B64, I14: a switch row says what it does next and keeps Connect open; hidden rows count for nothing; an open OBS window says the next steps
  const silence = `document.querySelector('[data-connect-run="obs-silence"]')`, badge = `document.querySelector('.connect-more summary .connect-on')`;
  check(await evaluate(`!document.querySelector('.connect-more li.is-on:not([hidden])') === ${badge}.hidden`), 'r346: More windows says On for hidden rows');
  await evaluate(`document.querySelector('.connect-more').open = true; document.querySelector('[data-connect-run="obs"]').click(); 1`);
  check(await waitFor(`${silence}.offsetParent !== null && ${silence}.textContent === 'Turn off'`, 10000), 'r346: no switch with its words after the OBS window opened');
  check(await evaluate(`/Window Capture/.test(document.querySelector('[data-connect="obs"] small').textContent)`), 'r346: the open OBS window says no next steps');
  await evaluate(`${silence}.click(); 1`);
  check(await waitFor(`${silence}.offsetParent !== null && ${silence}.textContent === 'Turn on'`, 5000), 'r346: the silence switch closed Connect or kept its words');
  await evaluate(`${silence}.click(); 1`);
  // review 16: the Link with OBS window opens and Link tries the port (none listens on this one)
  check(await waitFor(`(b => b && (b.click(), true))(document.querySelector('[data-connect-run="obs-link"]'))`, 5000), 'r346: Connect has no Link with OBS');
  check(await waitFor(`!!document.querySelector('.obs-link:not([hidden]) .obslink-link')`, 5000), 'r346: Link with OBS did not open');
  await evaluate(`(w => { w.querySelector('.obslink-port').value = 4999; w.querySelector('.obslink-link').click(); })(document.querySelector('.obs-link')); 1`);
  check(await waitFor(`/OBS/.test(document.querySelector('.obs-link .obslink-state').textContent) && document.querySelector('.obs-link .obslink-link').textContent === 'Link' && document.querySelector('.obs-link .obslink-state').textContent !== 'Not linked.'`, 15000), 'r346: Link did not try the port: ' + await evaluate(`document.querySelector('.obs-link').innerText`));
  await evaluate(`document.querySelector('.obs-link .second-close').click(); 1`);
  await evaluate(`document.querySelector('.presenter-connect').click()`);
  check(await waitFor(`(b => b && b.offsetParent !== null && (b.click(), true))(document.querySelector('[data-connect-run="obs-markers"]'))`, 5000), 'r346: Connect has no Save markers');
  check(await waitFor(`window.__saved.some(f => /markers\.txt$/.test(f.file) && f.text.includes(' Retake')) && window.__saved.some(f => /markers\.edl$/.test(f.file) && f.text.includes('ResolveColorRed |M:Retake'))`, 5000), 'r346: the marker files lack the retake');
  // F9: a thumbnail from the title slide: three proposals, saved as a 3840 x 2160 JPEG under YouTube's 2 MB
  if (!check(await startEditor(1366, 900, false, page, 'numbers'), 'r346: the editor did not open again')) return;
  await evaluate(`(() => { window.__thumbs = []; HTMLAnchorElement.prototype.click = function () { const file = this.download; fetch(this.href).then(r => r.blob()).then(async blob => { const bitmap = await createImageBitmap(blob); window.__thumbs.push({ file, size: blob.size, width: bitmap.width, height: bitmap.height }); }); }; })(); 1`);
  await evaluate(`document.getElementById('editorMenu-file').click(); 1`);
  check(await waitFor(`(b => b && (b.click(), true))([...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)))`, 5000), 'r346: no Share and export in File');
  await waitFor(`(b => b && (b.getAttribute('aria-expanded') === 'true' || (b.click(), true)))(document.querySelector('.share-more-toggle'))`, 5000);
  check(await waitFor(`(b => b && (b.click(), true))(document.querySelector('.share-card[data-card="images"] [data-choice="thumbnail"]'))`, 5000), 'r346: the Images card has no thumbnail choice');
  await evaluate(`document.querySelector('.share-card[data-card="images"] [data-go]').click(); 1`);
  check(await waitFor(`document.querySelectorAll('.editor-dialog:not([hidden]) .thumb-choice canvas').length === 3 && !document.querySelector('.editor-dialog:not([hidden]) .thumb-go').disabled`, 20000), 'r346: no three thumbnail proposals');
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .thumb-go').click(); 1`);
  check(await waitFor(`window.__thumbs.some(t => /-thumbnail\\.jpg$/.test(t.file) && t.width === 3840 && t.height === 2160 && t.size <= 2000000)`, 20000), 'r346: no thumbnail under 2 MB was saved');
}
