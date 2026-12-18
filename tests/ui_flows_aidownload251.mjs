// ui_flows part aidownload251 (round 251, Download a model): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=aidownload251 node tests/ui_flows.mjs).
//   A stand-in fetch serves the jsDelivr and Hugging Face URLs (a small fake .gguf in ranges, a fake wllama module and wasm whose SHA-256 the test gives the page),
//   so the real code runs end to end without the internet: no request before the press on Download, the "Internet for the first download" mark, progress (a named progressbar,
//   MB of MB and percent), Stop keeps the chunks, a reload shows "Stopped at N%" with Resume, Resume asks for the range after the kept bytes, the joined file is kept
//   as a picked file (byte for byte) and loads at once; every request without cookies or referrer. Also: the facts' "Runs on" value stays beside its label.
import { createHash } from 'node:crypto';

const SIZE = 3 * 1024 * 1024 + 4321;   // the fake model's bytes (12+ chunks of 256 KB)
const CHUNK = 256 * 1024;
/** The fake wllama module: the worker line and the export block the page's runtime script needs, and a Wllama that loads and answers. */
const GLUE = `class Wllama {
  constructor(paths, options) { this.paths = paths; }
  async loadModel(files) { self.__loadedName = files[0].name; self.__loadedSize = files[0].size; }
  exit() { return Promise.resolve(); }
  getLoadedContextInfo() { return { metadata: { 'general.name': 'Stand-in 251' } }; }
  async saveSlotState() { return new Uint8Array([1]); } async restoreSlotState() { return 1; }
  async *createChatCompletion() { yield { choices: [{ delta: { content: JSON.stringify({ message: '', answer: '', actions: [] }) } }] }; }
}
const createWorker = workerURL => { return new Worker(workerURL, { type: "module" }); };
export {
  Wllama
};
`;
const WASM = [0, 97, 115, 109, 1, 0, 0, 0];
const sha = data => createHash('sha256').update(data).digest('hex');

/** The stand-in fetch (on every new page): the download URLs are answered from memory, as a slow stream that can be held at a byte; everything else goes to the real fetch. */
const FAKE_FETCH = `(() => {
  window.__deckTestHooks = true;   // (round 252: the page installs window.__deckAiDownload only for a test)
  const real = window.fetch.bind(window), SIZE = ${SIZE}, GLUE = ${JSON.stringify(GLUE)}, WASM = new Uint8Array(${JSON.stringify(WASM)});
  window.__dlLog = []; window.__dlHoldAt = 0;
  const byteAt = i => i < 4 ? 'GGUF'.charCodeAt(i) : (i * 31 + 7) & 255;
  window.__dlByteAt = byteAt;
  const stream = (from, to, signal) => {
    let at = from;
    return new ReadableStream({
      start(controller) { if (signal) signal.addEventListener('abort', () => { try { controller.error(new DOMException('The user aborted a request.', 'AbortError')); } catch (e) {} }, { once: true }); },
      async pull(controller) {
        while (window.__dlHoldAt && at >= window.__dlHoldAt) { if (signal && signal.aborted) return; await new Promise(done => setTimeout(done, 30)); }
        await new Promise(done => setTimeout(done, 8));
        if (signal && signal.aborted) return;
        const end = Math.min(to + 1, at + 64 * 1024, window.__dlHoldAt && window.__dlHoldAt > at ? window.__dlHoldAt : Infinity), piece = new Uint8Array(end - at);
        for (let i = 0; i < piece.length; i++) piece[i] = byteAt(at + i);
        at = end; controller.enqueue(piece);
        if (at > to) controller.close();
      },
    });
  };
  window.fetch = (url, init = {}) => {
    const href = String(url && url.url || url);
    if (!/^https:\\/\\/(huggingface\\.co|cdn\\.jsdelivr\\.net)\\//.test(href)) return real(url, init);
    const headers = new Headers(init.headers || {}), range = headers.get('Range') || '';
    window.__dlLog.push({ url: href, range, credentials: init.credentials, referrerPolicy: init.referrerPolicy, cache: init.cache || '', headers: [...headers.keys()] });
    if (/index\\.js$/.test(href)) return Promise.resolve(new Response(GLUE, { status: 200, headers: { 'Content-Type': 'application/javascript' } }));
    if (/wllama\\.wasm$/.test(href)) return Promise.resolve(new Response(WASM, { status: 200, headers: { 'Content-Type': 'application/wasm' } }));
    if (/granite-4\\.0-1b-Q4_K_M\\.gguf$/.test(href)) {
      const from = Number((/bytes=(\\d+)-/.exec(range) || [0, 0])[1]), to = SIZE - 1;
      return Promise.resolve(new Response(stream(from, to, init.signal), { status: 206, headers: { 'Content-Range': 'bytes ' + from + '-' + to + '/' + SIZE, 'Content-Length': String(to - from + 1), ETag: '"fake251"' } }));
    }
    return Promise.resolve(new Response('not here', { status: 404 }));
  };
})(); 1`;

