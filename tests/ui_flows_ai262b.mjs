// ui_flows part ai262b (round 262, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai262b node tests/ui_flows.mjs).
//   A1: with no model set up the AI panel renames a slide, adds a note, sets a slide's time and changes the theme (each one undo step, with an Understood as line and Undo);
//       a wish ("rename the slide to something catchier") still asks for the model.
//   A6: New presentation > From my notes: the list, its count and the Make button agree (the title slide is a row).
//   A8: New presentation in a ?lang=nl deck starts with Dutch chosen.

/** A stand-in Prompt API that stays 'downloadable': the model is not set up. */
const FAKE_262 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function ai262b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_262 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  const log = `[...document.querySelectorAll('.editor-assistant .ai-log li')].map(li => li.textContent).join(' | ')`;
  const ask = async (text, ready) => {
    await evaluate(`(t => { t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
    return waitFor(ready, 15000);
  };
  const slide = number => `(s => s && ({ title: s.dataset.title, estimate: s.dataset.estimate, notes: (s.querySelector(':scope > aside.speaker-notes') || {}).textContent || '' }))(document.querySelectorAll('.editor-slide-list > li .editor-thumb section.scene')[${number - 1}])`;
  if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('ai262b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('ai262b: the AI assistant did not open'); return; }
  await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);
  // ---- A1: rename, note, time, theme without a model ----
  const before = await evaluate(slide(2));
  await ask('Rename slide 2 to Prices and plans', `/now called/.test(${log} + ${said})`);
  let now = await evaluate(slide(2));
  check(now.title === 'Prices and plans', 'ai262b: A1 "Rename slide 2" did not set the title: ' + JSON.stringify(now));
  check(/Understood as/.test(await evaluate(log)) || /Rename slide 2/.test(await evaluate(`document.querySelector('.editor-assistant').innerText`)), 'ai262b: A1 no Understood as line for the rename');
  check(!await evaluate(`!!document.querySelector('.editor-assistant .ai-download-ask')`), 'ai262b: A1 the rename offered the model download');
  await evaluate(`document.querySelector('.editor-assistant [data-ai-command-undo]').click(); 1`); await sleep(500);
  now = await evaluate(slide(2));
  check(now.title === before.title, 'ai262b: A1 Undo did not bring the old title back: ' + JSON.stringify({ before, now }));
  await ask('Add a note to slide 2: ask for questions here', `/Added a note/.test(${log} + ${said})`);
  now = await evaluate(slide(2));
  check(/ask for questions here/.test(now.notes), 'ai262b: A1 the note was not added: ' + JSON.stringify(now));
  await ask('Set the time of slide 2 to 2 minutes', `/planned for 120 seconds/.test(${log} + ${said})`);
  now = await evaluate(slide(2));
  check(now.estimate === '120', 'ai262b: A1 the time was not set: ' + JSON.stringify(now));
  await ask('Change the theme to Light', `/The theme is now/.test(${log} + ${said})`);
  check(/Light/.test(await evaluate(log + ' + ' + said)), 'ai262b: A1 the theme command did not say Light: ' + await evaluate(log));
  // ---- a wish needs the model ----
  await ask('Rename slide 2 to something catchier', `!!document.querySelector('.editor-assistant .ai-download-ask')`);
  const wishTitle = await evaluate(slide(2));
  check(!/catchier/i.test(wishTitle.title || ''), 'ai262b: A1 "something catchier" was taken as the new title: ' + JSON.stringify(wishTitle));

  // ---- A6 and A8: New presentation in a ?lang=nl deck ----
  if (!await startEditor(1366, 900, false, page, 'title', '?lang=nl')) { problems.push('ai262b: the nl editor did not open'); return; }
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('k', 'KeyK', 75, 2); await sleep(300);
  await call('Input.insertText', { text: 'New presentation' }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900);
  const chosen = await evaluate(`(c => c ? c.dataset.lang : '')(document.querySelector('.starter-langs [aria-checked="true"], .starter-lang.is-chosen, .starter-lang[aria-checked="true"]'))`);
  check(chosen === 'nl', 'ai262b: A8 New presentation in a ?lang=nl deck did not start with Dutch chosen: ' + chosen);
  await evaluate(`document.querySelector('.starter-tile.is-notes').click(); 1`); await sleep(700);
  await evaluate(`(t => { t.focus(); document.execCommand('insertText', false, '# Part one\\n## First\\n- a\\n- b\\n## Second\\n- c\\n- d\\n# Part two\\n## Third\\n- e\\n- f'); })(document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')); 1`); await sleep(700);
  const outline = await evaluate(`({ summary: document.querySelector('.outline-summary')?.textContent, go: document.querySelector('.outline-insert')?.textContent, rows: document.querySelectorAll('.outline-list > li').length, first: document.querySelector('.outline-list > li b')?.textContent })`);
  const summaryCount = Number((/^(\d+) slide/.exec(outline.summary || '') || [])[1]), goCount = Number((/(\d+)/.exec(outline.go || '') || [])[1]);
  check(summaryCount === goCount && goCount === outline.rows, 'ai262b: A6 the outline count differs: ' + JSON.stringify(outline));
}
