// ui_flows part editor256 (round 256, the editor: starting a new talk): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor256 node tests/ui_flows.mjs).
//   The feature, Paste your notes without AI: the welcome's From my notes tile, a page of English notes pasted, Make: a 10-minute deck (title slide filled, chapters,
//   varied layouts, times spread over 10 min) in one undo step and 2 clicks; the New presentation tile in Dutch; Slides from my notes without a model; a Word paste
//   (text/html) read as an outline; a slide's layout picked in the list.
//   The fixes: E5 a hidden time chip stays hidden, E6 Fit my talk… (Stretch slide times to N min, one undo step) and Blank keeps its minutes, E8 a sample title slide
//   is filled, E9 Start a new chapter here, E10 the selection frame after + New slide, E11 the notes row opens on a large window, E12 the welcome's Import takes
//   PowerPoint, Word and text files, E13 the language chips' words in the middle, E14 no keyboard hints on touch, E15 icons in More ways to add.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const NOTES_EN = readFileSync(join(here, 'fixtures', 'notes-en.txt'), 'utf8');
const NOTES_NL = readFileSync(join(here, 'fixtures', 'notes-nl.txt'), 'utf8');
/** Word's clipboard HTML of a heading and a bulleted list (its list marks in mso-list:Ignore spans, non-breaking spaces after them). */
const WORD_HTML = '<html><body><h1>Our plan</h1><h2>Next steps</h2><p class=MsoListParagraphCxSpFirst><span style="mso-list:Ignore">1.<span>&nbsp;&nbsp;&nbsp;</span></span>Hire two people</p>' +
  '<p class=MsoListParagraphCxSpMiddle><span style="mso-list:Ignore">2.<span>&nbsp;&nbsp;&nbsp;</span></span>Open the office</p><p class=MsoListParagraphCxSpLast><span style="mso-list:Ignore">3.<span>&nbsp;&nbsp;&nbsp;</span></span>Start the pilot</p>' +
  '<h2>Risks</h2><ul><li>Budget is tight<ul><li>the office costs more</li></ul></li><li>Hiring takes time</li></ul>' +
  '<div>Agenda <b>today</b><ul><li>Budget<div><ul><li>Travel</li></ul></div></li></ul><span>Follow up</span></div>' +
  '<p>A long\nparagraph <i>wrapped\nin Word</i><br>Next line</p><pre>One\nTwo</pre></body></html>';

