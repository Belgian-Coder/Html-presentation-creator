// ui_flows part r258b (round 258, fixer B, the AI panel): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r258b node tests/ui_flows.mjs).
//   A1 "undo" in the ask box presses the panel's Undo (no download question), A2 plain commands for several slides, a swap, a slide copied twice, an open by title (one undo step each),
//   A3 the talk-version line says "shorter, N in all" with the plan's time, A5 the scope row folds while a proposal is listed (a tall window too) and comes back when the ask field is chosen,
//   the feature: "Understood as" under the ask box while typing, with Instant, no model / Needs the AI model, said once by a polite status and not at every key; Enter runs an instant command.

/** The part, with the helpers of ui_flows.mjs. */
export async function r258b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel }) {
  const model = `(() => [...new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html').querySelectorAll('#stage > section.scene')])()`;   // (the slides as the file holds them)
  const names = () => evaluate(`${model}.map(s => s.dataset.name)`);
  const hidden = () => evaluate(`${model}.filter(s => s.hasAttribute('data-skip')).length`);
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const field = '.editor-assistant textarea';
  /** Types the words into the ask field the way a person does (the input events), after clearing it. */
  const type = async (words, pause = 0) => {
    await evaluate(`(t => { t.focus(); t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('${field}')); 1`);
    if (!pause) { await call('Input.insertText', { text: words }); return; }
    for (const letter of words) { await call('Input.insertText', { text: letter }); await sleep(pause); }
  };
  const live = () => evaluate(`(b => b && !b.hidden ? { words: b.querySelector('.ai-live-words').textContent, badge: b.querySelector('.ai-live-badge').textContent, instant: b.querySelector('.ai-live-badge').classList.contains('is-instant') } : null)(document.querySelector('.editor-assistant .ai-live'))`);
  const enter = async () => { await press('Enter'); await sleep(900); };
  const logText = () => evaluate(`document.querySelector('.editor-assistant .ai-log').textContent + ' | ' + document.querySelector('.editor-assistant .ai-progress').textContent`);

  await call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__deckTestHooks = true; 1' });   // (the page's receipt of the file: the slides as they are saved)
  if (!await startEditor(1366, 900, false)) { problems.push('r258b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('r258b: the AI assistant did not open'); return; }
  const start = await names();
  check(start.length >= 8, 'r258b: the example deck has too few slides: ' + start.length);

  // ---- the feature: the line under the ask box while typing ----
  await evaluate(`window.__statusWrites = 0; new MutationObserver(() => { window.__statusWrites++; }).observe(document.querySelector('.editor-assistant .ai-live-status'), { childList: true, characterData: true, subtree: true }); 1`);
  await type('Hide slides 3 to 5', 0);
  await waitFor(`!!document.querySelector('.editor-assistant .ai-live') && !document.querySelector('.editor-assistant .ai-live').hidden`, 3000);
  let line = await live();
  check(line && /Hide slides 3 to 5 in the talk/.test(line.words) && line.badge === 'Instant, no model' && line.instant, 'r258b: feature: the line under the ask box for "Hide slides 3 to 5": ' + JSON.stringify(line));
  check(await evaluate(`document.querySelector('.editor-assistant .ai-live-status').getAttribute('aria-live') === 'polite' && !document.querySelector('.editor-assistant .ai-live').hasAttribute('aria-live')`), 'r258b: feature: the status is polite and the visible line is not a live region of its own');
  await waitFor(`/Understood as .*Hide slides 3 to 5.*Instant, no model/.test(document.querySelector('.editor-assistant .ai-live-status').textContent)`, 4000);
  check(await evaluate(`/Instant, no model/.test(document.querySelector('.editor-assistant .ai-live-status').textContent)`), 'r258b: feature: the status never said the line in words');
  const quietBefore = await evaluate(`window.__statusWrites`);
  await type('Make the title punchier', 25);
  await sleep(2200, true);
  line = await live();
  const writes = await evaluate(`window.__statusWrites`) - quietBefore;
  check(line && line.badge === 'Needs the AI model' && !line.instant, 'r258b: feature: a rewrite is not badged "Needs the AI model": ' + JSON.stringify(line));
  check(writes <= 2, 'r258b: feature: the status spoke at every key (' + writes + ' changes while typing 23 letters)');
  check(await evaluate(`!document.querySelector('.ai-download-ask') && !document.querySelector('.editor-assistant .ai-log .ai-understood')`), 'r258b: feature: typing alone asked the model or drew a conversation line');

  // ---- A2: hide several slides: Enter runs it with no model, one undo step ----
  const stepsBefore = await steps();
  await type('Hide slides 3 to 5'); await sleep(500); await enter();
  check(await hidden() === 3 && !await evaluate(`!!document.querySelector('.ai-download-ask')`), 'r258b: A2 "Hide slides 3 to 5" with Enter did not hide 3 slides (or asked for a download): ' + await hidden() + ' ' + await logText());
  check(await steps() === stepsBefore + 1, 'r258b: A2 hiding three slides is not one undo step: ' + stepsBefore + ' -> ' + await steps());
  check(/Hid slides 3 to 5/.test(await logText()), 'r258b: A2 the panel does not say it: ' + await logText());

  // ---- A1: "undo" presses the panel's Undo ----
  await type('undo'); await sleep(500);
  line = await live();
  check(line && /Undo the last change/.test(line.words) && line.instant, 'r258b: A1 the line for "undo": ' + JSON.stringify(line));
  await enter();
  check(await hidden() === 0 && !await evaluate(`!!document.querySelector('.ai-download-ask')`), 'r258b: A1 "undo" did not bring the slides back or asked for a download: ' + await hidden());
  await type('Undo that'); await enter();
  check(/nothing to undo/i.test(await logText()), 'r258b: A1 "Undo that" with nothing to undo does not say so: ' + await logText());

  // ---- A2: swap two slides (one undo step) and take it back ----
  const order = await names(), s1 = await steps();
  await type('Swap slides 2 and 3'); await sleep(400); await enter();
  const swapped = await names();
  check(swapped[1] === order[2] && swapped[2] === order[1] && swapped.length === order.length, 'r258b: A2 "Swap slides 2 and 3" did not swap: ' + JSON.stringify([order.slice(0, 4), swapped.slice(0, 4)]));
  check(await steps() === s1 + 1, 'r258b: A2 a swap is not one undo step: ' + s1 + ' -> ' + await steps());
  await type('undo'); await enter();
  check(JSON.stringify(await names()) === JSON.stringify(order), 'r258b: A2 "undo" did not put the swapped slides back');

  // ---- A2: a slide twice, to the back, by title ----
  const s2 = await steps();
  await type('Duplicate slide 2 twice'); await sleep(400); await enter();
  check((await names()).length === order.length + 2 && await steps() === s2 + 1, 'r258b: A2 "Duplicate slide 2 twice" did not add two slides in one step: ' + (await names()).length + ' slides, steps ' + s2 + ' -> ' + await steps());
  await type('undo'); await enter();
  await type('Move slide 3 to the back'); await sleep(400); await enter();
  const back = await names();
  check(back[back.length - 1] === order[2], 'r258b: A2 "Move slide 3 to the back" did not put it last: ' + JSON.stringify(back.slice(-2)));
  await type('undo'); await enter();
  const titleOf = await evaluate(`(s => (s.querySelector('h1, h2') || {}).textContent || '')(${model}[4])`);
  if (titleOf.trim()) {
    await type('Go to the ' + titleOf.trim() + ' slide'); await sleep(400); await enter();
    check(/Opened slide 5/.test(await logText()), 'r258b: A2 "Go to the ' + titleOf.trim() + ' slide" did not open slide 5: ' + await logText());
  }

  // ---- A3: the talk version line says "shorter, N in all" with the time of the plan ----
  await type('Make this talk 1 minute shorter'); await sleep(500);
  line = await live();
  check(!line || !/a talk version of/.test(line.words), 'r258b: A3 the line still says "a talk version of -1:00": ' + JSON.stringify(line));
  check(line && /a talk version, 1:00 shorter(, \d+:\d\d in all)?$/.test(line.words), 'r258b: A3 the line does not say "1:00 shorter, N in all": ' + JSON.stringify(line));

  // ---- A5: a proposal is listed: the scope row folds, until the ask field has the keyboard (a tall window too) ----
  const fold = await evaluate(`(p => { p.classList.add('has-proposal'); document.activeElement && document.activeElement.blur();
    const row = p.querySelector('.ai-scope-row'), hiddenNow = getComputedStyle(row).display === 'none';
    document.activeElement && document.activeElement.blur(); p.querySelector('textarea').focus(); const shownFocused = getComputedStyle(row).display !== 'none';
    p.classList.remove('has-proposal', 'is-composing'); document.activeElement && document.activeElement.blur(); return { hiddenNow, shownFocused, height: innerHeight }; })(document.querySelector('.editor-assistant'))`);
  check(fold.hiddenNow && fold.shownFocused && fold.height >= 900, 'r258b: A5 the scope row does not fold while a proposal is listed and open with the keyboard: ' + JSON.stringify(fold));
  await press('Escape'); await sleep(300);
}
