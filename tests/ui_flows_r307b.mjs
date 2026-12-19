// ui_flows part r307b (round 307, fixer B: the keyboard and screen-reader review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r307b node tests/ui_flows.mjs).
//   B1 the Talk version menu gives the keyboard back to its button on Esc.
//   B2 F7 (Check spelling) says where it is in the live region, and Esc gives the keyboard back to where it began.
//   B3 Tab in the slide area says the element chosen; a heading says "Heading: ...".
//   B4 the two pins and the Less / More buttons of different fields have names of their own.
//   B5 the audience chapter bar's hit area is 24 px high at least (its ticks stay small; Previous, Next and the arrow keys do the same).

/** The part, with the helpers of ui_flows.mjs. */
export async function r307b({ call, evaluate, waitFor, sleep, check, problems, startEditor, page }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(450); };
  const active = () => evaluate(`(e => e.tagName + '|' + (e.getAttribute('aria-label') || '') + '|' + e.className.toString().slice(0, 40))(document.activeElement)`);
  const said = () => evaluate(`document.getElementById('srAnnouncer') ? document.getElementById('srAnnouncer').textContent : ''`);

  if (!await startEditor(1366, 768, false)) { problems.push('r307b: the editor did not open at 1366x768'); return; }

  // ---- B5: the chapter bar (in the page under the editor) ----
  const bar = await evaluate(`(bar => { if (!bar) return null; const after = getComputedStyle(bar, '::after'); return { reach: 10 - parseFloat(after.top) - parseFloat(after.bottom), top: after.top, bottom: after.bottom }; })(document.querySelector('.chapter-bar'))`);
  check(bar && bar.reach >= 14, 'r307b B5: the chapter bar\'s 10 px strip reaches under 24 px high ' + JSON.stringify(bar));

  // ---- B1: the Talk version menu ----
  await evaluate(`document.querySelector('main.editor-canvas, .editor-canvas').focus(); 1`);
  await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(500);
  const open = await evaluate(`!!document.querySelector('.editor-version-menu')`);
  await key('Escape', 'Escape', 27);
  const back = await active();
  check(open && /editor-version-button/.test(back), 'r307b B1: Esc in the Talk version menu does not give the keyboard back to its button ' + JSON.stringify({ open, back }));

  // ---- B4: names ----
  const names = await evaluate(`(() => { const pins = [...document.querySelectorAll('.editor-pin')].map(b => b.getAttribute('aria-label')); const steps = [...document.querySelectorAll('.editor-stepper button')].map(b => b.getAttribute('aria-label')); return { pins, steps }; })()`);
  check(names.pins.length === 2 && names.pins[0] !== names.pins[1] && /Slide list/.test(names.pins[0]) && /Properties/.test(names.pins[1]), 'r307b B4: the two pins sound alike ' + JSON.stringify(names.pins));
  await evaluate(`document.querySelector('.editor-tabs [data-tab="slide"]')?.click(); 1`); await sleep(500);
  const steps = await evaluate(`[...document.querySelectorAll('.editor-stepper button')].filter(b => b.getClientRects().length).map(b => b.getAttribute('aria-label'))`);
  check(steps.length >= 4 && new Set(steps).size === steps.length && steps.every(s => /^(Less|More): \S/.test(s)), 'r307b B4: Less / More of different fields are not told apart ' + JSON.stringify(steps));

  // ---- B3: Tab in the slide area ----
  await evaluate(`(c => { c.tabIndex = -1; c.focus(); })(document.querySelector('.editor-canvas')); 1`);
  const heard = [];
  for (let i = 0; i < 6; i++) { await key('Tab', 'Tab', 9); await sleep(250); heard.push(await said()); }
  check(heard.some(text => /^Heading: \S/.test(text)), 'r307b B3: Tab in the slide area never says "Heading: ..." ' + JSON.stringify(heard));
  check(heard.filter(Boolean).length >= 3, 'r307b B3: Tab in the slide area says little ' + JSON.stringify(heard));

  // ---- B2: F7 ----
  await evaluate(`(c => { c.tabIndex = -1; c.focus(); })(document.querySelector('.editor-canvas')); 1`);
  await key('F7', 'F7', 118); await sleep(300);
  const spell = await evaluate(`({ bar: !!document.querySelector('.editor-spellbar:not([hidden])'), said: document.getElementById('srAnnouncer').textContent })`);
  check(spell.bar && /slide \d+ of \d+/.test(spell.said), 'r307b B2: F7 does not say where the check is ' + JSON.stringify(spell));
  await key('Escape', 'Escape', 27); await sleep(300);
  const after = await evaluate(`({ bar: !!document.querySelector('.editor-spellbar:not([hidden])'), at: document.activeElement.className.toString(), typing: !!document.activeElement.isContentEditable })`);
  check(!after.bar && !after.typing && /editor-canvas/.test(after.at), 'r307b B2: Esc in the spelling check does not give the keyboard back to the slide area ' + JSON.stringify(after));
}
