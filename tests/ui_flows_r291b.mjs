// ui_flows part r291b (round 291, fixer B, the AI review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r291b node tests/ui_flows.mjs).
//   F4 while Download / Not now waits, "delete slide 2" runs at once and takes the card away; "add a slide after this one" opens + New slide (no model).
//   F3 "undo" twice takes back two plain commands, newest first.   F5 the outline preview numbers only its own rows (a thumbnail's points are no slides).
//   F7 the From my notes tile keeps its words inside at 1366, 1100 and 900 px.   F8 a fresh talk from notes shows and suggests its own file name at its first save.
//   G3 a user's own Presentation.html is no example.   G2 the download fallback names the downloaded file.   G1 the file a fresh talk is saved into is the one Save writes into (no save window the second time).
// The unit tests are tests/ai-291.test.mjs.

/** A stand-in Prompt API that stays 'downloadable': no model is set up. */
const FAKE_291 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r291b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_291 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  const logText = `document.querySelector('.editor-assistant .ai-log').textContent`;
  const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
  const enter = () => evaluate(`document.querySelector('.editor-assistant textarea').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true })); 1`);
  const ask = async text => { await waitFor(`!document.querySelector('.editor-assistant [data-ai="ask"]').disabled`, 8000); await type(text); await enter(); await sleep(500); };
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(800); };
  const count = `document.querySelectorAll('.editor-slide-list > li').length`;
  const steps = `Number(document.querySelector('.editor').dataset.undoSteps || 0)`;
  const card = `!!document.querySelector('.editor-assistant .ai-download-ask')`;
  if (!await startEditor(1366, 800, false, page, 'title')) { problems.push('r291b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('r291b: the AI assistant did not open'); return; }
  await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);

  // ---- F4: an instant command while the download card waits ----
  await ask('Rewrite this slide to be shorter');
  if (!await waitFor(card, 15000)) problems.push('r291b F4: no download card for a rewrite: ' + await evaluate(said));
  else {
    const before = await evaluate(count), field = await evaluate(`(t => ({ disabled: t.disabled, shown: t.getClientRects().length > 0 }))(document.querySelector('.editor-assistant textarea'))`);
    check(!field.disabled && field.shown, 'r291b F4: the ask field takes no words while the card waits: ' + JSON.stringify(field));
    await ask('delete slide 2');
    await waitFor(`!${card} && ${count} === ${before - 1}`, 8000);
    const after = await evaluate(`({ card: ${card}, count: ${count}, said: ${said}, log: ${logText} })`);
    check(!after.card && after.count === before - 1 && /slide 2/i.test(after.said + after.log), 'r291b F4: "delete slide 2" did not run at once and take the card away: ' + JSON.stringify({ before, after }));
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-assistant [data-ai-command-undo]')); 1`); await sleep(700);
    check(await evaluate(count) === before, 'r291b F4: the panel\'s Undo did not bring slide 2 back');
  }
  await ask('Rewrite this slide to be shorter');
  if (await waitFor(card, 15000)) {
    await ask('add a slide after this one');
    const added = await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-find')`, 8000);
    const state = await evaluate(`({ card: ${card}, said: ${said} })`);
    check(added && !state.card && /Pick a layout/.test(state.said), 'r291b F4: "add a slide after this one" did not open + New slide and take the card away: ' + JSON.stringify(state));
    await key('Escape', 'Escape', 27); await sleep(500);
  } else problems.push('r291b F4: no second download card: ' + await evaluate(said));

  // ---- F3: "undo" twice ----
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-assistant [data-ai="close"]')); 1`); await sleep(300);
  if (!await openPanel()) problems.push('r291b F3: the AI assistant did not open again');
  const start = { count: await evaluate(count), steps: await evaluate(steps) };
  await ask('Hide slide 3'); await waitFor(`/Hid slide 3/.test(${said} + ${logText})`, 6000);
  await ask('Duplicate slide 2'); await waitFor(`${count} === ${start.count + 1}`, 6000);
  await ask('undo'); await waitFor(`/^Undone/.test(${said})`, 6000);
  const first = await evaluate(`({ said: ${said}, count: ${count}, skipped: !!document.querySelectorAll('.editor-slide-list > li')[2]?.matches('.is-skip, .is-skipped, [data-skip]') })`);
  await ask('undo'); await sleep(600);
  const second = await evaluate(`({ said: ${said}, count: ${count}, steps: ${steps} })`);
  check(/Undone/.test(first.said) && first.count === start.count, 'r291b F3: the first "undo" did not take back the copy: ' + JSON.stringify({ start, first }));
  check(/^Undone:.*slide 3 is hidden/i.test(second.said) && second.count === start.count && second.steps === start.steps, 'r291b F3: the second "undo" did not take back the hidden slide: ' + JSON.stringify({ start, second }));
  await ask('undo'); await sleep(500);
  check(/nothing to undo/i.test(await evaluate(said)), 'r291b F3: a third "undo" does not say nothing is left: ' + await evaluate(said));

  // ---- F7: the From my notes tile at three widths ----
  for (const [width, height] of [[1366, 768], [1100, 720], [900, 700]]) {
    if (!await startEditor(width, height, false, page, 'title')) { problems.push('r291b F7: the editor did not open at ' + width); continue; }
    await command('New presentation');
    if (!await waitFor(`!!document.querySelector('.starter-tile.is-notes')`, 6000)) { problems.push('r291b F7: no From my notes tile at ' + width); continue; }
    const tile = await evaluate(`(t => { const info = t.querySelector('.editor-starter-info'), name = t.querySelector('.starter-name'), box = t.getBoundingClientRect(), pad = parseFloat(getComputedStyle(t).paddingRight) || 0;
      const over = e => Math.round(e.getBoundingClientRect().right - (box.right - pad)); return { info: over(info), name: over(name), scroll: info.scrollWidth - info.clientWidth, text: info.textContent, dbg: { tile: [box.left, box.right, t.scrollWidth, t.clientWidth], disp: getComputedStyle(t).display, cols: getComputedStyle(t).gridTemplateColumns, kids: [...t.children].map(k => [k.className, Math.round(k.getBoundingClientRect().width), getComputedStyle(k).minWidth]) } }; })(document.querySelector('.starter-tile.is-notes'))`);
    check(tile.info <= 1 && tile.name <= 1 && tile.scroll <= 1, 'r291b F7: the From my notes tile\'s words run out of it at ' + width + ' px: ' + JSON.stringify(tile));
    await key('Escape', 'Escape', 27);
  }

  // ---- F5 and F8: a talk from notes: the preview's numbers, then the name its first save suggests ----
  if (!await startEditor(1366, 800, false, page, 'title')) { problems.push('r291b F5: the editor did not open'); return; }
  const fileBefore = await evaluate(`document.querySelector('.editor-file > span').textContent`);
  await command('New presentation');
  if (!await waitFor(`!!document.querySelector('.starter-tile.is-notes')`, 6000)) { problems.push('r291b F5: no From my notes tile'); return; }
  await evaluate(`document.querySelector('.starter-tile.is-notes').click(); 1`);
  if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')`, 6000)) { problems.push('r291b F5: From my notes did not open the notes window'); return; }
  const notes = '# Project Aurora\n\n## Why now\n- Customers wait too long\n- Support costs grow\n- Rivals move faster\n\n## The plan\n- One portal\n- Two teams\n- Three months\n\n## Next steps\n- Hire\n- Build\n- Launch';
  await evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(notes)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')); 1`);
  await waitFor(`document.querySelectorAll('.outline-list > li li').length > 0`, 10000);   // (the thumbnails, with their slides' points, are drawn)
  const numbers = await evaluate(`(() => { const rows = [...document.querySelectorAll('.outline-list > li')], nested = [...document.querySelectorAll('.outline-list > li li')];
    return { rows: rows.length, counted: rows.filter(li => /slide/.test(getComputedStyle(li).counterIncrement)).length, nested: nested.length, nestedCounted: nested.filter(li => getComputedStyle(li).counterIncrement !== 'none').length, nestedNumber: nested.filter(li => getComputedStyle(li, '::before').content.includes('counter')).length }; })()`);
  check(numbers.rows >= 4 && numbers.counted === numbers.rows && numbers.nested > 0 && !numbers.nestedCounted && !numbers.nestedNumber, 'r291b F5: the outline preview counts more than its own rows (numbers skip): ' + JSON.stringify(numbers));
  await evaluate(`document.querySelector('.outline-insert').click(); 1`);
  await waitFor(`/Project Aurora/.test(document.querySelector('.editor-canvas section.scene')?.textContent || '')`, 10000); await sleep(800);
  const chip = await evaluate(`(c => ({ text: c.querySelector(':scope > span').textContent, title: c.title }))(document.querySelector('.editor-file'))`);
  check(fileBefore === 'Presentation.html' && chip.text === 'project-aurora.html' && /Save suggests project-aurora\.html/.test(chip.title), 'r291b F8: the status bar does not show the fresh talk\'s own file name: ' + JSON.stringify({ fileBefore, chip }));
  await evaluate(`window.__r291Picked = ''; window.showSaveFilePicker = async options => { window.__r291Picked = options.suggestedName; throw new DOMException('closed', 'AbortError'); }; 1`);
  await evaluate(`document.querySelector('.editor [data-action="save"]').click(); 1`);
  await waitFor(`!!window.__r291Picked`, 8000);
  check(await evaluate(`window.__r291Picked`) === 'project-aurora.html', 'r291b F8: the first save of the fresh talk does not suggest project-aurora.html: ' + await evaluate(`window.__r291Picked`));
  const toasts = `[...document.querySelectorAll('.toast')].filter(t => t.getClientRects().length).map(t => t.textContent).join(' | ')`;
  const clearToasts = () => evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
  const save = () => evaluate(`document.querySelector('.editor [data-action="save"]').click(); 1`);

  // ---- G3: a user's own Presentation.html (no data-sample-deck) is no example: Save suggests its own name and says nothing of an example ----
  await clearToasts();
  await evaluate(`window.__r291Picked = ''; document.getElementById('deck').removeAttribute('data-sample-deck'); document.querySelectorAll('.editor-slide-list > li')[0]?.click(); 1`); await sleep(500);
  const ownChip = await evaluate(`document.querySelector('.editor-file > span').textContent`);
  await save(); await waitFor(`!!window.__r291Picked`, 8000); await sleep(300);
  const own = { chip: ownChip, picked: await evaluate(`window.__r291Picked`), said: await evaluate(toasts) };
  check(own.chip === 'Presentation.html' && own.picked === 'Presentation.html' && !/example/i.test(own.said), 'r291b G3: a user\'s own Presentation.html is still taken for the example: ' + JSON.stringify(own));
  await evaluate(`document.getElementById('deck').setAttribute('data-sample-deck', ''); document.querySelectorAll('.editor-slide-list > li')[0]?.click(); 1`); await sleep(500);

  // ---- G2: the download fallback names the file it downloaded and says this page cannot save into it ----
  await clearToasts();
  await evaluate(`window.__r291Keep = window.showSaveFilePicker; window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; window.__r291Mk = URL.createObjectURL; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
    window.__r291Click = HTMLAnchorElement.prototype.click; const ac = window.__r291Click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download }); else ac.call(this); }; 1`);
  await save();
  await waitFor(`window.__files.length > 0 && /Downloaded/.test(document.querySelector('.editor-status').title)`, 8000);
  const down = await evaluate(`({ files: window.__files.map(f => f.name), status: document.querySelector('.editor-status').title, said: ${toasts} })`);
  check(down.files[0] === 'project-aurora.html' && /project-aurora\.html/.test(down.status) && !/Presentation\.html/.test(down.status), 'r291b G2: the status bar does not name the downloaded file: ' + JSON.stringify(down));
  check(/open project-aurora\.html/i.test(down.said) && !/remembers/i.test(down.said), 'r291b G1: the download fallback does not say plainly that this page cannot save into the downloaded file: ' + JSON.stringify(down));
  await evaluate(`HTMLAnchorElement.prototype.click = window.__r291Click; URL.createObjectURL = window.__r291Mk; 1`);

  // ---- G1: saving the fresh talk to its suggested name makes that file the one Save writes into: the second save opens no save window ----
  await clearToasts();
  await evaluate(`window.__r291Disk = {}; window.__r291Mod = {}; window.__r291Picks = 0; window.__r291Writes = 0; window.__r291Mark = 1;
    window.showSaveFilePicker = async options => { window.__r291Picks++; const name = options.suggestedName; return { kind: 'file', name, queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      getFile: async () => new File([window.__r291Disk[name] || ''], name, { lastModified: window.__r291Mod[name] || 1 }),
      createWritable: async () => { const parts = []; return { write: async x => { parts.push(x); }, close: async () => { window.__r291Disk[name] = await new Blob(parts).text(); window.__r291Mod[name] = Date.now(); window.__r291Writes++; }, abort: async () => {} }; } }; }; 1`);
  await save();
  await waitFor(`window.__r291Writes === 1 && !document.querySelector('.editor').classList.contains('is-saving')`, 10000); await sleep(800);
  const idOf = `((window.__r291Disk['project-aurora.html'] || '').match(/data-deck-id="([^"]+)"/) || [])[1] || ''`;
  const SAVED = `(() => { const d = new DOMParser().parseFromString(window.__r291Disk['project-aurora.html'] || '', 'text/html'); return [...d.querySelectorAll('#stage > section.scene')].map(s => s.dataset.name); })()`;
  const listed = () => evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
  const firstNames = await evaluate(SAVED);
  check(firstNames.length === await listed() && firstNames.length > 0, 'r291b G1: the saved file does not hold the new talk\'s slides (' + firstNames.length + ' saved, ' + await listed() + ' in the editor)');
  const firstSave = await evaluate(`({ picks: window.__r291Picks, writes: window.__r291Writes, id: ${idOf}, chip: document.querySelector('.editor-file > span').textContent, unsaved: document.querySelector('.editor-status').classList.contains('is-unsaved'), mark: window.__r291Mark, said: ${toasts}, title: document.title })`);
  check(firstSave.picks === 1 && firstSave.writes === 1 && firstSave.id && firstSave.chip === 'project-aurora.html' && !firstSave.unsaved && firstSave.mark === 1 && /project-aurora\.html/.test(firstSave.title), 'r291b G1: the first save into project-aurora.html did not make it this talk\'s file: ' + JSON.stringify(firstSave));
  check(/Save now writes into project-aurora\.html/.test(firstSave.said), 'r291b G1: the first save does not say Save now writes into project-aurora.html: ' + JSON.stringify(firstSave.said));
  await clearToasts();
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await evaluate(`(b => { b.dataset.action = 'duplicate-slide'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); })(document.createElement('button'))`);   // (a change the second save must hold)
  await waitFor(`document.querySelectorAll('.editor-slide-list > li').length === ${firstNames.length + 1}`, 4000);
  await key('s', 'KeyS', 83, 2);
  await waitFor(`window.__r291Writes === 2`, 10000); await sleep(600);
  check((await evaluate(SAVED)).length === firstNames.length + 1, 'r291b G1: the second save does not hold the duplicated slide (' + (await evaluate(SAVED)).length + ' saved, ' + await listed() + ' in the editor)');
  const secondSave = await evaluate(`({ picks: window.__r291Picks, writes: window.__r291Writes, id: ${idOf}, dialog: !!document.querySelector('.editor-dialog:not([hidden])'), chip: document.querySelector('.editor-file > span').textContent, mark: window.__r291Mark })`);
  check(secondSave.picks === 1 && secondSave.writes === 2 && secondSave.id === firstSave.id && !secondSave.dialog && secondSave.chip === 'project-aurora.html' && secondSave.mark === 1, 'r291b G1: the secondSave save opened the save window, asked, or gave the file a new deck id: ' + JSON.stringify({ firstSave, secondSave }));
  for (let step = 0; step < 2; step++) { await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(900); }   // (the duplicated slide, then the fresh talk)
  check(await evaluate(`document.querySelector('.editor-file > span').textContent`) === 'Presentation.html', 'r291b F8: after Undo of the fresh talk the file chip does not say Presentation.html again');
}
