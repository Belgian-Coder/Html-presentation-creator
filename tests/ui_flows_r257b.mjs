// ui_flows part r257b (round 257, the editor): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r257b node tests/ui_flows.mjs).
//   E1 a plain AI command clears the ask box, E7 no toast over the slide while the panel says it, E8 a 768 px window folds the ask box when rows are listed,
//   E2 the welcome's Import replaces the example slides (one undo step), E3 Stretch slide times to N min says when 5 s a slide is the least and the box keeps to 600,
//   E4 "+ 2 points" is dimmed, E5 the talk length follows the notes, E9 the syntax lines fold on a finger,
//   the feature: slide pictures in the notes window's preview (layout, planned time, chapters set apart, a press opens the layout menu, fast for 20 slides).
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const NOTES_EN = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'notes-en.txt'), 'utf8');
const OTHER = '<!DOCTYPE html><html><body><div id="deck"><div id="stage"><section class="scene" data-name="r257-one" data-title="One"><h1>Imported one</h1></section><section class="scene" data-name="r257-two" data-title="Two"><h1>Imported two</h1></section></div></div></body></html>';

/** The part (round 257, the editor), with the helpers of ui_flows.mjs. */
export async function r257b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
  const click = async selector => {
    const at = await evaluate(`(e => { if (!e || !e.getClientRects().length) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${selector})`);
    if (!at) return false;
    await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await sleep(600);
    return true;
  };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(800); };
  const count = () => evaluate(`document.querySelectorAll('.editor-slide-list > li .editor-thumb section.scene').length`);
  const undoSteps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const typeNotes = async text => { await evaluate(`document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text').focus(); 1`); await call('Input.insertText', { text }); await sleep(500); };
  const closeWindow = async () => { await key('Escape', 'Escape', 27); await sleep(300); };

  // ---- 1. E2: the welcome's Import on the example deck replaces its slides, one undo step ----
  if (!await startEditor(1366, 768, false)) { problems.push('r257b: the editor did not open'); return; }
  const examples = await count(), steps0 = await undoSteps();
  await command('Welcome screen');
  await evaluate(`(html => { const click = HTMLInputElement.prototype.click; HTMLInputElement.prototype.click = function () { if (this.type !== 'file') return click.call(this); const file = new File([html], 'other.html', { type: 'text/html' }); Object.defineProperty(this, 'files', { value: [file] }); this.dispatchEvent(new Event('change')); }; })(${JSON.stringify(OTHER)}); 1`);
  await click(`document.querySelector('.welcome-tile[data-welcome="import"]')`);
  await waitFor(`!!document.querySelector('.editor-import-all')`, 8000);
  const note = await evaluate(`document.querySelector('.editor-import-note')?.textContent || ''`);
  check(/replace the example slides/.test(note), 'r257b: E2 the import window does not say it replaces the example slides: ' + note);
  await click(`document.querySelector('.editor-import-all')`); await click(`document.querySelector('.editor-import-go')`); await sleep(900);
  check(examples > 5 && await count() === 2, 'r257b: E2 the imported slides did not replace the example: ' + JSON.stringify({ examples, after: await count() }));
  check(await undoSteps() === steps0 + 1, 'r257b: E2 the import is not one undo step');
  await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(900);
  check(await count() === examples, 'r257b: E2 Undo did not bring the example back: ' + await count());
  await evaluate(`delete HTMLInputElement.prototype.click; 1`);   // (the page's own click is on the element's prototype chain again)

  // ---- 2. E3: Fit my talk…: 999 shows 600; 1 min on a long deck says what 5 s a slide makes ----
  await command('Fit my talk');
  await waitFor(`!!document.querySelector('.fit-talk-length input')`, 8000);
  await evaluate(`(i => { i.value = '999'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.fit-talk-length input')); 1`);
  const shown = await evaluate(`({ box: document.querySelector('.fit-talk-length input').value, button: document.querySelector('[data-fit-spread]').textContent })`);
  check(shown.box === '600' && shown.button === 'Stretch slide times to 600 min', 'r257b: E3 the length box and the Spread button disagree ' + JSON.stringify(shown));
  await evaluate(`(i => { i.value = '1'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.fit-talk-length input')); document.querySelector('[data-fit-spread]').click(); 1`); await sleep(700);
  const toast = await evaluate(`document.querySelector('.toast')?.textContent || ''`);
  check(/at least 5 s/.test(toast) && /planned for 1 min/.test(toast), 'r257b: E3 Stretch slide times to 1 min does not say what 5 s a slide makes: ' + toast);
  await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(600);

  // ---- 3. E1, E7, E8: a plain command in the AI panel ----
  if (await openPanel()) {
    const before = await count();
    await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);   // (the one of the Undo before)
    await evaluate(`(t => { t.value = 'Delete slide 3'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
    await waitFor(`!!document.querySelector('.editor-assistant [data-ai-command-undo]')`, 8000); await sleep(500);
    check(await count() === before - 1, 'r257b: E1 "Delete slide 3" did not delete a slide');
    check(await evaluate(`document.querySelector('.editor-assistant textarea').value`) === '', 'r257b: E1 the ask box still holds the command after it ran');
    check(await evaluate(`!document.querySelector('.toast')`), 'r257b: E7 a message over the slide repeats what the panel says: ' + await evaluate(`document.querySelector('.toast')?.textContent`));
    await evaluate(`document.querySelector('.editor-assistant [data-ai-command-undo]').click(); 1`); await sleep(500);
    check(await count() === before, 'r257b: E1 the panel\'s Undo did not bring the slide back');
    const folded = await evaluate(`(p => { p.classList.add('has-proposal'); const compose = getComputedStyle(p.querySelector('.ai-compose')).display, open = p.querySelector('.ai-compose-open') ? getComputedStyle(p.querySelector('.ai-compose-open')).display : 'inline-flex';   // (the button is made with the first proposal)
 p.classList.remove('has-proposal'); return { height: innerHeight, compose, open }; })(document.querySelector('.editor-assistant'))`);
    check(folded.height <= 800 && folded.compose === 'none' && folded.open !== 'none', 'r257b: E8 rows listed on a 768 px window keep the ask box and Scope open ' + JSON.stringify(folded));
    await closeWindow();
  } else problems.push('r257b: the AI assistant did not open');

  // ---- 4. E5, E4 and the feature: the notes window ----
  await command('Welcome screen');
  await click(`document.querySelector('.welcome-tile[data-welcome="notes"]')`);
  const start = await evaluate(`document.querySelector('.outline-length input')?.value`);
  check(start === '10', 'r257b: E5 with no notes the talk length is not 10: ' + start);
  await typeNotes('# One\n## A\n- x\n- y\n## B\n- z\n## C\n- w');
  const three = await evaluate(`({ length: document.querySelector('.outline-length input').value, summary: document.querySelector('.outline-summary').textContent })`);
  const rows = (/^(\d+) slides/.exec(three.summary) || [0, 0])[1];
  check(three.length === rows && Number(rows) < 10, 'r257b: E5 the talk length does not follow the notes ' + JSON.stringify(three));
  await evaluate(`(i => { i.value = '20'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.outline-length input')); 1`);
  await typeNotes('\n## D\n- v');
  check(await evaluate(`document.querySelector('.outline-length input').value`) === '20', 'r257b: E5 a talk length that was typed changed with the notes');
  const dim = await evaluate(`(e => e ? { dim: getComputedStyle(e).color, line: getComputedStyle(e.closest('li').querySelector('bdi')).color } : null)(document.querySelector('.outline-list .outline-extra'))`);
  check(dim && dim.dim !== dim.line, 'r257b: E4 "+ 2 points" is not dimmed ' + JSON.stringify(dim));
  await evaluate(`(t => { t.focus(); t.select(); })(document.querySelector('textarea.outline-text')); 1`);
  const twenty = Array.from({ length: 20 }, (v, at) => '## Slide ' + (at + 1) + '\n- first point of ' + (at + 1) + '\n- second point').join('\n').replace('## Slide 1\n', '# Part one\n## Slide 1\n').replace('## Slide 11\n', '# Part two\n## Slide 11\n');
  const began = Date.now();
  await call('Input.insertText', { text: twenty });
  const drawn = await waitFor(`(() => { const rows = document.querySelectorAll('.outline-list > li'); return rows.length >= 20 && [...rows].every(li => li.querySelector('.outline-thumb section.scene')); })()`, 12000);
  const took = Date.now() - began;
  check(drawn && took < 8000, 'r257b: feature: the pictures of 20+ slides were not all drawn in 8 s (' + took + ' ms, drawn ' + drawn + ')');
  const list = await evaluate(`(() => { const rows = [...document.querySelectorAll('.outline-list > li')]; return { rows: rows.length, times: rows.every(li => /\\d+:\\d\\d/.test(li.querySelector('.outline-time')?.textContent || '')), chapters: rows.filter(li => li.classList.contains('is-chapter')).length,
    chapterEdge: (c => c ? getComputedStyle(c).borderLeftWidth : '')(document.querySelector('.outline-list > li.is-chapter')), hidden: [...document.querySelectorAll('.outline-thumb')].every(t => t.getAttribute('aria-hidden') === 'true' && !t.querySelector('[tabindex]')),
    menus: rows.filter(li => li.querySelector('select.outline-kind')).length }; })()`);
  check(list.times && list.chapters >= 2 && list.chapterEdge === '4px', 'r257b: feature: the rows lack planned times or set-apart chapters ' + JSON.stringify(list));
  check(list.hidden && list.menus > 0, 'r257b: feature: the pictures are not hidden from the screen reader or no row has a layout menu ' + JSON.stringify(list));
  const size = await evaluate(`(t => { const r = t.getBoundingClientRect(), row = t.closest('li').getBoundingClientRect(); return { width: Math.round(r.width), height: Math.round(r.height), rowWidth: Math.round(row.width), scale: t.querySelector('.editor-thumb-stage').style.getPropertyValue('--thumb-scale') }; })(document.querySelector('.outline-thumb'))`);
  check(size.width >= 80 && size.height >= 45 && size.rowWidth > size.width * 2.5 && Number(size.scale) > 0.03, 'r257b: feature: a picture is too small or too big for its row ' + JSON.stringify(size));
  const picked = await evaluate(`(() => { const li = [...document.querySelectorAll('.outline-list > li')].find(row => row.querySelector('select.outline-kind')); return li ? Number(li.dataset.index) : -1; })()`);
  await click(`document.querySelector('.outline-list > li[data-index="${picked}"] .outline-thumb-wrap')`);
  check(await evaluate(`document.activeElement && document.activeElement.matches('select.outline-kind') && document.activeElement.closest('li').dataset.index === '${picked}'`), 'r257b: feature: a press on a picture did not go to that slide\'s layout menu');
  await closeWindow();

  // ---- 5. E9: on a finger the syntax lines fold under "Syntax" ----
  if (await startEditor(1024, 768, true)) {
    await command('Slides from an outline');
    const fold = await evaluate(`(d => d ? { open: d.open, summary: d.querySelector('summary').textContent, intro: !!d.querySelector('.outline-intro') } : null)(document.querySelector('.outline-syntax'))`);
    check(fold && !fold.open && fold.summary === 'How to write an outline' && fold.intro, 'r257b: E9 the syntax lines are not folded on a touch screen ' + JSON.stringify(fold));
    check(await evaluate(`(q => !!q && q.getClientRects().length > 0 && /# for a chapter/.test(q.textContent) && !q.closest('details') && q.getBoundingClientRect().bottom <= document.querySelector('.outline-text').getBoundingClientRect().top)(document.querySelector('.outline-quick'))`), 'r257b: I4 the marks to type do not show above the field on a touch screen');
    await closeWindow();
  } else problems.push('r257b: the editor did not open at 1024 x 768 touch');
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
}
