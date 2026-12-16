// ui_flows part r273b (round 273, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r273b node tests/ui_flows.mjs).
//   A8: "what can you do?", "help" and "how do I add a chart?" with no model set up answer at once with chips and show no download card.
//   A3: a Dutch Blank deck keeps no English speaker note.   A4/A5: Ready to present on a one-slide Blank deck offers no delete of the only slide, says "Not yet" and shows no time line.

/** A stand-in Prompt API that stays 'downloadable': the model is not set up. */
const FAKE_273 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r273b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_273 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
  const send = () => evaluate(`document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('r273b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('r273b: the AI assistant did not open'); return; }
  await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);

  // ---- A8: capability and how-to questions never show the download card ----
  for (const request of ['what can you do?', 'help', 'wat kun je?', 'how do I add a chart?']) {
    await type(request); await send(); await sleep(1200);
    const found = await evaluate(`({ download: !!document.querySelector('.editor-assistant .ai-download-ask'), chips: document.querySelectorAll('.editor-assistant .ai-log .ai-chip').length, answer: document.querySelectorAll('.editor-assistant .ai-answer').length, said: ${said} })`);
    check(!found.download && (found.chips >= 2 || found.answer >= 1), 'r273b: A8 "' + request + '" showed a download card, or no chips and no answer: ' + JSON.stringify(found));
  }

  // ---- A3, A4, A5: a Dutch Blank deck ----
  if (!await startEditor(1366, 900, false, page, 'title', '?lang=nl')) { problems.push('r273b: the nl editor did not open'); return; }
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('k', 'KeyK', 75, 2); await sleep(300);
  await call('Input.insertText', { text: 'New presentation' }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900);
  const note = await evaluate(`(n => n ? n.textContent.trim() : null)(document.querySelector('.starter-tile.is-blank aside.speaker-notes'))`);
  check(note === null || !/Welcome the audience/.test(note), 'r273b: A3 the Blank starter keeps the English speaker note: ' + note);
  await evaluate(`document.querySelector('.starter-tile.is-blank').click(); 1`); await sleep(900);
  await evaluate(`document.querySelector('.new-how-card.new-here').click(); 1`); await sleep(1500);
  await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor-dialog button')].find(x => /^(Replace|Start over|Yes|Ja|Oui|Remplacer|Vervang)/i.test(x.textContent.trim()))); 1`); await sleep(1500);
  const left = await evaluate(`(n => n ? n.textContent.trim() : null)(document.querySelector('#deck section.scene aside.speaker-notes'))`);
  check(left === null || !/Welcome the audience/.test(left), 'r273b: A3 the new Blank deck keeps the English speaker note: ' + left);
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('k', 'KeyK', 75, 2); await sleep(300);
  await call('Input.insertText', { text: 'Ready to present' }); await sleep(600); await key('Enter', 'Enter', 13);
  if (await waitFor(`!!document.querySelector('.editor-ready .editor-ready-summary')`, 15000)) {
    const ready = await evaluate(`(r => ({ del: !!r.querySelector('[data-ready="delete-unfinished"]'), notes: [...r.querySelectorAll('p.editor-note')].map(p => p.textContent).join(' | '), button: document.querySelector('.editor-dialog [data-action="close-dialog"]:not(.editor-dialog-x)')?.textContent.trim(), summary: r.querySelector('.editor-ready-summary').textContent, list: [...r.querySelectorAll('.editor-ready-list li')].map(li => li.textContent).join(' | ') }))(document.querySelector('.editor-ready'))`);
    check(/unfinished slide/.test(ready.list), 'r273b: the new Blank deck has no unfinished slide: ' + JSON.stringify(ready));
    check(!ready.del, 'r273b: A4 Ready to present offers to delete the only slide: ' + JSON.stringify(ready));
    check(!/is ready/.test(ready.summary) ? ready.button === 'Not yet' : true, 'r273b: A5 the dialog says Done while something is left: ' + JSON.stringify(ready));
    check(!/times fit|No talk length/.test(ready.notes), 'r273b: A5 a time line shows for an unfinished deck: ' + JSON.stringify(ready));
  } else problems.push('r273b: Ready to present did not open');
}
