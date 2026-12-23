// ui_flows part editor252 (round 252, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor252 node tests/ui_flows.mjs).
//   E1: notes with a heading, bare words, a nested list, a quote and a div show every word as a line; emptying some lines keeps the others, nothing unseen goes.
//   E4: "·<tab>" bullets pasted from Word become plain lines. E3: picked slides are aria-selected in a multi-select list, the open one aria-current.
//   E2 and E8: Format › Theme and colours… puts the keyboard on a theme tile in sight, titled as the command; All slides says "Theme and colours…".
//   E9: the Outline view shows "Press E" without its touch twin. E10: fewer chart series says which went, with Undo. E11: one line left out says "1 line".
//   The feature and E5/E6: Slides from an outline turns a Markdown table into a chart (Chart / Table buttons, a linked data table, one undo step) and keeps
//   sub-points; a paste of rows on the canvas with nothing selected asks "Make a chart from these 3 rows?" (Chart, Table, Esc), one undo step.
//   E7: on a touch tablet the Animations tab's names get the whole first line; the bar's button is "Edit numbers…". E11: a tray message that fits is never cut at 683x384.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The deck: the sample deck and three slides: notes of every kind, a chart of two series, an empty slide for pastes. */
function fixtureOf(page, folder) {
  const slides = '<section class="scene" data-name="e252-notes" data-title="Notes"><div class="content"><h2>Notes of every kind</h2><ul><li>Open it: <span class="on-keys">press E</span><span class="on-touch">tap Edit</span></li><li>Then save it</li></ul></div>' +
    '<aside class="speaker-notes"><h3>Heading line</h3>Bare words here<ul><li>Parent words<ul><li>Child one</li><li>Child two</li></ul></li></ul><blockquote>Quoted words</blockquote><div>Div words</div><p>Para one</p></aside></section>' +
    '<section class="scene" data-name="e252-chart" data-title="Chart"><div class="content"><h2>Two series</h2><figure class="chart reveal" style="--order:1" data-chart="bar"><table><tr><th></th><th>Ours</th><th>Theirs</th></tr><tr><th>North</th><td>12</td><td>9</td></tr><tr><th>South</th><td>7</td><td>11</td></tr></table></figure></div></section>' +
    '<section class="scene" data-name="e252-empty" data-title="Sales by region"><div class="content"><h2>Sales by region</h2></div></section>';
  const file = join(folder, 'editor252.html');
  writeFileSync(file, readFileSync(page, 'utf8').replace('<!-- ==================== END OF THE SLIDES', slides + '<!-- ==================== END OF THE SLIDES'));
  return file;
}

