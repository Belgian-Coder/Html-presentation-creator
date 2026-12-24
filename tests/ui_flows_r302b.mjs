// ui_flows part r302b (round 302 B, the power-user review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r302b node tests/ui_flows.mjs).
//   P1 Ctrl+K: "circle" with a shape selected inserts one (the retype choice is second and marked), "star" is Insert a star, "delete" with nothing selected
//      is the greyed Delete (Enter deletes no slide). P2 Ctrl+K finds a slide by the words of its title; Enter opens it, the keyboard on the slide area.
//   P3 the keyboard is never left on the page: after a palette insert, Delete, F7 then Esc.   P4 Find and replace: Tab from Find reaches Replace with,
//      Ctrl+Alt+Enter replaces all in one undo step.   P5 the keys sheet has the slide list, Ctrl+A, Ctrl+P and the lock key; Ctrl+A, Ctrl+C, Ctrl+X and
//      Ctrl+V in the slide list.   P6 Ctrl+Space keeps elements while Tab moves on; the status bar says how many.   P7 Ctrl+Alt+L locks and unlocks, the
//      locked message has Unlock.   P8 an Esc right after E never closes the editor.   P9 Check my slides never says "No problems" beside a row to look
//      at, and the keyboard goes to the first result's Go.   P10 F7 starts at the open slide.
// The unit tests are tests/palette-ranking.test.mjs and tests/keys-sheet-guide.test.mjs.

