// ui_flows part r308a (round 308, fixer A: the editor's helpers): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r308a node tests/ui_flows.mjs).
//   P1 Ctrl+K: everyday phrases find the right command first ("shorter version", "add picture", "create my talk", "Reusable blocks…", "speaker view", "translate slide").
//   F1 Fit my talk: one name (the command and the window), "Stretch slide times to N min", a greyed choice says why (tooltip and a line).
//   A1 the AI assistant without a model: "make my talk shorter" opens Fit my talk, "make my talk 5 minutes" plans that version, "create my talk about coffee" opens Slides from my notes; no download card, no "I could not match that".
//   T1 Translations: a translation with formatting shows faint brackets, never tag names such as "highlight" or "key-cap"; an untouched field keeps its HTML.
//   K1 the keys sheet: every row is one short line; a long note is in the row's tooltip.
//   C1 Check my slides: no "Top-heavy" and no "check by eye"; every row's button says Go to.
// The unit tests are tests/r308a.test.mjs.

/** A stand-in Prompt API that stays 'downloadable': no model is set up. */
const FAKE_308 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r308a({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  const key = async (name, code, vk, modifiers = 0) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(200); };
  const openPalette = async words => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('k', 'KeyK', 75, 2); await sleep(300); await call('Input.insertText', { text: words }); await sleep(600); };
  const firstRow = () => evaluate(`(r => r ? r.querySelector('.palette-label').firstChild.textContent.trim() : '')(document.querySelector('.palette-row'))`);
  const command = async words => { await openPalette(words); await key('Enter', 'Enter', 13); await sleep(900); };
  const closeDialog = () => evaluate(`(b => b && b.click())(document.querySelector('.editor-dialog .close-x, .editor-dialog [data-action="close"]')); 1`).then(() => sleep(500));
  const { result: { identifier: added } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_308 });
  try {
    if (!await startEditor(1366, 768, false, page)) { problems.push('r308a: the editor did not open at 1366x768'); return; }

    // ---- P1: Ctrl+K ----
    for (const [query, label] of [['shorter version', 'Fit my talk…'], ['shorten talk', 'Fit my talk…'], ['time slot', 'Fit my talk…'], ['add picture', 'Insert a picture'], ['picture', 'Insert a picture'],
      ['create my talk', 'New presentation…'], ['make a talk', 'New presentation…'], ['Reusable blocks…', 'Reusable blocks…'], ['speaker view', 'Present from this slide'], ['translate slide', 'Translations (every text in each language)…']]) {
      await openPalette(query);
      const got = await firstRow();
      check(got === label, 'r308a P1: Ctrl+K "' + query + '" should list ' + label + ' first, not ' + JSON.stringify(got));
      await key('Escape', 'Escape', 27); await sleep(300);
    }

    // ---- F1: Fit my talk ----
    await command('fit my talk');
    if (await waitFor(`!!document.querySelector('.fit-talk')`, 5000)) {
      const fit = await evaluate(`(b => ({ title: b.querySelector('.fit-talk-title').textContent, spread: b.querySelector('[data-fit-spread]').textContent,
        greyed: [...b.querySelectorAll('[data-fit-choice]')].filter(x => x.disabled).map(x => ({ label: x.textContent, title: x.title })),
        why: (n => n && !n.hidden ? n.textContent : '')(b.querySelector('.fit-talk-why')) }))(document.querySelector('.fit-talk'))`);
      check(fit.title === 'Fit my talk' && /^Stretch slide times to \d+ min$/.test(fit.spread), 'r308a F1: the window is not called Fit my talk, or its Spread button kept the old name ' + JSON.stringify(fit));
      check(fit.greyed.every(item => item.title && fit.why.includes(item.label)) && (!fit.greyed.length || fit.why), 'r308a F1: a greyed choice does not say why ' + JSON.stringify(fit));
      await key('Escape', 'Escape', 27); await sleep(300);
    } else problems.push('r308a F1: Ctrl+K "fit my talk" did not open Fit my talk');

    // ---- A1: the assistant without a model ----
    if (await openPanel()) {
      await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);
      const card = `!!document.querySelector('.editor-assistant .ai-download-ask:not([hidden])')`, said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
      const ask = async text => { await waitFor(`!document.querySelector('.editor-assistant [data-ai="ask"]').disabled`, 8000); await evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true })); })(document.querySelector('.editor-assistant textarea')); 1`); await sleep(900); };
      await ask('make my talk shorter');
      const shorter = await evaluate(`({ fit: !!document.querySelector('.fit-talk'), card: ${card}, said: ${said} })`);
      check(shorter.fit && !shorter.card && /Fit my talk/.test(shorter.said), 'r308a A1: "make my talk shorter" should open Fit my talk with no download card ' + JSON.stringify(shorter));
      if (shorter.fit) { await evaluate(`document.querySelector('.fit-talk [data-fit-close]').click(); 1`); await sleep(300); }
      await ask('make my talk 5 minutes');
      const five = await evaluate(`({ card: ${card}, said: ${said}, plan: !!document.querySelector('.editor-assistant .ai-shorter') })`);
      check(!five.card && !/could not match|download/i.test(five.said) && (five.plan || /5:00|too short|already/i.test(five.said)), 'r308a A1: "make my talk 5 minutes" should plan a talk version without a model ' + JSON.stringify(five));
      await ask('create my talk about coffee');
      const notes = await evaluate(`({ notes: (t => t ? t.value : null)(document.querySelector('.editor-dialog .ai-deck textarea')), card: ${card}, said: ${said} })`);
      check(notes.notes && /coffee/.test(notes.notes) && !notes.card && !/could not match/i.test(notes.said), 'r308a A1: "create my talk about coffee" should open Slides from my notes with the topic ' + JSON.stringify(notes));
      await closeDialog();
      await evaluate(`(b => b && b.click())(document.querySelector('.editor-assistant [data-ai="close"]')); 1`); await sleep(400);
    } else problems.push('r308a A1: the AI assistant did not open');

    // ---- T1: Translations ----
    await command('Translations');
    if (await waitFor(`!!document.querySelector('.editor-dialog .trans-chips:not([hidden]) .trans-tag')`, 8000)) {
      const marks = await evaluate(`(() => { const boxes = [...document.querySelectorAll('.editor-dialog .trans-chips:not([hidden])')];
        const tags = boxes.flatMap(b => [...b.querySelectorAll('.trans-tag')]);
        return { named: tags.filter(t => /[a-z]{2,}/i.test(t.textContent)).map(t => t.textContent).slice(0, 5), raw: tags.filter(t => /^</.test(t.title)).length, inside: boxes.some(b => b.querySelector('.trans-inside')),
          bracket: (t => t ? getComputedStyle(t, t.classList.contains('is-close') ? '::after' : '::before').content : '')(tags.find(t => t.classList.contains('is-open'))),
          same: boxes.every(b => b.value === b.dataset.shown), title: (tags[0] || {}).title || '' }; })()`);
      check(!marks.named.length && !marks.raw && marks.inside && /⟨/.test(marks.bracket) && marks.same && /^(Start|End) of |: keep it$/.test(marks.title), 'r308a T1: the translation boxes still show tag names, or a field changed its HTML ' + JSON.stringify(marks));
      await closeDialog();
    } else problems.push('r308a T1: the Translations window shows no translation with formatting');

    // ---- K1: the keys sheet ----
    await command('Keyboard shortcuts');
    if (await waitFor(`!!document.querySelector('.shortcuts-sheet')`, 5000)) {
      const rows = await evaluate(`[...document.querySelectorAll('.shortcuts-sheet .keys-drawer-list > div')].filter(r => r.getClientRects().length).map(r => { const s = r.querySelector('span'); const c = s.cloneNode(true); c.querySelectorAll('.shortcuts-more').forEach(m => m.remove()); return { text: c.textContent.trim(), tip: r.title || '', height: Math.round(s.getBoundingClientRect().height) }; })`);
      const long = rows.filter(row => row.text.length > 72);
      check(rows.length > 40 && !long.length, 'r308a K1: rows of the keys sheet longer than one short line ' + JSON.stringify(long.slice(0, 3)));
      check(rows.some(row => row.text === 'New slide after this one' && /Shift: before it/.test(row.tip)), 'r308a K1: Ctrl+M\'s note did not move to its tooltip ' + JSON.stringify(rows.find(row => /^New slide after/.test(row.text))));
      await evaluate(`(i => { i.value = 'insert'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.shortcuts-sheet input')); 1`); await sleep(300);
      const shown = await evaluate(`(m => m ? m.getBoundingClientRect().height > 4 : null)([...document.querySelectorAll('.shortcuts-sheet .keys-drawer-list > div:not([hidden]) .shortcuts-more')][0])`);
      check(shown === true, 'r308a K1: while searching, a row\'s note does not show under its line ' + JSON.stringify(shown));
      await closeDialog();
      if (await evaluate(`!!document.querySelector('.shortcuts-sheet')`)) { await key('Escape', 'Escape', 27); await sleep(400); }
    } else problems.push('r308a K1: the keys sheet did not open');

    // ---- C1: Check my slides ----
    await command('Check my slides');
    if (await waitFor(`!!document.querySelector('.editor-check-summary')`, 60000)) {
      const check1 = await evaluate(`({ text: document.querySelector('.editor-check-summary').textContent + ' ' + [...document.querySelectorAll('.editor-check-item')].map(r => r.textContent).join(' '), buttons: [...new Set([...document.querySelectorAll('[data-action="check-go"]')].map(b => b.textContent.trim()))] })`);
      check(!/top-heavy|by eye/i.test(check1.text) && check1.buttons.length <= 1 && (!check1.buttons.length || check1.buttons[0] === 'Go to'), 'r308a C1: Check my slides still says jargon or names its buttons two ways ' + JSON.stringify({ buttons: check1.buttons, jargon: (check1.text.match(/top-heavy|by eye/gi) || []) }));
    } else problems.push('r308a C1: Check my slides gave no result');
    await key('Escape', 'Escape', 27); await sleep(300);
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added }).catch(() => {});
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`).catch(() => {});
  }
}