/** Gives the page's download list the stand-in files' sizes and hashes, and small chunks. */
const SMALL = `(d => { if (!d) return false; d.sources.chunk = ${CHUNK}; d.sources.models[0].size = ${SIZE}; d.sources.models[0].etag = 'fake251';
  d.sources.runtime.parts[0].size = ${Buffer.byteLength(GLUE)}; d.sources.runtime.parts[0].sha256 = '${sha(GLUE)}';
  d.sources.runtime.parts[1].size = ${WASM.length}; d.sources.runtime.parts[1].sha256 = '${sha(Buffer.from(WASM))}'; return true; })(window.__deckAiDownload)`;

/** What is kept in the chunks store: { keys, bytes }. */
const CHUNKS = `new Promise(done => { const open = indexedDB.open('deck-local-ai-download'); open.onerror = () => done({ keys: -1, bytes: 0 });
  open.onsuccess = () => { const db = open.result; if (!db.objectStoreNames.contains('chunks')) { db.close(); done({ keys: 0, bytes: 0 }); return; } const all = db.transaction('chunks').objectStore('chunks').getAll();
    all.onsuccess = () => { db.close(); done({ keys: all.result.length, bytes: all.result.reduce((s, b) => s + b.size, 0) }); }; all.onerror = () => { db.close(); done({ keys: -1, bytes: 0 }); }; }; })`;