/** The part (round 252, the editor), with the helpers of ui_flows.mjs. */
export async function editor252({ call, evaluate, sleep, check, problems, startEditor, folder, page }) {
  const deckFile = fixtureOf(page, folder);
  const keyDown = async (key, code, vk, modifiers = 0, text) => { await call('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk, text }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(200); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const paneLines = () => evaluate(`[...document.querySelectorAll('.editor-notes-pane .notes-line .notes-text')].map(t => t.textContent)`);
  const canvasNotes = () => evaluate(`document.querySelector('.editor-canvas section.scene > .speaker-notes')?.innerHTML ?? null`);
  const goTo = async name => { await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].find(li => li.dataset.name === '${name}' || li.querySelector('[data-name="${name}"]'))?.click(); 1`); await sleep(700); };
  const slideIndex = name => evaluate(`[...document.querySelectorAll('.editor-slide-list > li')].findIndex(li => li.querySelector('[data-name="${name}"]'))`);
  const emptyLine = text => evaluate(`(async () => { const t = [...document.querySelectorAll('.editor-notes-pane .notes-text')].find(x => x.textContent === ${JSON.stringify(text)}); if (!t) return false; t.focus(); getSelection().selectAllChildren(t); document.execCommand('delete'); await new Promise(r => setTimeout(r, 120)); return true; })()`);
  const menu = (id, command, sub) => evaluate(`(async () => { const wait = ms => new Promise(r => setTimeout(r, ms)); document.querySelector('.editor-menubar [data-menu-id="${id}"]').click(); await wait(350);
    ${sub ? `const head = [...document.querySelectorAll('.menu-sub-head')].find(b => b.textContent.includes(${JSON.stringify(sub)})); if (head) { head.click(); await wait(300); }` : ''}
    const row = document.querySelector('.editor-menubar-menu [data-command="${command}"]'); if (!row) return null; const label = row.querySelector('.menu-label')?.textContent.trim(); row.click(); return label; })()`);
  const pasteText = text => evaluate(`(() => { const data = new DataTransfer(); data.setData('text/plain', ${JSON.stringify(text)}); document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })); return 1; })()`);

  if (await startEditor(1366, 768, false, deckFile, 'e252-notes')) {
    // 1. E1: every word of the notes is a line in the pane
    await keyDown('n', 'KeyN', 78, 3); await sleep(700);
    const shown = await paneLines();
    check(shown.join('/') === 'Heading line/Bare words here/Parent words/Child one/Child two/Quoted words/Div words/Para one', 'editor252: the notes pane does not show every word of the notes as a line ' + JSON.stringify(shown));
    // emptying three lines keeps the five others (in the file too), with their heading, list and quote marks where words stay
    for (const text of ['Heading line', 'Parent words', 'Quoted words']) await emptyLine(text);
    await evaluate(`document.activeElement.blur(); 1`); await sleep(1600);
    const kept = await canvasNotes();
    const words = ['Bare words here', 'Child one', 'Child two', 'Div words', 'Para one'];
    check(kept && words.every(word => kept.includes(word)) && !/Heading line|Parent words|Quoted words/.test(kept) && /<ul><li>(<p><\/p>)?<ul><li>Child one<\/li><li>Child two<\/li><\/ul><\/li><\/ul>/.test(kept) && /<div>Div words<\/div>/.test(kept),
      'editor252: emptying three note lines lost words the pane showed, or kept the emptied ones ' + JSON.stringify(kept));
    // emptying every line: the notes go, as the person emptied every word
    for (const text of words) await emptyLine(text);
    await evaluate(`document.activeElement.blur(); 1`); await sleep(1600);
    check(await canvasNotes() === null, 'editor252: notes whose every line was emptied stay in the slide ' + JSON.stringify(await canvasNotes()));
    // 2. E4: Word's bullets and tabs in a pasted text become plain lines
    await evaluate(`(t => { t.focus(); })(document.querySelector('.editor-notes-pane .notes-text')); 1`);
    await call('Input.insertText', { text: '·\tFirst pasted\n·\tSecond\tpasted' }); await sleep(900);
    const pasted = await paneLines();
    check(pasted.includes('First pasted') && pasted.includes('Second pasted') && !pasted.some(line => /\t|·/.test(line)), 'editor252: Word bullets and tabs stay in pasted notes ' + JSON.stringify(pasted));
    await keyDown('Escape', 'Escape', 27); await sleep(300);
    // 3. E3: Ctrl+click picks a slide: the list is multi-select, both picked lines are selected, the open one is current
    const other = await slideIndex('e252-chart');
    await evaluate(`document.querySelector('.editor-slide-list').children[${other}].dispatchEvent(new MouseEvent('click', { bubbles: true, ctrlKey: true })); 1`); await sleep(500);
    const picks = await evaluate(`(l => ({ multi: l.getAttribute('aria-multiselectable'), selected: [...l.children].filter(li => li.getAttribute('aria-selected') === 'true').length, current: [...l.children].filter(li => li.getAttribute('aria-current') === 'true').map(li => li.classList.contains('is-selected')) }))(document.querySelector('.editor-slide-list'))`);
    check(picks.multi === 'true' && picks.selected === 2 && picks.current.join() === 'true', 'editor252: picked slides are not announced as selected in a multi-select list ' + JSON.stringify(picks));
    await keyDown('Escape', 'Escape', 27); await sleep(400);
    // 4. E2 and E8: Format › Theme and colours… : the keyboard on a theme tile in sight under the pages' top; the sheet keeps the command's name, the All slides button says "Theme and colours…"
    const label = await menu('format', 'theme-colours'); await sleep(1100);
    const look = await evaluate(`(() => { const a = document.activeElement, r = a.getBoundingClientRect(), box = document.getElementById('settingsSections').getBoundingClientRect(); return { tile: a.classList.contains('gallery-tile'), inSight: r.top >= box.top + 12 - 1 && r.bottom <= box.bottom + 1, title: document.getElementById('settingsTitle').textContent }; })()`);
    check(label === 'Theme and colours…' && look.tile && look.inSight && look.title === 'Theme and colours', 'editor252: Theme and colours… leaves the focused theme out of sight, or is titled wrongly ' + JSON.stringify({ label, look }));
    await keyDown('Escape', 'Escape', 27); await sleep(500);
    await evaluate(`document.querySelector('.editor-tabs button[data-tab="deck"]').click(); 1`); await sleep(500);
    const allSlides = await evaluate(`document.querySelector('.editor-panel-body [data-action="theme-settings"]')?.textContent || null`);
    check(allSlides === 'Theme and colours…', 'editor252: the All slides tab does not say Theme and colours… ' + JSON.stringify(allSlides));
    // 5. E10: fewer series says which went, with Undo that brings it back
    await goTo('e252-chart');
    await evaluate(`(c => { c.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); c.click(); })(document.querySelector('.editor-canvas section.scene .chart')); 1`); await sleep(600);
    await evaluate(`document.querySelector('.editor-tabs button[data-tab="element"]').click(); 1`); await sleep(500);
    await evaluate(`(f => { f.value = '1'; f.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('[data-element-field="chartSeries"]')); 1`); await sleep(700);
    const gone = await evaluate(`(t => t && { text: t.textContent, button: t.querySelector('button')?.textContent })(document.querySelector('.toast.has-action'))`);
    await evaluate(`document.querySelector('.toast.has-action button')?.click(); 1`); await sleep(800);
    const series = await evaluate(`document.querySelectorAll('.editor-canvas section.scene .chart tr:first-child th').length`);
    check(gone && /Taken out of the chart: “Theirs”\./.test(gone.text) && gone.button === 'Undo' && series === 3, 'editor252: lowering the series deletes a column without a word, or its Undo does not bring it back ' + JSON.stringify({ gone, series }));
    // 6. E9: the Outline view shows the line for keys only ("Press E"), not its touch twin
    await goTo('cockpit');
    await menu('view', 'view-outline'); await sleep(1200);
    const twins = await evaluate(`[...document.querySelectorAll('.editor-oview .on-touch')].filter(e => e.getClientRects().length).length + '/' + [...document.querySelectorAll('.editor-oview .on-keys')].filter(e => e.getClientRects().length).length`);
    check(/^0\/[1-9]/.test(twins), 'editor252: the Outline view shows both the key and the touch line (shown touch/keys) ' + twins);
    await menu('view', 'view-outline'); await sleep(800);
    // 7. The feature, E5 and E6: Slides from an outline with a Markdown table and sub-points
    await goTo('e252-empty');
    await menu('slide', 'outline-slides', 'More ways to add'); await sleep(800);
    const outlineText = '## Sales by region\n| Region | Sales |\n|---|---:|\n| North | 12,5 |\n| South | 9 |\n## Plan\n- First\n  - detail a\n- Second\n![a picture](x.png)';
    await evaluate(`(t => { t.value = ${JSON.stringify(outlineText)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.outline-text')); 1`); await sleep(400);
    const row = () => evaluate(`(li => li && { kind: li.querySelector('b').textContent, line: li.querySelector('span:not(.outline-grip)').textContent, pressed: [...li.querySelectorAll('[data-table-as]')].map(b => b.textContent + ':' + b.getAttribute('aria-pressed')).join(' ') })(document.querySelector('.outline-list > li'))`);
    const first = await row(), warn = await evaluate(`document.querySelector('.outline-warn').textContent`);
    await evaluate(`document.querySelector('.outline-list > li [data-table-as="table"]')?.click(); 1`); await sleep(300);
    const asTable = await row();
    await evaluate(`document.querySelector('.outline-list > li [data-table-as="chart"]')?.click(); 1`); await sleep(300);
    check(first && first.kind === 'Chart' && first.line === 'Sales by region · 2 rows × 1 series' && first.pressed === 'Chart:true Table:false' && asTable.kind === 'Table' && asTable.pressed === 'Chart:false Table:true' && /^1 line left out/.test(warn),
      'editor252: the outline does not list a Markdown table as a chart with Chart and Table buttons ' + JSON.stringify({ first, asTable, warn }));
    const before = await steps();
    await evaluate(`document.querySelector('.outline-insert')?.click(); 1`); await sleep(1500);
    const made = await evaluate(`(s => s && { name: s.dataset.name, h2: s.querySelector('h2')?.textContent, chart: (f => f && { kind: f.getAttribute('data-chart'), table: f.getAttribute('data-from-table'), column: f.getAttribute('data-from-column'), rows: [...f.querySelectorAll('tr')].map(r => r.textContent.trim()), caption: !!f.querySelector('figcaption') })(s.querySelector('figure.chart')) })(document.querySelector('.editor-canvas section.scene'))`);
    const after = await steps();
    await goTo('plan');
    const levels = await evaluate(`[...document.querySelectorAll('.editor-canvas section.scene .big-list > li')].map(li => (li.getAttribute('data-level') || '1') + ':' + li.textContent.trim())`);
    check(made && made.h2 === 'Sales by region' && made.chart && made.chart.kind === 'bar' && made.chart.table === 'Sales by region' && made.chart.column === 'Sales' && made.chart.rows.join('|') === 'North12.5|South9' && !made.chart.caption && after === before + 1,
      'editor252: Insert did not make a chart linked to a new data table in one undo step ' + JSON.stringify({ made, before, after }));
    check(levels.join('|') === '1:First|2:detail a|1:Second', 'editor252: Slides from an outline drops the nesting of sub-points ' + JSON.stringify(levels));
    await evaluate(`document.querySelector('.editor-tabs button[data-tab="deck"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.editor-panel-body [data-action="data-tables"]')?.click(); 1`); await sleep(700);
    const listed = await evaluate(`[...document.querySelectorAll('.data-tabs [role=tab]')].map(b => b.textContent.trim())`);
    await keyDown('Escape', 'Escape', 27); await sleep(400);
    check(listed.some(name => name.startsWith('Sales by region')), 'editor252: All slides › Data tables… does not list the chart\'s new table ' + JSON.stringify(listed));
    // 8. The feature on the canvas: rows pasted with nothing selected ask first; Esc pastes nothing; Chart is one undo step with a linked data table; Table makes a table
    await goTo('e252-empty');
    await keyDown('Escape', 'Escape', 27); await sleep(300);
    const rows = 'Region\tSales\nNorth\t12\nSouth\t9\nWest of the river\t4';
    const empty = await steps();
    await pasteText(rows); await sleep(600);
    const ask = await evaluate(`(c => c && { text: c.querySelector('span')?.textContent, label: c.getAttribute('aria-label'), focus: document.activeElement.dataset.pasteAs, buttons: [...c.querySelectorAll('button')].map(b => b.dataset.pasteAs || 'close') })(document.querySelector('.editor-paste-ask'))`);
    await keyDown('Escape', 'Escape', 27); await sleep(400);
    const escaped = { chip: await evaluate(`!!document.querySelector('.editor-paste-ask')`), steps: await steps(), chart: await evaluate(`!!document.querySelector('.editor-canvas section.scene .chart, .editor-canvas section.scene table')`) };
    check(ask && ask.text === 'Make a chart from these 3 rows?' && ask.focus === 'chart' && ask.buttons.join() === 'chart,table,close' && !escaped.chip && escaped.steps === empty && !escaped.chart,
      'editor252: a paste of rows with nothing selected does not ask first, or Esc still pastes ' + JSON.stringify({ ask, escaped }));
    await pasteText(rows); await sleep(600);
    await keyDown('Enter', 'Enter', 13, 0, '\r'); await sleep(900);
    const pastedChart = await evaluate(`(f => f && { kind: f.getAttribute('data-chart'), table: f.getAttribute('data-from-table'), rows: f.querySelectorAll('tr').length, selected: !!document.querySelector('.editor-selection:not([hidden])') })(document.querySelector('.editor-canvas section.scene .chart'))`);
    const chartStep = await steps();
    await keyDown('z', 'KeyZ', 90, 2); await sleep(900);
    const undone = await evaluate(`!!document.querySelector('.editor-canvas section.scene .chart')`);
    check(pastedChart && pastedChart.kind === 'hbar' && /^Sales by region/.test(pastedChart.table || '') && pastedChart.rows === 3 && chartStep === empty + 1 && !undone,
      'editor252: Chart does not make one undo step with a linked chart (bars across for a long label) ' + JSON.stringify({ pastedChart, chartStep, empty, undone }));
    await keyDown('Escape', 'Escape', 27); await sleep(300);
    await pasteText('| Name | Role |\n|---|---|\n| Ann | 3 |\n| Bo | 4 |'); await sleep(600);
    await evaluate(`document.querySelector('.editor-paste-ask [data-paste-as="table"]')?.click(); 1`); await sleep(900);
    const table = await evaluate(`(t => t && [...t.querySelectorAll('tr')].map(r => [...r.cells].map(c => c.textContent).join(',')).join('|'))(document.querySelector('.editor-canvas section.scene table.data-table'))`);
    check(table === 'Name,Role|Ann,3|Bo,4', 'editor252: Table on the paste question does not make the table of the pasted pipes ' + JSON.stringify(table));
  } else problems.push('editor252: the editor did not open at 1366x768');

  // 9. E7 and E11: a touch tablet lying down: the Animations tab's names have the whole first line; the numbers button says Edit numbers…
  if (await startEditor(1180, 820, true, deckFile, 'race')) {
    await evaluate(`document.querySelector('.editor-tabs button[data-tab="animations"]').click(); 1`); await sleep(700);
    const names = await evaluate(`[...document.querySelectorAll('.anim-row')].slice(0, 3).map(r => ({ name: Math.round(r.querySelector('.anim-label').getBoundingClientRect().width), row: Math.round(r.getBoundingClientRect().width), moveBelow: r.querySelector('.anim-move') ? r.querySelector('.anim-move').getBoundingClientRect().top >= r.querySelector('.anim-label').getBoundingClientRect().bottom - 1 : true }))`);
    check(names.length && names.every(item => item.name >= item.row * 0.6 && item.moveBelow), 'editor252: on a touch tablet the Animations tab leaves the names too little room ' + JSON.stringify(names));
    await evaluate(`(c => { c.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); c.click(); })(document.querySelector('.editor-canvas section.scene .chart, .editor-canvas section.scene .fx-bar-race')); 1`); await sleep(700);
    const button = await evaluate(`document.querySelector('[data-action="touch-numbers"]')?.textContent || null`);
    check(button === 'Edit data…', 'editor252: the touch bar names the numbers button differently from the mouse bar ' + JSON.stringify(button));
  } else problems.push('editor252: the editor did not open at 1180x820 (touch)');
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });

  // 10. E11: at 683x384 a message that fits in the tray is shown whole (its width was a fraction of a pixel short: "numbe…")
  if (await startEditor(683, 384, false, deckFile, 'race')) {
    await evaluate(`(c => { c.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); c.click(); })(document.querySelector('.editor-canvas section.scene .chart, .editor-canvas section.scene .fx-bar-race')); 1`); await sleep(1200);
    const toast = await evaluate(`(t => t && { text: t.textContent, width: Math.round(t.getBoundingClientRect().width), max: t.style.maxWidth, cls: t.className, ws: getComputedStyle(t.querySelector(".toast-words")).whiteSpace, sh: t.querySelector(".toast-words").scrollHeight, ch: t.querySelector(".toast-words").clientHeight, ww: t.querySelector(".toast-words").getBoundingClientRect().width, kids: [...t.children].map(c => c.className + ":" + Math.round(c.getBoundingClientRect().width)), cut: (w => { if (!w) return true; const copy = w.cloneNode(true); copy.style.cssText = 'position: fixed; left: 0; top: 0; width: max-content; max-width: none; white-space: nowrap; display: inline; visibility: hidden'; t.appendChild(copy); const natural = copy.getBoundingClientRect().width; copy.remove();
        return (getComputedStyle(w).whiteSpace === 'nowrap' && natural > w.getBoundingClientRect().width + 0.05) || w.scrollHeight > w.clientHeight + 1; })(t.querySelector('.toast-words')), inTray: (b => b.bottom <= document.querySelector('.editor-tray').getBoundingClientRect().bottom + 1)(t.getBoundingClientRect()) })(document.querySelector('.toast.in-tray'))`);
    check(toast && /edit its numbers/.test(toast.text) && !toast.cut && toast.inTray, 'editor252: the tray message is cut at 683x384 ' + JSON.stringify(toast));
  } else problems.push('editor252: the editor did not open at 683x384');
}
