// ui_flows part editor255 (round 255, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor255 node tests/ui_flows.mjs).
//   The feature: a large window shows the wide slide list with its chapters (1920 x 1080, 2560 x 1440), a laptop keeps the thin one, and the slide never gets smaller as the window grows
//   (1100 to 2600 px); a thin list shows a folded chapter's "+3", its name on hover, and a click on its tick folds or opens it.
//   The fixes: F7 keys after a click on a slide, the chapter rename field (styled, over its head, an emptied name clears it, a click away keeps the keyboard there), O7/O8 Move to…,
//   O17 one Insert, F13 "Applies to", F5 the Style card at 300 px, Sol's picture pasted on the slide it was pasted on (F17 Describe this picture), O15 a blocked operator window,
//   Carbon's Help › Keyboard shortcuts in a copy without the presenter view, the notes' click kept by a paste of several lines, and Astra's Dutch words in the slide list, the reading
//   version's list and the tablet's filmstrip.
import { quiet } from './quiet.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

/** The deck: the sample deck and four slides of one chapter "Chapter A" (the first with a click), then a slide of its own. */
function fixtureOf(page, folder) {
  const slide = (name, title, words, extra = '', more = '') => '<section class="scene" data-name="' + name + '" data-title="' + title + '"' + extra + '><div class="content"><h2>' + words + '</h2><ul class="big-list"><li><span>One point</span></li>' + more + '</ul></div></section>';
  const slides = slide('e255-a1', 'Chapter A', 'First of A', '', '<li data-reveal-step="1"><span>Second point</span></li>') + slide('e255-a2', 'Chapter A', 'Second of A') + slide('e255-a3', 'Chapter A', 'Third of A') + slide('e255-a4', 'Chapter A', 'Fourth of A') + slide('e255-b', 'Chapter B', 'Alone in B');
  const file = join(folder, 'editor255.html');
  writeFileSync(file, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slides + '<!-- ==================== END OF THE SLIDES'));
  return file;
}

