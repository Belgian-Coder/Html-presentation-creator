// ui_flows part r265a (round 265, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r265a node tests/ui_flows.mjs).
//   P6 the Quick page of Settings is as high as its tiles on a desktop; P8 the chapter bar is one target of 24 px or more; P9 the Quick group says how the arrows work;
//   A13 a review copy says "saved" (nothing is sent) and Download is the main button once there is a comment; A15 the show pack lists the first names and "+N more", its button stays in sight.
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r265a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page, startEditor }) {
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os'), { join } = await import('node:path');
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(250); };
  const open = async (url, width, height) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await leavePage(url);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(1200); await evaluate(`document.body.focus(); 1`);
    return true;
  };
  const folder = mkdtempSync(join(tmpdir(), 'deck-r265a-ui-'));
  try {
    // ---- P6, P9: Settings on a desktop ----
    if (!await open(pathToFileURL(page).href + '#title', 1280, 800)) { problems.push('r265a: the page did not start'); return; }
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await waitFor(`!!document.querySelector('.settings-card') && !document.querySelector('.settings-card').closest('[hidden]')`, 8000); await sleep(600);
    const card = await evaluate(`(c => ({ h: c.getBoundingClientRect().height, fit: c.classList.contains('is-fit') }))(document.querySelector('.settings-card'))`);
    check(card.fit && card.h < 620 && card.h >= 400, 'r265a P6: the Quick card is ' + Math.round(card.h) + ' px high of 800 ' + JSON.stringify(card));
    const hint = await evaluate(`(g => { const d = g && document.getElementById(g.getAttribute('aria-describedby') || '-'); return d ? d.textContent : ''; })(document.getElementById('quickTiles'))`);
    check(/arrow keys/i.test(hint), 'r265a P9: the Quick tiles do not say how the arrows work ' + JSON.stringify(hint));
    await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); 1`); await sleep(400);
    check(await evaluate(`!document.querySelector('.settings-card').classList.contains('is-fit') && document.querySelector('.settings-card').getBoundingClientRect().height > 650`), 'r265a P6: another Settings page is not full height');
    await key('Escape', 'Escape', 27);
    // ---- P8: the chapter bar ----
    const bar = await evaluate(`(b => { if (!b) return null; const s = [...b.querySelectorAll('button')].map(x => x.getBoundingClientRect().width), r = b.getBoundingClientRect(); return { dense: b.classList.contains('is-dense'), narrow: Math.min(...s), high: r.height, after: getComputedStyle(b, '::after').top, afterH: getComputedStyle(b, '::after').height }; })(document.querySelector('.controls .chapter-bar'))`);
    check(bar && (bar.narrow >= 24 || bar.dense), 'r265a P8: segments narrower than 24 px and the bar is no single target ' + JSON.stringify(bar));
    // ---- A13: the review copy ----
    const review = join(folder, 'Review.html');
    writeFileSync(review, readFileSync(page, 'utf8').replace('<div class="deck" id="deck"', '<div class="deck" id="deck" data-review data-review-of="r265a"'));
    if (!await open(pathToFileURL(review).href + '#title', 1280, 800)) { problems.push('r265a: the review copy did not start'); return; }
    await evaluate(`document.querySelector('.review-open').click(); 1`); await waitFor(`!!document.querySelector('.review-panel:not([hidden]) textarea')`, 8000);
    await evaluate(`(t => { t.value = 'Is this right?'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.review-panel textarea')); document.querySelector('.review-add').click(); 1`); await sleep(600);
    const unsent = await evaluate(`({ text: document.querySelector('.review-open').textContent, label: document.querySelector('.review-open').getAttribute('aria-label'), main: document.querySelector('.review-download').classList.contains('is-primary') })`);
    check(/not saved yet/.test(unsent.text) && !/sent/.test(unsent.text.replace(/unsent/, '')) && unsent.main, 'r265a A13: before Download the bar is wrong ' + JSON.stringify(unsent));
    await evaluate(`document.querySelector('.review-download').click(); 1`); await sleep(1200);
    const saved = await evaluate(`({ text: document.querySelector('.review-open').textContent, label: document.querySelector('.review-open').getAttribute('aria-label'), main: document.querySelector('.review-download').classList.contains('is-primary') })`);
    check(/\(1, saved\)/.test(saved.text) && /saved/.test(saved.label) && !/sent/.test(saved.text + saved.label) && !saved.main, 'r265a A13: after Download the bar does not say saved ' + JSON.stringify(saved));
    // ---- A15: the show pack ----
    if (!await startEditor(1366, 900, false)) { problems.push('r265a: the editor did not open'); return; }
    await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300);
    await call('Input.insertText', { text: 'show pack' }); await sleep(600); await key('Enter', 'Enter', 13); await sleep(900);
    await waitFor(`!!document.querySelector('.pack-save')`, 8000);
    const pack = await evaluate(`(() => { const list = document.querySelector('.editor-dialog:not([hidden]) .scope-list'), rows = [...list.children], shown = rows.filter(r => !r.hidden && !r.classList.contains('scope-more')), more = list.querySelector('.scope-more-button'), save = document.querySelector('.pack-save').getBoundingClientRect();
      return { total: rows.length - 1, shown: shown.length, more: more ? more.textContent : '', save: [Math.round(save.top), Math.round(save.bottom)], inView: save.bottom <= innerHeight && save.top >= 0 }; })()`);
    check(pack.total > 6 && pack.shown === 5 && /^\+\d+ more$/.test(pack.more) && pack.inView, 'r265a A15: the show pack list is not cut to five names with a +N more ' + JSON.stringify(pack));
    await evaluate(`document.querySelector('.scope-more-button').click(); 1`); await sleep(300);
    check(await evaluate(`[...document.querySelectorAll('.editor-dialog:not([hidden]) .scope-list > li:not(.scope-more)')].every(li => !li.hidden) && /fewer/.test(document.querySelector('.scope-more-button').textContent)`), 'r265a A15: +N more does not show every name');
    check(await evaluate(`document.querySelector('.pack-save').getBoundingClientRect().bottom <= innerHeight`), 'r265a A15: the Save button left the screen with the whole list open');
  } finally { rmSync(folder, { recursive: true, force: true }); }
}
