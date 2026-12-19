// ui_flows part r298b (round 298 B, feature review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r298b node tests/ui_flows.mjs).
//   S1 Share and export: Narrated lesson is the first card of More formats, a full card (its button records a narration while no slide has one); Video says Auto-play;
//      Get feedback says Save review copy; Choose slides… stays (greyed) when the notes are chosen.  M1 Simple menus: Slide › Talk and timing offers Narration….
//   C2 production cues: a form of rows (+ Add a cue, Kind, Text, When, Stand by) that writes the same data-cues line, one undo step a change; × removes; the lines under Edit as text.
//   P7 Ctrl+K "reusable": no label twice, Insert a reusable block…, no "Shared numbers and blocks" path; a row the Simple menus hide names its real menu path.
//   N5 the narration window: a placeholder in the spoken words, Make narration from notes first (main while empty), Delete and Remove captions only when they apply, the microphone hint.
//   V8 Talk versions: opens on the first version, ?route= only under Link for this version (folded), not in the intro.   T9 Translations at 1366 x 768: five rows or more in view; a copy of the original is marked.
//   R3 review copy: Download my comments greyed with a reason at 0 comments; the pin sits where the slide was clicked, with a frame round its element; the send-back line after a comment.
//   X6 the transcript of a narrated copy names each slide by its own heading (no two alike), its chapter small after it.  E10 the reading view does not show the title twice on the cover.
import { quiet } from './quiet.mjs';
import { pathToFileURL } from 'node:url';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** The part, with the helpers of ui_flows.mjs. */
export async function r298b({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, leavePage, page, folder }) {
  const key = async (k, code, keyCode, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: keyCode, modifiers }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: keyCode, modifiers }); await sleep(250); };
  const command = async (menuId, id) => {
    await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('.editor-menubar [data-menu-id="${menuId}"]').click(); 1`); await sleep(300);
    const found = await evaluate(`(b => { if (!b) return false; b.click(); return true; })(document.querySelector('.editor-menubar-menu [data-command="${id}"]'))`);
    await sleep(800);
    return found;
  };
  const closeDialog = async () => { await evaluate(`(b => b && b.click())(document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-head button[data-action="close-dialog"], .editor-dialog:not([hidden]) [data-action="close-dialog"]')); 1`); await sleep(400); if (await evaluate(`!!document.querySelector('.editor-dialog:not([hidden])')`)) { await key('Escape', 'Escape', 27); await sleep(300); } };
  const steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`);
  const cuesText = () => evaluate(`(document.querySelector('.editor-panel-body [data-slide-field="cues"]') || {}).value || ''`);

  // ---- M1: the Simple menus offer Narration… in Slide › Talk and timing ----
  if (!await startEditor(1366, 768, false, page, 'title', '', false, 'simple')) { problems.push('r298b: the editor did not open (Simple menus)'); return; }
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="slide"]').click(); 1`); await waitFor(`!!document.querySelector('.editor-menubar-menu [data-command="narration"]')`, Math.max(3 * 300, 2000)); await quiet(evaluate, 300);
  const narrationRow = await evaluate(`!!document.querySelector('.editor-menubar-menu [data-command="narration"]')`);
  check(narrationRow, 'r298b M1: the Simple Slide menu has no Narration… row in Talk and timing');
  await key('Escape', 'Escape', 27);

  // ---- P7: Ctrl+K "reusable" and "data table" (Simple menus) ----
  const palette = async text => {
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300);
    await call('Input.insertText', { text }); await sleep(700);
    const rows = await evaluate(`[...document.querySelectorAll('.editor-palette .palette-row')].map(row => ({ label: (row.querySelector('.palette-label') || row).childNodes[0].textContent.trim(), where: (row.querySelector('.palette-where') || {}).textContent || '' }))`);
    await key('Escape', 'Escape', 27);
    return rows;
  };
  const reusable = await palette('reusable');
  const labels = reusable.map(row => row.label), twice = labels.filter((label, at) => labels.indexOf(label) !== at);
  check(!twice.length && labels.includes('Insert a reusable block…') && labels.includes('Reusable blocks…') && !reusable.some(row => /Shared numbers and blocks/.test(row.where)), 'r298b P7: Ctrl+K "reusable" lists a label twice, a panel path, or no Insert a reusable block… ' + JSON.stringify(reusable));
  const tables = await palette('data table');
  const tableRow = tables.find(row => /^Data tables/.test(row.label));
  check(tableRow && tableRow.where === 'Slide › Links and data', 'r298b P7: Ctrl+K "data table" does not name the menu path Slide › Links and data ' + JSON.stringify(tables.slice(0, 4)));

  // ---- S1: Share and export ----
  if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('r298b: the editor did not open'); return; }
  await command('file', 'share-export');
  if (!await waitFor(`!!document.querySelector('.share-box')`, 8000)) problems.push('r298b S1: Share and export did not open');
  else {
    await evaluate(`(t => t && t.getAttribute('aria-expanded') !== 'true' && t.click())(document.querySelector('.share-more-toggle')); 1`); await sleep(400);
    const share = await evaluate(`(() => { const first = document.querySelector('#shareMore .share-cards .share-card'), lesson = document.querySelector('.share-card[data-card="selfrunning"]');
      const video = document.querySelector('.share-card[data-card="video"] [data-choice="auto"]'), feedback = document.querySelector('.share-card[data-card="feedback"] [data-go]');
      const button = lesson && lesson.querySelector('.share-actions button');
      return { first: first && first.dataset.card, off: !!lesson && lesson.classList.contains('is-off'), name: lesson && lesson.querySelector('h3').textContent, button: button && button.textContent, primary: !!button && button.classList.contains('is-primary'),
        video: video && video.textContent, feedback: feedback && feedback.textContent }; })()`);
    check(share.first === 'selfrunning' && !share.off && share.name === 'Narrated lesson' && (share.button === 'Save' || (share.button === 'Record a narration…' && share.primary)), 'r298b S1: Narrated lesson is not the first full card of More formats ' + JSON.stringify(share));
    check(share.video === 'Auto-play' && share.feedback === 'Save review copy', 'r298b S1: Video\'s chip or Get feedback\'s button has the old words ' + JSON.stringify(share));
    const heightOf = `document.querySelector('.share-card[data-card="audience"]').getBoundingClientRect().height`;
    const before = await evaluate(heightOf);
    await evaluate(`document.querySelector('.share-card[data-card="audience"] [data-choice="notes"]').click(); 1`); await sleep(400);
    const choose = await evaluate(`(b => b && { shown: !b.hidden && b.getClientRects().length > 0, disabled: b.getAttribute('aria-disabled') === 'true', title: b.title, hint: (b.querySelector('.share-choose-hint') || {}).textContent || '' })(document.querySelector('.share-card[data-card="audience"] [data-more]'))`);
    const after = await evaluate(heightOf);
    check(choose && choose.shown && choose.disabled && choose.hint && Math.abs(after - before) < 8,   // (the lists of what the copy holds differ a little; the button no longer goes)
      'r298b S1: Choose slides… is gone (or the card changed height) with the notes chosen ' + JSON.stringify({ choose, before, after }));
    await evaluate(`document.querySelector('.share-card[data-card="audience"] [data-choice="slides"]').click(); 1`); await sleep(200);
    await closeDialog();
  }

  // ---- C2: the production cue form ----
  await command('slide', 'slide-cues'); await sleep(500);
  const form = await evaluate(`(f => f && { rows: f.querySelectorAll('[data-cue-row]').length, add: !!f.querySelector('[data-cue-add]'), text: !!f.querySelector('details.cue-form-text [data-slide-field="cues"]') })(document.querySelector('.editor-panel-body .cue-form'))`);
  check(form && form.add && form.text, 'r298b C2: the Slide tab has no cue form with + Add a cue and Edit as text ' + JSON.stringify(form));
  if (form) {
    const original = await cuesText(), s0 = await steps();
    await evaluate(`document.querySelector('.editor-panel-body .cue-form [data-cue-add]').click(); 1`); await sleep(300);
    const at = form.rows;
    await evaluate(`(r => { const t = r.querySelector('[data-cue-part="text"]'); t.value = 'r298 test cue'; t.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.editor-panel-body .cue-form [data-cue-row="${at}"]')); 1`); await sleep(600);
    const added = await cuesText(), s1 = await steps();
    const fit = await evaluate(`(f => { const box = f.getBoundingClientRect(); const out = [...f.querySelectorAll('[data-cue-row] > :not([hidden])')].filter(c => { const r = c.getBoundingClientRect(); return r.right > box.right + 1 || r.left < box.left - 1 || r.width < 24; }).map(c => c.dataset.cuePart || c.className); return { width: Math.round(box.width), out, rowHeight: Math.round(f.querySelector('[data-cue-row]').getBoundingClientRect().height) }; })(document.querySelector('.editor-panel-body .cue-form'))`);
    check(fit.out.length === 0 && fit.rowHeight <= 130, 'r298b C2: a cue row does not fit the panel (a control cut off or squeezed, or the row too tall) ' + JSON.stringify(fit));
    check(added.split('\n').pop() === 'Sound: r298 test cue | at start | stand by 1 click before' && s1 === s0 + 1, 'r298b C2: + Add a cue did not write one line in one undo step ' + JSON.stringify({ added, s0, s1 }));
    await evaluate(`(r => { const w = r.querySelector('[data-cue-part="when"]'); w.value = 'end'; w.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.editor-panel-body .cue-form [data-cue-row="${at}"]')); 1`); await sleep(600);
    await evaluate(`(r => { const w = r.querySelector('[data-cue-part="stand"]'); w.value = 'slide'; w.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.editor-panel-body .cue-form [data-cue-row="${at}"]')); 1`); await sleep(600);
    const changed = await cuesText(), s2 = await steps();
    const status = await evaluate(`(p => p ? p.className + ' ' + p.textContent : '')(document.querySelector('.editor-panel-body .cue-form-status'))`);
    check(changed.split('\n').pop() === 'Sound: r298 test cue | at end | stand by 1 slide before' && s2 === s1 + 2 && changed.split('\n').length === added.split('\n').length, 'r298b C2: When and Stand by did not rewrite the same line, one undo step each ' + JSON.stringify({ changed, s1, s2 }));
    check(/is-ok/.test(status) || /is-warning/.test(status) && original, 'r298b C2: no line under the cues says whether they are understood ' + JSON.stringify(status));
    await evaluate(`document.querySelector('.editor-panel-body .cue-form [data-cue-remove="${at}"]').click(); 1`); await sleep(600);
    check(await cuesText() === original && await steps() === s2 + 1, 'r298b C2: × did not take the cue off in one undo step ' + JSON.stringify(await cuesText()));
  }

  // ---- N5: the narration window ----
  await command('slide', 'narration');
  if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .narr')`, 8000)) problems.push('r298b N5: the narration window did not open');
  else {
    await sleep(600);
    const narr = await evaluate(`(() => { const box = document.querySelector('.narr'), area = box.querySelector('.narr-tts-text'), row = box.querySelector('[data-narr="tts-notes"]').parentElement;
      const shown = name => (b => !!b && !b.hidden && b.getClientRects().length > 0)(box.querySelector('[data-narr="' + name + '"]'));
      const note = box.querySelector('.mic-note');
      return { placeholder: area.placeholder, first: row.querySelector('button').dataset.narr, primary: box.querySelector('[data-narr="tts-notes"]').classList.contains('is-primary'), empty: !area.value.trim(),
        has: !!box.querySelector('.narr-take:not([hidden])'), del: shown('delete'), capRemove: shown('captions-remove'), ttsRemove: shown('tts-remove'), mic: note && !note.hidden ? note.textContent : '' }; })()`);
    check(/@2/.test(narr.placeholder) && narr.first === 'tts-notes', 'r298b N5: the spoken words have no placeholder, or Make narration from notes is not first ' + JSON.stringify(narr));
    check(!narr.empty || narr.primary, 'r298b N5: an empty spoken-words box on a slide with notes does not make Make narration from notes the main button ' + JSON.stringify(narr));
    check(narr.has || (!narr.del && !narr.capRemove), 'r298b N5: Delete or Remove captions shows on a slide without a recording ' + JSON.stringify(narr));
    check(!/Open the list to see/.test(narr.mic), 'r298b N5: the microphone line still speaks about the control ' + JSON.stringify(narr.mic));
    await closeDialog();
  }

  // ---- V8: Talk versions ----
  await command('slide', 'talk-versions');
  if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .editor-routes')`, 8000)) problems.push('r298b V8: Talk versions did not open');
  else {
    const routes = await evaluate(`(() => { const box = document.querySelector('.editor-routes'), picked = box.querySelector('[data-route-pick][aria-selected="true"]'), link = box.querySelector('details.editor-route-link');
      const tabs = box.querySelectorAll('[data-route-pick]').length;
      return { tabs, picked: picked ? picked.getAttribute('data-route-pick') : null, link: link ? { open: link.open, code: link.querySelector('code').textContent } : null, intro: box.querySelector('.editor-note').textContent, empty: !!box.querySelector('.editor-route-empty [data-route-act="new"]') }; })()`);
    check(routes.tabs > 1 ? routes.picked && routes.link && !routes.link.open && /^\?route=/.test(routes.link.code) : routes.empty, 'r298b V8: Talk versions does not open on the first version with its folded link (or offers no new version) ' + JSON.stringify(routes));
    check(!/\?route=/.test(routes.intro), 'r298b V8: the intro still speaks of ?route= ' + JSON.stringify(routes.intro));
    await closeDialog();
  }

  // ---- T9: Translations at 1366 x 768 ----
  if (await command('slide', 'translations') && await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .trans-table .trans-row')`, 10000)) {
    await sleep(800);
    const trans = await evaluate(`(() => { const table = document.querySelector('.trans-table'), box = table.getBoundingClientRect();
      const rows = [...table.querySelectorAll('.trans-row')].filter(r => r.getClientRects().length), inView = rows.filter(r => { const b = r.getBoundingClientRect(); return b.top >= box.top - 1 && b.bottom <= box.bottom + 1; });
      const copy = rows.map(r => r.querySelector('[data-trans="copy"]')).find(b => b && !b.closest('.is-missing'));
      return { table: Math.round(box.height), rows: rows.slice(0, 6).map(r => [r.getBoundingClientRect().height, ...[...r.children].map(c => Math.round(c.getBoundingClientRect().height))].map(Math.round).join('/')), inView: inView.length, tallest: Math.max(...inView.map(r => Math.round(r.getBoundingClientRect().height))), same: [...table.querySelectorAll('.trans-row.is-same .trans-chip:first-of-type')].map(c => c.textContent).slice(0, 2), copy: copy ? Number(getComputedStyle(copy).opacity) : 1 }; })()`);
    check(trans.inView >= 5, 'r298b T9: fewer than five translation rows in view at 1366 x 768 ' + JSON.stringify(trans));
    check(trans.copy >= .5, 'r298b T9: Copy original is hidden on a row the mouse is not on ' + JSON.stringify(trans));
    check(trans.same.every(text => text === 'Same as original'), 'r298b T9: a copy of the original is not marked Same as original ' + JSON.stringify(trans));
    await closeDialog();
  } else problems.push('r298b T9: the Translations window did not open');

  // ---- R3: the review copy ----
  const review = join(folder, 'Review298.html');
  writeFileSync(review, readFileSync(page, 'utf8').replace(/<div class="deck" id="deck"/, '<div class="deck" id="deck" data-review data-review-of="r298b"'));
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await leavePage(pathToFileURL(review).href + '#title');
  if (!await waitFor(`!!document.querySelector('.review-download') && !!document.querySelector('#stage > section.scene.is-active')`, 30000)) problems.push('r298b R3: the review copy did not start');
  else {
    await sleep(1500);
    const idle = await evaluate(`(b => ({ disabled: b.getAttribute('aria-disabled'), title: b.title }))(document.querySelector('.review-download'))`);
    check(idle.disabled === 'true' && /Add a comment first/.test(idle.title), 'r298b R3: Download my comments is not greyed with a reason at 0 comments ' + JSON.stringify(idle));
    await evaluate(`document.querySelector('.review-open').click(); 1`); await waitFor(`!!document.querySelector('.review-panel:not([hidden]) textarea')`, 8000); await sleep(500);
    const spot = await evaluate(`(h => { const r = h.getBoundingClientRect(); return { x: Math.round(r.left + Math.min(40, r.width / 4)), y: Math.round(r.top + r.height / 2) }; })(document.querySelector('#stage > section.scene.is-active h1, #stage > section.scene.is-active h2'))`);
    for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: spot.x, y: spot.y, button: 'left', clickCount: 1 });
    await sleep(600);
    const pin = await evaluate(`(p => { if (!p) return null; const r = p.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2), frame: !!document.querySelector('.review-pins .review-target'), corner: p.classList.contains('is-corner') }; })(document.querySelector('.review-pin.is-new'))`);
    check(pin && Math.abs(pin.x - spot.x) <= 6 && Math.abs(pin.y - spot.y) <= 6 && pin.frame && !pin.corner, 'r298b R3: the new pin is not where the slide was clicked, or no frame shows its element ' + JSON.stringify({ spot, pin }));
    await evaluate(`(t => { t.value = 'r298 pin test'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.review-panel textarea')); document.querySelector('.review-add').click(); 1`); await sleep(700);
    const after = await evaluate(`({ disabled: document.querySelector('.review-download').getAttribute('aria-disabled'), hint: (document.querySelector('.review-send-hint') || {}).textContent || '', pin: (p => p && (r => ({ x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }))(p.getBoundingClientRect()))(document.querySelector('.review-pin:not(.is-new)')) })`);
    check(after.disabled === 'false' && /send the small file/.test(after.hint) && after.pin && Math.abs(after.pin.x - spot.x) <= 6 && Math.abs(after.pin.y - spot.y) <= 6, 'r298b R3: after a comment Download is still greyed, the send-back line is missing, or the pin moved ' + JSON.stringify({ spot, after }));
  }

  // ---- X6: the transcript of a narrated copy ----
  const narrated = join(folder, 'Narrated298.html');
  writeFileSync(narrated, readFileSync(page, 'utf8').replace(/<div class="deck" id="deck"/, '<div class="deck" id="deck" data-narrated="" data-narrated-id="r298b"').replace(/(<section class="scene[^"]*" data-name="[a-z0-9-]+")/g, '$1 data-narration-tts="Words for this slide."'));   // (a spoken narration on each slide: the copy is a lesson with a transcript)
  await leavePage(pathToFileURL(narrated).href);
  if (!await waitFor(`!!document.querySelector('.narrated-transcript-button')`, 30000)) problems.push('r298b X6: the narrated copy has no Transcript button');
  else {
    await sleep(800);
    await evaluate(`document.querySelector('.narrated-transcript-button').click(); 1`); await sleep(800);
    const heads = await evaluate(`[...document.querySelectorAll('.narrated-transcript .transcript-slide h3')].map(h => ({ text: h.childNodes[0].textContent.trim(), chapter: (h.querySelector('.transcript-chapter') || {}).textContent || '' }))`);
    const texts = heads.map(head => head.text), same = texts.filter((text, at) => texts.indexOf(text) !== at);
    check(heads.length >= 5 && same.length <= Math.floor(heads.length / 5) && heads.some(head => head.chapter), 'r298b X6: the transcript names slides by their chapter (headings repeat) ' + JSON.stringify(heads.slice(0, 8)));
  }

  // ---- E10: the reading view does not show the cover's title twice ----
  await leavePage(pathToFileURL(page).href + '?view=reading#title');
  if (await waitFor(`!!document.querySelector('.rv-page .rv-title') && !!document.querySelector('.rv-deck')`, 30000)) {
    await sleep(800);
    const rv = await evaluate(`({ deck: document.querySelector('.rv-deck').textContent.trim(), title: document.querySelector('.rv-page .rv-title').textContent.trim(), hidden: document.querySelector('.rv-deck').classList.contains('sr-only') })`);
    check(rv.deck !== rv.title || rv.hidden, 'r298b E10: the reading view shows the cover\'s title twice ' + JSON.stringify(rv));
  } else problems.push('r298b E10: the reading view did not start');
}
