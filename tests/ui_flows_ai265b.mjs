// ui_flows part ai265b (round 265, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai265b node tests/ui_flows.mjs).
//   A1: "Delete slide 1 and 99" says there is no slide 99, deletes nothing, and its line while typing is no "Understood as ... Instant".
//   A12: the no-model download question is one line with Download / Not now, the hardware words folded under Details, and no second model card over it.
//   A8, A14: Ready to present on a deck with little planned says how much is planned and offers Spread; its heading draws no input-like ring.
//   A9: Check my slides does not say "No problems" in green while example texts are left.

/** A stand-in Prompt API that stays 'downloadable': the model is not set up. */
const FAKE_265 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function ai265b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_265 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  const log = `[...document.querySelectorAll('.editor-assistant .ai-log li')].map(li => li.textContent).join(' | ')`;
  const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
  const send = () => evaluate(`document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
  const count = () => evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
  if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('ai265b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('ai265b: the AI assistant did not open'); return; }
  await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);

  // ---- A1: a list with a slide the deck lacks ----
  const slides = await count();
  await type('Delete slide 1 and 99');
  await waitFor(`(b => !!b && !b.hidden && /99/.test(b.querySelector('.ai-live-words').textContent))(document.querySelector('.editor-assistant .ai-live'))`, 4000);
  const live = await evaluate(`(b => ({ words: b.querySelector('.ai-live-words').textContent, label: getComputedStyle(b.querySelector('.ai-live-label')).display, badge: getComputedStyle(b.querySelector('.ai-live-badge')).display }))(document.querySelector('.editor-assistant .ai-live'))`);
  check(/There is no slide 99/.test(live.words) && live.label === 'none' && live.badge === 'none', 'ai265b: A1 the line while typing names the wrong slide or says Understood as / Instant: ' + JSON.stringify(live));
  await send();
  await waitFor(`/There is no slide 99/.test(${log} + ${said})`, 8000);
  check(await count() === slides && !await evaluate(`!!document.querySelector('.editor-assistant .ai-download-ask')`), 'ai265b: A1 "Delete slide 1 and 99" deleted a slide or asked for a download: ' + slides + ' -> ' + await count());

  // ---- A12: the download question ----
  await type('Make the title shorter'); await send();
  await waitFor(`!!document.querySelector('.editor-assistant .ai-download-ask')`, 15000);
  const ask = await evaluate(`(a => { const p = document.querySelector('.editor-assistant'), vis = e => !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0, note = a.querySelector('#aiDownloadAskNote'), smaller = a.querySelector('.ai-download-smaller'); return { title: a.querySelector('b').textContent, buttons: [...a.querySelectorAll('button')].map(b => b.textContent), details: !!a.querySelector('details') && !a.querySelector('details').open, noteShown: vis(note) && note.getClientRects()[0].height > 0 && a.querySelector('details').open, card: vis(p.querySelector('.ai-model')), height: Math.round(a.getBoundingClientRect().height), smaller: vis(smaller) ? Math.round(smaller.getBoundingClientRect().height + parseFloat(getComputedStyle(smaller).marginTop) + parseFloat(getComputedStyle(smaller).marginBottom) + (parseFloat(getComputedStyle(a).rowGap) || 0)) : 0, smallerWords: smaller ? smaller.textContent : '', noteWords: note ? note.textContent : '', lines: Math.round(a.getBoundingClientRect().height / 18) }; })(document.querySelector('.editor-assistant .ai-download-ask'))`);
  check(/Needs the on-device AI model, a download of a few gigabytes/.test(ask.title) && ask.buttons.slice(0, 2).join('|') === 'Download|Not now', 'ai265b: A12 the question is not one line with Download / Not now: ' + JSON.stringify(ask));
  check(ask.details && !ask.noteShown && !ask.card, 'ai265b: A12 the hardware words are not folded, or the model card shows twice: ' + JSON.stringify(ask));
  // (round 293: the card also names the smaller model and its size, one line of its own, in AI › On-device AI…; the rest of the card keeps the 150 px it had; the hardware words under Details are there)
  check(/^Or download a smaller model, Granite .+ \([\d.]+ (GB|MB)\), in AI › On-device AI…$/.test(ask.smallerWords) && ask.smaller > 0 && ask.smaller <= 56 && /\S/.test(ask.noteWords) && ask.noteWords !== ask.smallerWords, 'ai265b: A12 the smaller-model line is missing, too tall, or the hardware words under Details are empty: ' + JSON.stringify(ask));
  check(ask.height > 0 && ask.height - ask.smaller < 150, 'ai265b: A12 the question is a tall card: ' + ask.height + ' (the smaller-model line with its gap ' + ask.smaller + ')');
  await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-download-ask button')].find(b => b.textContent === 'Not now').click(); 1`);
  await waitFor(`!document.querySelector('.editor-assistant .ai-download-ask')`, 5000);

  // ---- A9: Check my slides ----
  await evaluate(`[...document.querySelectorAll('.editor [role=tab], .editor-tabs button')].find(b => b.textContent.startsWith('All slides'))?.click(); 1`); await sleep(500);
  await evaluate(`document.querySelector('[data-action="check-deck"]')?.click(); 1`);
  if (await waitFor(`!!document.querySelector('.editor-check-summary')`, 20000)) {
    const sum = await evaluate(`(s => ({ text: s.textContent, good: s.classList.contains('is-good') }))(document.querySelector('.editor-check-summary'))`);
    check(!(sum.good && /example texts|unfinished/.test(sum.text)) && !/^No problems, \d+ slides? with example texts/.test(sum.text), 'ai265b: A9 a green "No problems" while example texts are left: ' + JSON.stringify(sum));
  } else problems.push('ai265b: A9 Check my slides showed no summary');
  // ---- A8 and A14: Ready to present with a talk length of 60 minutes ----
  await evaluate(`(i => { if (i) { i.value = '60'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } })(document.querySelector('[data-tool-field="talkMinutes"]')); 1`); await sleep(300);
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(300);
  await call('Input.insertText', { text: 'Ready to present' }); await sleep(600);
  await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
  if (await waitFor(`!!document.querySelector('.editor-ready .editor-ready-summary')`, 15000)) {
    const ready = await evaluate(`(r => ({ time: [...r.querySelectorAll('p.editor-note')].map(p => p.textContent).join(' | '), spread: !!r.querySelector('[data-ready="spread"]'), ring: getComputedStyle(r.querySelector('.editor-ready-summary')).outlineStyle }))(document.querySelector('.editor-ready'))`);
    check(!/Your times fit 60 minutes/.test(ready.time) || /of your 60 minutes/.test(ready.time), 'ai265b: A8 Ready to present says the times fit a talk that is mostly unplanned: ' + JSON.stringify(ready));
    check(/of your 60 minutes are planned/.test(ready.time) ? ready.spread : true, 'ai265b: A8 no Spread button beside the unplanned time: ' + JSON.stringify(ready));
    check(ready.ring === 'none', 'ai265b: A14 the Ready to present heading draws a focus ring: ' + ready.ring);
  } else problems.push('ai265b: Ready to present did not open');
}
