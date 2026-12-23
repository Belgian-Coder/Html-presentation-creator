// ui_flows part editor251 (round 251, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor251 node tests/ui_flows.mjs).
//   The notes under the slide: typing keeps bold words, links and lists (E1); the pane and the Slide tab's field follow each other (E2); "10:30 coffee break" stays words,
//   "9: " on a slide of 2 clicks is no chip (E3); a tall row leaves the slide half the room in a smaller window (E4); a tablet lying down has the row (E5);
//   Slide › Speaker notes… opens the row (E9); the resize edge is 18 px and a double-click switches its height (E13); a too small window names Properties › Slide (E12).
//   The feature: the "At click N" chip is a button with the slide's clicks (Alt+↓ too), the click's parts outlined on the slide, a pick is one undo step, a missing click has a dot.
//   Also: the main New presentation card's hover keeps its words readable (E6), Theme and colours… with Enter puts the keyboard on the theme (E7), the link field refuses words
//   and links a slide's title (E10), the starter tiles' "Aa" inside the tile (E11), "contact" finds Thank you first (E14), chapter names in the slide list never cut at 1920 (E15).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The deck: the sample deck and two slides, the first with formatted notes, a "10:30" line, a line at click 2 and one at a click it does not have. */
function fixtureOf(page, folder) {
  const slides = '<section class="scene" data-name="e251-a" data-title="Notes A" data-estimate="30"><div class="content"><h2>Notes one</h2><ul class="big-list"><li data-reveal-step="1">First click</li><li data-reveal-step="2">Second click</li></ul></div>' +
    '<aside class="speaker-notes"><p>Opening with <b>bold words</b> and a <a href="https://example.org">link</a>.</p><ul><li>List item one</li><li>List item two</li></ul><p data-note-step="2">Said at <em>the second</em> click.</p><p>10:30 coffee break</p><p data-note-step="4">Too far.</p></aside></section>' +
    '<section class="scene" data-name="e251-b" data-title="Add a language"><div class="content"><h2>Plain</h2><p>Words</p></div></section>';
  const file = join(folder, 'editor251.html');
  writeFileSync(file, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slides + '<!-- ==================== END OF THE SLIDES'));
  return file;
}