/** The part, with the helpers of ui_flows.mjs. */
export async function aidownload251({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, page }) {
  const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_FETCH });
  const clean = `(async () => { try { localStorage.removeItem('deck-local-ai.provider'); localStorage.removeItem('deck-local-ai.cpuOnly'); } catch (e) {}
    for (const name of ['deck-local-ai', 'deck-local-ai-download']) await new Promise(done => { const r = indexedDB.deleteDatabase(name); r.onsuccess = r.onerror = r.onblocked = () => done(); }); return 1; })()`;
  const openWindow = async () => {
    await evaluate(`(b => b && b.click())(document.querySelector('[data-menu-id="ai"]')); 1`); await sleep(300);
    await evaluate(`(b => b && b.click())(document.querySelector('[data-command="ai-status"]')); 1`);
    if (!await waitFor(`!!document.querySelector('.ai-provider input[value="local"]')`, 8000)) return false;
    await evaluate(`(r => { if (!r.checked) r.click(); })(document.querySelector('.ai-provider input[value="local"]')); 1`);
    return waitFor(`(s => !!s && !s.hidden && !!document.querySelector('.ai-dl-card'))(document.querySelector('.ai-local-set'))`, 5000);
  };
  const cardOf = id => evaluate(`(c => c ? JSON.stringify({ text: c.innerText, state: c.querySelector('.ai-dl-state').textContent, button: (b => b.hidden ? '' : b.textContent)(c.querySelector('[data-ai-dl]')), discard: !c.querySelector('[data-ai-dl-discard]').hidden }) : '{}')(document.querySelector('[data-ai-dl-card="${id}"]'))`).then(JSON.parse);
  const shot = async name => { if (!process.env.DL_SHOTS) return; const r = await call('Page.captureScreenshot', { format: 'png' }); (await import('node:fs')).writeFileSync(process.env.DL_SHOTS + '/' + name + '.png', Buffer.from(r.result.data, 'base64')); };   // (DL_SHOTS=folder: pictures of the window for a person to look at)
  try {
    if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('aidownload251: the editor did not open'); return; }
    await evaluate(clean);
    check(await evaluate(SMALL), 'aidownload251: the page has no window.__deckAiDownload');
    if (!await openWindow()) { problems.push('aidownload251: AI › On-device AI… did not show Download a model with the local model chosen'); return; }
    // ---- before any press: the cards, the mark, no request ----
    const head = JSON.parse(await evaluate(`JSON.stringify({ title: document.querySelector('.ai-dl-title').textContent, badge: (b => b ? b.textContent : '')(document.querySelector('.ai-dl-head .net-badge')), cards: document.querySelectorAll('.ai-dl-card').length, log: window.__dlLog.length,
      pick: !!document.querySelector('[data-ai-local-files]'), targets: [...document.querySelectorAll('.ai-dl button')].filter(b => b.getClientRects().length).every(b => b.getBoundingClientRect().height >= 24 && b.getBoundingClientRect().width >= 24) })`));
    const gemma = await cardOf('gemma');
    check(head.title === 'Download a model' && /^Internet for the first download/.test(head.badge) && head.cards === 2 && head.pick && head.targets, 'aidownload251: Download a model should have its title, the Internet for the first download mark, two cards, 24 px buttons, and Choose files… beside it: ' + JSON.stringify(head));
    check(/Gemma 4 E2B-it Q4_0/.test(gemma.text) && /2\.84 GB · the best answers/.test(gemma.text) && gemma.button === 'Download Gemma 4 E2B-it Q4_0', 'aidownload251: the Gemma card should show its size, its strength and a Download button named after it: ' + JSON.stringify(gemma));
    await shot('idle');
    check(head.log === 0, 'aidownload251: a request went out before the press on Download: ' + head.log);
    // ---- the download: runtime pack, then the model in ranges; held at 40 % ----
    await evaluate(`window.__dlHoldAt = ${Math.floor(SIZE * 0.4)}; 1`);
    await evaluate(`document.querySelector('[data-ai-dl="granite"]').click(); 1`);
    if (process.env.DL_SHOTS) { await sleep(600); await shot('running'); }
    const held = await waitFor(`window.__dlLog.some(e => /gguf$/.test(e.url)) && document.querySelector('.ai-dl-bar').value > 0.3`, 20000);
    const running = JSON.parse(await evaluate(`JSON.stringify({ shown: !document.querySelector('.ai-dl-run').hidden, now: document.querySelector('.ai-dl-now').textContent, figures: document.querySelector('.ai-dl-figures').textContent, value: document.querySelector('.ai-dl-bar').value,
      name: (b => b.getAttribute('aria-labelledby') && document.getElementById(b.getAttribute('aria-labelledby')).textContent)(document.querySelector('.ai-dl-bar')), stop: (s => !!s && !s.hidden && s.getBoundingClientRect().height >= 24)(document.querySelector('[data-ai-dl-stop]')),
      focus: document.activeElement && document.activeElement.hasAttribute('data-ai-dl-stop'), others: document.querySelector('[data-ai-dl="gemma"]').disabled, kept: document.querySelector('.ai-local-kept').textContent, log: window.__dlLog })`));
    check(held && running.shown && /^Downloading Granite 4\.0 1b Q4_K_M$/.test(running.name) && /^[\d.]+ (MB|KB|B) of [\d.]+ MB · \d+%/.test(running.figures) && running.stop && running.focus && running.others, 'aidownload251: the download should show a named progressbar, "MB of MB · N%", Stop (with the keyboard on it) and the other card off: ' + JSON.stringify(Object.assign({}, running, { log: running.log.length })));
    check(/local-ai-runtime\.js/.test(running.kept), 'aidownload251: the runtime pack made from the module and the wasm was not kept as a picked file: ' + running.kept);
    const urls = running.log.map(e => e.url.replace(/^https:\/\/[^/]+/, '') + ' ' + e.range);
    check(running.log.length === 3 && /index\.js $/.test(urls[0]) && /wllama\.wasm $/.test(urls[1]) && /granite-4\.0-1b-Q4_K_M\.gguf bytes=0-$/.test(urls[2]), 'aidownload251: the requests should be the module, the wasm and the model from byte 0: ' + JSON.stringify(urls));
    check(running.log.every(e => e.credentials === 'omit' && e.referrerPolicy === 'no-referrer' && e.headers.every(h => h === 'range')), 'aidownload251: a request sent cookies, a referrer or a header other than Range: ' + JSON.stringify(running.log));
    check(running.log[2] && running.log[2].cache === 'no-store', 'aidownload251: the big download should skip the HTTP cache');
    // ---- Stop: the chunks stay; the card says where it stopped ----
    await evaluate(`document.querySelector('[data-ai-dl-stop]').click(); 1`);
    const stopped = await waitFor(`/^Stopped\\. The part downloaded stays/.test(document.querySelector('.ai-dl-note').textContent) && document.querySelector('.ai-dl-run').hidden`, 8000);
    await shot('stopped');
    const afterStop = await cardOf('granite'), chunks = await evaluate(CHUNKS);
    check(stopped && afterStop.button === 'Resume Granite 4.0 1b Q4_K_M' && afterStop.discard && /^Stopped at \d+%/.test(afterStop.state), 'aidownload251: after Stop the card should offer Resume and Delete the part, and say where it stopped: ' + JSON.stringify(afterStop) + ' ' + await evaluate(`document.querySelector('.ai-dl-note').textContent`));
    check(chunks.keys >= 4 && chunks.bytes >= CHUNK * 4 && chunks.bytes <= Math.floor(SIZE * 0.4), 'aidownload251: the chunks downloaded before Stop should stay in IndexedDB: ' + JSON.stringify(chunks));
    // ---- a reload: still "Stopped at", nothing asked; Resume asks for the range after the kept bytes ----
    await press('Escape'); await sleep(300);
    if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('aidownload251: the editor did not open again after the reload'); return; }
    check(await evaluate(SMALL), 'aidownload251: no window.__deckAiDownload after the reload');
    if (!await openWindow()) { problems.push('aidownload251: the window did not open after the reload'); return; }
    await waitFor(`/^Stopped at/.test(document.querySelector('[data-ai-dl-card="granite"] .ai-dl-state').textContent)`, 5000);
    const reloaded = await cardOf('granite');
    check(/^Stopped at \d+%: [\d.]+ MB of [\d.]+ MB kept/.test(reloaded.state) && reloaded.button === 'Resume Granite 4.0 1b Q4_K_M', 'aidownload251: after a reload the card should still say where it stopped and offer Resume: ' + JSON.stringify(reloaded));
    check(await evaluate(`window.__dlLog.length === 0`), 'aidownload251: the reloaded page asked the internet before a press');
    await evaluate(`(c => { if (!c.checked) c.click(); })(document.querySelector('[data-ai-local-cpu]')); 1`); await sleep(300);   // (the processor only: "Runs on" gets its long value, the one of the owner's screenshot)
    await evaluate(`document.querySelector('[data-ai-dl="granite"]').click(); 1`);
    const done = await waitFor(`/is downloaded and kept in this browser/.test(document.querySelector('.ai-dl-note').textContent)`, 30000);
    const resumed = JSON.parse(await evaluate(`JSON.stringify(window.__dlLog.map(e => e.url.replace(/^https:\\/\\/[^/]+/, '') + ' ' + e.range))`));
    check(done && resumed.length === 1 && resumed[0] === '/ibm-granite/granite-4.0-1b-GGUF/resolve/638f3dd95f5183fadecdc7b57064b5f7eb6f8b87/granite-4.0-1b-Q4_K_M.gguf bytes=' + chunks.bytes + '-', 'aidownload251: Resume should ask only the model, from the ' + chunks.bytes + ' bytes kept: ' + JSON.stringify(resumed) + ' ' + await evaluate(`document.querySelector('.ai-dl-note').textContent`));
    // ---- kept as a picked file, byte for byte; it loads at once; the chunks are gone ----
    const loaded = await waitFor(`[...document.querySelectorAll('.ai-model-facts dd')].some(d => d.textContent === 'Ready')`, 15000);
    const kept = JSON.parse(await evaluate(`new Promise(done => { const open = indexedDB.open('deck-local-ai'); open.onsuccess = () => { const get = open.result.transaction('files').objectStore('files').get('model');
      get.onsuccess = async () => { const file = get.result; open.result.close(); if (!file) { done('{}'); return; } const bytes = new Uint8Array(await file.blob.arrayBuffer()); let same = bytes.length === ${SIZE}; for (let i = 0; same && i < bytes.length; i++) same = bytes[i] === window.__dlByteAt(i);
        done(JSON.stringify({ name: file.name, size: file.size, same, loaded: self.__loadedName, card: document.querySelector('[data-ai-dl-card="granite"] .ai-dl-state').textContent, line: document.querySelector('.ai-local-kept').textContent })); }; }; open.onerror = () => done('{}'); })`));
    check(loaded && kept.name === 'granite-4.0-1b-Q4_K_M.gguf' && kept.size === SIZE && kept.same && kept.loaded === 'granite-4.0-1b-Q4_K_M.gguf' && kept.card === 'Kept in this browser' && /granite-4\.0-1b-Q4_K_M\.gguf/.test(kept.line), 'aidownload251: the joined model should be kept byte for byte as a picked file and load at once: ' + JSON.stringify(Object.assign({ loaded }, kept)));
    check((await evaluate(CHUNKS)).keys === 0, 'aidownload251: the chunks should be deleted once the model is kept');
    // ---- the facts: "Runs on" and its long value on one row (owner's screenshot), at two widths ----
    for (const width of [1366, 800]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: false }); await sleep(400);
      const rows = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-model-facts > div')].map(row => { const t = row.querySelector('dt').getBoundingClientRect(), d = row.querySelector('dd').getBoundingClientRect(); return { label: row.querySelector('dt').textContent, top: Math.round(d.top - t.top), right: d.left >= t.right }; }))`));
      await shot('facts' + width);
      check(rows.length === 3 && rows.every(row => Math.abs(row.top) <= 4 && row.right), 'aidownload251: at ' + width + ' px a value of the facts dropped under its label: ' + JSON.stringify(rows));
    }
    await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
    await press('Escape'); await sleep(300);
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {});
    await evaluate(clean).catch(() => {});
  }
}
