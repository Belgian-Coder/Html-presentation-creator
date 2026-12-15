// ui_flows part ai260b (round 260, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai260b node tests/ui_flows.mjs).
//   With no model set up the AI panel shows four instant-command chips and a matching placeholder, and the model card is one line ("Instant commands work without a model")
//   until a request needs the model; Hide this slide / Show this slide (a hidden slide is shown again); "Delete slides 3 and 4" says it cannot and leaves the open slide alone.

/** A stand-in Prompt API that stays 'downloadable': the model is not set up. */
const FAKE_260 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function ai260b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_260 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  const log = `[...document.querySelectorAll('.editor-assistant .ai-log li')].map(li => li.textContent).join(' | ')`;
  const ask = async (text, ready) => {
    await evaluate(`(t => { t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
    return waitFor(ready, 15000);
  };
  const selected = `Number((document.querySelector('.editor-slide-list .is-selected') || { dataset: {} }).dataset.index) + 1`;
  if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('ai260b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('ai260b: the AI assistant did not open'); return; }
  await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);
  const start = await evaluate(`(() => { const p = document.querySelector('.editor-assistant'), shown = s => { const e = p.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0; };
    return { chips: [...p.querySelectorAll('.ai-chip')].map(b => b.textContent), placeholder: p.querySelector('textarea').placeholder, name: shown('.ai-model-name'), state: shown('.ai-model-state'), instant: shown('.ai-model-instant'), setup: shown('.ai-model-setup'), height: Math.round(p.querySelector('.ai-model').getBoundingClientRect().height) }; })()`);
  check(start.chips.length === 4 && /Hide this slide/.test(start.chips.join('|')) && /Plan the times/.test(start.chips.join('|')), 'ai260b: A4 the empty panel has no instant-command chips: ' + JSON.stringify(start.chips));
  check(/hide this slide/i.test(start.placeholder), 'ai260b: A4 the placeholder does not name instant commands: ' + start.placeholder);
  check(!start.name && !start.state && start.instant, 'ai260b: A11 the model card is not one line while no model is needed: ' + JSON.stringify(start));
  check(start.height > 0 && start.height < 60, 'ai260b: A11 the model card is taller than one line: ' + start.height);
  // ---- the chip Hide this slide, then Show this slide on the hidden slide ----
  await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-chip')].find(b => /Hide this slide/.test(b.textContent)).click(); 1`);
  await waitFor(`/hidden/.test(${log} + ${said})`, 8000);
  check(/hidden in the talk/.test(await evaluate(log)), 'ai260b: A4 the chip did not hide the slide: ' + await evaluate(log));
  await ask('Show this slide', `/in the talk again/.test(${log} + ${said})`);
  check(/in the talk again/.test(await evaluate(log + ' + ' + said)), 'ai260b: A5 "Show this slide" on a hidden slide did not show it: ' + await evaluate(log));
  // ---- Delete slides 3 and 4: refused, the open slide stays ----
  const open = await evaluate(selected);
  await ask('Delete slides 3 and 4', `/one slide at a time/.test(${said})`);
  check(await evaluate(selected) === open && !/Opened slide/.test(await evaluate(log)), 'ai260b: A9 "Delete slides 3 and 4" moved the open slide or logged an open: ' + await evaluate(log));
  check(!/Understood as[\s\S]*Understood as/.test(await evaluate(`document.querySelector('.editor-assistant').innerText`)), 'ai260b: A10 Understood as is shown twice');
  // ---- a request that needs the model: the card grows back, the download is offered ----
  await ask('Make the title shorter', `!!document.querySelector('.editor-assistant .ai-download-ask')`);
  const wanted = await evaluate(`(() => { const p = document.querySelector('.editor-assistant'), e = p.querySelector('.ai-model-name'); return p.classList.contains('is-model-wanted') && getComputedStyle(e).display !== 'none'; })()`);
  check(wanted, 'ai260b: A11 the model card stays one line after a request needed the model');
}
