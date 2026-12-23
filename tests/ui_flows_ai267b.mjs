// ui_flows part ai267b (round 267, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai267b node tests/ui_flows.mjs).
//   A1: a request nothing matches says "I could not match that", offers chips, shows no "Understood as Rewrite" and no download card.
//   A3: after the first answer one "Try:" row of up to three chips stays (round 295: folded while the answer has its own Try: line).   A4: the result sentence shows once.
//   A6: after Not now no "Understood as" line and one "Instant commands work" sentence.
//   A7: a Dutch talk made from notes is a Dutch file, with no example languages.   A8: 17 points on one slide warn.

/** A stand-in Prompt API that stays 'downloadable': the model is not set up. */
const FAKE_267 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function ai267b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_267 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  const log = `[...document.querySelectorAll('.editor-assistant .ai-log li')].map(li => li.textContent).join(' | ')`;
  const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
  const send = () => evaluate(`document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
  const shown = selector => `(e => !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0)(document.querySelector('.editor-assistant ${selector}'))`;
  if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('ai267b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('ai267b: the AI assistant did not open'); return; }
  await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);

  // ---- A1 and A3: a request nothing matches ----
  await type('blablabla xyz'); await send();
  await waitFor(`/could not match/.test(${said})`, 8000);
  const none = await evaluate(`({ download: !!document.querySelector('.editor-assistant .ai-download-ask'), understood: !!document.querySelector('.editor-assistant .ai-understood'), chips: document.querySelectorAll('.editor-assistant .ai-log .ai-chip').length, log: ${log} })`);
  check(!none.download && !none.understood && none.chips >= 2, 'ai267b: A1 an unmatched request shows a download card or "Understood as", or no chips: ' + JSON.stringify(none));
  const compact = await evaluate(`({ row: ${shown('.ai-empty.is-compact')}, label: ${shown('.ai-empty .ai-try')}, intro: ${shown('.ai-empty > p')}, chips: [...document.querySelectorAll('.editor-assistant .ai-empty .ai-chip')].filter(c => getComputedStyle(c).display !== 'none').length })`);
  check(!compact.row && !compact.label && !compact.intro && none.chips >= 2 && none.chips <= 4, 'ai267b: A3 after an unmatched request the Try: chips show twice (round 295: the answer\'s own Try: line is the one list), or the line is wrong: ' + JSON.stringify({ compact, log: none.chips }));
  await evaluate(`document.querySelector('.editor-assistant .ai-log .ai-chip').click(); 1`); await sleep(900);
  const tried = await evaluate(`${log}`);
  check(tried !== none.log && !/could not match/.test(await evaluate(said)), 'ai267b: A3 a chip of the Try: row did not ask: ' + tried);
  const back = await evaluate(`({ row: ${shown('.ai-empty.is-compact')}, chips: [...document.querySelectorAll('.editor-assistant .ai-empty .ai-chip')].filter(c => getComputedStyle(c).display !== 'none').length, line: document.querySelectorAll('.editor-assistant .ai-log .ai-try-line').length })`);
  check(back.line > 0 || (back.row && back.chips >= 1 && back.chips <= 3), 'ai267b: A3 after the next answer one "Try:" row of up to three chips does not come back: ' + JSON.stringify(back));

  // ---- A6 and A4: Not now ----
  await type('Make the title shorter'); await send();
  await waitFor(`!!document.querySelector('.editor-assistant .ai-download-ask')`, 15000);
  await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-download-ask button')].find(b => b.textContent === 'Not now').click(); 1`);
  await waitFor(`!document.querySelector('.editor-assistant .ai-download-ask')`, 5000); await sleep(400);
  const after = await evaluate(`({ understood: document.querySelectorAll('.editor-assistant .ai-understood').length, instant: [...document.querySelectorAll('.editor-assistant *')].filter(e => e.children.length === 0 && /(?:Instant commands work|These work now without one)/.test(e.textContent) && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0).length, said: ${said}, log: ${log} })`);
  check(after.understood === 0 && after.instant <= 1, 'ai267b: A6 after Not now a stale "Understood as" or a double "Instant commands work": ' + JSON.stringify(after));
  const twice = await evaluate(`(t => t && t.length > 8 ? document.querySelector('.editor-assistant').textContent.split(t).length - 1 : 0)(${said}.trim())`);
  check(twice <= 1, 'ai267b: A4 the result sentence shows ' + twice + ' times');

  // ---- A4: the result of an instant command shows once ----
  await type('Duplicate this slide'); await send();
  await waitFor(`/(Duplicated|duplicated|copy)/i.test(${said} + ${log})`, 8000); await sleep(300);
  const result = await evaluate(`(() => { const out = [...document.querySelectorAll('.editor-assistant *')].filter(e => e.children.length === 0 && !e.classList.contains('is-echoed') && e.textContent.trim().length > 8 && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0 && e.closest('.ai-log, .ai-foot, .ai-model, .ai-compose, .ai-body')).map(e => e.className + ':' + e.textContent.trim().slice(0, 60)); return out; })()`);
  const dup = result.filter((text, at) => result.findIndex(other => other.split(':').slice(1).join(':') === text.split(':').slice(1).join(':')) !== at);
  check(!dup.length, 'ai267b: A4 a sentence shows twice in the panel: ' + JSON.stringify(dup) + ' of ' + JSON.stringify(result));

  // ---- A7 and A8: a Dutch talk from notes ----
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  await evaluate(`(b => b && b.getClientRects().length && b.click())(document.querySelector('.editor-dialog:not([hidden]) [data-action="close-dialog"], .editor-dialog:not([hidden]) .editor-dialog-close')); 1`); await sleep(200);   // (a chip opened New slide: no command opens over an open window)
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('k', 'KeyK', 75, 2); await sleep(300);
  await call('Input.insertText', { text: 'New presentation' }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900);
  if (!check(await waitFor(`!!document.querySelector('.starter-tile.is-notes')`, 4000), 'ai267b: Ctrl+K New presentation did not open its window: ' + await evaluate(`JSON.stringify({ open: [...document.querySelectorAll('.editor-dialog, .editor-palette, .command-palette')].filter(e => e.getClientRects().length).map(e => e.className + ': ' + e.textContent.trim().slice(0, 160)), focus: document.activeElement.className })`))) return;
  await evaluate(`document.querySelector('.starter-tile.is-notes').click(); 1`); await sleep(700);
  const fill = text => evaluate(`(t => { t.focus(); t.select(); document.execCommand('insertText', false, ${JSON.stringify(text)}); })(document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')); 1`);
  await fill('## Notes\n' + Array.from({ length: 17 }, (unused, at) => '- punt ' + (at + 1)).join('\n')); await sleep(700);
  const warn = await evaluate(`(w => w && !w.hidden ? w.textContent : '')(document.querySelector('.outline-warn'))`);
  check(/17 points on one slide/.test(warn), 'ai267b: A8 17 points on one slide show no warning: ' + warn);
  await fill('# Onze aanpak\n## Waarom dit werkt\n- We hebben een plan voor het team\n- Het is niet moeilijk en we doen het samen\n- De klant is blij met deze aanpak\n## De stappen\n- Eerst kijken we naar de cijfers van het jaar\n- Dan maken we een plan voor de klant'); await sleep(700);
  await evaluate(`document.querySelector('.outline-insert').click(); 1`); await sleep(1500);
  const lang = await evaluate(`(d => ({ html: d.documentElement.getAttribute('lang'), languages: d.getElementById('deck').getAttribute('data-languages') }))(new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'))`);
  check(lang.html === 'nl' && !lang.languages, 'ai267b: A7 a Dutch talk from notes is not <html lang="nl"> without example languages: ' + JSON.stringify(lang));
}