/** The part, with the helpers of ui_flows.mjs. */
export async function r302b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, freshPage }) {
  const MOD = { alt: 1, ctrl: 2, shift: 8 };
  const VK = { Enter: 13, Escape: 27, Tab: 9, Delete: 46, ArrowDown: 40, ArrowUp: 38, ArrowRight: 39, F7: 118, ' ': 32 };
  const key = async (name, mods = [], wait = 250, hold = 0) => {   // (hold: Ctrl goes down that many ms before its letter, as people press it)
    const modifiers = mods.reduce((sum, m) => sum + MOD[m], 0);
    const code = name === ' ' ? 'Space' : VK[name] ? name : 'Key' + name.toUpperCase();
    const vk = VK[name] || name.toUpperCase().charCodeAt(0);
    if (hold) { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: MOD.ctrl, key: 'Control', code: 'ControlLeft', windowsVirtualKeyCode: 17 }); await sleep(hold); }
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk });
    await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk });
    await sleep(wait);
  };
  const active = `(e => !e || e === document.body ? 'body' : e.closest('.editor-canvas') && e.matches('.editor-canvas') ? 'canvas' : (e.tagName + '.' + String(e.className).split(' ')[0]))(document.activeElement)`;
  const rows = `[...document.querySelectorAll('.editor-palette .palette-row')].slice(0, 4).map(r => ({ label: r.querySelector('.palette-label').textContent.trim(), off: r.classList.contains('is-disabled') }))`;
  const openPalette = async words => { await key('k', ['ctrl'], 350); await call('Input.insertText', { text: words }); await sleep(450); return evaluate(rows); };
  const slides = `document.querySelectorAll('.editor-slide-list > li[data-index]').length`;
  const shapes = `document.querySelectorAll('.editor-canvas .shape').length`;
  const openSlide = `(document.querySelector('.editor-slide-list li[aria-current="true"], .editor-slide-list li.is-current') || {}).dataset?.index`;
  const openName = `(document.querySelector('.editor-canvas .scene') || { dataset: {} }).dataset.name`;
  const toasts = `[...document.querySelectorAll('.toast')].filter(t => t.getClientRects().length).map(t => t.textContent).join(' | ')`;

  if (!await startEditor(1920, 1080, false)) { problems.push('r302b: the editor did not open'); return; }

  // ---- P1: Ctrl+K ranking ----
  let found = await openPalette('delete');
  check(found[0] && /^Delete/.test(found[0].label) && found[0].off && !/slide/.test(found[0].label), 'r302b P1: "delete" with nothing selected is not the greyed Delete first: ' + JSON.stringify(found));
  const before = await evaluate(slides);
  await key('Enter', [], 600);
  check(await evaluate(slides) === before, 'r302b P1: "delete" + Enter deleted a slide');
  await key('Escape', [], 300);
  found = await openPalette('star');
  check(found[0] && /Insert a star/.test(found[0].label), 'r302b P1: "star" does not put Insert a star first: ' + JSON.stringify(found));
  await key('Escape', [], 300);
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
  await openPalette('Insert a circle'); await key('Enter', [], 900);
  const one = await evaluate(shapes);
  check(await evaluate(active) === 'canvas', 'r302b P3: after a palette insert the keyboard is not on the slide area: ' + await evaluate(active));
  found = await openPalette('circle');
  check(found[0] && /Insert a circle/.test(found[0].label) && found.some(row => /Changes the selection/.test(row.label)), 'r302b P1: with a shape selected "circle" is not Insert first, or the retype row is not marked: ' + JSON.stringify(found));
  await key('Enter', [], 900);
  check(await evaluate(shapes) === one + 1, 'r302b P1: "circle" + Enter with a shape selected did not insert one: ' + JSON.stringify({ one, now: await evaluate(shapes) }));
  found = await openPalette('change to circle');
  check(found[0] && /Shape: .*Circle/.test(found[0].label), 'r302b P1: "change to circle" does not put the retype first: ' + JSON.stringify(found));
  await key('Escape', [], 300);

  // ---- P6: Ctrl+Space keeps elements while Tab moves on ----
  await key('Tab', ['shift'], 300);
  await key(' ', ['ctrl'], 400);
  await key('Tab', [], 300);
  await key(' ', ['ctrl'], 500);
  const picked = await evaluate(`({ boxes: document.querySelectorAll('.editor-group-box').length, status: (document.querySelector('.status-selection') || {}).textContent || '' })`);
  check(picked.boxes === 2 && /2 selected/.test(picked.status), 'r302b P6: Ctrl+Space, Tab, Ctrl+Space did not select two (status says so): ' + JSON.stringify(picked));
  await key('Escape', [], 300);

  // ---- P3: Delete keeps the keyboard on the slide ----
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
  await openPalette('Insert a rectangle'); await key('Enter', [], 900);
  await key('Delete', [], 600);
  check(await evaluate(active) === 'canvas', 'r302b P3: after Delete the keyboard is not on the slide area: ' + await evaluate(active));

  // ---- P7: Ctrl+Alt+L locks and unlocks; the locked message has Unlock ----
  await openPalette('Insert a rectangle'); await key('Enter', [], 900);
  await evaluate(`(() => { const target = document.activeElement || document.body; target.dispatchEvent(new KeyboardEvent('keydown', { key: 'l', code: 'KeyL', ctrlKey: true, altKey: true, modifierAltGraph: true, bubbles: true, cancelable: true })); return 1; })()`);   // (AltGr+L types a letter in Polish: it never locks)
  await sleep(400);
  check(!await evaluate(`!!document.querySelector('.editor-canvas [data-editor-locked]')`), 'r302b P7: AltGr+L locked the shape');
  await key('l', ['ctrl', 'alt'], 500);
  const locked = await evaluate(`!!document.querySelector('.editor-canvas .shape.is-editor-selected[data-editor-locked], .editor-canvas [data-editor-locked] .shape.is-editor-selected')`);
  check(locked && /Ctrl\+Alt\+L/.test(await evaluate(toasts)), 'r302b P7: Ctrl+Alt+L did not lock the shape, or its message names no key: ' + JSON.stringify({ locked, toasts: await evaluate(toasts) }));
  await key('ArrowRight', [], 400);
  const unlockButton = await evaluate(`(b => { if (!b) return false; b.click(); return true; })([...document.querySelectorAll('.toast button')].find(b => /^Unlock$/.test(b.textContent.trim())))`);
  await sleep(400);
  check(unlockButton && !await evaluate(`!!document.querySelector('.editor-canvas [data-editor-locked]')`), 'r302b P7: the locked message had no Unlock that unlocks: ' + JSON.stringify({ unlockButton }));
  await key('Delete', [], 500);

  // ---- P2: a slide by the words of its title ----
  found = await openPalette('words that');
  check(found[0] && /^Go to 6\. Words that hit/.test(found[0].label), 'r302b P2: "words that" does not offer slide 6 first: ' + JSON.stringify(found));
  await key('Enter', [], 900);
  check(await evaluate(`(document.querySelector('.editor-slide-list li[tabindex="0"]') || {}).dataset?.index`) === '5' && await evaluate(active) === 'canvas', 'r302b P2: Enter did not open slide 6 with the keyboard on the slide area: ' + JSON.stringify({ open: await evaluate(openSlide), active: await evaluate(active) }));

  // ---- P10 and P3: F7 starts at the open slide; Esc leaves the keyboard on the slide area ----
  await key('F7', [], 900);
  const where = await evaluate(`(document.querySelector('.editor-spellbar .spell-where') || {}).textContent || ''`);
  check(/^Slide 6\b|\b6 of 27\b|slide 6/i.test(where), 'r302b P10: F7 did not start at the open slide (6): ' + where);
  await key('Escape', [], 500);
  check(await evaluate(active) === 'canvas', 'r302b P3: F7 then Esc left the keyboard on ' + await evaluate(active));

  // ---- P4: Find and replace ----
  await key('h', ['ctrl'], 500);
  await call('Input.insertText', { text: 'Thank' }); await sleep(400);
  await key('Tab', [], 300);
  const field = await evaluate(`(document.activeElement || {}).dataset?.findField || ''`);
  check(field === 'replace', 'r302b P4: Tab from Find did not reach Replace with: ' + field);
  await call('Input.insertText', { text: 'Thanks' }); await sleep(300);
  await key('Enter', ['ctrl', 'alt'], 800);
  const replaced = await evaluate(`({ count: (document.querySelector('.editor-find-count') || {}).textContent || '', toast: ${toasts} })`);
  check(/replaced/i.test(replaced.toast), 'r302b P4: Ctrl+Alt+Enter did not replace all: ' + JSON.stringify(replaced));
  await key('Escape', [], 400);
  const changed = `[...document.querySelectorAll('.editor-slide-list li')].filter(li => /Thanks/.test(li.getAttribute('aria-label') || li.textContent)).length`;
  const after = await evaluate(changed);
  await key('z', ['ctrl'], 900);
  check(after > 0 && await evaluate(changed) === 0, 'r302b P4: one Ctrl+Z did not take the whole replace back: ' + JSON.stringify({ after, now: await evaluate(changed) }));

  // ---- P5: the keys sheet and the slide list keys ----
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
  await key('?', [], 700);
  const sheet = await evaluate(`(s => s ? s.textContent : '')(document.querySelector('.shortcuts-sheet'))`);
  check(/Slide list/.test(sheet) && /Lock or unlock/.test(sheet) && /Print the slides/.test(sheet) && /Select every slide/.test(sheet), 'r302b P5: the keys sheet misses the slide list, lock or print rows');
  await key('Escape', [], 500);
  await evaluate(`document.querySelector('.editor-slide-list li[tabindex="0"]').focus(); 1`); await sleep(200);
  await key('a', ['ctrl'], 500);
  const all = await evaluate(`({ picked: document.querySelectorAll('.editor-slide-list li.is-picked').length, total: ${slides}, toast: ${toasts} })`);
  check(all.picked === all.total && /27 slides selected/.test(all.toast), 'r302b P5: Ctrl+A in the slide list did not select every slide: ' + JSON.stringify(all));
  await key('Escape', [], 400);
  await evaluate(`document.querySelector('.editor-slide-list li[tabindex="0"]').focus(); 1`); await sleep(200);
  const count = await evaluate(slides);
  await key('c', ['ctrl'], 400);
  await key('v', ['ctrl'], 900);
  check(await evaluate(slides) === count + 1, 'r302b P5: Ctrl+C, Ctrl+V in the slide list did not paste a slide: ' + JSON.stringify({ count, now: await evaluate(slides), toast: await evaluate(toasts) }));
  await key('x', ['ctrl'], 900);
  check(await evaluate(slides) === count, 'r302b P5: Ctrl+X in the slide list did not cut the slide');
  await key('z', ['ctrl'], 900);
  const uncut = await evaluate(slides);
  await key('z', ['ctrl'], 900);
  check(uncut === count + 1 && await evaluate(slides) === count, 'r302b P5: the cut and the paste are not one undo step each: ' + JSON.stringify({ count, uncut, now: await evaluate(slides) }));

  // (loop round 12: the same after a click on a slide, which leaves the keyboard on the page)
  const clickSlide = async at => {
    const spot = await evaluate(`(e => { e.scrollIntoView({ block: 'center', behavior: 'instant' }); const b = e.getBoundingClientRect(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; })(document.querySelectorAll('.editor-slide-list > li[data-index]')[${at}])`);
    for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: spot.x, y: spot.y, button: 'left', clickCount: 1 });
    check(await waitFor(`${openName} === document.querySelectorAll('.editor-slide-list > li[data-index]')[${at}].dataset.name || document.querySelectorAll('.editor-slide-list > li[data-index]')[${at}].matches('.is-selected')`, 3000), 'r302b P5: a click did not open slide ' + (at + 1));
  };
  await clickSlide(1);
  const moved = await evaluate(openName);
  await key('x', ['ctrl'], 300, 150);
  check(await waitFor(`${slides} === ${count - 1}`, 3000), 'r302b P5: Ctrl+X after a click on a slide did not cut it');
  await clickSlide(2);
  await key('v', ['ctrl'], 300, 150);
  check(await waitFor(`${slides} === ${count} && ${openName} === ${JSON.stringify(moved)}`, 3000), 'r302b P5: Ctrl+V after a click on a slide did not paste the cut slide with its name: ' + JSON.stringify({ moved, now: await evaluate(openName), toast: await evaluate(toasts) }));
  await key('d', ['ctrl'], 300);
  check(await waitFor(`${slides} === ${count + 1}`, 3000), 'r302b P5: Ctrl+D right after did not duplicate the slide');
  for (const left of [count, count - 1, count]) { await key('z', ['ctrl'], 300); check(await waitFor(`${slides} === ${left}`, 3000), 'r302b P5: Undo does not take these steps back one by one: ' + left); }

  // ---- P9: Check my slides ----
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
  await openPalette('Check my slides'); await key('Enter', [], 600);
  await waitFor(`!!document.querySelector('.editor-check-summary')`, 15000); await sleep(800);
  const result = await evaluate(`({ summary: document.querySelector('.editor-check-summary').textContent.trim(), rows: [...document.querySelectorAll('.editor-check-item')].map(r => r.className), active: ${active}, go: !!(document.activeElement && document.activeElement.matches('[data-action="check-go"]')) })`);
  const looks = result.rows.some(name => /is-(heavy|eye|empty|captions|narration|translation)/.test(name));
  check(!(looks && /^No problems/.test(result.summary)), 'r302b P9: Check my slides says "No problems" next to a row to look at: ' + result.summary);
  check(result.go || !result.rows.some(name => /is-go/.test(name)), 'r302b P9: the keyboard is not on the first result\'s Go: ' + JSON.stringify(result));

  // ---- P8: an Esc right after E never closes the editor ----
  if (await freshPage()) {
    await evaluate(`try { localStorage.removeItem('presentation-editor.toured'); localStorage.setItem('presentation-editor.mode', 'full'); } catch (e) {} document.body.focus(); 1`);
    await press('e');
    await waitFor(`!!document.querySelector('.editor-bar') && !document.querySelector('.editor').hidden`, 30000);
    await key('Escape', [], 600);
    const open = await evaluate(`!!document.querySelector('.editor') && !document.querySelector('.editor').hidden`);
    const said = /Esc again/i.test(await evaluate(toasts)), welcomeShown = await evaluate(`!!document.querySelector('.editor-welcome')`);
    check(open && (said || !welcomeShown), 'r302b P8: an Esc right after E closed the editor, or left it with no sign: ' + JSON.stringify({ open, said, welcomeShown, toasts: await evaluate(toasts) }));
    await sleep(1500);
    check(!await evaluate(`!!document.querySelector('.editor-welcome')`), 'r302b P8: the Welcome came over the editor after the Esc');
  } else problems.push('r302b P8: the page did not start');
}
