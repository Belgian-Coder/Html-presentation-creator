// ui_flows part ai269b (round 269, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai269b node tests/ui_flows.mjs).
//   A3: a font, a colour or small talk is answered at once with the menu path, with no download question and no model.
//   A7: a one-language copy marks no number, unit or code ("35 s", "2021", "EN") with the original language.

/** A stand-in Prompt API that stays 'downloadable': the model is not set up. */
const FAKE_269 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function ai269b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_269 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
  const send = () => evaluate(`document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
  if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('ai269b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('ai269b: the AI assistant did not open'); return; }
  await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);

  // ---- A3: said at once, no download question ----
  for (const [request, words] of [['Change the font to Arial', /Theme and colours/], ['Make me a sandwich', /only help with this presentation/], ['Add a picture of a cat', /Picture from this computer/], ['Make the background red', /Slide tab/]]) {
    await type(request); await send();
    await waitFor(`${words}.test(${said})`, 8000).catch(() => null);
    const got = await evaluate(`({ said: ${said}, download: !!document.querySelector('.editor-assistant .ai-download-ask') })`);
    check(words.test(got.said) && !got.download, 'ai269b: A3 "' + request + '" is not answered with its menu path, or asks to download: ' + JSON.stringify(got));
  }

  // ---- A7: a one-language copy marks only real words ----
  const odd = await evaluate(`(() => { const r = window.__deckCopyReceipt({ language: 'nl' }), d = new DOMParser().parseFromString(r.html, 'text/html');
    return [...d.querySelectorAll('#stage [lang]')].filter(e => !/\\p{L}{3}/u.test(e.textContent)).map(e => e.tagName + ':' + e.getAttribute('lang') + ':' + e.textContent.trim().slice(0, 20)); })()`);
  check(odd.length === 0, 'ai269b: A7 a one-language copy marks numbers or codes with a language: ' + JSON.stringify(odd.slice(0, 6)));
}
