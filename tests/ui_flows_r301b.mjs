// ui_flows part r301b (round 301 B, the first-time user's journey): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r301b node tests/ui_flows.mjs).
//   J7 the presenter view's clock line and Start tooltip say what starts the clock.   J2 New presentation in the example: "Create my talk", where the first Save puts it.
//   J1 Rehearse and P with work this tab does not show (a fresh talk not saved; saved into a file of its own): a question first, never the example; the strip names the talk's file.
//   J10 + New slide: Favourites and Recent come after the categories.   J5 a big counted number is typed over on the slide (a key, Ctrl+A), its % kept.
//   J3 the Animate tiles play once when the list opens; an element's own animation gets a mark on the canvas.   J4 Ready to present names each removed text, Undo brings them back.
//   J6 the icon library says "No icon named bee" with words to try.   J8 Share and export: Save audience copy, the smaller-file switch, the saved file's size in the message.
//   Round 301 final fixes: one guard for every way to present (P, F5, F, the bar's Presenter and full-screen buttons, Rehearse, the preview tab's presenter view): a normal file,
//   also with unsaved edits, presents at once; a fresh talk or one in its own file asks first everywhere; Save in the question goes on through the guard; the preview tab
//   closes only when this tab presents, and its question has no "Preview in a new tab". The icon library says nothing while "cal" is on its way to "calendar".
// The unit tests are tests/r301b.test.mjs.
import { quiet } from './quiet.mjs';

