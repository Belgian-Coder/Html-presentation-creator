// ui_flows part editor254 (round 254, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor254 node tests/ui_flows.mjs).
//   E1: the slide never gets smaller when the editor window grows (widths 1100 to 2000 px, step 20, at three heights and with the notes row), and the docks stay in sight.
//   The feature: chapters as sections of the slide list (a head with fold, name and count; a tick in a thin list; fold kept, the open slide never folded away; F2 renames,
//   Alt+Shift+↓ and a drag of the head move a chapter, one undo step each; Shift+click on a + starts a chapter). E2, E4, E5, E6, E7, E8, E9, E10, E11, E13, E14 at 1366x768; E3 on a touch tablet.
import { quiet } from './quiet.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The deck: the sample deck and four slides of one chapter "Chapter A" (the second one hidden), then a full slide. */
function fixtureOf(page, folder) {
  const slide = (name, title, words, extra = '') => '<section class="scene" data-name="' + name + '" data-title="' + title + '"' + extra + '><div class="content"><h2>' + words + '</h2><ul class="big-list"><li><span>One point</span></li></ul></div></section>';
  const slides = slide('e254-a1', 'Chapter A', 'First of A') + slide('e254-a2', 'Chapter A', 'Hidden one', ' data-skip') + slide('e254-a3', 'Chapter A', 'Third of A') + slide('e254-a4', 'Chapter A', 'Fourth of A') +
    '<section class="scene" data-name="e254-full" data-title="Full"><div class="content"><h2>A full slide</h2><ul class="big-list">' + Array.from({ length: 9 }, (_, i) => '<li><span>Point number ' + (i + 1) + ' of a long list</span></li>').join('') + '</ul><p style="min-height: 240px">And a long closing paragraph that takes the rest of the room.</p></div></section>';
  const file = join(folder, 'editor254.html');
  writeFileSync(file, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slides + '<!-- ==================== END OF THE SLIDES'));
  return file;
}

/** The part (round 254, the editor), with the helpers of ui_flows.mjs. */
export async function editor254({ waitFor, call, evaluate, sleep, check, problems, startEditor, folder, page }) {
  const keyDown = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); };
  // 1. E1: widths 1100 to 2000 px at three heights: the slide's width never goes down, the slide list and the panel stay pinned
  for (const [height, notes] of [[768, false], [900, false], [1080, false], [900, true]]) {
    if (!await startEditor(1100, height, false)) { problems.push('editor254: the editor did not open at 1100x' + height); continue; }
    if (notes) { await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await keyDown('n', 'KeyN', 78, 3); check(await waitFor(`document.querySelector('.editor').classList.contains('has-notes-pane')`, Math.max(3 * 700, 2000)),  'editor254: Ctrl+Alt+N did not open the notes under the slide'); await quiet(evaluate, 700); }
    let before = null;
    const rows = [];
    for (let width = 1100; width <= 2000; width += 20) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(160);
      const measure = () => evaluate(`(() => { const r = s => (e => e && e.getClientRects().length ? e.getBoundingClientRect() : null)(document.querySelector(s)), editor = document.querySelector('.editor');
        const slide = r('.editor-canvas section.scene'), list = r('.editor-slides'), panel = r('.editor-panel');
        return { width: innerWidth, slide: slide ? Math.round(slide.width * 10) / 10 : 0, thin: editor.classList.contains('is-thin-list'), leftFolded: editor.classList.contains('left-unpinned'), rightFolded: editor.classList.contains('right-unpinned'),
          list: list ? Math.round(list.width) : 0, panel: panel ? Math.round(panel.width) : 0 }; })()`);
      let now = await measure();
      for (let tries = 0; tries < 12; tries++) { await sleep(300); const again = await measure(); const same = JSON.stringify(again) === JSON.stringify(now); now = again; if (same) break; }   // (round 268: the layout settles in steps after a resize: compare two samples 300 ms apart that are equal)
      rows.push(now);
      check(!now.leftFolded && !now.rightFolded && now.list >= 120 && now.panel >= 300, 'editor254: at ' + width + 'x' + height + ' the slide list or the panel is not pinned ' + JSON.stringify(now));
      if (before) check(now.slide >= before.slide - 0.5, 'editor254: the slide got smaller from ' + before.width + ' to ' + width + ' px wide at ' + height + ' px high' + (notes ? ' (notes under the slide)' : '') + ' ' + JSON.stringify({ before, now }));
      before = now;
    }
    if (process.env.EDITOR254_LOG) console.log(height, notes, rows.map(row => row.width + ':' + row.slide + (row.thin ? 't' : 'w')).join(' '));
  }
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await chapters({ call, evaluate, sleep, check, problems, startEditor, keyDown, deckFile: fixtureOf(page, folder) });
}

