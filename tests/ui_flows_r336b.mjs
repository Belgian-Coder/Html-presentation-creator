// ui_flows part r336b: run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r336b node tests/ui_flows.mjs).
//   A1 The copies the editor writes work when opened: an audience copy (no editor), a review copy (comment bar), a narrated copy (Start card).
//   B1 Update all of a reusable block changes its other use.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r336b({ evaluate, waitFor, check, startEditor, call, errors, press, leavePage, page, folder, PAGE_STARTED }) {
  // the talk with one narrated line on its first slide, so a narrated copy can be made
  const source = join(folder, 'r336b.html');
  const text = readFileSync(page, 'utf8'), first = text.indexOf('<section class="scene', text.indexOf('id="deck"'));
  writeFileSync(source, text.slice(0, first) + text.slice(first).replace('<section class="scene', '<section data-narration="img/r336b.wav" data-narration-length="1" class="scene')
    .replace(/(id="deckAssets">\s*\{)/, '$1"img/r336b.wav":"data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQAAAAA=",'));
  if (!await startEditor(1366, 768, false, source)) { check(false, 'r336b: the editor did not open'); return; }

  // ---- B1: Update all (before the copies, which leave the page) ----
  const act = action => evaluate(`(b => { b.dataset.action = ${JSON.stringify(action)}; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); return 1; })(document.createElement('button'))`);
  const HEADS = `[...document.querySelectorAll('.editor-canvas section.scene [data-block]')]`;
  await evaluate(`document.querySelectorAll('.editor-slide-list > li')[1].click(); 1`);
  await waitFor(`!!document.querySelector('.editor-canvas section.scene h2')`, 4000);
  await evaluate(`(h => { const r = h.getBoundingClientRect(), at = { bubbles: true, clientX: r.x + 5, clientY: r.y + 5, button: 0, pointerId: 1, isPrimary: true }; h.dispatchEvent(new PointerEvent('pointerdown', at)); h.dispatchEvent(new PointerEvent('pointerup', at)); h.click(); })(document.querySelector('.editor-canvas section.scene h2'))`);
  check(await waitFor(`!!document.querySelector('.editor-canvas h2.is-editor-selected')`, 4000), 'r336b B1: the title was not selected');
  await act('block-make');
  check(await waitFor(`${HEADS}.length === 1`, 4000), 'r336b B1: Make reusable did not mark the title');
  const count = () => evaluate(`document.querySelectorAll('.editor-slide-list > li').length`), slides = await count();
  await act('duplicate-slide');
  check(await waitFor(`document.querySelectorAll('.editor-slide-list > li').length === ${slides + 1}`, 4000) && await waitFor(`${HEADS}.length === 1`, 4000), 'r336b B1: the slide with the block was not duplicated (' + await count() + ' of ' + (slides + 1) + ' slides)');
  await evaluate(`(h => { h.focus(); const r = document.createRange(); r.selectNodeContents(h); const s = getSelection(); s.removeAllRanges(); s.addRange(r); document.execCommand('insertText', false, 'Block words 336'); h.blur(); })(${HEADS}[0])`);
  await waitFor(`${HEADS}[0]?.textContent.includes('Block words 336')`, 4000);
  await evaluate(`(h => { const r = h.getBoundingClientRect(), at = { bubbles: true, clientX: r.x + 5, clientY: r.y + 5, button: 0, pointerId: 1, isPrimary: true }; h.dispatchEvent(new PointerEvent('pointerdown', at)); h.dispatchEvent(new PointerEvent('pointerup', at)); h.click(); })(${HEADS}[0])`);
  await evaluate(`document.querySelectorAll('.editor-slide-list > li')[1].click(); 1`);
  check(await waitFor(`${HEADS}.length === 1 && !${HEADS}[0].textContent.includes('Block words 336')`, 4000), 'r336b B1: the typed words are not only in the copy before Update all');
  await evaluate(`document.querySelectorAll('.editor-slide-list > li')[2].click(); 1`);
  check(await waitFor(`${HEADS}[0]?.textContent.includes('Block words 336')`, 4000), 'r336b B1: the copy lost the typed words');
  await evaluate(`(h => { const r = h.getBoundingClientRect(), at = { bubbles: true, clientX: r.x + 5, clientY: r.y + 5, button: 0, pointerId: 1, isPrimary: true }; h.dispatchEvent(new PointerEvent('pointerdown', at)); h.dispatchEvent(new PointerEvent('pointerup', at)); h.click(); })(${HEADS}[0])`);
  await act('block-update');
  await evaluate(`document.querySelectorAll('.editor-slide-list > li')[1].click(); 1`);
  check(await waitFor(`${HEADS}[0]?.textContent.includes('Block words 336')`, 4000), 'r336b B1: Update all did not change the other use of the block: ' + await evaluate(`${HEADS}[0]?.textContent`));

  // ---- A1: write the three copies ----
  await evaluate(`window.onbeforeunload = null; window.__r336 = {}; window.showSaveFilePicker = async options => ({ kind: 'file', name: options.suggestedName, queryPermission: async () => 'granted', requestPermission: async () => 'granted',
    getFile: async () => new File([], options.suggestedName), createWritable: async () => { const parts = []; return { write: async x => { parts.push(x); }, close: async () => { window.__r336[options.suggestedName] = await new Blob(parts).text(); }, abort: async () => {} }; } }); 1`);
  /** Share and export › the button of a card, as people do it. */
  const share = async card => {
    const ITEM = `[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent))`;
    if (await evaluate(`!!document.querySelector('.editor-dialog:not([hidden])')`)) { await press('Escape'); await waitFor(`!document.querySelector('.editor-dialog:not([hidden])')`, 3000); }
    await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await waitFor(`!!${ITEM}`, 4000);
    await evaluate(`${ITEM}?.click(); 1`);
    const GO = `document.querySelector('.share-card[data-card=${card}] [data-go]')`;
    if (await waitFor(`!!${GO}`, 6000)) await evaluate(`${GO}.click(); 1`); else check(false, 'r336b A1: Share and export has no button for ' + card);
  };
  const made = suffix => `Object.keys(window.__r336).find(name => name.endsWith(${JSON.stringify(suffix)}))`;
  const copies = {};
  for (const [kind, card, suffix] of [['audience', 'audience', null], ['review', 'feedback', '-review.html'], ['narrated', 'selfrunning', '-narrated.html']]) {
    const known = await evaluate(`Object.keys(window.__r336)`);
    await share(card);
    const fresh = `Object.keys(window.__r336).find(name => !${JSON.stringify(known)}.includes(name)${suffix ? ` && name.endsWith(${JSON.stringify(suffix)})` : ''})`;
    if (kind === 'narrated' && await waitFor(`!!(${fresh}) || !!document.querySelector('.editor-dialog:not([hidden]) [data-answer="no"]')`, 15000)) await evaluate(`document.querySelector('.editor-dialog:not([hidden]) [data-answer="no"]')?.click(); 1`);
    if (!await waitFor(`!!(${fresh})`, 20000)) { check(false, 'r336b A1: no ' + kind + ' copy was written; on screen: ' + await evaluate(`[...document.querySelectorAll('.toast, .draft-ask-card, .editor-dialog:not([hidden]), [role="option"][aria-selected="true"]')].map(e => e.className + ': ' + e.textContent.slice(0, 90)).join(' | ')`) + ' ' + await evaluate(`JSON.stringify(Object.keys(window.__r336))`)); continue; }
    copies[kind] = join(folder, 'r336b-' + kind + '.html');
    writeFileSync(copies[kind], await evaluate(`window.__r336[${fresh}]`));
  }

  // ---- A1: each copy starts and works ----
  for (const [kind, file] of Object.entries(copies)) {
    const before = errors.length;
    await leavePage(pathToFileURL(file).href);
    if (!await waitFor(PAGE_STARTED, 30000)) { check(false, 'r336b A1: the ' + kind + ' copy did not start'); continue; }
    const active = `document.querySelector('#stage > section.scene.is-active')`, AT = `(s => s.dataset.name + ':' + s.querySelectorAll('.is-revealed').length)(${active})`;
    if (kind === 'narrated') check(await waitFor(`!!document.querySelector('.narrated-start')?.getClientRects().length`, 6000), 'r336b A1: the narrated copy shows no Start card');
    else {
      const from = await evaluate(AT);
      await press('ArrowRight');
      check(await waitFor(`${AT} !== ${JSON.stringify(from)}`, 6000), 'r336b A1: Next does nothing in the ' + kind + ' copy (' + from + ')');
    }
    if (kind === 'review') check(await evaluate(`!!document.querySelector('.review-bar')?.getClientRects().length`), 'r336b A1: the review copy shows no comment bar');
    if (kind === 'audience') check(await evaluate(`!document.getElementById('btnEditor')?.getClientRects().length && !document.querySelector('.editor')`), 'r336b A1: the audience copy still holds the editor');
    check(errors.length === before, 'r336b A1: a script error in the ' + kind + ' copy: ' + errors.slice(before, before + 2).join(' | '));
  }
}