/** The part, with the helpers of ui_flows.mjs. */
export async function r301b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, freshPage, send }) {
  const key = async (name, code, vk, modifiers = 0, text) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); if (text) await call('Input.dispatchKeyEvent', { type: 'char', modifiers, key: name, text }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900); };
  const at = selector => evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${selector})`);
  const click = async selector => { const p = await at(selector); if (!p) return false; await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: p[0], y: p[1], button: 'none' }); await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: p[0], y: p[1], button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: p[0], y: p[1], button: 'left', clickCount: 1 }); await sleep(400); return true; };
  const toasts = `[...document.querySelectorAll('.toast')].filter(t => t.getClientRects().length).map(t => t.textContent).join(' | ')`;
  const asked = `(b => b && !b.hidden ? { text: b.querySelector('p').textContent, choices: [...b.querySelectorAll('[data-choice]')].map(c => c.dataset.choice) } : null)(document.querySelector('.draft-ask'))`;
  const answer = async choice => { await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask [data-choice="${choice}"]')); 1`); await sleep(500); };
  const presenterOpen = `!!document.querySelector('.presenter-view')`;
  const f5 = () => key('F5', 'F5', 116);
  const leaveFullscreen = async () => { await evaluate(`document.fullscreenElement ? document.exitFullscreen().then(() => 1, () => 1) : 1`); await sleep(500); };
  const closePresenter = async () => { for (let k = 0; k < 3 && await evaluate(presenterOpen); k++) { await press('Escape'); await sleep(700); } };
  /** The tab a click or key just opened (a page target not in `known`), attached: { id, run(expression), key(name, code, vk) }; null when none came. */
  const pages = async () => (await send('Target.getTargets')).result.targetInfos.filter(t => t.type === 'page').map(t => t.targetId);
  const newTab = async known => {
    let target = null;
    for (let k = 0; k < 40 && !target; k++) { target = (await send('Target.getTargets')).result.targetInfos.find(t => t.type === 'page' && !known.includes(t.targetId)); if (!target) await sleep(250); }
    if (!target) return null;
    const { sessionId } = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result;
    const run = async expression => { const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true, userGesture: true }, sessionId); return r.result?.result?.value; };
    const tabKey = async (name, code, vk) => { await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: name, code, windowsVirtualKeyCode: vk }, sessionId); await send('Input.dispatchKeyEvent', { type: 'keyUp', key: name, code, windowsVirtualKeyCode: vk }, sessionId); await sleep(300); };
    for (let k = 0; k < 60 && !await run(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`); k++) await sleep(250);
    return { id: target.targetId, run, key: tabKey };
  };
  /** In the preview tab: P, then the toast's "Present with presenter view" (it asks this tab). */
  const askFromPreview = async tab => {
    await tab.run(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
    await tab.key('p', 'KeyP', 80); await sleep(400);
    return tab.run(`(b => { if (!b) return false; b.click(); return true; })([...document.querySelectorAll('.toast button')].find(b => /Present with presenter view/.test(b.textContent)))`);
  };
  const FAKE_PICKER = `window.__r301Disk = {}; window.__r301Writes = 0;
    window.showSaveFilePicker = async options => { const name = options.suggestedName; return { kind: 'file', name, queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      getFile: async () => new File([window.__r301Disk[name] || ''], name, { lastModified: 1 }),
      createWritable: async () => { const parts = []; return { write: async x => { parts.push(x); }, close: async () => { window.__r301Disk[name] = await new Blob(parts).text(); window.__r301Writes++; }, abort: async () => {} }; } }; }; 1`;

  // ---- J7: before the first Next the presenter view says what starts the clock, and Start says it is the talk clock ----
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 800, deviceScaleFactor: 1, mobile: false });
  if (await freshPage()) {
    await evaluate(`document.body.focus(); 1`); await press('p');
    if (await waitFor(presenterOpen, 8000)) {
      await sleep(800);
      const clock = await evaluate(`({ pace: (document.querySelector('.presenter-pace') || {}).title || '', start: (document.querySelector('.presenter-pause') || {}).title || '' })`);
      check(/the clock starts when you go to slide 2/.test(clock.pace), 'r301b J7: the pace line does not say when the clock starts: ' + JSON.stringify(clock));
      check(/talk clock/.test(clock.start) && /Rehearse/.test(clock.start), 'r301b J7: Start does not say it starts the talk clock (and where Rehearse is): ' + JSON.stringify(clock));
      await press('Escape'); await sleep(600);
    } else problems.push('r301b J7: P did not open the presenter view');
  } else problems.push('r301b: the page did not start');

  // ---- G1 (final fixes): a normal file with unsaved edits: P, F5, F and the bar's buttons present at once, with no question (the draft strip covers the work) ----
  if (await startEditor(1366, 800, false)) {
    await command('Duplicate slide');
    const dirty = await evaluate(`document.querySelector('.editor-status').classList.contains('is-unsaved')`);
    // the preview tab's presenter view: this tab presents, then the preview closes (never before)
    const known = await pages();
    await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await f5();
    const tab = await newTab(known);
    if (tab) {
      check(await askFromPreview(tab), 'r301b G1: the preview tab has no "Present with presenter view" button');
      const opened = await waitFor(presenterOpen, 8000);
      await sleep(800);
      check(opened && !await evaluate(asked) && !(await pages()).includes(tab.id), 'r301b G1: the preview tab of a normal file did not hand over and close: ' + JSON.stringify({ opened, asked: await evaluate(asked), open: (await pages()).includes(tab.id) }));
      await closePresenter();
      if ((await pages()).includes(tab.id)) await send('Target.closeTarget', { targetId: tab.id }).catch(() => {});
    } else problems.push('r301b G1: F5 in the editor opened no preview tab');
    if (!await evaluate(`!!document.querySelector('.editor').hidden || !document.querySelector('.editor-canvas')`)) {
      await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(700);
      await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask [data-choice="close"]')); 1`); await sleep(1200);
    }
    const strip = await evaluate(`(s => !!s && !!s.getClientRects().length)(document.querySelector('.draft-strip'))`);
    const tries = [];
    for (const [name, start, isOpen] of [['P', () => press('p'), presenterOpen], ['F5', f5, `!!document.fullscreenElement`], ['F', () => press('f'), `!!document.fullscreenElement`],
      ['the Presenter button', () => call('Runtime.evaluate', { expression: `document.getElementById('btnPresenter').click(); 1`, userGesture: true }), presenterOpen], ['the full-screen button', () => call('Runtime.evaluate', { expression: `document.getElementById('btnFullscreen').click(); 1`, userGesture: true }), `!!document.fullscreenElement`]]) {
      await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
      await start(); await sleep(900);
      const question = await evaluate(asked), on = await evaluate(isOpen);
      if (question || !on) tries.push({ name, question, on });
      if (question) await answer('stay');
      await closePresenter(); await leaveFullscreen();
    }
    check(dirty && strip && !tries.length, 'r301b G1: a normal file with unsaved edits did not present at once on P, F5, F and the bar\'s buttons: ' + JSON.stringify({ dirty, strip, tries }));
  } else problems.push('r301b G1: the editor did not open');

  // ---- J2: New presentation in the example: the main card is Create my talk, and its note says where the first Save puts the talk ----
  if (!await startEditor(1366, 800, false)) { problems.push('r301b: the editor did not open at 1366 x 800'); return; }
  await command('New presentation'); await sleep(600);
  const how = await evaluate(`(d => d && { main: d.querySelector('.new-how-card.is-main b')?.textContent, mainIsHere: !!d.querySelector('.new-how-card.is-main.new-here'), note: d.querySelector('.new-here small')?.textContent || '' })(document.querySelector('.editor-dialog:not([hidden])'))`);
  check(how && how.main === 'Create my talk' && how.mainIsHere && /first Save makes it a file of its own/.test(how.note) && /example file stays/.test(how.note), 'r301b J2: the example\'s New presentation does not offer Create my talk with where it is saved: ' + JSON.stringify(how));
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .starter-tile.is-blank')?.click(); 1`); await sleep(400);
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .new-here').click(); 1`); await sleep(1500);
  check(/first Save makes it a file of its own/.test(await evaluate(toasts)), 'r301b J2: starting the talk does not say where its first Save puts it: ' + await evaluate(toasts));

  // ---- J1: Rehearse with a fresh talk not saved: asked first (save, preview, cancel), the example is never rehearsed ----
  await command('Rehearse');
  await waitFor(`!!document.querySelector('.draft-ask')`, 4000);
  const fresh = await evaluate(asked);
  check(fresh && /not saved yet/.test(fresh.text) && /example/.test(fresh.text) && fresh.choices.join() === 'save,preview,stay', 'r301b J1: Rehearse with an unsaved fresh talk did not ask first: ' + JSON.stringify(fresh));
  if (await evaluate(presenterOpen)) { problems.push('r301b J1: Rehearse opened the presenter view on the example'); return; }
  await answer('stay');
  check(await evaluate(`!!document.querySelector('.editor-canvas') && !document.querySelector('.editor').hidden && !${presenterOpen}`), 'r301b J1: Cancel did not keep the editor open');

  // ---- J10: + New slide: Favourites and Recent come after the categories (a first use moves no tab); a big number slide ----
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await key('m', 'KeyM', 77, 2); await sleep(900);
  await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')`, 5000);
  const tabs = await evaluate(`[...document.querySelectorAll('.editor-dialog:not([hidden]) .editor-template-tabs [data-tab]')].map(t => t.dataset.tab)`);
  check(tabs.length > 4 && tabs[0] === 'all' && tabs.slice(-2).join() === 'favourites,recent', 'r301b J10: Favourites and Recent are not the last tabs of + New slide: ' + JSON.stringify(tabs));
  await evaluate(`(i => { i.focus(); i.value = 'one big number'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')); 1`); await sleep(400);
  await key('Enter', 'Enter', 13); if (!(await waitFor(`!!document.querySelector('.editor-canvas section.scene .count-up')`, Math.max(3 * 1500, 2000)) && (await quiet(evaluate, 1500), true))) { problems.push('r301b: + New slide made no big number slide'); return; }
  await click(`document.querySelector('.editor-canvas section.scene h2')`); await sleep(300);
  await call('Input.insertText', { text: 'of bees visit our flowers' }); await sleep(300);
  await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27); await sleep(500);

  // ---- J5: a selected big number is typed over on the slide: a digit starts it, its % stays; Ctrl+A selects its digits (no Select all message) ----
  const number = `document.querySelector('.editor-canvas section.scene .count-up')`;
  await click(number); await sleep(300);
  await key('4', 'Digit4', 52); await call('Input.insertText', { text: '2' }); await sleep(200);
  const typing = await evaluate(`(n => ({ editable: n.isContentEditable, focused: document.activeElement === n, text: n.textContent }))(${number})`);
  await key('Enter', 'Enter', 13); await sleep(700);
  const typed = await evaluate(`(n => ({ to: n.getAttribute('data-to'), text: n.textContent }))(${number})`);
  check(typing.editable && typing.focused && typed.to === '42' && /42\s*%/.test(typed.text), 'r301b J5: typing on a selected big number did not type it over on the slide: ' + JSON.stringify({ typing, typed }));
  await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
  await click(number); await sleep(300);
  await key('a', 'KeyA', 65, 2); await sleep(300);
  const all = await evaluate(`(n => ({ focused: document.activeElement === n, picked: String(getSelection()), said: ${toasts} }))(${number})`);
  check(all.focused && /42/.test(all.picked) && !/Select all picks/.test(all.said), 'r301b J5: Ctrl+A on a big number did not select its digits: ' + JSON.stringify(all));
  await key('Escape', 'Escape', 27); await sleep(400);

  // ---- J3: the Animate tiles play once as the list opens; the chosen animation leaves a mark on the canvas ----
  await click(`document.querySelector('.editor-canvas section.scene .eyebrow')`); await sleep(300);
  await key('Escape', 'Escape', 27); await sleep(300);
  if (!await evaluate(`!!document.querySelector('.editor-quickbar:not([hidden]) [data-action="bar-animate"]')`)) await click(`document.querySelector('.editor-canvas section.scene .eyebrow')`);
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-quickbar:not([hidden]) [data-action="bar-animate"]')); 1`); await sleep(250);
  const wave = await evaluate(`[...document.querySelectorAll('.editor-gallery-menu [data-preset] .gallery-demo i')].filter(i => i.getAnimations().some(a => a.playState === 'running')).length`);
  check(wave > 0, 'r301b J3: no animation tile played when the list opened');
  if (await evaluate(`!!document.querySelector('.editor-gallery-menu [data-preset="bounce-in"]')`)) {
    await evaluate(`document.querySelector('.editor-gallery-menu [data-preset="bounce-in"]').click(); 1`); await sleep(1500);
    const marks = `[...document.querySelectorAll('.editor-overlay > .editor-fx-hint')].map(h => h.textContent).filter(t => /^Bounce in · /.test(t)).join(' | ')`;
    const tabNow = await evaluate(`(t => t ? t.dataset.tab : '')(document.querySelector('.editor-tabs [role="tab"][aria-selected="true"]'))`);
    if (!/animation/.test(tabNow)) check(!await evaluate(marks), 'r301b J3: an animation mark shows while the Animations tab is closed: ' + await evaluate(marks));
    await evaluate(`(t => t && t.click())(document.querySelector('.editor-tabs [data-tab="animations"]')); 1`); await sleep(800);
    const mark = await evaluate(marks);
    check(/Bounce in · (plays with the slide|starts on click \d)/.test(mark), 'r301b J3: the animation chosen has no mark on the canvas with the Animations tab open: ' + JSON.stringify({ mark, tabNow }));
  } else problems.push('r301b J3: the Animate list has no Bounce tile');
  await key('Escape', 'Escape', 27); await sleep(300);

  // ---- J4: Ready to present names each example text it removed, by slide; one button brings them back ----
  await command('Ready to present');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .editor-ready')`, 8000)) {
    const ready = await evaluate(`(w => ({ rows: [...w.querySelectorAll('.editor-ready-removed li')].map(li => li.textContent), undo: !!w.querySelector('[data-ready="undo"]') }))(document.querySelector('.editor-dialog:not([hidden]) .editor-ready'))`);
    check(ready.rows.length > 0 && ready.rows.every(row => /“.+”/.test(row)) && ready.rows.some(row => /The one number to remember|Why it matters/.test(row)) && ready.undo, 'r301b J4: Ready to present does not name the texts it removed: ' + JSON.stringify(ready));
    const before = await evaluate(`document.querySelectorAll('.editor-bar [data-action="undo"]:not([disabled])').length`);
    await evaluate(`document.querySelector('.editor-dialog:not([hidden]) [data-ready="undo"]').click(); 1`); await sleep(1000);
    const back = await evaluate(`({ said: (document.querySelector('.editor-dialog:not([hidden]) .editor-ready') || {}).textContent || '', eyebrow: !!document.querySelector('.editor-canvas section.scene .eyebrow') })`);
    check(before === 1 && /The removed texts are back/.test(back.said) && back.eyebrow, 'r301b J4: Undo in Ready to present did not bring the texts back: ' + JSON.stringify(back));
    await key('Escape', 'Escape', 27); await sleep(400);
  } else problems.push('r301b J4: Ready to present did not open');

  // ---- J6: the icon library: "bee" is no icon, the window says so and offers words to try ----
  await command('Icon from the library');
  if (await waitFor(`!!document.querySelector('[data-icon-search]')`, 5000)) {
    const gridTop = `Math.round(document.querySelector('.icon-results').getBoundingClientRect().top)`;
    const typeIcon = async word => { await evaluate(`(i => { i.value = ${JSON.stringify(word)}; i.dispatchEvent(new Event('input')); })(document.querySelector('[data-icon-search]')); 1`); await sleep(400); return evaluate(`({ miss: document.querySelector('.icon-miss').textContent, top: ${gridTop}, height: Math.round(document.querySelector('.icon-miss').getBoundingClientRect().height) })`); };
    const typing = [];
    for (const word of ['c', 'ca', 'cal', 'cale', 'calendar']) typing.push(Object.assign({ word }, await typeIcon(word)));
    check(typing.every(step => !step.miss) && new Set(typing.map(step => step.top)).size === 1, 'r301b J6: typing "calendar" flashed "No icon named" or moved the grid: ' + JSON.stringify(typing));
    const missStep = await typeIcon('zqxw');
    check(missStep.miss && missStep.top === typing[0].top, 'r301b J6: the "No icon named" line did not show for "zqxw", or moved the grid: ' + JSON.stringify({ missStep, first: typing[0] }));
    await evaluate(`(i => { i.value = 'bee'; i.dispatchEvent(new Event('input')); })(document.querySelector('[data-icon-search]')); 1`); await sleep(500);
    const miss = await evaluate(`({ text: document.querySelector('.icon-miss').textContent, tries: [...document.querySelectorAll('.icon-miss [data-icon-try]')].map(b => b.dataset.iconTry), online: !!document.querySelector('.icon-miss [data-icon-try-online]'), first: document.querySelector('.icon-spacer [data-icon-index="0"]')?.title || document.querySelector('.icon-spacer [data-icon-index="0"]')?.getAttribute('aria-label') || '' })`);
    check(/No icon named “bee”/.test(miss.text) && miss.tries.includes('bug') && miss.tries.includes('flower') && miss.online && !/^beef/.test(miss.first), 'r301b J6: searching "bee" does not say there is none and offer words to try: ' + JSON.stringify(miss));
    await evaluate(`document.querySelector('.icon-miss [data-icon-try="flower"]').click(); 1`); await sleep(400);
    const flower = await evaluate(`({ value: document.querySelector('[data-icon-search]').value, miss: document.querySelector('.icon-miss').textContent })`);
    check(flower.value === 'flower' && !flower.miss, 'r301b J6: a word to try did not search for it: ' + JSON.stringify(flower));
    await key('Escape', 'Escape', 27); await sleep(400);
  } else problems.push('r301b J6: the icon library did not open');

  // ---- J8: Share and export: Save audience copy, the smaller-file switch in plain words, the saved file's name and size ----
  await evaluate(FAKE_PICKER);
  await command('Share and export');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) [data-card="audience"] [data-go]')`, 5000)) {
    const share = await evaluate(`({ go: document.querySelector('[data-card="audience"] [data-go]').textContent.trim(), small: document.querySelector('.share-theme-only').textContent.trim() })`);
    check(share.go === 'Save audience copy' && /^Smaller HTML files/.test(share.small), 'r301b J8: the audience card\'s button or the smaller-file switch is not in plain words: ' + JSON.stringify(share));
    await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); document.querySelector('[data-card="audience"] [data-go]').click(); 1`);
    await waitFor(`window.__r301Writes >= 1`, 15000); await sleep(800);
    const said = await evaluate(toasts);
    check(/Saved \S+\.html \(\d[\d.,]* (KB|MB)\), a copy for viewing/.test(said), 'r301b J8: the audience copy\'s message does not give its name and size: ' + JSON.stringify(said));
  } else problems.push('r301b J8: Share and export did not open');

  // ---- J1: closed with the fresh talk unsaved: P asks first, the presenter view does not open on the example ----
  await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(700);
  await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask [data-choice="close"]')); 1`); await sleep(1200);
  const freshTries = [];
  for (const [name, start] of [['F', () => press('f')], ['the Presenter button', () => call('Runtime.evaluate', { expression: `document.getElementById('btnPresenter').click(); 1`, userGesture: true })], ['the full-screen button', () => call('Runtime.evaluate', { expression: `document.getElementById('btnFullscreen').click(); 1`, userGesture: true })]]) {
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await start(); await sleep(700);
    const question = await evaluate(asked), shown = await evaluate(`${presenterOpen} || !!document.fullscreenElement`);
    if (!question || shown) freshTries.push({ name, question, shown });
    if (question) await answer('stay');
    await closePresenter(); await leaveFullscreen();
  }
  check(!freshTries.length, 'r301b J1: F or a bar button with an unsaved fresh talk did not ask first: ' + JSON.stringify(freshTries));
  await evaluate(FAKE_PICKER);
  await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(600);
  const onPage = await evaluate(asked);
  check(onPage && /example/.test(onPage.text) && onPage.choices.join() === 'save,preview,stay' && !await evaluate(presenterOpen), 'r301b J1: P on the page with an unsaved fresh talk did not ask first: ' + JSON.stringify(onPage));

  // ---- J1: Save in the question saves the talk into a file of its own, then goes on through the guard: this tab keeps the example, so it says to open that file ----
  await answer('save');
  if (await waitFor(`window.__r301Writes >= 1 && !document.querySelector('.editor-status').classList.contains('is-unsaved')`, 15000)) {
    await sleep(600);
    const name = await evaluate(`Object.keys(window.__r301Disk)[0] || ''`);
    check(/open \S+\.html: this tab keeps the example/.test(await evaluate(toasts)), 'r301b J1: the first save of the fresh talk does not say to open its file to present it: ' + await evaluate(toasts));
    await waitFor(`!!document.querySelector('.draft-ask')`, 4000);
    const after = await evaluate(asked);
    check(after && after.text.includes('saved in ' + name) && after.choices.join() === 'preview,stay' && !await evaluate(presenterOpen), 'r301b J1: after Save in the question the guard did not go on (the talk is in its own file now): ' + JSON.stringify({ name, after }));
    if (after) await answer('stay');
    await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(1200);
    const strip = await evaluate(`(s => s && s.getClientRects().length ? { text: s.querySelector('.draft-strip-text').textContent, save: !s.querySelector('[data-draft="save"]').hidden } : null)(document.querySelector('.draft-strip'))`);
    check(strip && strip.text.includes(name) && /This tab shows the example/.test(strip.text) && !strip.save, 'r301b J1: the strip does not say the talk is in its own file: ' + JSON.stringify({ name, strip }));
    await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(600);
    const saved = await evaluate(asked);
    check(saved && saved.text.includes('saved in ' + name) && saved.choices.join() === 'preview,stay' && !await evaluate(presenterOpen), 'r301b J1: P with the talk in its own file did not say to open that file: ' + JSON.stringify(saved));
    await answer('stay');
    check(!await evaluate(presenterOpen), 'r301b J1: OK opened the presenter view on the example');
    // the same question on F5, F and the bar's buttons (one guard)
    const elseTries = [];
    for (const [label, start] of [['F5', f5], ['F', () => press('f')], ['the Presenter button', () => call('Runtime.evaluate', { expression: `document.getElementById('btnPresenter').click(); 1`, userGesture: true })], ['the full-screen button', () => call('Runtime.evaluate', { expression: `document.getElementById('btnFullscreen').click(); 1`, userGesture: true })]]) {
      await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await start(); await sleep(700);
      const question = await evaluate(asked), shown = await evaluate(`${presenterOpen} || !!document.fullscreenElement`);
      if (!question || !question.text.includes('saved in ' + name) || shown) elseTries.push({ label, question, shown });
      if (question) await answer('stay');
      await closePresenter(); await leaveFullscreen();
    }
    check(!elseTries.length, 'r301b J1: with the talk in its own file, F5, F or a bar button did not ask first: ' + JSON.stringify(elseTries));
    // the preview tab asks this tab: the question has no "Preview in a new tab" (no loop), and the preview stays open
    await evaluate(`document.body.focus(); 1`); await press('p'); await sleep(600);
    const known = await pages();
    await call('Runtime.evaluate', { expression: `(b => b && b.click())(document.querySelector('.draft-ask [data-choice="preview"]')); 1`, userGesture: true }); await sleep(500);
    const tab = await newTab(known);
    if (tab) {
      await evaluate(`document.querySelectorAll('.draft-ask').forEach(b => b.remove()); 1`);
      check(await askFromPreview(tab), 'r301b J1: the preview tab has no "Present with presenter view" button');
      await waitFor(`!!document.querySelector('.draft-ask')`, 5000); await sleep(500);
      const fromPreview = await evaluate(asked);
      check(fromPreview && fromPreview.choices.join() === 'stay' && (await pages()).includes(tab.id) && !await evaluate(presenterOpen), 'r301b J1: the preview tab\'s request offered a preview again, closed the preview or presented the example: ' + JSON.stringify({ fromPreview, open: (await pages()).includes(tab.id) }));
      if (fromPreview) await answer('stay');
      await sleep(400);
      check((await pages()).includes(tab.id), 'r301b J1: OK closed the preview tab');
      await send('Target.closeTarget', { targetId: tab.id }).catch(() => {});
    } else problems.push('r301b J1: Preview in a new tab opened no tab');
  } else problems.push('r301b J1: the fresh talk was not saved into its own file');
}
