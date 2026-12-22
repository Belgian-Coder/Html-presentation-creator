// ui_flows part editor253 (round 253, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor253 node tests/ui_flows.mjs).
//   E1: at 1280x720 and 1366x768 the slide list is a thin list of numbers and pictures beside a 300 px panel; the slide keeps its room. E8: one ⋯ for the slide's actions
//   (in the list's head and at the corner of the slide under the pointer), no row of icons. The feature: + between slides with the mouse (the + New slide window for that gap,
//   the chapter above, one undo step "New slide"), Alt+click (the layout of the slide above at once), the keys (Ctrl+M after, Shift+Ctrl+M before), the Overview, a touch tablet.
//   E2: a new shape keeps off painted boxes. E3: a heading on a full slide goes to a slide of its own (Keep on this slide). E4/E10: the undo words of deleting picked slides.
//   E6: the notes row's height and grip, the Slide tab's notes field folded. E12: the New presentation window fits. E11, E13, E14, E5. E15: Esc after a click in the slide list.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The deck: the sample deck and three slides of one chapter "Chapter A": a slide made from Title and bullet points, three painted boxes, a full list. */
function fixtureOf(page, folder) {
  const box = text => '<div style="background-color: rgba(255, 255, 255, .12); border-radius: 12px; padding: 30px; box-shadow: 0 8px 20px rgba(0, 0, 0, .4)"><p>' + text + '</p></div>';
  const slides = '<section class="scene" data-name="title-bullets-9" data-title="Chapter A"><div class="content"><h2>Made from a layout</h2><ul class="big-list"><li><span>One</span></li><li><span>Two</span></li></ul></div></section>' +
    '<section class="scene" data-name="e253-boxes" data-title="Chapter A"><div class="content"><h2>Painted boxes</h2><div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 40px; margin-top: 40px">' + box('North') + box('South') + box('East') + '</div></div></section>' +
    '<section class="scene" data-name="e253-full" data-title="Chapter A"><div class="content"><h2>A full slide</h2><ul class="big-list">' + Array.from({ length: 9 }, (_, i) => '<li><span>Point number ' + (i + 1) + ' of a long list</span></li>').join('') + '</ul><p style="min-height: 240px">And a long closing paragraph that takes the rest of the room.</p></div></section>';
  const file = join(folder, 'editor253.html');
  writeFileSync(file, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slides + '<!-- ==================== END OF THE SLIDES'));
  return file;
}