/** The part (round 251, the editor), with the helpers of ui_flows.mjs. */
export async function editor251({ call, evaluate, sleep, check, problems, startEditor, folder, page }) {
  const deckFile = fixtureOf(page, folder);
  const keyDown = async (key, code, vk, modifiers = 0, text) => { await call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk, text }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
  const enter = () => keyDown('Enter', 'Enter', 13, 0, '\r');
  const type = async text => { await call('Input.insertText', { text }); await sleep(150); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const paneLines = () => evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line')].map(l => l.dataset.step + '|' + l.querySelector('.notes-text').textContent)`);
  const canvasNotes = () => evaluate(`document.querySelector('.editor-canvas section.scene > .speaker-notes')?.innerHTML || ''`);
  const caretIn = (line, where) => evaluate(`(t => { t.focus(); const r = document.createRange(); r.selectNodeContents(t); r.collapse(${where === 'start'}); getSelection().removeAllRanges(); getSelection().addRange(r); return document.activeElement === t; })(document.querySelectorAll('.editor-notes-pane .notes-text')[${line}])`);
  const tab = name => evaluate(`[...document.querySelectorAll('.editor-tabs button')].find(b => b.dataset.tab === '${name}').click(); 1`);
  const goTo = async name => { await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].find(li => li.dataset.name === '${name}' || li.querySelector('[data-name="${name}"]'))?.click(); 1`); await sleep(700); };
  const slideName = () => evaluate(`document.querySelector('.editor-canvas section.scene')?.dataset.name`);

  if (await startEditor(1366, 768, false, deckFile, 'e251-a')) {
    // 1. E3 and the feature's dot: "10:30 coffee break" is words; the line at click 4 of a slide with 2 clicks has a chip with a dot and says why
    await keyDown('n', 'KeyN', 78, 3); await sleep(600);
    const first = await evaluate(`(p => ({ lines: [...p.querySelectorAll('.notes-line')].map(l => l.dataset.step + '|' + l.querySelector('.notes-text').textContent), missing: (c => c && { tip: c.title, button: c.tagName, popup: c.getAttribute('aria-haspopup'), dot: getComputedStyle(c, '::before').content !== 'none' })(p.querySelector('.notes-line[data-step="4"] .notes-chip.is-missing')), ok: p.querySelector('.notes-line[data-step="2"] .notes-chip:not(.is-missing)')?.tagName }))(document.querySelector('.editor-notes-pane'))`);
    check(first.lines.join('/') === '0|Opening with bold words and a link./0|List item one/0|List item two/2|Said at the second click./0|10:30 coffee break/4|Too far.' && first.ok === 'BUTTON' && first.missing && first.missing.button === 'BUTTON' && first.missing.popup === 'listbox' && first.missing.dot && first.missing.tip.startsWith('Click 4 does not exist; this slide has 2 clicks'),
      'editor251: the notes pane reads "10:30" as a click, or the chip of a missing click has no dot and tip ' + JSON.stringify(first));
    // 2. E1: typing in a line keeps the bold words, the link and the list (also in the file: the slide drawn again from it)
    await caretIn(0, 'end'); await type(' More.'); await caretIn(2, 'end'); await enter(); await type('List item three'); await sleep(1600);
    const typed = await canvasNotes();
    const keeps = html => /<b>bold words<\/b>/.test(html) && /<a href="https:\/\/example.org">link<\/a>\. More\./.test(html) && /<ul><li>List item one<\/li><li>List item two<\/li><li>List item three<\/li><\/ul>/.test(html) && /<p data-note-step="2">Said at <em>the second<\/em> click\.<\/p>/.test(html) && /<p>10:30 coffee break<\/p>/.test(html);
    check(keeps(typed), 'editor251: typing in the notes pane flattened the notes (bold, link, list or the click line lost) ' + JSON.stringify(typed));
    // 3. E2: the Slide tab's field shows what the pane typed; a change in the field shows in the pane
    await tab('slide'); await sleep(500);
    await caretIn(0, 'end'); await type(' Pane words.'); await sleep(400);
    const field = await evaluate(`document.querySelector('[data-slide-field="notes"]')?.value || null`);
    await evaluate(`(f => { for (let fold = f.closest('details'); fold; fold = fold.parentElement.closest('details')) fold.open = true; f.focus(); f.value = f.value.replace('List item three', 'List item 3'); f.dispatchEvent(new Event('change', { bubbles: true })); f.blur(); })(document.querySelector('[data-slide-field="notes"]')); 1`); await sleep(800);
    const back = { lines: await paneLines(), notes: await canvasNotes() };
    check(field && field.startsWith('Opening with bold words and a link. More. Pane words.\n') && field.includes('\n10:30 coffee break\n4: Too far.') && back.lines.includes('0|List item 3') && back.lines[0] === '0|Opening with bold words and a link. More. Pane words.' && /<b>bold words<\/b>/.test(back.notes) && /<li>List item 3<\/li>/.test(back.notes),
      'editor251: the Slide tab\'s notes field and the notes pane do not follow each other ' + JSON.stringify({ field, back }));
    // 4. E3: "9: " on a slide of 2 clicks stays words; "2: " makes the chip with the caret after the words
    await caretIn(5, 'end'); await enter(); await type('9: nine'); await enter(); await type('2:'); await type(' two'); await sleep(300);
    const chips = { lines: await paneLines(), caret: await evaluate(`[document.activeElement.textContent, getSelection().anchorOffset]`) };
    check(chips.lines.includes('0|9: nine') && chips.lines.includes('2|two') && chips.caret[0] === 'two' && chips.caret[1] === 3, 'editor251: "9: " made a chip on a slide of 2 clicks, or "2: " no chip ' + JSON.stringify(chips));
    // 5. The feature: the chip opens the list of clicks; the click's parts are outlined; ↑ and Enter pick click 1 as one undo step; Alt+↓ at the start of a line opens it too
    await sleep(1600); await caretIn(0, 'end'); await sleep(200);
    const before = await steps();
    await evaluate(`document.querySelector('.editor-notes-pane .notes-line[data-step="2"] .notes-chip').click(); 1`); await sleep(300);
    const list = await evaluate(`(l => l && { role: l.getAttribute('role'), options: [...l.querySelectorAll('[role=option]')].map(o => o.textContent + '|' + o.getAttribute('aria-selected')), focus: document.activeElement.textContent, hint: [...document.querySelectorAll('.editor-canvas .is-notes-step-hint')].map(e => e.textContent), expanded: document.querySelector('.notes-chip[aria-expanded="true"]')?.textContent,
      inside: (r => r.top >= 0 && r.bottom <= innerHeight)(l.getBoundingClientRect()) })(document.querySelector('.notes-steps'))`);
    await keyDown('ArrowUp', 'ArrowUp', 38);
    const hintUp = await evaluate(`[...document.querySelectorAll('.editor-canvas .is-notes-step-hint')].map(e => e.textContent)`);
    await enter(); await sleep(600);
    const picked = { lines: await paneLines(), steps: await steps(), open: await evaluate(`!!document.querySelector('.notes-steps')`), focus: await evaluate(`document.activeElement.className`), hints: await evaluate(`document.querySelectorAll('.is-notes-step-hint').length`), notes: await canvasNotes() };
    check(list && list.role === 'listbox' && list.options.join('/') === 'No click (said when the slide comes on)|false/Click 1 · First click|false/Click 2 · Second click|true' && list.focus === 'Click 2 · Second click' && list.hint.join() === 'Second click' && list.expanded === 'At click 2' && list.inside && hintUp.join() === 'First click',
      'editor251: the chip does not open the list of the slide\'s clicks, or does not outline the click on the slide ' + JSON.stringify({ list, hintUp }));
    check(picked.lines[4] === '1|Said at the second click.' && picked.steps === before + 1 && !picked.open && picked.focus === 'notes-text' && !picked.hints && /<p data-note-step="1">Said at <em>the second<\/em> click\.<\/p>/.test(picked.notes),
      'editor251: picking a click in the list is not one undo step on that line, or leaves the outline ' + JSON.stringify({ before, picked }));
    await caretIn(1, 'start'); await keyDown('ArrowDown', 'ArrowDown', 40, 1); await sleep(300);
    const alt = await evaluate(`(l => l && { focus: document.activeElement.textContent, label: l.getAttribute('aria-label') })(document.querySelector('.notes-steps'))`);
    await keyDown('Escape', 'Escape', 27); await sleep(300);
    const afterEsc = await evaluate(`({ open: !!document.querySelector('.notes-steps'), focus: document.activeElement.className, editor: !!document.querySelector('.editor-canvas') })`);
    check(alt && alt.focus.startsWith('No click') && alt.label === 'Click for line 2' && !afterEsc.open && afterEsc.focus === 'notes-text' && afterEsc.editor, 'editor251: Alt+↓ at the start of a line does not open the list, or Esc does not close it back into the line ' + JSON.stringify({ alt, afterEsc }));
    // 6. E1 and E3 in the file: the slide drawn again from the file keeps the formatting, the "10:30" line has no click
    await keyDown('Escape', 'Escape', 27); await sleep(300);
    await goTo('e251-b'); await goTo('e251-a');
    const again = { name: await slideName(), notes: await canvasNotes(), lines: await paneLines() };
    check(again.name === 'e251-a' && /<b>bold words<\/b>/.test(again.notes) && /<a href="https:\/\/example.org">link<\/a>/.test(again.notes) && /<li>List item 3<\/li>/.test(again.notes) && /<p>10:30 coffee break<\/p>/.test(again.notes) && /<li>9: nine<\/li>|<p>9: nine<\/p>/.test(again.notes) && again.lines.includes('0|10:30 coffee break'),
      'editor251: the notes in the file lost their formatting, or "10:30" became a click ' + JSON.stringify(again));
    // 7. E9: Slide › Speaker notes… opens the row (closed first) and puts the keyboard in it
    await evaluate(`document.querySelector('.editor-notes-pane .notes-pane-close').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('[data-menu-id="slide"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="slide-notes"]').click(); 1`); await sleep(700);
    const opened = await evaluate(`({ shown: document.querySelector('.editor-notes-pane').getClientRects().length > 0, focus: document.activeElement.classList.contains('notes-text') })`);
    check(opened.shown && opened.focus, 'editor251: Slide › Speaker notes… does not open the notes under the slide ' + JSON.stringify(opened));
    // 8. E13: the resize edge is at least 16 px; a double-click makes the row tall, another low again
    const edge = await evaluate(`(h => { const r = h.getBoundingClientRect(); return { height: Math.round(r.height), x: r.x + r.width / 2, y: r.y + r.height / 2 }; })(document.querySelector('.notes-pane-resize'))`);
    const pane = () => evaluate(`Math.round(document.querySelector('.editor-notes-pane').getBoundingClientRect().height)`);
    const low = await pane();
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: edge.x, y: edge.y, button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: edge.x, y: edge.y, button: 'left', clickCount: 1 });
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: edge.x, y: edge.y, button: 'left', clickCount: 2 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: edge.x, y: edge.y, button: 'left', clickCount: 2 }); await sleep(500);
    const tall = await pane();
    await evaluate(`document.querySelector('.notes-pane-resize').dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); 1`); await sleep(400);
    const lowAgain = await pane();
    const usual = await evaluate(`Math.round(Math.min(240, Math.max(120, innerHeight * 0.18)))`);   // (round 253: the row starts at 18% of the window, from 120 to 240 px)
    check(edge.height >= 16 && low >= usual && low <= usual + 80 && tall > 250 && lowAgain === low,   // (round 254, E13: the first height is the 18% share or the room under the slide, whichever is more)
      'editor251: the notes resize edge is too thin, or a double-click does not switch its height ' + JSON.stringify({ edge, low, tall, lowAgain }));
    // 9. E10: the link field: words are refused (no "https://Some words"), a slide's title links to that slide
    await evaluate(`(async () => { const h = document.querySelector('.editor-canvas section.scene h2'); h.dispatchEvent(new MouseEvent('dblclick', { bubbles: true })); await new Promise(r => setTimeout(r, 400)); const r = document.createRange(); r.selectNodeContents(h); getSelection().removeAllRanges(); getSelection().addRange(r); return 1; })()`);
    // (under load the text bar can come late: wait for the heading to be in typing, then for the link field, up to 4 s)
    for (let i = 0; i < 20 && !(await evaluate(`document.querySelector('.editor-canvas section.scene h2').isContentEditable`)); i++) await sleep(200);
    await keyDown('k', 'KeyK', 75, 2);
    let field2 = false;
    for (let i = 0; i < 20 && !(field2 = await evaluate(`document.activeElement.classList.contains('editor-textbar-link')`)); i++) await sleep(200);
    await type('Some words here'); await enter(); await sleep(300);
    const refused = await evaluate(`({ h2: document.querySelector('.editor-canvas section.scene h2').innerHTML, open: document.activeElement.classList.contains('editor-textbar-link') })`);
    await evaluate(`(i => { i.value = 'add a language'; })(document.querySelector('.editor-textbar-link')); 1`); await enter(); await sleep(400);
    const linked = await evaluate(`document.querySelector('.editor-canvas section.scene h2').innerHTML`);
    check(field2 && !/href/.test(refused.h2) && refused.open && linked === '<a href="#e251-b">Notes one</a>', 'editor251: the link field took words as a web address, or a slide title is not linked to its slide ' + JSON.stringify({ field2, refused, linked }));
  } else problems.push('editor251: the editor did not open at 1366x768');

  // 10. E4: a tall row at 1920x1080, then a window of 1280x600: the row is made lower and the slide keeps half the room
  if (await startEditor(1920, 1080, false, deckFile, 'e251-a')) {
    await keyDown('n', 'KeyN', 78, 3); await sleep(500);
    await evaluate(`document.querySelector('.notes-pane-resize').focus(); 1`);
    for (let i = 0; i < 8; i++) await keyDown('PageUp', 'PageUp', 33);
    const geometry = () => evaluate(`(() => { const p = document.querySelector('.editor-notes-pane').getBoundingClientRect(), s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(), area = document.querySelector('.editor-canvas-scroll').parentElement.clientHeight;
      return { pane: Math.round(p.height), slide: Math.round(s.height), area, max: Number(document.querySelector('.notes-pane-resize').getAttribute('aria-valuemax')) }; })()`);
    const big = await geometry();
    await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 600, deviceScaleFactor: 1, mobile: false }); await sleep(1200);
    const small = await geometry();
    check(big.pane >= 400 && small.pane <= small.area / 2 + 1 && small.max <= small.area / 2 + 1 && small.slide >= 200, 'editor251: after the window shrinks the tall notes row crushes the slide ' + JSON.stringify({ big, small }));
    // 11. E7: Format › Theme and colours… with Enter puts the keyboard on the theme in use
    await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }); await sleep(600);
    await evaluate(`document.querySelector('[data-menu-id="format"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="theme-colours"]').focus(); 1`); await enter(); await sleep(900);
    const look = await evaluate(`({ tag: document.activeElement.tagName, current: document.activeElement.classList.contains('is-current') && document.activeElement.classList.contains('gallery-tile'), ring: document.activeElement.matches(':focus-visible') })`);
    check(look.current && look.ring, 'editor251: Theme and colours… with Enter leaves the keyboard off the themes ' + JSON.stringify(look));
    await keyDown('Escape', 'Escape', 27); await sleep(400);
    // 12. E15: no chapter name of the slide list is cut at 1920
    const cut = await evaluate(`[...document.querySelectorAll('.editor-chapter-label')].filter(l => l.getClientRects().length && (l.scrollHeight > l.clientHeight + 1 || l.scrollWidth > l.clientWidth + 1)).map(l => l.textContent)`);
    const ai = await evaluate(`[...document.querySelectorAll('.editor-chapter-label')].some(l => /AI on your computer/.test(l.textContent))`);
    check(!cut.length && ai, 'editor251: chapter names in the slide list are cut at 1920 ' + JSON.stringify({ cut, ai }));
    // 13. E11 and E6: File › New presentation…: the starter tiles' "Aa" lies inside its tile; the main card's hover keeps its words readable (4.5:1)
    await evaluate(`document.querySelector('[data-menu-id="file"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="new"]').click(); 1`); await sleep(1500);
    const tiles = await evaluate(`[...document.querySelectorAll('.starter-swatch .gallery-theme')].filter(t => t.getClientRects().length).map(t => { const a = t.getBoundingClientRect(), b = t.querySelector(':scope > b').getBoundingClientRect(); return b.top >= a.top - 0.5 && b.bottom <= a.bottom + 0.5; })`);
    await evaluate(`document.querySelector('.starter-tile[data-starter]')?.click(); 1`); await sleep(1000);
    const at = await evaluate(`(c => c && (r => [r.x + r.width / 2, r.y + r.height / 2])(c.getBoundingClientRect()))(document.querySelector('.new-how-card.is-main'))`);
    let hover = null;
    if (at) {
      await call('Input.dispatchMouseEvent', { type: 'mouseMoved', x: at[0], y: at[1], button: 'none' }); await sleep(500);
      hover = await evaluate(`(c => { const box = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const rgb = colour => { box.clearRect(0, 0, 1, 1); box.fillStyle = '#000'; box.fillStyle = colour; box.fillRect(0, 0, 1, 1); return [...box.getImageData(0, 0, 1, 1).data].slice(0, 3); };
        const lum = c => { const [r, g, b] = c.map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
        const s = getComputedStyle(c), l1 = lum(rgb(getComputedStyle(c.querySelector('b')).color)), l2 = lum(rgb(s.backgroundColor));
        return { hovered: c.matches(':hover'), ratio: Math.round((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) * 10) / 10, bg: s.backgroundColor, fg: getComputedStyle(c.querySelector('b')).color }; })(document.querySelector('.new-how-card.is-main'))`);
    }
    check(tiles.length >= 8 && tiles.every(Boolean), 'editor251: the "Aa" of a starter theme tile is cut off ' + JSON.stringify(tiles));
    check(hover && hover.hovered && hover.ratio >= 4.5, 'editor251: the main New presentation card is unreadable on hover ' + JSON.stringify(hover));
    for (let i = 0; i < 3 && await evaluate(`!!document.querySelector('.editor-dialog:not([hidden])')`); i++) { await keyDown('Escape', 'Escape', 27); await sleep(400); }
    // 14. E14: "contact" in + New slide finds Thank you first
    await evaluate(`document.querySelector('[data-action="add-slide"]').click(); 1`); await sleep(1200);
    const contact = await evaluate(`(async () => { const box = document.querySelector('.layout-finder input'); box.value = 'contact'; box.dispatchEvent(new Event('input', { bubbles: true })); await new Promise(r => setTimeout(r, 300));
      return [...document.querySelectorAll('.editor-template-grid button[data-action="add-template"]:not([hidden])')].map(b => b.dataset.template).slice(0, 3); })()`);
    check(contact[0] === 'template-thanks', 'editor251: "contact" does not find Thank you first ' + JSON.stringify(contact));
  } else problems.push('editor251: the editor did not open at 1920x1080');

  // 15. E5: a tablet lying down (1024x768, touch) shows the notes under the slide
  if (await startEditor(1024, 768, true, deckFile, 'e251-a')) {
    await keyDown('n', 'KeyN', 78, 3); await sleep(800);
    const tablet = await evaluate(`(p => ({ shown: p.getClientRects().length > 0, lines: p.querySelectorAll('.notes-line').length, above: Math.round(document.querySelector('.editor-canvas-scroll').getBoundingClientRect().bottom) <= Math.round(p.getBoundingClientRect().top) + 1 }))(document.querySelector('.editor-notes-pane'))`);
    check(tablet.shown && tablet.lines >= 5 && tablet.above, 'editor251: a tablet lying down at 1024x768 does not show the notes under the slide ' + JSON.stringify(tablet));
  } else problems.push('editor251: the editor did not open at 1024x768 (touch)');

  // 16. E12: at 683x384 the message names Properties › Slide (the Slide tab is out of sight there)
  if (await startEditor(683, 384, false, deckFile, 'e251-a')) {
    await keyDown('n', 'KeyN', 78, 3); await sleep(600);
    const toast = await evaluate(`[...document.querySelectorAll('.toast, [role=status], [aria-live]')].map(t => t.textContent.trim()).find(t => /notes under the slide show/.test(t)) || null`);
    check(toast && /Properties › Slide/.test(toast), 'editor251: the too small window message does not name Properties › Slide ' + JSON.stringify(toast));
  } else problems.push('editor251: the editor did not open at 683x384');
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
}
