// ui_flows part r264b (round 264, fixer B, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r264b node tests/ui_flows.mjs).
//   E1: Alt+Arrow with several slides picked moves the group in order, one undo step, the picks stay. E2: Save one language says how many texts are untranslated, with Translate first….
//   E3: Theme and colours… leaves the whole slide in sight at 1366x768. E4: the Check my slides count of untranslated texts equals the Translations window's card.
//   E8: the colour tiles are one height with the grade line in one place. The feature: an arrow or hover on a theme or palette tile shows it on the open slide, Esc puts it back, Enter keeps it as one undo step.

/** The part, with the helpers of ui_flows.mjs. */
export async function r264b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(300); };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900); };
  const menu = (id, row) => evaluate(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); document.querySelector('.editor-menubar [data-menu-id="${id}"]').click(); await wait(350); const b = document.querySelector('.editor-menubar-menu [data-command="${row}"]'); if (!b) return null; b.click(); return 1; })()`);
  const undoSteps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const names = () => evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].map(li => li.textContent.replace(/[\\d\\s]+/g, ' ').trim().slice(0, 40)).join('|')`);
  const bg = () => evaluate(`getComputedStyle(document.querySelector('.editor-canvas .scene')).getPropertyValue('--color-background').trim()`);
  if (!await startEditor(1366, 768, false)) { problems.push('r264b: the editor did not open'); return; }

  // ---- E1: Alt+Arrow moves the picked slides together ----
  const lines = '.editor-slide-list > li[data-index]';
  const before = await names();
  await evaluate(`(() => { const l = document.querySelectorAll('${lines}'); l[0].click(); return 1; })()`); await sleep(500);
  await evaluate(`(() => { const l = document.querySelectorAll('${lines}'); l[1].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); l[2].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); return 1; })()`); await sleep(500);
  const picked = await evaluate(`document.querySelectorAll('${lines}.is-picked').length`);
  check(picked === 3, 'r264b: E1 three slides were not picked: ' + picked);
  const steps0 = await undoSteps();
  await evaluate(`document.querySelector('${lines}[tabindex="0"]').focus(); 1`);
  await key('ArrowDown', 'ArrowDown', 40, 1);
  const moved = await names();
  const was = before.split('|'), now = moved.split('|');
  check(was[3].includes(now[0].slice(0, 20)) && now[1] === was[0] && now[2] === was[1] && now[3] === was[2], 'r264b: E1 Alt+Down did not move the three picked slides together: ' + was.slice(0, 5) + ' -> ' + now.slice(0, 5));
  check(await undoSteps() === steps0 + 1, 'r264b: E1 moving the picked slides is not one undo step');
  check(await evaluate(`document.querySelectorAll('${lines}.is-picked').length`) === 3, 'r264b: E1 the picks ended after the move');
  await key('ArrowUp', 'ArrowUp', 38, 1);
  check(await names() === before, 'r264b: E1 Alt+Up did not bring the group back');
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await key('Escape', 'Escape', 27);

  // ---- E2, E4: Save one language, the count of untranslated texts ----
  await command('Translations');
  const add = async code => {
    await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);
    await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
    await evaluate(`(c => { const s = document.querySelector('.trans-choice'); s.value = [...s.options].map(o => o.value).includes(c) ? c : '__other'; s.dispatchEvent(new Event('change', { bubbles: true })); document.querySelector('.trans-code').value = c; })(${JSON.stringify(code)})`); await sleep(200);
    await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1500);
  };
  if (await evaluate(`!!document.querySelector('.trans')`)) {
    await add('de');
    const card = await evaluate(`[...document.querySelectorAll('.trans-progress li')].map(l => /of (\\d+) texts/.exec(l.textContent)[1]).join()`);
    const listed = await evaluate(`document.querySelectorAll('.trans-row:not([hidden])').length`);
    check(card.split(',').pop() === String(listed), 'r264b: E4 the card of the language shown counts ' + card + ' texts, the table lists ' + listed);
    await key('Escape', 'Escape', 27); await sleep(500);
    if (await evaluate(`!!document.querySelector('.editor-dialog:not([hidden])')`)) await key('Escape', 'Escape', 27);
    await command('Save one language');
    await waitFor(`!!document.querySelector('.saveone-language')`, 6000);
    await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.saveone-language'))`); await sleep(400);
    const note = await evaluate(`(p => ({ shown: !p.hidden, text: p.textContent.trim(), button: !!p.querySelector('button') }))(document.querySelector('.saveone-unfinished'))`);
    check(note.shown && /\d+ of \d+ texts are not translated yet/.test(note.text) && note.text.includes(String(listed)), 'r264b: E2 Save one language does not say what is untranslated: ' + JSON.stringify(note));
    await evaluate(`(s => { s.value = 'nl'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.saveone-language'))`); await sleep(300);
    check(await evaluate(`document.querySelector('.saveone-unfinished').hidden`), 'r264b: E2 a finished language shows the untranslated note');
    await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.saveone-language'))`); await sleep(300);
    await evaluate(`document.querySelector('.saveone-translate').click(); 1`); await sleep(900);
    check(await evaluate(`!!document.querySelector('.trans') && document.querySelector('.trans-progress li.is-current b').textContent === 'Deutsch'`), 'r264b: E2 Translate first… does not open the Translations window on that language');
    await key('Escape', 'Escape', 27); await sleep(500);
    if (await evaluate(`!!document.querySelector('.editor-dialog:not([hidden])')`)) await key('Escape', 'Escape', 27);
  } else problems.push('r264b: no Translations window');

  // ---- E3, E8, feature: Theme and colours… ----
  const steps1 = await undoSteps();
  const start = await bg();
  await menu('format', 'theme-colours'); await sleep(1300);
  const seen = await evaluate(`(() => { const r = document.querySelector('.editor-canvas .scene').getBoundingClientRect(), c = document.querySelector('.settings-card').getBoundingClientRect(); return { right: Math.round(r.right), left: Math.round(r.left), cardLeft: Math.round(c.left), top: Math.round(r.top), bottom: Math.round(r.bottom), cardTop: Math.round(c.top), cardBottom: Math.round(c.bottom), vh: innerHeight }; })()`);
  check(seen.right <= seen.cardLeft && seen.left >= 0, 'r264b: E3 the sheet covers the slide at 1366x768: ' + JSON.stringify(seen));
  const tiles = await evaluate(`[...document.querySelectorAll('.swatch')].map(w => { const r = w.getBoundingClientRect(), b = w.querySelector('small > b'); return [Math.round(r.height), Math.round(b.getBoundingClientRect().top - r.top)]; })`);
  check(new Set(tiles.map(t => t[0])).size === 1 && new Set(tiles.map(t => t[1])).size === 1, 'r264b: E8 the colour tiles differ in height or badge place: ' + JSON.stringify(tiles));
  await key('ArrowRight', 'ArrowRight', 39);
  const shown = await bg(), title = await evaluate(`document.activeElement.title`);
  check(shown !== start, 'r264b: the arrow on the theme tile ' + title + ' did not show it on the slide: ' + start + ' = ' + shown);
  check(await undoSteps() === steps1, 'r264b: a preview was recorded as an undo step');
  await key('Escape', 'Escape', 27); await sleep(700);
  const after = await evaluate(`Math.round(document.querySelector('.editor-canvas .scene').getBoundingClientRect().width)`);
  check(after > seen.right - seen.left, 'r264b: E3 the slide stayed small after Esc closed the sheet: ' + after + ' px, ' + (seen.right - seen.left) + ' beside the sheet');
  check(await bg() === start && await undoSteps() === steps1, 'r264b: Esc did not put the slide back: ' + await bg() + ' vs ' + start);
  await menu('format', 'theme-colours'); await sleep(1300);
  await key('ArrowRight', 'ArrowRight', 39);
  const picked2 = await bg();
  await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(1500);
  check(await bg() === picked2 && picked2 !== start, 'r264b: Enter did not keep the theme: ' + start + ' ' + picked2 + ' ' + await bg());
  await key('Escape', 'Escape', 27); await sleep(900);
  check(await undoSteps() === steps1 + 1, 'r264b: choosing the theme is not one undo step: ' + steps1 + ' -> ' + await undoSteps());
  check(await bg() === picked2, 'r264b: closing the sheet lost the chosen theme');
  await key('z', 'KeyZ', 90, 2); await sleep(900);
  check(await bg() === start, 'r264b: Undo did not bring the theme back: ' + await bg());
  // the slide fills the canvas again after the sheet closed
  const wide = await evaluate(`Math.round(document.querySelector('.editor-canvas .scene').getBoundingClientRect().width)`);
  check(wide > seen.right - seen.left, 'r264b: E3 the slide stayed small after the sheet closed: ' + wide);
}