/** The part (round 253, the editor), with the helpers of ui_flows.mjs. */
export async function editor253({ call, evaluate, sleep, check, problems, startEditor, folder, page }) {
  const deckFile = fixtureOf(page, folder);
  const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); };
  const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
  const clickAt = async (x, y, modifiers = 0) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y, { modifiers }); await mouse('mouseReleased', x, y, { modifiers }); };
  const rect = selector => evaluate(`(e => e && e.getClientRects().length ? JSON.parse(JSON.stringify(e.getBoundingClientRect())) : null)(${selector})`);
  const state = () => evaluate(`({ count: document.querySelectorAll('.editor-slide-list > li').length, at: [...document.querySelectorAll('.editor-slide-list > li')].findIndex(l => l.classList.contains('is-selected')) + 1,
    steps: Number(document.querySelector('.editor').dataset.undoSteps || 0), dialog: !document.querySelector('.editor-dialog').hidden, name: document.querySelector('.editor-canvas section.scene')?.dataset.name, title: document.querySelector('.editor-canvas section.scene')?.dataset.title })`);
  const indexOf = name => evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].findIndex(li => li.querySelector('[data-name="${name}"]'))`);
  const goTo = async name => { await evaluate(`document.querySelectorAll('.editor-slide-list > li')[${await indexOf(name)}]?.click(); 1`); await sleep(600); };
  const toast = () => evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')`);
  const undo = async () => { await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(800); };
  /** The + of the slide list near the gap after line `index` (0-based): the pointer goes there; its name and box, or null. */
  const gapAfter = async index => {
    const at = await evaluate(`(e => { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.bottom + 2]; })(document.querySelectorAll('.editor-slide-list > li')[${index}])`);
    await sleep(300); await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await sleep(300);
    return evaluate(`(b => b && !b.hidden ? (r => ({ label: b.getAttribute('aria-label'), x: r.x + r.width / 2, y: r.y + r.height / 2, width: r.width, height: r.height }))(b.getBoundingClientRect()) : null)(document.querySelector('.editor-slides .slide-gap-add'))`);
  };
  const pickLayout = async name => { await evaluate(`document.querySelector('.editor-template-grid button[data-action="add-template"][data-template="${name}"]').click(); 1`); await sleep(1100); };

  // 1. E1 and E8: a laptop window shows the slide list as numbers and pictures beside a 300 px panel; one ⋯ for the slide's actions
  for (const [width, height, slideAtLeast] of [[1280, 720, 800], [1366, 768, 880]]) {
    if (!await startEditor(width, height, false, deckFile, 'title-bullets-9')) { problems.push('editor253: the editor did not open at ' + width + 'x' + height); continue; }
    const look = await evaluate(`(() => { const r = s => (e => e && e.getClientRects().length ? e.getBoundingClientRect() : null)(document.querySelector(s)), editor = document.querySelector('.editor');
      const list = r('.editor-slides'), panel = r('.editor-panel'), canvas = r('.editor-canvas'), slide = r('.editor-canvas section.scene'), thumb = r('.editor-slide-list > li.is-selected .editor-thumb'), title = document.querySelector('.editor-slide-list > li .editor-slide-title');
      return { thin: editor.classList.contains('is-thin-list'), folded: editor.classList.contains('left-unpinned'), list: list && Math.round(list.width), left: list && Math.round(list.left), panel: panel && Math.round(panel.width), share: canvas.width / innerWidth, slide: slide && Math.round(slide.width), thumb: thumb && Math.round(thumb.width),
        titleShown: !!title && title.getClientRects().length > 0, label: document.querySelector('.editor-slide-list > li.is-selected').getAttribute('aria-label'), tip: document.querySelector('.editor-slide-list > li.is-selected').title,
        strip: !!document.querySelector('.editor-icon-strip'), bottom: [...document.querySelectorAll('.editor-slide-actions button')].filter(b => b.getClientRects().length).map(b => b.dataset.action), more: (b => b && b.getClientRects().length > 0)(document.querySelector('.editor-dock-head .editor-dock-more')) }; })()`);
    check(look.thin && !look.folded && look.left === 0 && look.list >= 120 && look.list <= 140 && look.panel === 300 && look.thumb >= 80 && !look.titleShown && /Made from a layout/.test(look.label || '') && look.tip === 'Made from a layout',
      'editor253: at ' + width + 'x' + height + ' the slide list is not a thin list of pictures beside a 300 px panel ' + JSON.stringify(look));
    check(look.slide >= slideAtLeast && (width !== 1366 || look.share >= 0.68), 'editor253: at ' + width + 'x' + height + ' the slide lost its room (' + look.slide + ' px wide, ' + Math.round(look.share * 100) + ' percent of the window) ' + JSON.stringify(look));
    check(!look.strip && look.bottom.join() === 'add-slide' && look.more, 'editor253: the slide list still has a row of icons, or no ⋯ in its head ' + JSON.stringify(look));
    if (width === 1366) {
      // the ⋯ in the head: the open slide's menu with every slide action
      await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); 1`); await sleep(500);
      const rows = await evaluate(`[...document.querySelectorAll('.editor-menu:not([hidden]) [data-menu]')].map(b => b.dataset.menu)`);
      check(['add-slide', 'duplicate-slide', 'duplicate-glide', 'change-layout', 'slide-up', 'slide-down', 'slide-move-to', 'overview', 'skip-slide', 'delete-slide'].every(row => rows.includes(row)), 'editor253: the slide list\'s ⋯ does not hold every slide action ' + JSON.stringify(rows));
      await keyDown('Escape', 'Escape', 27); await sleep(300);
      // the ⋯ at the corner of the slide under the pointer
      const other = (await state()).at - 2;   // (the line above the open one: in view)
      await evaluate(`document.querySelectorAll('.editor-slide-list > li')[${other}].scrollIntoView({ block: 'center' }); 1`); await sleep(400);
      const third = await rect(`document.querySelectorAll('.editor-slide-list > li')[${other}].querySelector('.editor-thumb')`);
      await mouse('mouseMoved', third.x + third.width / 2, third.y + third.height / 2, { button: 'none' }); await sleep(300);
      const corner = await rect(`document.querySelector('.editor-slides .slide-row-more:not([hidden])')`);
      check(corner && corner.width >= 24 && corner.height >= 24 && Math.abs(corner.right - (third.right - 4)) <= 2, 'editor253: no ⋯ of 24 px at the corner of the slide under the pointer ' + JSON.stringify({ corner, third }));
      if (corner) {
        await clickAt(corner.x + corner.width / 2, corner.y + corner.height / 2); await sleep(500);
        const opened = await state();
        check(opened.at === other + 1 && await evaluate(`!!document.querySelector('.editor-menu:not([hidden]) [data-menu="slide-up"]')`), 'editor253: the ⋯ of a slide does not open that slide\'s menu ' + JSON.stringify(opened));
        await keyDown('Escape', 'Escape', 27); await sleep(300);
      }
    }
  }
  if (await startEditor(1900, 768, false, deckFile)) check(await evaluate(`!document.querySelector('.editor').classList.contains('is-thin-list')`), 'editor253: at 1900x768 (a slide as large with the names) the slide list is still thin');   // (round 254: thin while it leaves the larger slide)

  // 2. The feature with the mouse, Alt+click and the keys
  if (await startEditor(1366, 768, false, deckFile, 'title-bullets-9')) {
    const first = await indexOf('title-bullets-9');   // (0-based: the gap after it is between first + 1 and first + 2)
    const before = await state();
    let gap = await gapAfter(first);
    check(gap && gap.label === 'New slide between ' + (first + 1) + ' and ' + (first + 2) && gap.width >= 24 && gap.height >= 24, 'editor253: no + of 24 px at the gap the pointer is near ' + JSON.stringify(gap));
    if (gap) {
      await clickAt(gap.x, gap.y); await sleep(900);
      const asked = await state();
      check(asked.dialog && asked.count === before.count, 'editor253: the + between slides does not open + New slide ' + JSON.stringify(asked));
      await pickLayout('template-bullets');
      const added = await state();
      check(added.count === before.count + 1 && added.at === first + 2 && added.title === 'Chapter A' && added.steps === before.steps + 1 && !added.dialog,
        'editor253: + New slide from a gap did not put one slide in that gap, in the chapter above, as one step ' + JSON.stringify({ before, added }));
      await undo();
      const back = await state(), said = await toast();
      check(back.count === before.count && /Undone: New slide, slide \d+\. Ctrl\+Y redoes it\./.test(said), 'editor253: one Undo does not take the new slide back, or its words are not "Undone: New slide, slide N." ' + JSON.stringify({ back, said }));
    }
    // Alt+click: the layout of the slide above at once (title-bullets-9 was made from Title and bullet points)
    gap = await gapAfter(first);
    if (gap) {
      await clickAt(gap.x, gap.y, 1); await sleep(1200);
      const alt = await state();
      check(!alt.dialog && alt.count === before.count + 1 && alt.at === first + 2 && /^title-bullets/.test(alt.name || '') && alt.title === 'Chapter A' && alt.steps === before.steps + 1,
        'editor253: Alt+click on + does not add a slide of the layout above at once ' + JSON.stringify({ before, alt }));
      await keyDown('Escape', 'Escape', 27); await sleep(200); await undo();
    } else problems.push('editor253: no + for Alt+click');
    // the keys: Ctrl+M on a slide of the list adds after it, Shift+Ctrl+M before it
    for (const [modifiers, place, words] of [[2, 2, 'Ctrl+M'], [10, 1, 'Shift+Ctrl+M']]) {
      await goTo('e253-boxes');
      const at = (await state()).at;
      await evaluate(`document.querySelector('.editor-slide-list > li.is-selected').focus(); 1`);
      await keyDown('m', 'KeyM', 77, modifiers); await sleep(800);
      const opened = await state();
      if (!opened.dialog) { problems.push('editor253: ' + words + ' on a slide of the list did not open + New slide'); continue; }
      await pickLayout('template-bullets');
      const made = await state();
      check(made.count === before.count + 1 && made.at === at + place - 1, 'editor253: ' + words + ' on slide ' + at + ' put the new slide at ' + made.at + ' ' + JSON.stringify(made));
      await keyDown('Escape', 'Escape', 27); await sleep(200); await undo();
    }
    check((await state()).count === before.count, 'editor253: the slides added by the keys were not all taken back');
    // the Overview: a + between its tiles too
    await evaluate(`document.querySelector('.editor-dock-head .editor-dock-more').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.editor-menu:not([hidden]) [data-menu="overview"]').click(); 1`); await sleep(1200);
    const open = await evaluate(`[...document.querySelectorAll('.editor-template-grid.is-overview > button[data-name]')].findIndex(b => b.classList.contains('is-selected'))`);
    await sleep(600);   // (the open slide's tile flies into place)
    const tile = open >= 0 ? await rect(`document.querySelectorAll('.editor-template-grid.is-overview > button[data-name]')[${open}]`) : null;
    if (tile) {
      await mouse('mouseMoved', tile.right + 4, tile.y + tile.height / 2, { button: 'none' }); await sleep(300);
      const plus = await evaluate(`(b => b && !b.hidden ? { label: b.getAttribute('aria-label'), width: b.getBoundingClientRect().width } : null)(document.querySelector('.editor-dialog-card > .slide-gap-add'))`);
      check(plus && plus.label === 'New slide between ' + (open + 1) + ' and ' + (open + 2) && plus.width >= 24, 'editor253: the Overview shows no + after the open slide\'s tile ' + JSON.stringify({ open, plus }));
    } else problems.push('editor253: the Overview did not open from the slide list\'s ⋯');
    await keyDown('Escape', 'Escape', 27); await sleep(400);
  } else problems.push('editor253: the editor did not open at 1366x768');

  // 3. A touch tablet held upright: the slide row has a + after the open slide, always, and a tap opens + New slide
  if (await startEditor(820, 1180, true, deckFile, 'title-bullets-9')) {
    const strip = await evaluate(`(b => b && !b.hidden ? (r => ({ label: b.getAttribute('aria-label'), x: r.x + r.width / 2, y: r.y + r.height / 2, width: r.width, height: r.height, open: [...document.querySelectorAll('.editor-filmstrip .film-item')].findIndex(i => i.classList.contains('is-selected')) + 1 }))(b.getBoundingClientRect()) : null)(document.querySelector('.editor-bottom .slide-gap-add'))`);
    check(strip && strip.width >= 24 && strip.height >= 24 && strip.label === 'New slide between ' + strip.open + ' and ' + (strip.open + 1), 'editor253: the tablet\'s slide row has no + after the open slide ' + JSON.stringify(strip));
    if (strip) {
      for (const type of ['touchStart', 'touchEnd']) await call('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: strip.x, y: strip.y }] });
      await sleep(900);
      check((await state()).dialog, 'editor253: a tap on the + of the slide row does not open + New slide');
      await keyDown('Escape', 'Escape', 27); await sleep(400);
    }
  } else problems.push('editor253: the editor did not open on a touch tablet');
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });

  // 4. E2, E3, E4: smart placement keeps off painted boxes; a heading on a full slide goes to a slide of its own; deleting picked slides says so
  if (await startEditor(1600, 900, false, deckFile, 'e253-boxes')) {
    await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await new Promise(r => setTimeout(r, 250)); const head = [...document.querySelectorAll('.menu-sub-head')].find(b => /Shape/i.test(b.textContent)); if (head) head.click(); await new Promise(r => setTimeout(r, 200)); document.querySelector('.editor-menubar-menu [data-command="insert-rect"]').click(); })()`); await sleep(900);
    const covers = await evaluate(`(() => { const shape = [...document.querySelectorAll('.editor-canvas section.scene .shape.is-free')].pop(); if (!shape) return null; const b = shape.getBoundingClientRect();
      return [...document.querySelectorAll('.editor-canvas section.scene .content [style*="background-color"]')].filter(box => { const o = box.getBoundingClientRect(); return Math.min(o.right, b.right) - Math.max(o.left, b.left) > 2 && Math.min(o.bottom, b.bottom) - Math.max(o.top, b.top) > 2; }).length; })()`);
    check(covers === 0, 'editor253: a new shape lies on a painted box of the slide (' + covers + ')');
    await keyDown('Escape', 'Escape', 27); await undo();
    await goTo('e253-full');
    const full = await state();
    await evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await new Promise(r => setTimeout(r, 250)); document.querySelector('.editor-menubar-menu [data-command="insert-heading"]').click(); })()`); await sleep(1400);
    const moved = await state(), said = await toast();
    check(moved.count === full.count + 1 && moved.at === full.at + 1 && /on a new slide/.test(said) && /Keep on this slide/.test(said), 'editor253: a heading inserted on a full slide does not go to a slide of its own with Keep on this slide ' + JSON.stringify({ full, moved, said }));
    await evaluate(`[...document.querySelectorAll('.toast button')].find(b => /Keep on this slide/.test(b.textContent))?.click(); 1`); await sleep(900);
    const kept = await state();
    check(kept.count === full.count && kept.at === full.at, 'editor253: Keep on this slide does not bring the heading back ' + JSON.stringify(kept));
    await undo();
    // E4: two picked slides deleted: Undo names them
    const at = await indexOf('e253-boxes');
    await goTo('title-bullets-9');
    await evaluate(`document.querySelectorAll('.editor-slide-list > li')[${at}].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); 1`); await sleep(500);
    await keyDown('Delete', 'Delete', 46); await sleep(800);
    await undo();
    const words = await toast();
    check(/Undone: Delete 2 slides\. Ctrl\+Y redoes it\./.test(words), 'editor253: the undo of deleting two picked slides does not say "Delete 2 slides" ' + JSON.stringify(words));
  } else problems.push('editor253: the editor did not open at 1600x900');

  // 5. E6, E12, E11, E13, E14, E5 at 1366x768
  if (await startEditor(1366, 768, false, deckFile, 'title-bullets-9')) {
    const status = await evaluate(`({ saved: document.querySelector('.editor-status .status-long').textContent, guides: document.querySelectorAll('.editor-statusbar [data-action^="guide-add"]').length })`);
    check(status.saved === 'Saved' && status.guides === 0, 'editor253: the status bar does not say Saved, or still has the guide buttons ' + JSON.stringify(status));
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="slide"]').click(); 1`); await sleep(400);
    const names = await evaluate(`Object.fromEntries([...document.querySelectorAll('.editor-menubar-menu [data-command]')].map(b => [b.dataset.command, b.querySelector('.menu-label')?.textContent.trim()]))`);
    check(names['add-slide'] === 'New slide' && names['change-layout'] === 'Change layout…', 'editor253: the Slide menu names its actions differently from the buttons ' + JSON.stringify({ add: names['add-slide'], layout: names['change-layout'] }));
    await keyDown('Escape', 'Escape', 27); await sleep(300);
    // E6: the notes row: 18% of the window high, a grip to see, the Slide tab's field folded while it shows
    await keyDown('n', 'KeyN', 78, 3); await sleep(800);
    await evaluate(`document.querySelector('.editor-tabs button[data-tab="slide"]').click(); 1`); await sleep(600);
    const notes = await evaluate(`(() => { const pane = document.querySelector('.editor-notes-pane'), grip = getComputedStyle(document.querySelector('.notes-pane-resize'), '::before'), field = document.querySelector('[data-slide-field="notes"]');
      return { height: Math.round(pane.getBoundingClientRect().height), grip: [grip.width, grip.height, grip.opacity], folded: !!field && !!field.closest('details:not([open])') }; })()`);
    check(notes.height >= Math.round(768 * 0.18) && notes.height <= Math.round(768 * 0.18) + 80 &&   // (round 254, E13: or the room under the slide when that is more)
      notes.grip[0] === '32px' && notes.grip[1] === '4px' && Number(notes.grip[2]) >= 0.5 && notes.folded, 'editor253: the notes row is not 18% high with a grip, or the Slide tab\'s notes field is not folded ' + JSON.stringify(notes));
    await keyDown('n', 'KeyN', 78, 3); await sleep(700);
    check(await evaluate(`(f => !!f && !f.closest('details'))(document.querySelector('[data-slide-field="notes"]'))`), 'editor253: the Slide tab\'s notes field stays folded after the notes row closed');
    // E12 and E11: the New presentation window fits without a scroll; Save as a new file is framed as a button
    for (const [width, height] of [[1366, 768], [1280, 720]]) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(600);
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
      await evaluate(`document.querySelector('.editor-menubar-menu [data-command="new"]').click(); 1`); await sleep(1400);
      const card = await evaluate(`(c => c && { scroll: c.scrollHeight, room: c.clientHeight })(document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-card'))`);
      check(card && card.scroll <= card.room + 1, 'editor253: the New presentation window scrolls at ' + width + 'x' + height + ' ' + JSON.stringify(card));
      if (width === 1366) {
        await evaluate(`document.querySelector('.editor-template-grid .starter-tile')?.click(); 1`); await sleep(900);
        const quiet = await evaluate(`(b => b && { width: getComputedStyle(b).borderTopWidth, color: getComputedStyle(b).borderTopColor })(document.querySelector('.new-how-card.is-quiet'))`);
        check(quiet && quiet.width !== '0px' && !/rgba\(0, 0, 0, 0\)|transparent/.test(quiet.color), 'editor253: Save as a new file looks like plain text ' + JSON.stringify(quiet));
      }
      for (let i = 0; i < 3 && await evaluate(`!document.querySelector('.editor-dialog').hidden`); i++) { await keyDown('Escape', 'Escape', 27); await sleep(400); }
    }
  } else problems.push('editor253: the editor did not open at 1366x768 (second time)');

  // 6. E15: a click in the slide list, then Esc: the editor stays (the first Esc lets go of the list), a second Esc closes an unchanged editor
  if (await startEditor(1600, 900, false, deckFile)) {
    await sleep(3200, true);   // (round 302: in the first 3 s after E (CONFIG.editor.escapeAgainMs) Esc only asks again; startEditor's quiet wait (round 310) can return within them, so E15 starts after them, as a person who looked at the editor first)
    const third = await rect(`document.querySelectorAll('.editor-slide-list > li')[2]`);
    await clickAt(third.x + third.width / 2, third.y + third.height / 2); await sleep(700);
    await keyDown('Escape', 'Escape', 27); await sleep(700);
    const after = await evaluate(`document.getElementById('deck').classList.contains('is-editing')`);
    await keyDown('Escape', 'Escape', 27); await sleep(900);
    const closed = await evaluate(`!document.getElementById('deck').classList.contains('is-editing')`);
    check(after && closed, 'editor253: Esc after a click in the slide list closes the editor at once, or a second Esc does not ' + JSON.stringify({ after, closed }));
  }
}
