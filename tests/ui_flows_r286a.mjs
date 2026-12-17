// ui_flows part r286a (round 286, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r286a node tests/ui_flows.mjs).
//   F2 New presentation is one window: theme, language, starter, talk length and where (this file or a new file) together.
//   F4 Ctrl+M while typing in a slide's title adds a slide.   F5 a new slide joins the chapter of the slide before it; a section divider starts its own.
//   F1 closing the editor with unsaved work: the question, then a strip "Not saved" with Back to my changes and Discard; the page shows the file's
//      theme while the work waits, the work's theme comes back with it; Discard brings the file back (no draft is offered again).

/** The part, with the helpers of ui_flows.mjs. */
export async function r286a({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900); };
  const dialogTitle = () => evaluate(`(d => d ? d.querySelector('h2, h3, .editor-dialog-title')?.textContent.trim() : null)(document.querySelector('.editor-dialog:not([hidden])'))`);
  const pickLayout = async words => {   // (the + New slide window is open: its search finds the layout, Enter adds it)
    await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')`, 5000);
    await evaluate(`(i => { i.focus(); i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')); 1`); await sleep(400);
    await key('Enter', 'Enter', 13); await sleep(1200);
  };
  const titles = () => evaluate(`(async () => { const out = []; const items = [...document.querySelectorAll('.editor-slide-list > li')];
    for (const li of items) { (li.querySelector('.editor-slide-thumb, button, [data-index]') || li).click(); await new Promise(r => setTimeout(r, 250)); out.push(document.querySelector('.editor-canvas section.scene')?.getAttribute('data-title')); }
    return out; })()`);
  const themeNow = () => evaluate(`document.documentElement.dataset.theme || ''`);

  if (!await startEditor(1366, 800, false)) { problems.push('r286a: the editor did not open at 1366 x 800'); return; }
  const fileSlides = await evaluate(`document.querySelectorAll('#stage > section.scene').length`);
  const themeBefore = await themeNow();

  // ---- F2: New presentation in one window ----
  await command('New presentation');
  const firstTitle = await dialogTitle();
  const one = await evaluate(`(d => d && { tiles: d.querySelectorAll('.starter-tile').length, here: !!d.querySelector('.new-here'), file: !!d.querySelector('.new-file'), minutes: !!d.querySelector('.new-minutes') })(document.querySelector('.editor-dialog:not([hidden])'))`);
  check(one && one.tiles > 2 && one.here && one.file && one.minutes, 'r286a F2: New presentation does not hold the starters, the talk length and both ways to start in one window ' + JSON.stringify(one));
  const otherTheme = await evaluate(`(s => s && s.dataset.theme)([...document.querySelectorAll('.editor-dialog:not([hidden]) .starter-swatch')].find(s => s.getAttribute('aria-checked') !== 'true'))`);
  if (otherTheme) { await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .starter-swatch[data-theme="${otherTheme}"]').click(); 1`); await sleep(300); }
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .starter-tile.is-blank').click(); 1`); await sleep(600);
  check(await dialogTitle() === firstTitle && await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .starter-tile.is-blank[aria-pressed="true"]')`), 'r286a F2: a click on Blank left the New presentation window or did not mark Blank chosen (' + await dialogTitle() + ')');
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .new-here').click(); 1`); await sleep(1500);
  check(await evaluate(`!document.querySelector('.editor-dialog:not([hidden])') && document.querySelectorAll('.editor-slide-list > li').length === 1`), 'r286a F2: Start fresh in this file did not make one blank slide at once');
  check(!otherTheme || await themeNow() === otherTheme, 'r286a F2: the theme chosen in New presentation is not used (' + await themeNow() + ' for ' + otherTheme + ')');

  // ---- F4 and F5: Ctrl+M while typing; each new slide joins the chapter before it ----
  await evaluate(`document.querySelector('.editor-slide-list > li').click(); 1`); await sleep(400);
  await key('m', 'KeyM', 77, 2); await pickLayout('chart');
  for (const words of ['compare', 'quote']) {
    const typing = await evaluate(`!!document.activeElement && document.activeElement.isContentEditable`);
    await call('Input.insertText', { text: 'My words' }); await sleep(300);
    await key('m', 'KeyM', 77, 2); await sleep(600);
    const picker = await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .layout-finder input')`);
    check(typing && picker, 'r286a F4: Ctrl+M while typing in the new slide\'s title did not open + New slide ' + JSON.stringify({ typing, picker }));
    if (!picker) { await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27); await key('m', 'KeyM', 77, 2); }
    await pickLayout(words);
  }
  check(await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`) === 4, 'r286a F4: not 4 slides after three Ctrl+M');
  await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27);
  const after = await titles();
  check(after.length === 4 && after[2] === after[1] && after[3] === after[1], 'r286a F5: added slides do not share the chapter of the slide before them ' + JSON.stringify(after));
  await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].pop().click(); 1`); await sleep(400);
  await key('m', 'KeyM', 77, 2); await pickLayout('section divider');
  const withSection = await titles();
  check(withSection.length === 5 && withSection[4] !== withSection[3], 'r286a F5: a section divider joined the chapter before it ' + JSON.stringify(withSection));

  // ---- F1: close without saving ----
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
  await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(700);
  const asked = await evaluate(`[...document.querySelectorAll('button')].filter(b => b.getClientRects().length && /^Close$/.test(b.textContent.trim()) && !b.closest('.editor-bar')).length`);
  check(asked > 0, 'r286a F1: closing with unsaved work asked nothing');
  await evaluate(`(b => b && b.click())([...document.querySelectorAll('button')].filter(b => b.getClientRects().length && /^Close$/.test(b.textContent.trim()) && !b.closest('.editor-bar')).pop()); 1`); await sleep(1200);
  const strip = await evaluate(`(s => s && s.getClientRects().length ? { text: s.textContent, back: !!s.querySelector('[data-draft="back"]'), save: !!s.querySelector('[data-draft="save"]'), discard: !!s.querySelector('[data-draft="discard"]') } : null)(document.querySelector('.draft-strip'))`);
  check(strip && strip.back && strip.save && strip.discard && /not saved/i.test(strip.text), 'r286a F1: no "Not saved" strip with Back, Save and Discard after closing ' + JSON.stringify(strip));
  check(await themeNow() === themeBefore, 'r286a F1: the page shows the file\'s slides in the unsaved theme (' + await themeNow() + ', file: ' + themeBefore + ')');
  await evaluate(`document.querySelector('.draft-strip [data-draft="back"]').click(); 1`);
  await waitFor(`!!document.querySelector('.editor-canvas') && !document.querySelector('.editor').hidden`, 15000); await sleep(1200);
  check(await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`) === 5 && (!otherTheme || await themeNow() === otherTheme), 'r286a F1: Back to my changes did not bring the 5 slides and their theme back (' + await themeNow() + ')');
  check(await evaluate(`!document.querySelector('.draft-strip') || !document.querySelector('.draft-strip').getClientRects().length`), 'r286a F1: the strip stays while the editor is open');
  await evaluate(`document.querySelector('.editor-bar [data-action="close"]').click(); 1`); await sleep(700);
  await evaluate(`(b => b && b.click())([...document.querySelectorAll('button')].filter(b => b.getClientRects().length && /^Close$/.test(b.textContent.trim()) && !b.closest('.editor-bar')).pop()); 1`); await sleep(1200);
  await evaluate(`document.querySelector('.draft-strip [data-draft="discard"]')?.click(); 1`); await sleep(600);
  await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask [data-choice="discard"]')); 1`); await sleep(1200);
  check(await evaluate(`!document.querySelector('.draft-strip') || !document.querySelector('.draft-strip').getClientRects().length`), 'r286a F1: the strip stays after Discard');
  check(await themeNow() === themeBefore, 'r286a F1: Discard did not keep the file\'s theme');
  await evaluate(`document.body.focus(); 1`); await key('e', 'KeyE', 69);
  await waitFor(`!!document.querySelector('.draft-ask') || (!!document.querySelector('.editor-canvas') && !document.querySelector('.editor').hidden)`, 15000); await sleep(1200);
  check(await evaluate(`!document.querySelector('.draft-ask')`) && await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`) === fileSlides, 'r286a F1: after Discard the editor does not open the file as it is (' + fileSlides + ' slides)');
  await key('Escape', 'Escape', 27);
}