/** The chapters of the slide list and the editor's fixes at 1366x768 (a mouse), then E3 on a touch tablet. */
async function chapters({ call, evaluate, sleep, check, problems, startEditor, keyDown, deckFile }) {
  const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
  const lines = `[...document.querySelectorAll('.editor-slide-list > li')]`;
  const indexOf = name => evaluate(`${lines}.findIndex(li => li.querySelector('[data-name="${name}"]'))`);
  const line = name => `${lines}[${lines}.findIndex(li => li.querySelector('[data-name="${name}"]'))]`;
  const state = () => evaluate(`({ count: document.querySelectorAll('.editor-slide-list > li').length, steps: Number(document.querySelector('.editor').dataset.undoSteps || 0), name: document.querySelector('.editor-canvas section.scene')?.dataset.name,
    order: ${lines}.map(li => li.querySelector('.editor-thumb section.scene')?.dataset.name || ''), folded: ${lines}.filter(li => li.classList.contains('is-folded-away')).length })`);
  const goTo = async name => { await evaluate(`${line(name)}?.click(); 1`); await sleep(600); };
  const focusLine = async () => { await evaluate(`document.querySelector('.editor-slide-list > li[tabindex="0"]').focus(); 1`); await sleep(150); };
  const toast = () => evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')`);
  const undo = async () => { await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(800); };
  const titles = () => evaluate(`${lines}.map(li => li.querySelector('.editor-thumb section.scene')).filter(s => s && /^e254-a/.test(s.dataset.name)).map(s => s.dataset.title)`);

  if (!await startEditor(1366, 768, false, deckFile, 'e254-a1')) { problems.push('editor254: the editor did not open at 1366x768'); return; }
  await sleep(600);
  // 2. E2, E14, E10, E11: a thin list shows each chapter by a gap and an accent tick (its name the tooltip); a hidden slide has an eye on its picture and no extra line
  const look = await evaluate(`(() => { const all = ${lines}, a1 = ${line('e254-a1')}, a2 = ${line('e254-a2')}, a3 = ${line('e254-a3')}, head = a1.querySelector('.editor-chapter-head'), before = a1.previousElementSibling;
    const tick = getComputedStyle(head, '::before'), eye = a2.querySelector('.editor-thumb-hidden'), r = e => e.getBoundingClientRect();
    return { thin: document.querySelector('.editor').classList.contains('is-thin-list'), start: a1.classList.contains('is-chapter-start'), tip: head.title, tick: tick.content !== 'none' && parseFloat(tick.width) >= 20, gap: Math.round(r(a1).top - r(before).bottom),
      rowGap: Math.round(r(a3).top - r(a2).bottom), heights: [Math.round(r(a2).height), Math.round(r(a3).height)], eye: !!eye && eye.getClientRects().length > 0, badge: (a2.querySelector('.editor-badge.is-hidden-badge') || {}).textContent, badgeShown: !!a2.querySelector('.is-hidden-badge')?.getClientRects().length,
      label: a2.getAttribute('aria-label'), first: a1.getAttribute('aria-label'), insert: document.querySelector('.editor-insert-button .bar-label')?.textContent }; })()`);
  check(look.thin && look.start && /Chapter A/.test(look.tip) && look.tick && look.gap >= 14, 'editor254: E2 a thin list does not mark the start of a chapter (a gap and an accent tick, its name the tooltip) ' + JSON.stringify(look));
  check(look.rowGap >= 10 && Math.abs(look.heights[0] - look.heights[1]) <= 1 && look.eye && !look.badgeShown, 'editor254: E4/E14 a thin list\'s rows are not 10 px apart, or a hidden slide is taller than the others or has no eye ' + JSON.stringify(look));
  check(look.badge === 'hidden' && /, hidden/.test(look.label || '') && /^Chapter A 1?\d+ First of A, chapter of 4 slides/.test(look.first || '') && look.insert === 'Insert', 'editor254: E10/E11 the words of a hidden slide, a chapter or the Insert button ' + JSON.stringify(look));
  // E4: the + never shows over a picture; between two pictures it does
  const pictures = await evaluate(`(() => { const a3 = ${line('e254-a3')}, a4 = ${line('e254-a4')}; a3.scrollIntoView({ block: 'center' }); const p = a3.querySelector('.editor-thumb').getBoundingClientRect(), q = a4.querySelector('.editor-thumb').getBoundingClientRect(); return { x: p.left + p.width / 2, lowest: p.bottom - 2, middle: (p.bottom + q.top) / 2, top: p.top, bottom: p.bottom, nextTop: q.top }; })()`);
  await sleep(300);
  const plusAt = async y => { await mouse('mouseMoved', pictures.x, y, { button: 'none' }); await sleep(250); return evaluate(`(b => b && !b.hidden ? JSON.parse(JSON.stringify(b.getBoundingClientRect())) : null)(document.querySelector('.editor-slides .slide-gap-add'))`); };
  const onPicture = await plusAt(pictures.lowest), between = await plusAt(pictures.middle);
  check(!onPicture && !!between, 'editor254: E4 the + shows with the pointer on a picture, or not between two pictures ' + JSON.stringify({ pictures, onPicture, between }));
  // the feature: Shift+click on that + starts a chapter of its own after slide e254-a3
  if (between) {
    const before = await state();
    await mouse('mousePressed', between.x + between.width / 2, between.y + between.height / 2, { modifiers: 8 }); await mouse('mouseReleased', between.x + between.width / 2, between.y + between.height / 2, { modifiers: 8 }); await sleep(900);
    const dialog = await evaluate(`!document.querySelector('.editor-dialog').hidden`);
    if (dialog) { await evaluate(`document.querySelector('.editor-template-grid button[data-action="add-template"][data-template="template-title-bullets"]').click(); 1`); await sleep(1100); }
    const made = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene'), all = ${lines}.map(li => li.querySelector('.editor-thumb section.scene')); const at = all.findIndex(x => x && x.dataset.name === s.dataset.name); return { at, title: s.dataset.title, above: all[at - 1]?.dataset.name, aboveTitle: all[at - 1]?.dataset.title, said: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ') }; })()`);
    const after = await state();
    check(dialog && after.count === before.count + 1 && made.above === 'e254-a3' && made.title && made.title !== 'Chapter A' && /new chapter/i.test(made.said), 'editor254: Shift+click on a + does not start a chapter of its own there ' + JSON.stringify({ dialog, made, before: before.count, after: after.count }));
    await undo();
    check((await state()).count === before.count, 'editor254: one undo does not take the new chapter\'s slide away');
  }
  await mouse('mouseMoved', 700, 400, { button: 'none' });

  // 3. the feature with the keyboard: ← folds the chapter (the open slide moves to its first slide), the fold is kept in this browser, → opens it; the open slide is never folded away
  await goTo('e254-a3'); await focusLine();
  await keyDown('ArrowLeft', 'ArrowLeft', 37); await sleep(600);
  const folded = await state(), kept = await evaluate(`Object.keys(localStorage).filter(k => /editorChapterFolds$/.test(k)).map(k => localStorage.getItem(k)).join()`);
  check(folded.name === 'e254-a1' && folded.folded === 3 && /e254-a1/.test(kept) && await evaluate(`${line('e254-a1')}.classList.contains('is-folded') && /folded/.test(${line('e254-a1')}.getAttribute('aria-label'))`) && await evaluate(`document.activeElement === ${line('e254-a1')}`),
    'editor254: ← does not fold the chapter (3 slides folded away, the open slide its first, the fold kept, the keyboard on it) ' + JSON.stringify({ folded, kept }));
  await keyDown('ArrowDown', 'ArrowDown', 40); await sleep(600);
  check((await state()).name === 'e254-full', 'editor254: ↓ from a folded chapter does not pass its folded-away slides');
  await keyDown('ArrowUp', 'ArrowUp', 38); await sleep(600);
  await evaluate(`document.querySelector('.editor-canvas').focus(); 1`); await keyDown('PageDown', 'PageDown', 34); await sleep(700);
  const opened = await state();
  check(opened.name === 'e254-a2' && opened.folded === 0, 'editor254: a slide of a folded chapter opened from the slide does not open its chapter in the list ' + JSON.stringify(opened));
  await goTo('e254-a1'); await focusLine(); await keyDown('ArrowLeft', 'ArrowLeft', 37); await sleep(500); await keyDown('ArrowRight', 'ArrowRight', 39); await sleep(500);
  check((await state()).folded === 0, 'editor254: → does not open a folded chapter');
  // F2 renames every slide of the chapter, one undo step
  const steps = (await state()).steps;
  await keyDown('F2', 'F2', 113); await sleep(400);
  const field = await evaluate(`(f => f && document.activeElement === f ? { value: f.value, label: f.getAttribute('aria-label') } : null)(document.querySelector('.editor-chapter-rename'))`);
  if (field) { await evaluate(`document.activeElement.value = 'Renamed part'; 1`); await keyDown('Enter', 'Enter', 13); await sleep(700); }
  const renamed = await titles(), afterRename = await state();
  check(field && field.value === 'Chapter A' && /4 slides/.test(field.label) && renamed.length === 4 && renamed.every(t => t === 'Renamed part') && afterRename.steps === steps + 1 && await evaluate(`document.activeElement === ${line('e254-a1')}`),
    'editor254: F2 does not rename every slide of the chapter in one undo step ' + JSON.stringify({ field, renamed, steps, after: afterRename.steps }));
  await undo();
  check((await titles()).every(t => t === 'Chapter A'), 'editor254: one undo does not take the chapter\'s new name back');
  // Alt+Shift+↓ moves the chapter past the next one, one undo step "Move chapter"
  await goTo('e254-a1'); await focusLine();
  const { order, steps: stepsBefore } = await state();
  await keyDown('ArrowDown', 'ArrowDown', 40, 9); await sleep(900);
  const moved = await state(), first = moved.order.indexOf('e254-a1');
  check(moved.order.indexOf('e254-full') === order.indexOf('e254-a1') && moved.order.slice(first, first + 4).join() === 'e254-a1,e254-a2,e254-a3,e254-a4' && moved.steps === stepsBefore + 1,
    'editor254: Alt+Shift+↓ does not move the whole chapter past the next one ' + JSON.stringify({ order: order.slice(-6), now: moved.order.slice(-6) }));
  await undo();
  const said = await toast();
  check((await state()).order.join() === order.join() && /Move chapter/.test(said), 'editor254: one undo does not put the chapter back, or is not named Move chapter ' + JSON.stringify(said));
  // a drag of the chapter's head moves the chapter (dropped inside another chapter: at its nearest edge)
  const stepsDrag = (await state()).steps;
  await evaluate(`(() => { const a1 = ${line('e254-a1')}, head = a1.querySelector('.editor-chapter-head'), target = ${lines}[3], data = new DataTransfer();
    head.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    a1.dispatchEvent(new DragEvent('dragstart', { bubbles: true, dataTransfer: data }));
    const box = target.getBoundingClientRect();
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: data, clientY: box.top + 2 }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: data, clientY: box.top + 2 }));
    a1.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: data })); })(); 1`); await sleep(900);
  const dragged = await state(), at = dragged.order.indexOf('e254-a1');
  check(dragged.order.slice(at, at + 4).join() === 'e254-a1,e254-a2,e254-a3,e254-a4' && at < order.indexOf('e254-a1') && dragged.steps === stepsDrag + 1, 'editor254: a drag of a chapter\'s head does not move the whole chapter ' + JSON.stringify({ at, now: dragged.order.slice(0, 8) }));
  await undo();
  check((await state()).order.join() === order.join(), 'editor254: one undo does not put a dragged chapter back');

  // 4. E6: Shift+↓ picks from the open slide on, Ctrl+Space drops the focused one; E9: the open slide keeps its accent ring; E5: Esc from a slide's menu goes back to the list
  await goTo('e254-a1'); await focusLine();
  await evaluate(`window.__e254Toasts = 0; new MutationObserver(list => list.forEach(r => r.addedNodes.forEach(n => { if (n.classList && n.classList.contains('toast')) window.__e254Toasts++; }))).observe(document.getElementById('deck'), { childList: true }); 1`);
  await keyDown('ArrowDown', 'ArrowDown', 40, 8); await keyDown('ArrowDown', 'ArrowDown', 40, 8); await sleep(500);
  check(await evaluate(`window.__e254Toasts`) === 1, 'editor254 final: Shift+↓ twice shows the "slides picked" message more than once (or never) ' + await evaluate(`window.__e254Toasts`));
  const picks = await evaluate(`({ picked: ${lines}.filter(li => li.classList.contains('is-picked')).length, selected: ${lines}.filter(li => li.getAttribute('aria-selected') === 'true').length, focus: document.activeElement === ${line('e254-a3')},
    ring: getComputedStyle(${line('e254-a1')}.querySelector('.editor-thumb')).outlineColor, other: getComputedStyle(${line('e254-a2')}.querySelector('.editor-thumb')).outlineColor })`);
  check(picks.picked === 3 && picks.selected === 3 && picks.focus, 'editor254: E6 Shift+↓ does not pick slides from the open one on ' + JSON.stringify(picks));
  check(picks.ring !== picks.other, 'editor254: E9 the open slide looks like a picked one ' + JSON.stringify(picks));
  await keyDown(' ', 'Space', 32, 2); await sleep(500);
  const dropped = await evaluate(`({ picked: ${lines}.filter(li => li.classList.contains('is-picked')).length, a3: ${line('e254-a3')}.classList.contains('is-picked') })`);
  check(dropped.picked === 2 && !dropped.a3, 'editor254: E6 Ctrl+Space does not drop the focused slide from the picked ones ' + JSON.stringify(dropped));
  // final review 254: the Slide tab's Chapter field renames the whole chapter, or only this slide when Rename says so (one undo step); a name the next chapter has joins them with a message and Undo
  await goTo('e254-a3'); await sleep(300);
  await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'slide').click(); 1`); await sleep(500);
  const scopeField = await evaluate(`(s => s && { value: s.value, options: [...s.options].map(o => o.textContent), label: s.closest('label')?.textContent })(document.querySelector('[data-title-scope]'))`);
  const titleSteps = (await state()).steps;
  await evaluate(`(c => { c.value = 'slide'; c.dispatchEvent(new Event('change', { bubbles: true })); const f = document.querySelector('[data-slide-field="title"]'); f.focus(); f.value = 'Own title'; f.dispatchEvent(new Event('change', { bubbles: true })); f.blur(); })(document.querySelector('[data-title-scope]')); 1`); await sleep(800);
  const own = await titles();
  check(scopeField && scopeField.value === 'chapter' && /whole chapter \(4 slides\)/.test(scopeField.options.join()) && /Only this slide/.test(scopeField.options.join()) && JSON.stringify(own) === '["Chapter A","Chapter A","Own title","Chapter A"]' && (await state()).steps === titleSteps + 1,
    'editor254 final: Rename › Only this slide in the Slide tab does not rename only slide e254-a3 in one undo step ' + JSON.stringify({ scopeField, own }));
  await undo();
  const nextChapter = 'Full';   // (the chapter of e254-full, right after Chapter A)
  {
    await goTo('e254-a1'); await sleep(300);
    await evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === 'slide').click(); 1`); await sleep(500);
    await evaluate(`window.__e254Toasts = 0; (f => { f.focus(); f.value = ${JSON.stringify(nextChapter)}; f.dispatchEvent(new Event('change', { bubbles: true })); f.blur(); })(document.querySelector('[data-slide-field="title"]')); 1`); await sleep(800);
    const joined = await evaluate(`(t => ({ text: t && t.textContent, undo: !!(t && t.querySelector('button')) }))([...document.querySelectorAll('#deck > .toast')].pop())`);
    check(/also called/.test(joined.text || '') && joined.undo, 'editor254 final: a chapter renamed to the next chapter\'s name joins it without a message with Undo ' + JSON.stringify({ nextChapter, joined }));
    await undo();
  }
  await goTo('e254-a3'); await focusLine();
  await keyDown('F10', 'F10', 121, 8); await sleep(500);
  const menu = await evaluate(`!!document.querySelector('.editor-menu:not([hidden]) [data-menu="slide-up"]')`);
  await keyDown('Escape', 'Escape', 27); await sleep(400);
  check(menu && await evaluate(`document.activeElement === ${line('e254-a3')}`), 'editor254: E5 Esc from a slide\'s menu does not give the keyboard back to the slide in the list ' + JSON.stringify({ menu, active: await evaluate(`document.activeElement?.className`) }));

  // 5. E8: the Overview shows each slide's own heading, and a chapter's name once
  await evaluate(`document.activeElement.blur(); 1`); await keyDown('o', 'KeyO', 79); await sleep(1200);
  const tiles = await evaluate(`(() => { const t = [...document.querySelectorAll('.editor-template-grid.is-overview > button[data-name]')], of = n => t.find(b => b.dataset.name === n); return { a1: of('e254-a1')?.querySelector('.overview-caption')?.textContent, a3: of('e254-a3')?.querySelector('.overview-caption')?.textContent,
    chapter: of('e254-a1')?.querySelector('.overview-chapter')?.textContent, chapter3: !!of('e254-a3')?.querySelector('.overview-chapter'), hidden: of('e254-a2')?.querySelector('.overview-caption')?.textContent }; })()`);
  check(/First of A/.test(tiles.a1 || '') && /Third of A/.test(tiles.a3 || '') && tiles.chapter === 'Chapter A' && !tiles.chapter3 && /hidden/.test(tiles.hidden || ''), 'editor254: E8 Overview captions repeat the chapter, or do not name it once ' + JSON.stringify(tiles));
  await keyDown('Escape', 'Escape', 27); await sleep(500);

  // 6. E7: a heading on a full slide goes to a new slide; one Ctrl+Z takes it away; Keep on this slide keeps it there, selected, and one Ctrl+Z then takes it away
  const headings = () => evaluate(`document.querySelectorAll('.editor-canvas section.scene h2').length`);
  const insertHeading = () => evaluate(`(async () => { document.querySelector('.editor-menubar [data-menu-id="insert"]').click(); await new Promise(r => setTimeout(r, 250)); document.querySelector('.editor-menubar-menu [data-command="insert-heading"]').click(); })()`);
  await goTo('e254-full');
  const full = await state(), fullHeadings = await headings();
  await insertHeading(); await sleep(1400);
  const away = await state();
  check(away.count === full.count + 1 && away.steps === full.steps + 1, 'editor254: E7 a heading on a full slide and its move to a new slide are not one undo step ' + JSON.stringify({ full, away }));
  await undo();
  const back = await state();
  check(back.count === full.count && back.name === 'e254-full' && await headings() === fullHeadings, 'editor254: E7 one Ctrl+Z leaves a heading behind on the full slide ' + JSON.stringify({ back, h2: await headings() }));
  await insertHeading(); await sleep(1400);
  await evaluate(`[...document.querySelectorAll('.toast button')].find(b => /Keep on this slide/.test(b.textContent))?.click(); 1`); await sleep(900);
  const keptHere = await evaluate(`({ name: document.querySelector('.editor-canvas section.scene')?.dataset.name, selected: document.querySelector('.editor-canvas .is-editor-selected')?.tagName, count: document.querySelectorAll('.editor-slide-list > li').length, said: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ') })`);
  check(keptHere.name === 'e254-full' && keptHere.count === full.count && /^H[12]$/.test(keptHere.selected || '') && /Kept on this slide/.test(keptHere.said) && !/Undone/.test(keptHere.said), 'editor254: E7 Keep on this slide does not keep the heading there, selected, with its own message ' + JSON.stringify(keptHere));
  await undo();
  check(await headings() === fullHeadings && (await state()).count === full.count, 'editor254: E7 after Keep on this slide one Ctrl+Z does not take the heading away');

  // 7. E13: the notes row at 1366x768 takes the room under the slide: the slide keeps its size, the lines get the room they need
  await goTo('e254-a1');
  const slideBefore = await evaluate(`Math.round(document.querySelector('.editor-canvas section.scene').getBoundingClientRect().width)`);
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await keyDown('n', 'KeyN', 78, 3); await sleep(800);
  const notes = await evaluate(`({ slide: Math.round(document.querySelector('.editor-canvas section.scene').getBoundingClientRect().width), lines: document.querySelector('.notes-pane-lines')?.clientHeight, height: parseFloat(document.querySelector('.editor').style.getPropertyValue('--notes-height')) })`);
  check(notes.slide >= slideBefore - 1 && notes.lines >= 111 && notes.height > 138, 'editor254: E13 the notes row at 1366x768 does not take the room under the slide ' + JSON.stringify({ slideBefore, notes }));
  await keyDown('n', 'KeyN', 78, 3); await sleep(400);

  // 8. the feature with a mouse in a wide list (2000x768): the head shows name and count; a press on ▸ folds the chapter; a double-click on its name opens the rename field, Esc keeps the name
  if (await startEditor(2000, 768, false, deckFile, 'e254-a1')) {
    await sleep(600);
    const head = await evaluate(`(h => { if (!h) return null; h.scrollIntoView({ block: 'center' }); const f = h.querySelector('.editor-chapter-fold').getBoundingClientRect(), l = h.querySelector('.editor-chapter-label').getBoundingClientRect();
      return { wide: !document.querySelector('.editor').classList.contains('is-thin-list'), name: h.querySelector('.editor-chapter-label').textContent, count: h.querySelector('.editor-chapter-count').textContent, fold: [f.x + f.width / 2, f.y + f.height / 2, f.width], label: [l.x + 4, l.y + l.height / 2] }; })(${line('e254-a1')}.querySelector('.editor-chapter-head'))`);
    await sleep(300);
    if (head) {
      await mouse('mouseMoved', head.fold[0], head.fold[1], { button: 'none' }); await mouse('mousePressed', head.fold[0], head.fold[1]); await mouse('mouseReleased', head.fold[0], head.fold[1]); await sleep(600);
      const shut = await state();
      head.label = await evaluate(`(h => { h.scrollIntoView({ block: 'center' }); const l = h.querySelector('.editor-chapter-label').getBoundingClientRect(); return [l.x + 4, l.y + l.height / 2]; })(${line('e254-a1')}.querySelector('.editor-chapter-head'))`);   // (B205: folding shortens the list, which can move the head: its name is found again)
      await sleep(300);   // (fixed: a press right after the fold's would count as its double-click)
      await mouse('mouseMoved', head.label[0], head.label[1], { button: 'none' });
      await mouse('mousePressed', head.label[0], head.label[1]); await mouse('mouseReleased', head.label[0], head.label[1]);
      await mouse('mousePressed', head.label[0], head.label[1], { clickCount: 2 }); await mouse('mouseReleased', head.label[0], head.label[1], { clickCount: 2 }); await sleep(500);
      const field = await evaluate(`!!document.querySelector('.editor-chapter-rename') && document.activeElement === document.querySelector('.editor-chapter-rename')`);
      await keyDown('Escape', 'Escape', 27); await sleep(400);
      check(head.wide && head.name === 'Chapter A' && head.count === '4' && head.fold[2] >= 24 && shut.folded === 3 && field && (await titles()).every(t => t === 'Chapter A') && await evaluate(`!document.querySelector('.editor-chapter-rename')`),
        'editor254: in a wide list the chapter head does not fold with ▸ or rename on a double-click ' + JSON.stringify({ head, folded: shut.folded, field }));
    } else problems.push('editor254: no chapter head in the wide slide list');
  } else problems.push('editor254: the editor did not open at 2000x768');

  // 9. E3: a touch tablet: the + after the open slide covers no picture
  if (await startEditor(1366, 1024, true, deckFile, 'e254-a1')) {
    await sleep(800);
    const plus = await evaluate(`(() => { const b = document.querySelector('.editor-slides .slide-gap-add'), open = document.querySelector('.editor-slide-list > li.is-selected'), next = open && open.nextElementSibling; if (!b || b.hidden || !next) return null;
      const r = b.getBoundingClientRect(), p = open.querySelector('.editor-thumb').getBoundingClientRect(), q = next.querySelector('.editor-thumb').getBoundingClientRect(); return { top: r.top, bottom: r.bottom, above: p.bottom, below: q.top, size: r.width, thin: document.querySelector('.editor').classList.contains('is-thin-list') }; })()`);
    check(plus && plus.top >= plus.above - 1 && plus.bottom <= plus.below + 1 && plus.size >= 24, 'editor254: E3 the + of a touch screen covers a picture of the thin slide list ' + JSON.stringify(plus));
  } else problems.push('editor254: the editor did not open on a touch tablet');
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
}
