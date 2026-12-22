// ui_flows part r279b (round 279, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r279b node tests/ui_flows.mjs).
//   A3: a text edited while the answer waits: the row is marked stale, Apply goes off.   A5: a reply of six words or more in another language than the slide's is flagged and stays ticked.
//   A6: closing the panel while a question runs lets it finish; a toast with Show says so.

import { opened } from './helpers.mjs';
/** A stand-in Prompt API with a model that is set up; window.__mode = { reply, delay }. */
const FAKE_279 = `(() => {
  window.__deckTestHooks = true; window.__mode = {};
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {},
    prompt: (text, options) => new Promise((done, fail) => { const m = window.__mode; const t = setTimeout(() => done(m.reply || '{"message":"","actions":[]}'), m.delay || 0); options && options.signal && options.signal.addEventListener('abort', () => { clearTimeout(t); fail(options.signal.reason); }); }) };
  session.promptStreaming = (text, options) => new ReadableStream({ start(c) { session.prompt(text, options).then(answer => { c.enqueue(answer); c.close(); }, error => c.error(error)); } });
  window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r279b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_279 });
  const reply = (target, text) => JSON.stringify({ message: 'Done.', actions: [{ type: 'rewrite', target, text }] });
  const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
  const send = () => evaluate(`document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
  const mode = value => evaluate(`window.__mode = ${JSON.stringify(value)}; 1`);
  const open = opened(problems, 'ui_r279b open', async () => {
    if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('r279b: the editor did not open'); return false; }
    if (!await openPanel()) { problems.push('r279b: the AI assistant did not open'); return false; }
    return true;
  });

  // ---- A5: six words of another language are flagged and stay ticked ----
  if (!await open()) return;
  await mode({ reply: reply('t1', 'Dit is een nieuwe titel voor de presentatie van vandaag'), delay: 50 });
  await type('Make the title more friendly'); await send();
  if (await waitFor(`!!document.querySelector('.editor-assistant [data-ai-pick]')`, 20000)) {
    const row = await evaluate(`({ ticked: [...document.querySelectorAll('.editor-assistant [data-ai-pick]')].map(i => i.checked), text: document.querySelector('.editor-assistant .ai-actions').innerText.slice(0, 400) })`);
    check(/words in Dutch, not English/.test(row.text), 'r279b: A5 the row does not flag the Dutch words: ' + JSON.stringify(row));
    check(row.ticked.length >= 1 && row.ticked.every(on => on), 'r279b: A5 a Dutch reply on an English slide stays ticked: ' + JSON.stringify(row));
  } else problems.push('r279b: A5 no proposal came');

  // ---- A3: the text is edited while the answer waits ----
  let stale0 = null;
  if (!await open()) return;
  await mode({ reply: reply('t1', 'A friendlier title'), delay: 50 });
  await type('Make the title more friendly'); await send();
  if (await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 20000)) {
    await evaluate(`document.querySelectorAll('.editor-assistant [data-ai-pick]').forEach(i => { if (!i.checked) i.click(); }); 1`);
    stale0 = await evaluate(`({ ticked: [...document.querySelectorAll('.editor-assistant [data-ai-pick]')].map(i => i.checked), notes: [...document.querySelectorAll('.editor-assistant .ai-row-note')].map(n => n.textContent) })`);
    await evaluate(`(h => { h.focus(); const r = document.createRange(); r.selectNodeContents(h); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(document.querySelector('.editor-stage section.scene h1, .editor-stage section.scene h2')); 1`);
    await call('Input.insertText', { text: 'Typed by hand' }); await sleep(900);
    await evaluate(`document.querySelector('.editor-assistant [data-ai="apply"]').click(); 1`); await sleep(900);
    const stale = await evaluate(`({ stale: document.querySelectorAll('.editor-assistant .ai-row.is-stale').length, apply: [...document.querySelectorAll('.editor-assistant [data-ai="apply"]')].map(b => b.disabled), title: (h => h && h.innerText)(document.querySelector('.editor-stage section.scene h1, .editor-stage section.scene h2')), result: !!document.querySelector('.editor-assistant [data-ai-pick]') })`);
    stale.dbg = await evaluate(`({ toast: [...document.querySelectorAll('.toast')].map(t => t.textContent), progress: document.querySelector('.editor-assistant .ai-progress').textContent })`); check(/Typed by hand/.test(stale.title || ''), 'r279b: A3 the typed text was replaced: ' + JSON.stringify(stale) + JSON.stringify(stale0));
    check(stale.stale >= 1 && stale.apply.every(Boolean), 'r279b: A3 a stale row is not marked, or Apply stays on: ' + JSON.stringify(stale) + JSON.stringify(stale0));
  } else problems.push('r279b: A3 no proposal came');

  // ---- A6: closing the panel mid-request lets it finish and says so ----
  if (!await open()) return;
  await mode({ reply: reply('t1', 'A friendlier title'), delay: 2500 });
  await type('Make the title more friendly'); await send(); await sleep(500);
  await evaluate(`document.querySelector('.editor-assistant [data-ai="close"], .editor-assistant .ai-close, .editor-assistant [data-action="close"]')?.click(); 1`);
  if (await evaluate(`!document.querySelector('.editor-assistant').hidden`)) { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300); }
  const closed = await evaluate(`document.querySelector('.editor-assistant').hidden`);
  check(closed, 'r279b: A6 the panel did not close');
  const toast = await waitFor(`[...document.querySelectorAll('.toast')].some(t => /has an answer/.test(t.textContent) && t.querySelector('button'))`, 9000);
  check(toast, 'r279b: A6 no toast says the answer is ready');
  if (toast) {
    await evaluate(`[...document.querySelectorAll('.toast')].find(t => /has an answer/.test(t.textContent)).querySelector('button').click(); 1`); await sleep(900);
    const back = await evaluate(`({ shown: !document.querySelector('.editor-assistant').hidden, rows: document.querySelectorAll('.editor-assistant [data-ai-pick]').length })`);
    check(back.shown && back.rows >= 1, 'r279b: A6 Show did not bring back the answer: ' + JSON.stringify(back));
  }
}
