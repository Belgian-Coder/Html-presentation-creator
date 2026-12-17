// ui_flows part r284b (round 284, fixer B, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r284b node tests/ui_flows.mjs).
//   E1 picked slides: Hide footer applies to all, one undo step, with a note.  E2 Change layout on picked slides, one undo step.
//   E5 a checkbox setting found with Ctrl+K is switched.  E6 nudges of another direction start a new undo step.  Strikethrough, superscript and subscript are in the Format menu.

/** The part, with the helpers of ui_flows.mjs. */
export async function r284b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const lines = '.editor-slide-list > li[data-index]';
  const openSlide = i => evaluate(`document.querySelectorAll('${lines}')[${i}].click(); 1`).then(() => sleep(450));
  const footerOff = () => evaluate(`!!document.querySelector('.editor-panel-body [data-slide-field="noFooter"]:checked')`);
  if (!await startEditor(1366, 768, false)) { problems.push('r284b: the editor did not open'); return; }

  // ---- E1: three picked slides ----
  await openSlide(0);
  await evaluate(`(() => { const l = document.querySelectorAll('${lines}'); [1, 2].forEach(i => l[i].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true }))); return 1; })()`); await sleep(500);
  await evaluate(`document.querySelector('.editor [data-tab="slide"]').click(); 1`); await sleep(400);
  const note = await evaluate(`(document.querySelector('[data-picked-note]') || {}).textContent || ''`);
  check(/3 picked slides/.test(note), 'r284b E1: the Slide tab does not say it applies to the 3 picked slides: ' + note);
  const s0 = await steps();
  await evaluate(`document.querySelector('.editor-panel-body [data-slide-field="noFooter"]').click(); 1`); await sleep(500);
  check(await steps() === s0 + 1, 'r284b E1: Hide footer on picked slides is not one undo step: ' + [s0, await steps()]);
  const on = [];
  for (const i of [1, 2]) { await openSlide(i); on.push(await footerOff()); }
  check(on.every(Boolean), 'r284b E1: Hide footer did not reach every picked slide: ' + on);
  await key('z', 'KeyZ', 90, 2);
  check(await steps() === s0, 'r284b E1: one Ctrl+Z did not take Hide footer off the picked slides: ' + [s0, await steps()]);
  const off = [];
  for (const i of [0, 1, 2]) { await openSlide(i); off.push(await footerOff()); }
  check(off.every(value => !value), 'r284b E1: Ctrl+Z left Hide footer on a picked slide: ' + off);

  // ---- E2: Change layout on two picked slides, one undo step ----
  await openSlide(1);
  await evaluate(`(() => { const l = document.querySelectorAll('${lines}'); l[2].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); return 1; })()`); await sleep(400);
  const titles = () => evaluate(`[...document.querySelectorAll('${lines}')].slice(0, 4).map(li => li.className.includes('is-picked') ? 'p' : '-').join('')`);
  const before = await titles();
  const s1 = await steps();
  await evaluate(`document.querySelector('.editor-panel-body [data-action="change-layout"]').click(); 1`); await sleep(700);
  const picked = await evaluate(`(() => { const t = [...document.querySelectorAll('.editor-dialog [data-action="add-template"]')]; const b = t.find(x => x.dataset.template === 'quote') || t[1]; if (!b) return ''; b.click(); return b.dataset.template; })()`); await sleep(1200);
  check(picked && await steps() === s1 + 1, 'r284b E2: Change layout on picked slides is not one undo step: ' + [picked, s1, await steps()]);
  await key('z', 'KeyZ', 90, 2);
  check(await steps() === s1 && before.length === 4, 'r284b E2: one Ctrl+Z did not undo the layout of every picked slide: ' + [s1, await steps()]);

  // ---- E6: arrow nudges in another direction are another undo step ----
  await openSlide(1);
  await evaluate(`document.querySelector('[data-menu-id="insert"]').click(); 1`); await sleep(400);
  await evaluate(`document.querySelector('.editor-menubar-menu [data-command="insert-textbox"]').click(); 1`); await sleep(900);
  await key('Escape', 'Escape', 27);
  await evaluate(`document.activeElement && document.activeElement.blur && document.activeElement.blur(); 1`);
  const n0 = await steps();
  for (const [name, code, vk] of [['ArrowRight', 'ArrowRight', 39], ['ArrowRight', 'ArrowRight', 39], ['ArrowDown', 'ArrowDown', 40]]) await key(name, code, vk);
  check(await steps() - n0 === 2, 'r284b E6: two right nudges and one down nudge are not two undo steps: ' + (await steps() - n0));
  await key('z', 'KeyZ', 90, 2); await key('z', 'KeyZ', 90, 2); await key('z', 'KeyZ', 90, 2);

  // ---- E5: a checkbox setting found with Ctrl+K is switched by Enter ----
  await openSlide(3);
  const e0 = await steps();
  await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
  await key('k', 'KeyK', 75, 2); await sleep(300);
  await call('Input.insertText', { text: 'footer on this slide' }); await sleep(600);
  await key('Enter', 'Enter', 13); await sleep(900);
  check(await steps() === e0 + 1 && await footerOff(), 'r284b E5: a checkbox setting from Ctrl+K was not switched: ' + [e0, await steps(), await footerOff()]);
  await key('z', 'KeyZ', 90, 2);

  // ---- Format menu: strikethrough, superscript, subscript ----
  await evaluate(`document.querySelector('[data-menu-id="format"]').click(); 1`); await sleep(400);
  const menuText = await evaluate(`document.querySelector('.editor-menubar-menu') ? document.querySelector('.editor-menubar-menu').textContent : ''`);
  check(/Strikethrough/.test(menuText) && /Superscript/.test(menuText) && /Subscript/.test(menuText), 'r284b: the Format menu lacks strikethrough, superscript or subscript');
  await key('Escape', 'Escape', 27);
}
