// ui_flows part r280b (round 280, fixer B): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r280b node tests/ui_flows.mjs).
//   E1 a list point: the animation list offers "Whole list, one point per click" (one undo step).   E2 the empty On a click card has "+ Add on a click" in view at 1366x768.
//   E5 Hide slide is in the Slide menu itself.   E7 Slide > Background focuses the colour.   E8 the Print card is called Print or PDF.

/** The part, with the helpers of ui_flows.mjs. */
export async function r280b({ call, evaluate, waitFor, sleep, check, problems, startEditor }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps)`);
  const press = async selector => {
    const at = await evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(document.querySelector(${JSON.stringify(selector)}))`);
    if (!at) return false;
    await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1], button: 'none' });
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: at[0], y: at[1], button: 'left', clickCount: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: at[0], y: at[1], button: 'left', clickCount: 1 });
    await sleep(500); return true;
  };
  const clickSteps = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene li[data-reveal-step]').length`);
  if (!await startEditor(1366, 768, false, undefined, 'next')) { problems.push('r280b: the editor did not open'); return; }

  // ---- E1 / E2: a list point is selected, nothing waits for a click yet ----
  await press('.editor-canvas section.scene li');
  await press('.editor [data-tab="animations"]');
  const card = await evaluate(`(b => { const p = document.querySelector('.editor-panel'), r = b && b.getBoundingClientRect(), q = p && p.getBoundingClientRect(); return b ? { bottom: r.bottom, visible: r.bottom <= Math.min(innerHeight, q.bottom) + 1 && r.top >= q.top - 1, list: !!document.querySelector('.anim-card [data-action="anim-list-clicks"]') } : null; })(document.querySelector('.anim-card [data-action="anim-add-click"]'))`);
  check(card && card.visible, 'r280b E2: "+ Add on a click" is missing or below the fold at 1366x768: ' + JSON.stringify(card));
  check(card && card.list, 'r280b E1: a list point has no One point per click button in the empty On a click card');
  // the picker offers the same
  await press('.editor-panel [data-action="bar-animate"]');
  const picker = await evaluate(`!!document.querySelector('.anim-quick-scope [data-action="anim-list-clicks"]')`);
  check(picker, 'r280b E1: the animation picker does not offer the whole list, one point per click');
  await key('Escape', 'Escape', 27);
  const s0 = await steps(), c0 = await clickSteps();
  await press('.anim-card [data-action="anim-list-clicks"]');
  const c1 = await clickSteps();
  check(c1 >= 2 && c1 > c0 && await steps() === s0 + 1, 'r280b E1: One point per click did not give every point its own click in one undo step: ' + [c0, c1, s0, await steps()]);
  await key('z', 'KeyZ', 90, 2);
  check(await clickSteps() === c0, 'r280b E1: one undo did not take the clicks away');

  // ---- E2: + Add on a click puts the selected point on a click, one undo step ----
  await press('.editor-canvas section.scene li');
  const a0 = await steps();
  await press('.anim-card [data-action="anim-add-click"]');
  check(await clickSteps() === c0 + 1 && await steps() === a0 + 1, 'r280b E2: + Add on a click did not put the point on a click in one undo step: ' + [await clickSteps(), a0, await steps()]);
  await key('z', 'KeyZ', 90, 2);

  // ---- G1: a card grid is not a list; G2: a nested list's points go on clicks, not the outer point ----
  await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'); const g = document.createElement('div'); g.id = 'g1grid'; g.style.cssText = 'position:absolute;left:60px;top:60px;width:500px;display:grid;gap:8px'; g.innerHTML = '<div>one</div><div>two</div><div>three</div>'; s.appendChild(g); const u = document.createElement('ul'); u.id = 'g2outer'; u.style.cssText = 'position:absolute;left:60px;top:300px;width:500px'; u.innerHTML = '<li>outer a<ul id="g2inner"><li>in 1</li><li>in 2</li><li>in 3</li></ul></li><li>outer b</li>'; s.appendChild(u); return 1; })()`);
  await press('#g1grid');
  await press('.editor-panel [data-action="bar-animate"]');
  const gridScope = await evaluate(`[!!document.querySelector('.anim-quick-scope'), !!document.querySelector('.anim-quick-when')]`);
  check(gridScope[1] && !gridScope[0], 'r280b G1: a selected card grid is offered "This point / Whole list": ' + JSON.stringify(gridScope));
  await key('Escape', 'Escape', 27);
  await evaluate(`document.querySelectorAll('.editor-canvas #g1grid, .editor-canvas #g2outer').forEach(e => e.removeAttribute('data-x')); 1`);
  await press('#g2inner');
  await press('.editor [data-tab="animations"]');
  const g2before = await evaluate(`document.querySelectorAll('.editor-canvas #g2inner li[data-reveal-step]').length`);
  await press('.anim-card [data-action="anim-add-click"]');
  const g2 = await evaluate(`({ inner: document.querySelectorAll('.editor-canvas #g2inner li[data-reveal-step]').length, outer: !!document.querySelector('.editor-canvas #g2outer > li[data-reveal-step]') })`);
  check(g2before === 0 && g2.inner >= 1 && !g2.outer, 'r280b G2: + Add on a click with the nested list selected put the outer point on a click: ' + JSON.stringify([g2before, g2]));
  await key('z', 'KeyZ', 90, 2);
  await evaluate(`document.querySelectorAll('.editor-canvas #g1grid, .editor-canvas #g2outer').forEach(e => e.remove()); 1`);

  // ---- G4: with a background picture, Slide > Background focuses the picture control ----
  await evaluate(`document.querySelector('.editor-canvas section.scene').setAttribute('data-asset-background', 'img/none.png'); 1`);
  await evaluate(`document.querySelector('[data-menu-id="slide"]').click(); 1`); await sleep(300);
  await evaluate(`document.querySelector('[data-command="slide-background"]').click(); 1`); await sleep(900);
  const bgPic = await evaluate(`document.activeElement && document.activeElement.getAttribute('data-action')`);
  check(bgPic === 'background-image', 'r280b G4: Slide > Background with a picture does not focus the picture control: ' + bgPic);
  await evaluate(`document.querySelector('.editor-canvas section.scene').removeAttribute('data-asset-background'); 1`);

  // ---- E5, E7: Hide slide in the Slide menu itself; Background focuses the colour ----
  await evaluate(`document.querySelector('[data-menu-id="slide"]').click(); 1`); await sleep(300);
  const hide = await evaluate(`(b => b ? { shown: !!b.getClientRects().length, nested: !!b.closest('[data-submenu], .menu-sub, .menu-submenu') } : null)(document.querySelector('[data-command="slide-skip"]'))`);
  check(hide && hide.shown && !hide.nested, 'r280b E5: Hide slide is not a row of the Slide menu itself: ' + JSON.stringify(hide));
  await evaluate(`document.querySelector('[data-command="slide-background"]').click(); 1`); await sleep(900);
  const bg = await evaluate(`({ field: document.activeElement && document.activeElement.getAttribute('data-tool-field'), label: (l => l ? l.textContent.trim() : '')(document.activeElement && document.activeElement.closest('.editor-field, label')) })`);
  check(bg.field === 'backgroundColor' && /Background colour/.test(bg.label), 'r280b E7: Slide > Background does not focus the labelled colour: ' + JSON.stringify(bg));

  // ---- E8: the Print card says PDF in its name ----
  await evaluate(`document.querySelector('[data-menu-id="file"]').click(); 1`); await sleep(300);
  await evaluate(`(b => b && b.click())([...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent))); 1`); await sleep(900);
  const print = await evaluate(`(h => h ? h.textContent.trim() : '')(document.querySelector('.share-card[data-card="print"] h3'))`);
  check(/PDF/.test(print), 'r280b E8: the Print card name does not mention PDF: ' + JSON.stringify(print));
  await key('Escape', 'Escape', 27);
}