/** The part (round 256, the editor), with the helpers of ui_flows.mjs. */
export async function editor256({ call, evaluate, sleep, check, problems, startEditor }) {
  const key = async (key, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
  let clicks = 0;
  /** A real mouse click in the middle of the element `selector` finds (counted); false when it is not on screen. */
  const click = async selector => {
    const at = await evaluate(`(e => { if (!e || !e.getClientRects().length) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(${selector})`);
    if (!at) return false;
    clicks++;
    await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await sleep(600);
    return true;
  };
  const command = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(800); };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const deckState = `(() => { const s = [...document.querySelectorAll('.editor-slide-list > li .editor-thumb section.scene')]; return { count: s.length, names: s.map(x => x.dataset.name).join(','), lang: document.documentElement.lang }; })()`;
  /** What the deck in the editor's model holds now: per slide its layout's look (class names), chapter, planned time and first heading; the talk length; the first slide's title words. */
  const made = () => evaluate(`(() => { const list = [...document.querySelectorAll('.editor-slide-list > li .editor-thumb section.scene')];
    return { slides: list.map(s => ({ name: s.dataset.name, title: s.dataset.title, estimate: Number(s.dataset.estimate), heading: (s.querySelector('h1, h2, blockquote') || {}).textContent?.replace(/\\s+/g, ' ').trim(), look: [...(s.querySelector('.content') || s).classList].join(' ') + '|' + (s.querySelector('.cards, .stats, .process-steps, .roadmap, .compare-column, .big-list, .section-number, .thanks-contact, .template-title') || {}).className })),
      minutes: document.querySelector('.editor-canvas') && (window.__deckMinutes = null), chip: (c => c && !c.hidden && getComputedStyle(c).display !== 'none' ? c.textContent : '')(document.querySelector('.status-time')) }; })()`);

  // ---- 1. The feature: welcome › From my notes, English notes pasted, Make: 2 clicks, one undo step ----
  if (!await startEditor(1366, 768, false)) { problems.push('editor256: the editor did not open'); return; }
  const before = await evaluate(deckState), stepsBefore = await steps();
  await command('Welcome screen');
  const tiles = await evaluate(`[...document.querySelectorAll('.welcome-tile')].map(t => t.dataset.welcome)`);
  check(tiles.join() === 'template,notes,import,continue', 'editor256: the welcome has no From my notes tile ' + JSON.stringify(tiles));
  clicks = 0;
  await click(`document.querySelector('.welcome-tile[data-welcome="notes"]')`);
  const window1 = await evaluate(`(d => d && ({ title: d.querySelector('.editor-dialog-title, h2')?.textContent, length: d.querySelector('.outline-length input')?.value, focus: document.activeElement === d.querySelector('textarea') || !!d.querySelector('textarea') }))(document.querySelector('.editor-dialog:not([hidden])'))`);
  check(window1 && window1.length === '10', 'editor256: From my notes did not open the outline window with a talk length of 10 min ' + JSON.stringify(window1));
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text').focus(); 1`);
  await call('Input.insertText', { text: NOTES_EN }); await sleep(700);
  const preview = await evaluate(`({ kinds: [...document.querySelectorAll('.outline-list > li')].map(li => (li.querySelector('select.outline-kind') || li.querySelector('b')).value || li.querySelector('b')?.textContent), summary: document.querySelector('.outline-summary')?.textContent, go: document.querySelector('.outline-insert')?.textContent })`);
  check(preview.kinds.length === 10 && /10 slides, about 10 min/.test(preview.summary) && preview.go === 'Make 10 slides', 'editor256: the notes do not preview as 10 slides for 10 min ' + JSON.stringify(preview));
  await click(`document.querySelector('.outline-insert')`);
  check(clicks <= 3, 'editor256: a deck from notes took more than 3 clicks: ' + clicks);
  const deck = await made();
  const sum = deck.slides.reduce((all, slide) => all + slide.estimate, 0), looks = deck.slides.map(slide => slide.look);
  const three = looks.some((look, at) => at >= 2 && look === looks[at - 1] && look === looks[at - 2]);
  check(deck.slides.length === 10 && deck.slides[0].heading === 'Faster onboarding for new customers', 'editor256: the deck from notes has no filled title slide or not 10 slides ' + JSON.stringify(deck.slides.map(slide => slide.heading)));
  check(sum === 600, 'editor256: the planned times are not spread over 10 min: ' + sum + ' s');
  check(!three, 'editor256: three slides in a row share a layout ' + JSON.stringify(looks));
  check(deck.slides[2].title === 'Why we are here' && deck.slides[3].title === 'Why we are here' && deck.slides[6].title === 'What we found', 'editor256: the slides do not carry their chapter as their title ' + JSON.stringify(deck.slides.map(slide => slide.title)));
  check(/of 10:00/.test(deck.chip), 'editor256: the time chip does not show the 10 min talk: ' + deck.chip);
  check(await steps() === stepsBefore + 1, 'editor256: the deck from notes is not one undo step ' + JSON.stringify({ stepsBefore, after: await steps() }));
  await evaluate(`document.querySelector('.editor-bar [data-action="undo"]').click(); 1`); await sleep(900);
  const undone = await evaluate(deckState);
  check(undone.count === before.count && undone.names === before.names, 'editor256: one Undo did not bring the old slides back ' + JSON.stringify({ before: before.count, undone: undone.count }));

  // ---- 2. New presentation › From my notes in Dutch; the Word paste; a layout picked in the list ----
  await command('New presentation');
  await evaluate(`(c => c && c.click())(document.querySelector('.starter-lang[data-lang="nl"], .starter-langs [data-code="nl"]')); 1`); await sleep(300);
  const notesTile = await evaluate(`(t => t && { label: t.getAttribute('aria-label'), afterBlank: t.previousElementSibling && t.previousElementSibling.classList.contains('is-blank') })(document.querySelector('.starter-tile.is-notes'))`);
  check(notesTile && notesTile.afterBlank, 'editor256: New presentation has no From my notes tile beside Blank ' + JSON.stringify(notesTile));
  await click(`document.querySelector('.starter-tile.is-notes')`);
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text').focus(); 1`);
  await evaluate(`(t => { const dt = new DataTransfer(); dt.setData('text/html', ${JSON.stringify(WORD_HTML)}); dt.setData('text/plain', 'x'); t.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); })(document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')); 1`); await sleep(600);
  const word = await evaluate(`document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text').value`);
  check(word.includes('Agenda today\n\n- Budget\n  - Travel\n\nFollow up'), 'editor256: lost words beside a list ' + JSON.stringify(word));
  check(word.includes('A long paragraph wrapped in Word\nNext line\n\nOne\nTwo'), 'editor256: changed paragraph breaks ' + JSON.stringify(word));
  check(/^# Our plan$/m.test(word) && /^## Next steps$/m.test(word) && /^1\.\s+Hire two people$/m.test(word) && /^- Budget is tight$/m.test(word) && /^ {2}- the office costs more$/m.test(word), 'editor256: a Word paste (text/html) is not read as an outline ' + JSON.stringify(word));
  const stepKind = await evaluate(`(li => li && (li.querySelector('select.outline-kind') || {}).value)([...document.querySelectorAll('.outline-list > li')].find(li => /Next steps/.test(li.textContent)))`);
  check(stepKind === 'steps', 'editor256: numbered Word points are not steps: ' + stepKind);
  // a layout picked in the list: a "layout:" line under the slide's title, the preview follows
  await evaluate(`(s => { s.value = 'points'; s.dispatchEvent(new Event('change', { bubbles: true })); })([...document.querySelectorAll('.outline-list > li')].find(li => /Next steps/.test(li.textContent)).querySelector('select.outline-kind')); 1`); await sleep(500);
  const picked = await evaluate(`({ text: document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text').value, kind: (li => li && li.querySelector('select.outline-kind')?.value)([...document.querySelectorAll('.outline-list > li')].find(li => /Next steps/.test(li.textContent))), focus: document.activeElement && document.activeElement.matches('select.outline-kind') })`);
  check(/## Next steps\nlayout: points\n/.test(picked.text) && picked.kind === 'points' && picked.focus, 'editor256: picking a layout in the list did not write its layout line or keep the keyboard on the menu ' + JSON.stringify(picked));
  // the Dutch notes instead, then Make: the slides in Dutch, the title slide filled
  await evaluate(`(t => { t.focus(); t.select(); document.execCommand('insertText', false, ${JSON.stringify(NOTES_NL)}); })(document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')); 1`); await sleep(600);
  await click(`document.querySelector('.outline-insert')`);
  const dutch = await made(), lang = await evaluate(`document.documentElement.lang`);
  check(dutch.slides.length === 9 && dutch.slides[0].heading === 'Sneller starten voor nieuwe klanten' && dutch.slides[8].heading === 'Bedankt!', 'editor256: the Dutch notes did not make the Dutch deck ' + JSON.stringify(dutch.slides.map(slide => slide.heading)));
  check(lang === 'nl' || (await evaluate(`document.querySelector('.editor-canvas section.scene')?.closest('[lang]')?.lang`)) === 'nl', 'editor256: the deck from Dutch notes is not in Dutch: ' + lang);

  // ---- 3. Slides from my notes with no model: Make slides without AI ----
  await command('Slides from my notes');
  const plainButton = await evaluate(`(b => b && { shown: !!b.getClientRects().length, text: b.textContent })(document.querySelector('.ai-deck-plain'))`);
  check(plainButton && plainButton.shown && plainButton.text === 'Make slides without AI', 'editor256: Slides from my notes has no way without AI ' + JSON.stringify(plainButton));
  await evaluate(`(t => { t.value = 'Title\\n\\nFirst part\\n- a\\n- b\\n\\nSecond part\\n- c\\n- d'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.ai-deck textarea')); 1`);
  await click(`document.querySelector('.ai-deck-plain')`);
  const fallback = await evaluate(`({ text: document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')?.value, rows: document.querySelectorAll('.outline-list > li').length })`);
  check(/First part/.test(fallback.text || '') && fallback.rows === 3, 'editor256: Make slides without AI did not open the outline window with the notes ' + JSON.stringify(fallback));
  await key('Escape', 'Escape', 27);

  // ---- 4. E5, E6: Blank keeps its minutes; an emptied length hides the chip; Fit my talk… spreads them, one undo step ----
  await command('New presentation');
  await click(`document.querySelector('.starter-tile.is-blank')`);
  const blankMinutes = await evaluate(`(i => i && i.value)(document.querySelector('.new-minutes'))`);
  check(blankMinutes === '10', 'editor256: E6 Blank has no talk length (10 min) to ask for: ' + blankMinutes);
  await evaluate(`(i => { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.new-minutes')); 1`);
  await click(`document.querySelector('.new-how-card.new-here')`);
  const chip = await evaluate(`(c => c ? { hidden: c.hidden, display: getComputedStyle(c).display } : null)(document.querySelector('.status-time'))`);
  check(!chip || (chip.hidden && chip.display === 'none'), 'editor256: E5 the hidden time chip still shows after Start fresh ' + JSON.stringify(chip));
  const hiddenButtons = await evaluate(`[...document.querySelectorAll('.editor button[hidden]')].filter(b => !b.closest('.scene') && getComputedStyle(b).display !== 'none').map(b => b.className).slice(0, 5)`);
  check(!hiddenButtons.length, 'editor256: E5 hidden editor buttons still show ' + JSON.stringify(hiddenButtons));
  // E8: the sample title slide is filled by the outline's title slide
  await command('Slides from an outline');
  await evaluate(`(t => { t.value = 'title: My own talk\\n# Part one\\n## A slide\\n- x\\n- y'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-dialog:not([hidden]) textarea.outline-text')); 1`); await sleep(300);
  await click(`document.querySelector('.outline-insert')`);
  const filled = await made();
  check(filled.slides.length === 3 && filled.slides[0].heading === 'My own talk', 'editor256: E8 the sample title slide was not filled by the outline\'s title ' + JSON.stringify(filled.slides.map(slide => slide.heading)));
  // E6: Fit my talk… › 12 › Enter: the talk is 12 min and the times fill it, one undo step
  const lengthSteps = await steps();
  await command('Fit my talk');
  await evaluate(`(i => { i.focus(); i.value = '12'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.fit-talk-length input')); 1`);
  const spreadLabel = await evaluate(`document.querySelector('[data-fit-spread]')?.textContent`);
  await key('Enter', 'Enter', 13); await sleep(700);
  const spread = await made();
  check(spreadLabel === 'Stretch slide times to 12 min' && spread.slides.reduce((all, slide) => all + slide.estimate, 0) === 720 && /of 12:00/.test(spread.chip) && await steps() === lengthSteps + 1, 'editor256: E6 Stretch slide times to 12 min did not set the talk to 12 min in one step ' + JSON.stringify({ spreadLabel, chip: spread.chip, sum: spread.slides.reduce((all, slide) => all + slide.estimate, 0) }));

  // ---- 5. E9: the slide menu's Start a new chapter here (one undo step, the name typed at once) ----
  await evaluate(`[...document.querySelectorAll('.editor-slide-list > li')][2].click(); 1`); await sleep(400);
  const third = await evaluate(`(li => { const r = li.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })([...document.querySelectorAll('.editor-slide-list > li')][2])`);
  await mouse('mouseMoved', third[0], third[1], { button: 'none' }); await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: third[0], y: third[1], button: 'right', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: third[0], y: third[1], button: 'right', clickCount: 1 }); await sleep(500);
  const chapterRow = await evaluate(`(b => b && b.textContent)(document.querySelector('.editor-menu:not([hidden]) [data-menu="chapter-start"]'))`);
  check(/Start a new chapter here \(F2 to name it\)/.test(chapterRow || ''), 'editor256: E9 the slide menu has no Start a new chapter here: ' + chapterRow);
  const chapterSteps = await steps();
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-menu:not([hidden]) [data-menu="chapter-start"]')); 1`); await sleep(700);
  const started = await evaluate(`({ field: (f => f && f.value)(document.querySelector('.editor-chapter-rename')), focus: document.activeElement && document.activeElement.matches('.editor-chapter-rename') })`);
  const titles = await steps();
  check(started.field === 'New chapter' && started.focus && titles === chapterSteps + 1, 'editor256: E9 Start a new chapter here did not start one in one step with its name field ' + JSON.stringify({ started, titles }));
  await key('Escape', 'Escape', 27);

  // ---- 6. E10: after + New slide the selection frame sits on its element once the entrance ended ----
  await key('m', 'KeyM', 77, 2); await sleep(900);
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-template-grid button[data-action="add-template"][data-template="template-title-bullets"]')); 1`); await sleep(2200);
  const frame = await evaluate(`(() => { const o = document.querySelector('.editor-selection:not([hidden])'), s = document.activeElement && document.activeElement.closest('.editor-canvas section.scene *') ? document.activeElement : null; const el = s || document.querySelector('.editor-canvas .is-selected'); if (!o || !el) return null; const a = o.getBoundingClientRect(), b = el.getBoundingClientRect(); return { dx: Math.round(Math.abs(a.left - b.left)), dy: Math.round(Math.abs(a.top - b.top)) }; })()`);
  if (process.env.E256_PROBE) console.log('E10', JSON.stringify(await evaluate(`({ dialog: !!document.querySelector('.editor-dialog:not([hidden])'), tiles: document.querySelectorAll('[data-template]').length, sel: !!document.querySelector('.editor-selection:not([hidden])'), active: document.activeElement && document.activeElement.tagName + '.' + document.activeElement.className, count: document.querySelectorAll('.editor-slide-list > li').length })`)));
  check(!!frame && frame.dx <= 3 && frame.dy <= 3, 'editor256: E10 the selection frame is off its element after + New slide ' + JSON.stringify(frame));
  await key('Escape', 'Escape', 27);

  // ---- 7. E15: Slide › More ways to add: every row has its picture; E12: the welcome's Import picker takes PowerPoint, Word and text ----
  await evaluate(`document.querySelector('[data-menu-id="slide"]').click(); 1`); await sleep(300);
  await evaluate(`(r => r && (r.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })), r.click()))([...document.querySelectorAll('.editor-menu:not([hidden]) button')].find(b => /More ways to add/.test(b.textContent))); 1`); await sleep(400);
  const more = await evaluate(`[...document.querySelectorAll('.editor-menu:not([hidden]) [data-command="duplicate-glide"], .editor-menu:not([hidden]) [data-command="outline-slides"]')].map(b => b.dataset.command + ':' + !!b.querySelector('svg'))`);
  check(more.length === 2 && more.every(row => row.endsWith(':true')), 'editor256: E15 More ways to add has rows without a picture ' + JSON.stringify(more));
  await key('Escape', 'Escape', 27); await key('Escape', 'Escape', 27);
  await evaluate(`window.__accept = ''; HTMLInputElement.prototype.click = function () { if (this.type === 'file') window.__accept = this.accept; }; 1`);
  await command('Welcome screen');
  await evaluate(`document.querySelector('.welcome-tile[data-welcome="import"]').click(); 1`); await sleep(400);
  const accept = await evaluate(`window.__accept`);
  check(['.html', '.pptx', '.docx', '.md', '.txt'].every(type => accept.includes(type)), 'editor256: E12 the welcome\'s Import does not take PowerPoint, Word and text files: ' + accept);

  // ---- 8. E11: a large window opens the notes row the first time; a laptop keeps it closed ----
  if (await startEditor(1920, 1080, false, undefined, '', '', true)) check(await evaluate(`document.querySelector('.editor').classList.contains('has-notes-pane') && !!document.querySelector('.editor-notes-pane').getClientRects().length`), 'editor256: E11 the notes row did not open on a 1920 x 1080 window');
  if (await startEditor(1366, 768, false, undefined, '', '', true)) {   // (a laptop: the row opens only into the room the slide leaves; closed, the slide is no larger)
    const slideHeight = () => evaluate(`Math.round(document.querySelector('.editor-canvas section.scene').getBoundingClientRect().height)`);
    const open = await evaluate(`document.querySelector('.editor').classList.contains('has-notes-pane')`), withRow = await slideHeight();
    if (open) { await evaluate(`document.querySelector('.notes-pane-close').click(); 1`); await sleep(600); }
    const without = await slideHeight();
    check(without <= withRow + 1, 'editor256: E11 the notes row that opened by itself made the slide smaller ' + JSON.stringify({ open, withRow, without }));
  }

  // ---- 9. E13, E14 on a 1024 touch screen: the language chips' words in the middle; the outline window shows no keyboard hints ----
  if (await startEditor(1024, 768, true)) {
    await command('New presentation');
    const chips = await evaluate(`[...document.querySelectorAll('.starter-langs .starter-lang')].map(b => { const r = b.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(b); const t = range.getBoundingClientRect(); return Math.round(Math.abs((t.top - r.top) - (r.bottom - t.bottom))); })`);
    check(chips.length && chips.every(gap => gap <= 3), 'editor256: E13 the language chips\' words are not in the middle ' + JSON.stringify(chips));
    await key('Escape', 'Escape', 27);
    await command('Slides from an outline');
    check(await evaluate(`(k => !k || getComputedStyle(k).display === 'none')(document.querySelector('.outline-keys'))`), 'editor256: E14 the outline window shows keyboard hints on a touch screen');
    await key('Escape', 'Escape', 27);
  } else problems.push('editor256: the editor did not open at 1024 x 768 touch');
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
}
