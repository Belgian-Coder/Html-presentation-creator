// ui_flows part aipanel255 (round 255, fixer 2: AI download question, AI panel, large review window, On-device AI window, AI menu): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=aipanel255 node tests/ui_flows.mjs).
//   F1: with the model not on the computer, Enter on a request shows the download question with the keyboard on the card, not on Download: a second Enter starts nothing,
//   Esc goes back to the request, still typed. F12: before the first question the intro and chips are not a scroller of their own and no empty band shows.
//   O6 + feature: "Write speaker notes for every slide" (27 rows): the notes about the rows fold into one line, Review all 27 in a large window shows each slide's picture,
//   the rows by chapter, a chapter's box ticks its rows (and the panel's), Space on a row, the live count; Apply there is one undo step.
//   O12: On-device AI… has one plain line and the × only, the API table in a closed fold. O13: the AI menu rows have pictures and a greyed row its own reason. Carbon: 20 px boxes.

import { writeFileSync } from 'node:fs';

/** A stand-in Prompt API: 'downloadable' until window.__ap255Ready, then notes for one slide in the first person; create() counted in window.__ap255Created. */
const FAKE_255 = `(() => {
  window.__deckTestHooks = true;
  window.__ap255Created = 0;
  window.__ap255Ready = false;
  const answer = text => {
    const slide = /Slide \\d+ of \\d+ "([^"]+)"/.exec(text);
    if (slide) return { message: '', answer: '', actions: [{ type: 'setNotes', text: 'I show you ' + slide[1] + ' and what it means for you. Press P for the timer.' }] };
    if (/^Your notes/.test(text)) return { message: '', answer: '', actions: [{ type: 'setNotes', text: 'I show you this and what it means for you. ' + [...text.matchAll(/"([^"]+)"/g)].map(found => found[1]).join(', ') + '.' }] };
    return { message: '', answer: '', actions: [] };
  };
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {},
    prompt: text => new Promise(done => setTimeout(() => done(JSON.stringify(answer(text))), 20)) };
  window.LanguageModel = { availability: async () => (window.__ap255Ready ? 'available' : 'downloadable'), create: async () => { window.__ap255Created++; return session; }, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function aipanel255({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, page }) {
  const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_255 });
  const notesOf = `(() => { const d = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'); return [...d.querySelectorAll('#stage > section.scene')].map(s => ({ name: s.dataset.name, notes: (s.querySelector(':scope > aside.speaker-notes') || {}).textContent?.replace(/\\s+/g, ' ').trim() || '' })); })()`;
  const shot = async name => { if (process.env.AIPANEL255_SHOTS) writeFileSync(process.env.AIPANEL255_SHOTS + '/' + name + '.png', Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); };   // (AIPANEL255_SHOTS=folder: pictures to look at)
  const undo = async () => { await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(900); };
  try {
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('aipanel255: the editor did not open'); return; }
    // ---- O13: the AI menu: a picture per row, a greyed row says its own reason ----
    await evaluate(`document.querySelector('[data-menu-id="ai"]').click(); 1`); await sleep(400);
    const menu = await evaluate(`(() => { const rows = [...document.querySelectorAll('.editor-menu [data-command^="ai-"]')]; const row = id => document.querySelector('.editor-menu [data-command="' + id + '"]');
      return { rows: rows.length, pictures: rows.filter(r => r.querySelector('svg.ic')).length, kinds: new Set(rows.map(r => (r.querySelector('svg.ic') || {}).innerHTML)).size,
        alt: row('ai-alt') ? [row('ai-alt').getAttribute('aria-disabled'), (row('ai-alt').querySelector('.menu-hint') || {}).textContent, row('ai-alt').getAttribute('aria-description')] : null,
        shorter: row('ai-shorter') ? !!row('ai-shorter').querySelector('.menu-hint') : null }; })()`);
    check(menu.rows >= 8 && menu.pictures === menu.rows && menu.kinds >= 8, 'aipanel255 O13: every AI menu row has its own picture: ' + JSON.stringify(menu));
    check(!menu.alt || (menu.alt[0] === 'true' && menu.alt[1] === 'Select a picture first' && menu.alt[2] === 'Select a picture first'), 'aipanel255 O13: a greyed Write alt text says "Select a picture first" (seen and heard): ' + JSON.stringify(menu.alt));
    check(menu.shorter === false || menu.shorter === null, 'aipanel255 O13: a Rewrite row the section note covers has no second line: ' + JSON.stringify(menu));
    await press('Escape'); await sleep(300);
    // ---- O12: On-device AI…: one plain line, one action, the API table folded, the × only ----
    await evaluate(`window.__deckAiStatus ? window.__deckAiStatus() : (document.querySelector('[data-menu-id="ai"]').click(), setTimeout(() => document.querySelector('.editor-menu [data-command="ai-status"]').click(), 300)); 1`); await sleep(900);
    await waitFor(`/not on this computer|is ready|no built-in/.test((document.querySelector('.ai-plain-state') || {}).textContent || '')`, 8000);
    const win = await evaluate(`(() => { const d = document.querySelector('.editor-dialog'), fold = d.querySelector('.ai-api-fold'), table = d.querySelector('.ai-table');
      return { line: d.querySelector('.ai-plain-state').textContent, action: [...d.querySelectorAll('.ai-plain-action button')].map(b => b.textContent), folded: !!fold && !fold.open, tableShown: !!table && table.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) && table.getBoundingClientRect().height > 0,
        done: [...d.querySelectorAll('.editor-dialog-head button')].filter(b => b.getClientRects().length && /^Done$/.test(b.textContent.trim())).length, close: !!d.querySelector('[data-action="close-dialog"].is-close') }; })()`);
    check(/not on this computer yet/.test(win.line) && win.action.length === 1 && /^Download/.test(win.action[0]) && win.folded && !win.tableShown && win.done === 0 && win.close,
      'aipanel255 O12: On-device AI… says one plain line with one Download, the API table in a closed fold, and closes with the × only: ' + JSON.stringify(win));
    await shot('ondevice');
    await press('Escape'); await sleep(400);
    // ---- F12: the panel is one scroller before the first question ----
    if (!await openPanel()) { problems.push('aipanel255: the AI assistant did not open'); return; }
    const fresh = await evaluate(`(() => { const p = document.querySelector('.editor-assistant'), b = p.querySelector('.ai-body'), s = getComputedStyle(b);
      return { fresh: p.classList.contains('is-fresh'), overflow: s.overflowY, clipped: b.scrollHeight - b.clientHeight, foot: (f => (f.getClientRects().length ? Math.round(f.getBoundingClientRect().height) : 0) + (getComputedStyle(f).display === 'none' ? 0 : Math.max(0, parseFloat(getComputedStyle(p).rowGap) + parseFloat(getComputedStyle(f).marginTop))))(p.querySelector('.ai-foot')), status: !!p.querySelector('.ai-foot [role=status]') && getComputedStyle(p.querySelector('.ai-foot')).display !== 'none' }; })()`);
    await shot('fresh');
    check(fresh.fresh && fresh.overflow === 'visible' && fresh.clipped <= 1 && fresh.foot === 0 && fresh.status, 'aipanel255 F12: before the first question the intro and chips are no scroller of their own and no empty band shows (round 255 final: the status line stays in the accessibility tree, zero high): ' + JSON.stringify(fresh));
    // ---- F1: the download question has the keyboard, not Download ----
    await evaluate(`(t => { t.focus(); t.value = 'Make this shorter'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
    await press('Enter');
    const asked = await waitFor(`!!document.querySelector('.ai-download-ask')`, 5000);
    const focus = await evaluate(`(() => { const a = document.activeElement; return { card: !!a && a.matches('.ai-download-ask'), download: !!a && a.matches('.ai-download-ask .is-primary'), label: a && a.getAttribute('aria-labelledby') }; })()`);
    check(asked && focus.card && !focus.download && focus.label, 'aipanel255 F1: the download question has the keyboard on its card, never on Download: ' + JSON.stringify({ asked, focus }));
    await shot('download');
    await press('Enter'); await sleep(500);
    check(await evaluate(`!!document.querySelector('.ai-download-ask') && window.__ap255Created === 0`), 'aipanel255 F1: a second Enter starts no download: ' + await evaluate(`window.__ap255Created`));
    await press('Escape'); await sleep(400);
    const back = await evaluate(`(() => { const t = document.querySelector('.editor-assistant textarea'); return { gone: !document.querySelector('.ai-download-ask'), open: !document.querySelector('.editor-assistant').hidden, focus: document.activeElement === t, value: t.value, created: window.__ap255Created }; })()`);
    check(back.gone && back.open && back.focus && back.value === 'Make this shorter' && back.created === 0, 'aipanel255 F1: Esc ends the question, the panel stays and the request is still typed, with the keyboard: ' + JSON.stringify(back));
    // ---- O6 + feature: 27 rows: one line of notes, the large review window ----
    await evaluate(`window.__ap255Ready = true; 1`);
    const before = await evaluate(notesOf);
    await evaluate(`(t => { t.value = 'Write speaker notes for every slide'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
    const listed = await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && document.querySelectorAll('.editor-assistant .ai-row').length > 0`, 40000);
    const panel = await evaluate(`(() => { const p = document.querySelector('.editor-assistant'), a = p.querySelector('.ai-actions');
      return { rows: a.querySelectorAll('.ai-row').length, sheet: !!a.querySelector('[data-ai="sheet"]'), loose: [...a.children].filter(c => c.matches('p.editor-note')).length, why: !!a.querySelector('details.ai-why'),
        box: (b => b ? [Math.round(b.getBoundingClientRect().width), Math.round(b.getBoundingClientRect().height)] : null)(a.querySelector('.ai-row-head input')) }; })()`);
    check(listed && panel.rows === 27 && panel.sheet && panel.loose <= 1, 'aipanel255 O6: 27 rows, a button to the large window, the notes about the rows one line at most: ' + JSON.stringify(panel));
    check(panel.box && panel.box[0] >= 20 && panel.box[1] >= 20, 'aipanel255 Carbon: a row\'s tick box is at least 20 px: ' + JSON.stringify(panel.box));
    await shot('rows');
    const ticksPanel = `[...document.querySelectorAll('.editor-assistant .ai-actions [data-ai-pick]')].map(i => i.checked)`;
    const panelBefore = await evaluate(ticksPanel);
    await evaluate(`document.querySelector('.editor-assistant [data-ai="sheet"]').click(); 1`);
    await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .ai-sheet')`, 5000);
    await waitFor(`document.querySelectorAll('.ai-sheet .editor-thumb-stage:not(:empty)').length >= 6`, 10000);
    const sheet = await evaluate(`(() => { const s = document.querySelector('.ai-sheet'), rows = [...s.querySelectorAll('[data-sheet-row]')];
      return { rows: rows.length, chapters: s.querySelectorAll('.ai-sheet-chapter').length, pictures: s.querySelectorAll('.editor-thumb-stage:not(:empty)').length, same: rows.map(i => i.checked),
        count: s.querySelector('.ai-sheet-count').textContent, live: s.querySelector('.ai-sheet-count').getAttribute('aria-live'), labelled: rows.every(i => s.querySelector('label[for="' + i.id + '"]')),
        diff: !!s.querySelector('.ai-row-body ins'), scroller: (l => l.scrollHeight > l.clientHeight && getComputedStyle(l).overflowY === 'auto')(s.querySelector('.ai-sheet-list')) }; })()`);
    check(sheet.rows === 27 && sheet.chapters >= 3 && sheet.pictures >= 6 && JSON.stringify(sheet.same) === JSON.stringify(panelBefore) && sheet.live === 'polite' && sheet.labelled && sheet.diff && sheet.scroller,
      'aipanel255 feature: the large window lists 27 rows by chapter with slide pictures, the panel\'s ticks, old and new words, labelled boxes, a live count, one scroller: ' + JSON.stringify(Object.assign({}, sheet, { same: undefined })));
    await shot('sheet');
    // a chapter's box ticks its rows and the panel's; Space on a row toggles it
    await evaluate(`(b => b.click())(document.querySelector('.ai-sheet [data-sheet-chapter="0"]')); 1`); await sleep(200);
    const chapter = await evaluate(`(() => { const c = document.querySelector('.ai-sheet-chapter'), rows = [...c.querySelectorAll('[data-sheet-row]')], box = c.querySelector('[data-sheet-chapter]');
      return { all: rows.every(i => i.checked === box.checked), panel: rows.every(i => document.querySelector('.editor-assistant .ai-actions [data-ai-row="' + i.dataset.sheetRow + '"] [data-ai-pick]').checked === i.checked), mixed: box.indeterminate, count: c.querySelector('.ai-sheet-chapter-count').textContent }; })()`);
    check(chapter.all && chapter.panel && !chapter.mixed && /of/.test(chapter.count), 'aipanel255 feature: a chapter\'s box ticks all its rows, in the panel too: ' + JSON.stringify(chapter));
    await evaluate(`document.querySelector('.ai-sheet [data-sheet="all"]').click(); 1`); await sleep(150);
    await evaluate(`document.querySelector('.ai-sheet [data-sheet-row]').focus(); 1`);
    await press(' '); await sleep(200);
    const spaced = await evaluate(`(() => { const first = document.querySelector('.ai-sheet [data-sheet-row]'), box = document.querySelector('.ai-sheet [data-sheet-chapter="0"]'); return { off: !first.checked, mixed: box.indeterminate, count: document.querySelector('.ai-sheet-count').textContent }; })()`);
    check(spaced.off && spaced.mixed && /^26 of 27 ticked$/.test(spaced.count), 'aipanel255 feature: Space unticks a row, its chapter shows "some", the count says 26 of 27: ' + JSON.stringify(spaced));
    const first = await evaluate(`document.querySelector('.ai-sheet [data-sheet-row]').dataset.sheetRow`);
    await evaluate(`document.querySelector('.ai-sheet [data-sheet="apply"]').click(); 1`); await sleep(1200);
    const applied = await evaluate(notesOf), changed = applied.filter((slide, at) => slide.notes !== before[at].notes);
    const after = await evaluate(`({ closed: document.querySelector('.editor-dialog').hidden, list: !!document.querySelector('.editor-assistant .ai-changes .ai-heading'), focus: !!document.activeElement && !!document.activeElement.closest('.editor-assistant') })`);
    check(after.closed && after.list && after.focus && changed.length === 26, 'aipanel255 feature: Apply in the large window closes it, writes the 26 ticked notes and puts the keyboard on the panel\'s list: ' + JSON.stringify({ after, changed: changed.length, first }));
    await undo();
    const restored = await evaluate(notesOf);
    check(JSON.stringify(restored) === JSON.stringify(before), 'aipanel255 feature: one Ctrl+Z takes all 26 notes back: ' + JSON.stringify(restored.filter((slide, at) => slide.notes !== before[at].notes).map(slide => slide.name).slice(0, 5)));
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub });
  }
}