/** The part (round 255, the editor), with the helpers of ui_flows.mjs. */
export async function editor255({ waitFor, call, evaluate, sleep, check, problems, startEditor, folder, page }) {
  const key = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
  const clickAt = async (x, y) => { await mouse('mouseMoved', x, y, { button: 'none' }); await mouse('mousePressed', x, y); await mouse('mouseReleased', x, y); await sleep(500); };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(700); };
  const toasts = () => evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | ')`);

  // 1. the feature: widths 1100 to 2600 px at two heights: the slide never gets smaller; 1920 x 1080 and wider show the names and the chapters, 1366 x 768 stays thin
  for (const height of [900, 1080]) {
    if (!await startEditor(1100, height, false)) { problems.push('editor255: the editor did not open at 1100x' + height); continue; }
    let before = null;
    const rows = [];
    for (let width = 1100; width <= 2600; width += 30) {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }); await sleep(140);
      const measure = () => evaluate(`(() => { const e = document.querySelector('.editor'), s = document.querySelector('.editor-canvas section.scene'), r = s ? s.getBoundingClientRect() : null;
        return { width: innerWidth, slide: r ? Math.round(r.width * 10) / 10 : 0, thin: e.classList.contains('is-thin-list'), heads: [...document.querySelectorAll('.editor-chapter-label')].filter(x => x.getClientRects().length && x.getBoundingClientRect().width > 20).length,
          titles: [...document.querySelectorAll('.editor-slide-list .editor-slide-title')].filter(x => x.getClientRects().length).length, cols: getComputedStyle(e).gridTemplateColumns }; })()`);
      let now = await measure();
      for (let tries = 0; tries < 12; tries++) { await sleep(300); const again = await measure(); const same = JSON.stringify(again) === JSON.stringify(now); now = again; if (same) break; }   // (round 268: the layout settles in steps after a resize: compare two samples 300 ms apart that are equal)
      rows.push(now);
      if (before) check(now.slide >= before.slide - 0.5, 'editor255: the slide got smaller from ' + before.width + ' to ' + width + ' px wide at ' + height + ' px high ' + JSON.stringify({ before, now }));
      if (width >= 1940) check(!now.thin && now.heads > 0 && now.titles > 0, 'editor255: at ' + width + 'x' + height + ' the slide list shows no names or chapters ' + JSON.stringify(now));
      before = now;
    }
    if (process.env.EDITOR255_LOG) console.log(height, rows.map(row => row.width + ':' + row.slide + (row.thin ? 't' : 'w')).join(' '));
  }
  if (await startEditor(1366, 768, false)) check(await evaluate(`document.querySelector('.editor').classList.contains('is-thin-list')`), 'editor255: at 1366x768 the slide list is not thin any more');

  const deckFile = fixtureOf(page, folder);
  if (!await startEditor(1366, 768, false, deckFile, 'e255-a1')) { problems.push('editor255: the editor did not open on the fixture'); return; }
  await sleep(600);
  const lines = `[...document.querySelectorAll('.editor-slide-list > li')]`;
  const line = name => `${lines}.find(li => li.querySelector('.editor-thumb section.scene[data-name="${name}"]'))`;
  const openName = () => evaluate(`document.querySelector('.editor-canvas section.scene')?.dataset.name`);
  const middleOf = async selector => evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${selector})`);

  // 2. a thin list: the chapter's name on hover, a click on its tick folds the chapter ("+3" on its picture), a second click opens it
  const thumb = await middleOf(`${line('e255-a1')}.querySelector('.editor-thumb')`);
  await mouse('mouseMoved', thumb[0], thumb[1], { button: 'none' }); await sleep(300);
  const pill = await evaluate(`(l => { const r = l.getBoundingClientRect(), c = getComputedStyle(l); return { shown: c.display !== 'none' && r.width > 20, text: l.textContent, position: c.position }; })(${line('e255-a1')}.querySelector('.editor-chapter-label'))`);
  check(pill.shown && pill.text === 'Chapter A' && pill.position === 'absolute', 'editor255: a thin list does not show the chapter\'s name over its tick on hover ' + JSON.stringify(pill));
  const tick = await middleOf(`${line('e255-a1')}.querySelector('.editor-chapter-head')`);
  await clickAt(tick[0], tick[1]); await sleep(400);
  const folded = await evaluate(`({ away: ${lines}.filter(li => li.classList.contains('is-folded-away')).length, more: (m => m && m.getClientRects().length ? m.textContent : '')(${line('e255-a1')}.querySelector('.editor-thumb-more')) })`);
  check(folded.away === 3 && folded.more === '+3', 'editor255: a click on the tick of a thin list did not fold the chapter, or its picture has no +3 ' + JSON.stringify(folded));
  const tick2 = await middleOf(`${line('e255-a1')}.querySelector('.editor-chapter-head')`);
  await clickAt(tick2[0], tick2[1]); await sleep(400);
  check(await evaluate(`${lines}.filter(li => li.classList.contains('is-folded-away')).length`) === 0, 'editor255: a second click on the tick did not open the chapter');

  // 3. F7: after a click on a slide in the list (no element selected), ↓ End Home go to other slides
  const a1 = await middleOf(`${line('e255-a1')}.querySelector('.editor-thumb')`);
  await clickAt(a1[0], a1[1]); await sleep(400);
  await key('ArrowDown', 'ArrowDown', 40); await sleep(400);
  const down = await openName();
  await key('End', 'End', 35); await sleep(400);
  const end = await openName(), count = await evaluate(`${lines}.length`), lastName = await evaluate(`${lines}[${lines}.length - 1].querySelector('.editor-thumb section.scene').dataset.name`);
  await key('Home', 'Home', 36); await sleep(400);
  const home = await openName();
  check(down === 'e255-a2' && end === lastName && home === await evaluate(`${lines}[0].querySelector('.editor-thumb section.scene').dataset.name`), 'editor255: F7 after a click on a slide, ↓ End Home did not go to other slides ' + JSON.stringify({ down, end, lastName, home, count }));

  // 4. the rename field: F2 after a click on a slide of the chapter; over its head, styled; Esc keeps the name
  const a2 = await middleOf(`${line('e255-a2')}.querySelector('.editor-thumb')`);
  await clickAt(a2[0], a2[1]); await sleep(400);
  await key('F2', 'F2', 113); await sleep(400);
  const field = await evaluate(`(f => { if (!f) return null; const r = f.getBoundingClientRect(), list = document.querySelector('.editor-slides').getBoundingClientRect(), head = ${line('e255-a1')}.querySelector('.editor-chapter-head').getBoundingClientRect(), add = document.querySelector('.editor-slides .editor-add-slide')?.getBoundingClientRect();
    return { position: getComputedStyle(f).position, focused: document.activeElement === f, value: f.value, lang: f.lang, inList: r.left >= list.left - 1 && r.right <= list.right + 1, nearHead: Math.abs((r.top + r.height / 2) - (head.top + head.height / 2)) <= 16, aboveAdd: !add || r.bottom <= add.top + 1 }; })(document.querySelector('.editor-chapter-rename'))`);
  check(field && field.position === 'absolute' && field.focused && field.value === 'Chapter A' && field.inList && field.nearHead && field.aboveAdd, 'editor255: F2 does not show a styled rename field over the chapter\'s head ' + JSON.stringify(field));
  await key('Escape', 'Escape', 27); await sleep(300);
  // a click on the slide area while renaming: the name is kept, the keyboard stays where the click put it (not pulled back to the list)
  await key('F2', 'F2', 113); await sleep(300);
  await evaluate(`(f => f && (f.value = 'Chapter A'))(document.querySelector('.editor-chapter-rename')); 1`);
  await evaluate(`document.querySelector('.editor-bar [data-action="command-palette"]').focus(); 1`); await sleep(400);
  check(await evaluate(`!document.querySelector('.editor-chapter-rename') && !document.activeElement.closest('.editor-slide-list')`), 'editor255: leaving the rename field pulled the keyboard back to the slide list');
  // Enter on an emptied field clears the chapter's name (one undo step), as emptying the Slide tab's Chapter field does
  await evaluate(`${line('e255-a2')}.focus(); 1`); await sleep(200);
  const steps = Number(await evaluate(`document.querySelector('.editor').dataset.undoSteps || 0`));
  await key('F2', 'F2', 113); await sleep(300);
  await evaluate(`(f => f && (f.value = ''))(document.querySelector('.editor-chapter-rename')); 1`);
  await key('Enter', 'Enter', 13); await sleep(700);
  const cleared = await evaluate(`({ steps: Number(document.querySelector('.editor').dataset.undoSteps || 0), heads: [...document.querySelectorAll('.editor-chapter-head')].map(h => h.closest('li').querySelector('.editor-thumb section.scene')?.dataset.name).filter(n => /^e255-a/.test(n || '')).length })`);
  check(cleared.steps === steps + 1 && cleared.heads === 0, 'editor255: Enter on an emptied rename field did not clear the chapter\'s name in one undo step ' + JSON.stringify({ steps, cleared }));
  await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); check(await waitFor(`${line('e255-a1')}.classList.contains('is-chapter-start')`, Math.max(3 * 800, 2000)),  'editor255: Undo did not bring the chapter\'s name back'); await quiet(evaluate, 800);

  // 5. O7/O8: Slide › Move to… names each slide by its heading with its chapter muted, rings only the focused row; Esc gives the keyboard back
  await evaluate(`${line('e255-a2')}.click(); 1`); await sleep(500);
  await evaluate(`document.querySelector('[data-menu-id="slide"]').click(); 1`); await sleep(300);
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-menu [data-command="slide-move-to"]')); 1`); await sleep(600);
  const move = await evaluate(`(() => { const rows = [...document.querySelectorAll('.editor-move-menu button')], a3 = rows.find(b => /Third of A/.test(b.textContent)), now = rows.find(b => b.hasAttribute('aria-current'));
    return { rows: rows.length, a3: a3 && a3.textContent, chapter: a3 && (c => c && getComputedStyle(c).color !== getComputedStyle(a3).color)(a3.querySelector('.move-chapter')), currentOutline: now && getComputedStyle(now).outlineStyle, focused: document.activeElement && document.activeElement.closest('.editor-move-menu') ? 1 : 0 }; })()`);
  check(move.rows > 5 && /Third of A/.test(move.a3 || '') && /Chapter A/.test(move.a3 || '') && move.chapter && move.currentOutline === 'none' && move.focused, 'editor255: O7 Move to… does not list headings with the chapter muted, or rings the open slide ' + JSON.stringify(move));
  await key('Escape', 'Escape', 27); await sleep(400);
  const back = await evaluate(`({ open: !!document.querySelector('.editor-move-menu:not(.is-leaving)'), body: document.activeElement === document.body || !document.activeElement, on: document.activeElement && (document.activeElement.getAttribute('aria-label') || document.activeElement.textContent || '').slice(0, 40) })`);
  check(!back.open && !back.body, 'editor255: O8 Esc in Move to… left the keyboard on the page body ' + JSON.stringify(back));

  // 6. O17 one Insert on screen (the bar's + is named Insert), F13 the Slide tab's choice is "Applies to"
  const insert = await evaluate(`(b => ({ label: b.querySelector('.bar-label').getBoundingClientRect().width, name: b.textContent.trim(), menu: !!document.querySelector('[data-menu-id="insert"]') }))(document.querySelector('.editor-insert-button'))`);
  check(insert.label <= 1 && insert.name === 'Insert' && insert.menu, 'editor255: O17 the bar still shows the word Insert beside the Insert menu, or lost its name ' + JSON.stringify(insert));
  await evaluate(`document.querySelector('.editor-panel [data-tab="slide"]')?.click(); 1`); await sleep(500);
  const scope = await evaluate(`(l => l && l.querySelector('span').textContent)(document.querySelector('.editor-title-scope'))`);
  check(scope === 'Applies to', 'editor255: F13 the Slide tab\'s choice under Chapter is not called Applies to: ' + scope);

  // 7. F5: the Element tab at 1366 x 768 (a 300 px panel): no card's content is wider than the card, Choose style… is inside it
  const heading = await middleOf(`document.querySelector('.editor-canvas section.scene h2')`);
  await clickAt(heading[0], heading[1]); await sleep(700);
  const style = await evaluate(`(() => { const wide = [...document.querySelectorAll('.editor-panel .editor-card')].filter(c => c.getClientRects().length && c.scrollWidth > c.clientWidth + 1).length;
    const b = document.querySelector('.editor-panel .gallery-choose button'), card = b && b.closest('.editor-card'); return { wide, inCard: !!b && b.getBoundingClientRect().right <= card.getBoundingClientRect().right - 4, sections: [...document.querySelectorAll('.editor-panel .editor-section')].filter(s => s.getClientRects().length && s.scrollWidth > s.clientWidth + 1).length }; })()`);
  check(style.wide === 0 && style.inCard && style.sections === 0, 'editor255: F5 a card of the Element tab is wider than the panel, or Choose style… is cut ' + JSON.stringify(style));
  await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27);

  // 8. Sol: a picture pasted on slide a3 lands on a3 even when another slide is opened while it is read; F17 the message offers Describe this picture
  await evaluate(`${line('e255-a3')}.click(); 1`); await sleep(500);
  const png = await evaluate(`(async () => { const c = document.createElement('canvas'); c.width = 640; c.height = 360; const x = c.getContext('2d'); x.fillStyle = '#3a6'; x.fillRect(0, 0, 640, 360); return new Promise(done => c.toBlob(b => { const r = new FileReader(); r.onload = () => done(r.result); r.readAsDataURL(b); }, 'image/png')); })()`);
  await evaluate(`(async () => { const blob = await (await fetch(${JSON.stringify(png)})).blob(); const dt = new DataTransfer(); dt.items.add(new File([blob], 'image.png', { type: 'image/png' })); document.activeElement && document.activeElement.blur(); document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); ${line('e255-b')}.click(); return 1; })()`);
  await sleep(2500);
  const pasted = await evaluate(`({ open: document.querySelector('.editor-canvas section.scene')?.dataset.name, here: document.querySelectorAll('.editor-canvas section.scene img[data-asset*="pasted"]').length,
    b: (l => l.querySelectorAll('img[data-asset*="pasted"]').length)(${line('e255-b')}), a3: (l => l.querySelectorAll('img[data-asset*="pasted"]').length)(${line('e255-a3')}) })`);
  const said = await toasts(), describe = await evaluate(`!![...document.querySelectorAll('.toast button')].find(b => b.textContent === 'Describe it')`);
  check(pasted.open === 'e255-a3' && pasted.here === 1 && pasted.b === 0, 'editor255: a picture pasted on one slide landed on the slide opened meanwhile ' + JSON.stringify(pasted));
  check(/Picture added\. Describe it/.test(said) && describe, 'editor255: F17 the paste message does not offer Describe it: ' + said);   // (round 306: one message for every new picture)
  if (describe) {
    await evaluate(`[...document.querySelectorAll('.toast button')].find(b => b.textContent === 'Describe it').click(); 1`); check(await waitFor(`(f => !!f && document.activeElement === f)(document.querySelector('[data-element-field="alt"]'))`, Math.max(3 * 900, 2000)),  'editor255: F17 Describe this picture does not put the keyboard in the picture\'s description field'); await quiet(evaluate, 900);
  }

  // 9. the notes under the slide: a paste of several lines in a line of click 1 keeps its click
  await evaluate(`${line('e255-a1')}.click(); 1`); await sleep(500);
  await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await key('n', 'KeyN', 78, 3); await sleep(700);
  if (await evaluate(`!!document.querySelector('.editor-notes-pane .notes-text')`)) {
    await evaluate(`(t => { t.focus(); const r = document.createRange(); r.selectNodeContents(t); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(document.querySelector('.editor-notes-pane .notes-text')); 1`);
    await call('Input.insertText', { text: '1: Say the second point' }); await sleep(500);
    const chip = await evaluate(`document.querySelector('.editor-notes-pane .notes-line')?.dataset.step`);
    await evaluate(`(t => { t.focus(); const r = document.createRange(); r.selectNodeContents(t); r.collapse(false); const s = getSelection(); s.removeAllRanges(); s.addRange(r); })(document.querySelector('.editor-notes-pane .notes-line[data-step="1"] .notes-text')); 1`);
    const editable = await evaluate(`document.querySelector('.editor-notes-pane .notes-text').getAttribute('contenteditable')`);
    await call('Input.insertText', { text: ' now\nAnd a new line' }); await sleep(700);
    const after = await evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line')].map(r => r.dataset.step + ':' + r.textContent.trim())`);
    check(chip === '1' && after.some(row => /^1:.*Say the second point now/.test(row)) && after.some(row => /And a new line/.test(row)), 'editor255: a paste of several lines in a line of click 1 lost the click (' + editable + ') ' + JSON.stringify({ chip, after }));
    await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await key('n', 'KeyN', 78, 3); await sleep(400);
  } else problems.push('editor255: Ctrl+Alt+N did not open the notes under the slide');

  // 10. O15: File › Operator window… with pop-ups blocked: the editor stays, the message names the window and offers Open again
  await evaluate(`window.__open = window.open; window.open = () => null; 1`);
  await command('Operator window');
  const blocked = await evaluate(`({ editing: document.querySelector('.deck').classList.contains('is-editing') && !!document.querySelector('.editor-canvas'), said: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '), again: !![...document.querySelectorAll('.toast button')].find(b => b.textContent === 'Open again') })`);
  check(blocked.editing && /Operator/.test(blocked.said) && blocked.again, 'editor255: O15 a blocked operator window closed the editor or gave no Open again ' + JSON.stringify(blocked));
  await evaluate(`window.open = window.__open; 1`);

  // 11. Carbon: Help › Keyboard shortcuts in a copy without the presenter view lists the editor's keys (it broke on the presenter view's list)
  const copy = join(folder, 'editor255-no-presenter.html');
  try {
    execFileSync('python', [join(here, '..', '.claude', 'skills', 'animated-presentation', 'scripts', 'deck.py'), 'export', page, '--kind', 'no-presenter', '--out', copy], { stdio: 'pipe', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
    if (await startEditor(1366, 768, false, copy)) {
      await command('Keyboard shortcuts');
      const sheet = await evaluate(`({ groups: document.querySelectorAll('.editor-dialog:not([hidden]) .shortcuts-group').length, rows: document.querySelectorAll('.editor-dialog:not([hidden]) .shortcuts-group [data-find]').length, presenting: [...document.querySelectorAll('.shortcuts-group h4')].some(h => /present/i.test(h.textContent)) })`);
      check(sheet.groups > 2 && sheet.rows > 10 && !sheet.presenting, 'editor255: Help › Keyboard shortcuts in a copy without the presenter view is empty or lists its keys ' + JSON.stringify(sheet));
      await key('Escape', 'Escape', 27);
    } else problems.push('editor255: the editor did not open in the copy without the presenter view');
  } catch (error) { problems.push('editor255: deck.py export --kind no-presenter failed: ' + String(error.stderr || error.message).slice(0, 300)); }

  // 12. Astra: editing the Dutch slides: the slide list's options say their words in Dutch (English words about them apart), the reading version's list is Dutch
  if (await startEditor(1366, 768, false, page, '', '?lang=nl')) {
    const option = await evaluate(`(li => ({ lang: li.lang, label: li.getAttribute('aria-label'), about: (d => d && (d.lang + ':' + d.textContent))(document.getElementById(li.getAttribute('aria-describedby') || '-')) }))(document.querySelector('.editor-slide-list > li.is-chapter-start') || document.querySelector('.editor-slide-list > li'))`);
    check(option.lang === 'nl' && !/chapter of/.test(option.label || '') && (!option.about || /^en:/.test(option.about)), 'editor255: a Dutch slide list option mixes English into its Dutch name ' + JSON.stringify(option));
    const dutch = await evaluate(`[...document.querySelectorAll('.editor-slide-list .editor-slide-title')].map(t => t.textContent).slice(0, 3)`);
    await command('share and export'); await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); document.querySelector('.share-card[data-card=reading] [data-go]').click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(800);   // (round 287: the reading version is a card of Share and export, no row of Ctrl+K)
    const listed = await evaluate(`[...document.querySelectorAll('.editor-dialog:not([hidden]) .scope-list li')].map(li => li.textContent).slice(0, 3)`);
    check(listed.filter(text => dutch.includes(text)).length >= 2, 'editor255: the reading version\'s list is not in the language edited ' + JSON.stringify({ dutch, listed }));
    await key('Escape', 'Escape', 27);
  } else problems.push('editor255: the editor did not open in Dutch');
  // the tablet's filmstrip in Dutch: the captions are the Dutch headings
  if (await startEditor(768, 1024, true, page, '', '?lang=nl')) {
    const film = await evaluate(`[...document.querySelectorAll('.film-cell')].slice(0, 3).map(c => ({ lang: c.lang, title: c.querySelector('.film-title')?.textContent, chapter: c.dataset.chapter }))`);
    check(film.length && film.every(cell => cell.lang === 'nl') && !film.some(cell => /^(Welcome|Your whole talk)/.test(cell.title || '') || cell.chapter === 'Welcome'), 'editor255: the Dutch filmstrip shows English words ' + JSON.stringify(film));
  } else problems.push('editor255: the editor did not open on a tablet in Dutch');
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
}
