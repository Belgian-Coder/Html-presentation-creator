// ui_flows parts ai245, ai246, ai247 (the AI assistant, rounds 245 to 247): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai245 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part ai245. */
export async function ai245(ctx) {
  const { page, call, evaluate, waitFor, problems, press, click, check, leavePage, startEditor, openPanel, askNow } = ctx;
    // ---- Round 245 AI, copies and start-up: a named text the slide does not have is said and not asked (A2), the named Try again keeps the keyboard (A3),
    //      point and ask ends on the done line (A4), Translate everything with the local model chosen but not set up offers Set up (A1, A7), Translate everything
    //      in the bar with its time, each text in its row as it is done, one undo step (A6), the Share card's choice named and followed (A5), the On-device AI
    //      window without files (A12)
    const FAKE_AI245 = `(() => {
      window.__ai245 = { prompts: 0 };
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const allowed = schema => { const a = schema && schema.properties && schema.properties.actions; if (!a) return []; if (a.prefixItems) return a.prefixItems.map(item => item.properties.target.const); const t = a.items && a.items.properties && a.items.properties.target; return t && t.enum ? t.enum : []; };
      const answer = (text, schema) => {
        const request = ask(text), ok = allowed(schema);
        if (/^Write speaker notes/.test(request)) return { message: 'Here are new notes about the demo and its editor.', actions: [{ type: 'setNotes', text: 'Show the editor. Then ask the room what they would change first.' }] };
        return { message: '', actions: [{ type: 'rewrite', target: ok.length ? ok[0] : 't1', text: 'Your talk' }] };   // (only the first text it may change: a second named text gets no change)
      };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: (text, options) => { __ai245.prompts++; return Promise.resolve(JSON.stringify(answer(text, options && options.responseConstraint))); } };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => new Promise(done => setTimeout(() => done(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), 25)), destroy() {} }) };
      try { indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {}
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI245 });
    const status = () => evaluate(`document.querySelector('.ai-progress').textContent`);
    const idle = () => waitFor(`!document.querySelector('[data-ai="ask"]').disabled`, 12000);
    const palette = async words => {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
      await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(1200);
    };
    try {
      if (!await startEditor(1366, 768, false, page, 'next') || !await openPanel()) { problems.push('ai245: the editor or the AI assistant did not open'); return; }
      // A2: "make point 9 shorter" on a slide with three points: said, the model not asked, no row and no Try again
      await evaluate(`__ai245.prompts = 0; 1`);
      await askNow('Make point 9 shorter'); await idle(); await sleep(300);
      const none = JSON.parse(await evaluate(`JSON.stringify({ prompts: __ai245.prompts, status: document.querySelector('.ai-progress').textContent, rows: document.querySelectorAll('.ai-row').length, again: !!document.querySelector('[data-ai="retry-named"]')?.getClientRects().length })`));
      check(none.prompts === 0 && /^This slide has no point 9\./.test(none.status) && none.rows === 0 && !none.again, 'ai245 A2: "Make point 9 shorter" on a slide without point 9 should say so, ask the model nothing and offer no Try again: ' + JSON.stringify(none));
      // A3: the title and point 1 named, only the title changed: "Try point 1 again" asks once more and the keyboard stays in the panel (the ask field), not on the page
      await askNow('Make the title and point 1 shorter'); await idle(); await sleep(300);
      const offered = await evaluate(`(b => b && b.getClientRects().length ? b.textContent : '')(document.querySelector('[data-ai="retry-named"]'))`);
      check(offered === 'Try point 1 again', 'ai245 A3: a named point that got no change should offer "Try point 1 again", not ' + JSON.stringify(offered));
      await evaluate(`(b => { if (b) { b.focus(); b.click(); } })(document.querySelector('[data-ai="retry-named"]')); 1`); await sleep(150);
      const during = await evaluate(`document.activeElement === document.body ? 'body' : document.activeElement.closest('.editor-assistant') ? (document.activeElement.tagName + '.' + document.activeElement.className) + (document.querySelector('.editor-assistant .ai-compose').getClientRects().length ? '' : ' folded') : 'elsewhere'`);
      await idle(); await sleep(300);
      const after = await evaluate(`document.activeElement === document.body ? 'body' : document.activeElement.closest('.editor-assistant') ? 'panel' : 'elsewhere'`);
      check((/^TEXTAREA/.test(during) || /^H3\.ai-heading folded$/.test(during)) && after === 'panel', 'ai245 A3: after the named Try again the keyboard should be in the ask field (round 293: on the proposal\'s heading while the field is folded), never on the page: ' + JSON.stringify({ during, after }));
      // A4: point and ask: the status line is the done line, not the model's own words
      await click(`document.querySelector('.editor-stage li.on-keys span')`); await sleep(500);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai-point="notes"]')); 1`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); await sleep(300);
      const line = await status();
      check(/^Done\. Check the changes/.test(line) && !/new notes about the demo/.test(line), 'ai245 A4: after point and ask the status should be the done line, not the model\'s message: ' + line);
      await press('Escape'); await sleep(300);

      // A6: Translate everything in the bar, beside Show: its time, the language names; while it runs each text shows in its row (To check) and the card counts them; one undo step
      await palette('translations');
      if (!await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000)) { problems.push('ai245 A6: the Translations window did not open'); return; }
      await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);   // (a new language, German, with nothing translated yet)
      await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
      await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-choice')); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1200);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      const bar = JSON.parse(await evaluate(`JSON.stringify((() => { const b = document.querySelector('[data-trans="machine"]'), chip = document.querySelector('.trans-model'), menu = document.querySelector('.trans-io-menu'), show = document.querySelector('.trans-only').getBoundingClientRect(), r = b.getBoundingClientRect();
        return { text: b.textContent, shown: !b.hidden && r.width > 0, inMenu: menu.contains(b), row: Math.abs((r.top + r.bottom) / 2 - (show.top + show.bottom) / 2) < 40, chip: chip.textContent, described: b.getAttribute('aria-describedby') === chip.id }; })())`));
      check(bar.text === 'Translate everything' && bar.shown && !bar.inMenu && bar.row && bar.described && /^\d+ texts to translate, (about \d+ (s|min)|a few seconds) · the browser's translator, English → German: /.test(bar.chip),
        'ai245 A6: Translate everything should be in the bar beside Show, with the texts left, the time and the language names next to it: ' + JSON.stringify(bar));
      const machineNow = () => evaluate(`document.querySelectorAll('.trans-row[data-status="machine"]').length`);
      const before = await machineNow();
      await evaluate(`(() => { const w = window.__run245 = { said: 0, cards: 0, began: Date.now() };   // (F10, F13: what the status line says and how often the whole table is drawn again during the run)
        new MutationObserver(() => { w.said++; }).observe(document.querySelector('.trans-status'), { childList: true, characterData: true, subtree: true });
        new MutationObserver(() => { w.cards++; }).observe(document.querySelector('.trans-progress'), { childList: true }); })(); 1`);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelectorAll('.trans-row[data-status="machine"]').length >= ${before + 3}`, 10000);
      const mid = JSON.parse(await evaluate(`JSON.stringify({ running: document.querySelector('[data-trans="machine"]').textContent, machine: document.querySelectorAll('.trans-row[data-status="machine"]').length, card: document.querySelector('.trans-progress [aria-pressed="true"] span').textContent, chip: document.querySelector('.trans-model').textContent, working: document.querySelectorAll('.trans-row.is-translating').length })`));
      check(mid.running !== 'Translate everything' && mid.machine >= before + 3 && /^\d+ of \d+ texts \(\d+%\), (\d+ to check|look at \d+)$/.test(mid.card) && /^\d+ of \d+ done, /.test(mid.chip) && mid.working === 1, 'ai245 A6: while Translate everything runs, the texts done should be in their rows (To check), the card should count them and the note should say how far it is: ' + JSON.stringify(mid));   // (round 247 A1: the stand-in's "de_word" texts are still English words, so the card may name the ones to look at first instead of the count to check)
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 60000); await sleep(500);
      const done = JSON.parse(await evaluate(`JSON.stringify({ machine: document.querySelectorAll('.trans-row[data-status="machine"]').length, status: document.querySelector('.trans-status').textContent, working: document.querySelectorAll('.trans-row.is-translating').length })`));
      check(done.machine > mid.machine && /texts translated into Deutsch, marked To check/.test(done.status) && done.working === 0, 'ai245 A6: Translate everything should end with every text To check and say so: ' + JSON.stringify(done));
      const pace = JSON.parse(await evaluate(`JSON.stringify({ said: __run245.said, cards: __run245.cards, seconds: (Date.now() - __run245.began) / 1000, texts: document.querySelectorAll('.trans-row[data-status="machine"]').length })`));
      check(pace.texts >= 40 && pace.said <= 4 + pace.seconds / 2 && pace.cards <= 4 + pace.seconds * 1.5 && pace.cards < pace.texts / 4,
        'ai245 F10/F13: during Translate everything the status line should speak at most every few seconds (not twice a text) and the whole table be drawn again about once a second, not at every text: ' + JSON.stringify(pace));
      await press('Escape'); await sleep(400);
      await evaluate(`document.body.focus(); 1`);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90 }); await sleep(800);
      await palette('translations');
      await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000); await sleep(600);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      check(await machineNow() === before, 'ai245 A6: one Ctrl+Z should take back the whole run of Translate everything (' + await machineNow() + ' texts To check left, ' + before + ' before)');
      await press('Escape'); await sleep(400);

      // F1 (final review 245): Ctrl+Z while Translate everything runs stops the run: nothing is stored after it (Redo stays), the end line counts the texts in the slides, Ctrl+Y brings the run's texts back
      const ctrlKey = async (key, code) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); };
      await palette('translations');
      await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000); await sleep(600);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelectorAll('.trans-row[data-status="machine"]').length >= ${before + 3}`, 10000);
      const midRun = await evaluate(`document.querySelector('[data-trans="machine"]').textContent`);
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrlKey('z', 'KeyZ');
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 10000); await sleep(1500);   // (a run that went on would store more texts in this time)
      const undoneRun = JSON.parse(await evaluate(`JSON.stringify({ machine: document.querySelectorAll('.trans-row[data-status="machine"]').length, status: document.querySelector('.trans-status').textContent, running: document.querySelector('[data-trans="machine"]').textContent })`));
      check(midRun !== 'Translate everything' && undoneRun.machine === before && /^Stopped, because Undo or Redo changed the slides\. Texts of this run still in the slides: 0\./.test(undoneRun.status),
        'ai245 F1: Ctrl+Z during Translate everything should stop the run, store nothing after it and count the texts in the slides (0): ' + JSON.stringify(Object.assign({ before, midRun }, undoneRun)));
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrlKey('y', 'KeyY'); await sleep(1000);
      const redoneRun = await machineNow();
      check(redoneRun >= before + 3, 'ai245 F1: Ctrl+Y after the Ctrl+Z mid-run should bring the run\'s texts back (Redo kept): ' + JSON.stringify({ before, redoneRun }));
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrlKey('z', 'KeyZ'); await sleep(800);
      await press('Escape'); await sleep(400);

      // A1 + A7: the local model chosen, no files kept: no Translate everything but Set up…, and Translate the whole deck says what is missing (its Translate off)
      await evaluate(`localStorage.setItem('deck-local-ai.provider', 'local'); 1`);
      await palette('translations');
      await waitFor(`document.querySelectorAll('.trans-progress button').length >= 2`, 15000); await sleep(1000);
      const local = JSON.parse(await evaluate(`JSON.stringify({ machine: !document.querySelector('[data-trans="machine"]').hidden, setup: (b => !b.hidden && b.getClientRects().length > 0 ? b.textContent : '')(document.querySelector('[data-trans="setup"]')), chip: document.querySelector('.trans-model').textContent, rowTranslate: [...document.querySelectorAll('[data-trans="row-machine"]')].some(b => !b.hidden && !b.disabled && b.getClientRects().length) })`));
      check(!local.machine && local.setup === 'Set up…' && /^The local model is chosen but not set up yet\. Pick the runtime pack/.test(local.chip) && !/Local model/.test(local.chip), 'ai245 A1: with the local model chosen and no files, Translations should offer Set up… and say what is missing, not Translate everything: ' + JSON.stringify(local));
      await press('Escape'); await sleep(400);
      await palette('Translate the whole deck');
      await waitFor(`!!document.querySelector('.ai-deck-go')`, 8000); await sleep(1200);
      const deckWindow = JSON.parse(await evaluate(`JSON.stringify({ go: document.querySelector('.ai-deck-go').disabled, setup: (b => !b.hidden ? b.textContent : '')(document.querySelector('.ai-deck-setup')), status: document.querySelector('.ai-deck-status').textContent, intro: document.querySelector('.ai-deck .is-tip').textContent })`));
      check(deckWindow.go && deckWindow.setup === 'Set up…' && /The local model is chosen, but it is not set up yet\. Pick the runtime pack/.test(deckWindow.status) && /^The local model writes/.test(deckWindow.intro) && !/Local model \(a file/.test(deckWindow.intro) && !/browser's own translator/.test(deckWindow.intro),
        'ai245 A1/A7: Translate the whole deck with the local model not set up should be off, say what is missing with Set up…, and its intro should name the local model: ' + JSON.stringify(deckWindow));
      // A12: Set up… opens the On-device AI window: Forget is off without files; the state is said once (the spoken line is empty at first)
      await evaluate(`document.querySelector('.ai-deck-setup').click(); 1`); await sleep(1500);
      const panel = JSON.parse(await evaluate(`JSON.stringify({ forget: (b => b ? b.disabled : null)(document.querySelector('[data-ai-local-forget]')), live: (p => p ? p.textContent : null)(document.querySelector('.ai-model-live')), state: [...document.querySelectorAll('.ai-model-facts dd')].map(d => d.textContent) })`));
      check(panel.forget === true && panel.live === '' && panel.state.includes('Not set up'), 'ai245 A12: the On-device AI window without files should have Forget off and say the state once: ' + JSON.stringify(panel));
      await press('Escape'); await sleep(300);
      await evaluate(`localStorage.removeItem('deck-local-ai.provider'); 1`);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }

    // A5: Send to the audience made with notes: the line names it; reopened on Slides only, Make it again says and makes Slides only (no speaker notes in the file)
    await leavePage(); await sleep(200);
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai245 A5: the editor did not open for Share and export'); return; }
    await evaluate(`window.showSaveFilePicker = undefined; window.__files = []; window.__blobs = {}; const mk = URL.createObjectURL.bind(URL); URL.createObjectURL = b => { const u = mk(b); window.__blobs[u] = b; return u; };
      const ac = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__files.push({ name: this.download, blob: window.__blobs[this.href] }); else ac.call(this); }; 1`);
    const openShare = async () => { await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300); await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(800); };
    const card = sel => `document.querySelector('.share-card[data-card=audience] ${sel}')`;
    await openShare();
    await evaluate(`${card('[data-choice="notes"]')}.click(); ${card('[data-go]')}.click(); 1`);
    if (!await waitFor(`window.__files.length === 1`, 20000)) { problems.push('ai245 A5: Send to the audience with notes wrote no file'); return; }
    await sleep(600); await press('Escape'); await sleep(300);
    await openShare();
    const last = JSON.parse(await evaluate(`JSON.stringify({ line: (p => p ? p.textContent : '')(${card('.share-last span')}), again: (b => b ? b.textContent : '')(${card('[data-again]')}), pressed: (b => b ? b.dataset.choice : '')(${card('[data-choice][aria-pressed="true"]')}) })`));
    check(/^Sent to Downloads at .*: For presenters: with notes/.test(last.line) && last.again === 'Make: Slides only' && last.pressed === 'slides', 'ai245 A5: the Share card should name what was made last and say that the button makes Slides only (round 246: "Make: Slides only"): ' + JSON.stringify(last));
    await evaluate(`${card('[data-again]')}.click(); 1`);
    if (!await waitFor(`window.__files.length === 2`, 20000)) problems.push('ai245 A5: Make it again wrote no file');
    else {
      const again = await evaluate(`window.__files[1].blob.text().then(t => /class="speaker-notes"/.test(t))`);
      const first = await evaluate(`window.__files[0].blob.text().then(t => /class="speaker-notes"/.test(t))`);
      check(first && !again, 'ai245 A5: Make it again on Slides only should write a copy without speaker notes (the first, with notes, had them: ' + first + ')');
    }
    await press('Escape'); await sleep(300);
}

/** The part ai246. */
export async function ai246(ctx) {
  const { page, call, evaluate, waitFor, problems, press, check, startEditor, openPanel, askNow } = ctx;
    // ---- Round 246 AI and translation: the translation check after Translate everything (A14: Look at, Show lists those first, Ctrl+Shift+Enter, Ctrl+Enter), the end line of a run
    //      split by a change (A2), the line after Undo and Redo (A6), one count and no count in the status line (A7, A9), the slide named in the original language (A10),
    //      the Show list whole (A12), Set up… comes back (A4) and is the main button (A11), a proposal that only gives the request back starts unticked (A1), no "t0" in the status (A14)
    const FAKE_AI246 = `(() => {
      window.__ai246 = { calls: 0 };
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const allowed = schema => { const a = schema && schema.properties && schema.properties.actions; if (!a) return []; if (a.prefixItems) return a.prefixItems.map(item => item.properties.target.const); const t = a.items && a.items.properties && a.items.properties.target; return t && t.enum ? t.enum : []; };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: (text, options) => { const ok = allowed(options && options.responseConstraint); return Promise.resolve(JSON.stringify({ message: 'Punchier text t0.', actions: [{ type: 'rewrite', target: ok.length ? ok[0] : 't1', text: ask(text).trim() }] })); } };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
      const word = (o, w) => /[<>{}]/.test(w) ? w : o.targetLanguage + w.toLowerCase();
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => { __ai246.calls++; return new Promise(done => setTimeout(() => done(/demo/i.test(text) ? text : text.split(' ').map(w => word(o, w)).join(' ')), 60)); }, destroy() {} }) };
      try { indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {}
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI246 });
    const ctrl = async (key, code, shift) => { const vk = key === 'Enter' ? 13 : key.toUpperCase().charCodeAt(0); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: shift ? 10 : 2, key, code, windowsVirtualKeyCode: vk }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: shift ? 10 : 2, key, code, windowsVirtualKeyCode: vk }); await sleep(150); };
    const palette = async words => {
      await ctrl('k', 'KeyK'); await sleep(400);
      await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(1200);
    };
    const openTranslations = async () => { await palette('translations'); return waitFor(`document.querySelectorAll('.trans-progress button').length >= 1 && !!document.querySelector('.trans-table .trans-row')`, 15000); };
    try {
      if (!await startEditor(1500, 950, false, page, 'next')) { problems.push('ai246: the editor did not open'); return; }
      if (!await openTranslations()) { problems.push('ai246: the Translations window did not open'); return; }
      await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);   // (German, nothing translated yet)
      await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
      await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-choice')); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1200);
      await press('Escape'); await sleep(400);
      await evaluate(`document.querySelector('.editor-lang-button').click(); 1`); await sleep(300);   // (A10: the canvas shows German, the language being written)
      await evaluate(`(b => b && b.click())(document.querySelector('[data-action="pick-language"][data-value="de"]')); 1`); await sleep(800);
      if (!await openTranslations()) { problems.push('ai246: the Translations window did not open again'); return; }
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      // A12: the Show list as wide as the choice it shows
      await evaluate(`(s => { s.value = 'open'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-filter')); 1`); await sleep(400);
      const show = JSON.parse(await evaluate(`JSON.stringify((s => { const probe = document.createElement('span'), style = getComputedStyle(s); probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + style.font; probe.textContent = s.selectedOptions[0].text; document.body.appendChild(probe); const need = probe.getBoundingClientRect().width; probe.remove(); return { need, width: s.getBoundingClientRect().width, text: s.selectedOptions[0].text }; })(document.querySelector('.trans-filter')))`));
      check(show.width >= show.need + 12, 'ai246 A12: the Show list should be as wide as the choice it shows, not cut: ' + JSON.stringify(show));
      // the run: the status line names slides in the original language, never a count or "texts shown"; the note counts as the language card does
      await evaluate(`(() => { const w = window.__run246 = { said: [], counts: [] }; const status = document.querySelector('.trans-status');
        new MutationObserver(() => { w.said.push(status.textContent); const chip = /^(\\d+) of (\\d+) done/.exec(document.querySelector('.trans-model').textContent), card = /^(\\d+) of (\\d+) texts/.exec((document.querySelector('.trans-progress [aria-pressed="true"] span') || {}).textContent || ''); if (chip && card) w.counts.push([chip[2], card[2]]); }).observe(status, { childList: true, characterData: true, subtree: true });
        new MutationObserver(() => { const chip = /^(\\d+) of (\\d+) done/.exec(document.querySelector('.trans-model').textContent), card = /^(\\d+) of (\\d+) texts/.exec((document.querySelector('.trans-progress [aria-pressed="true"] span') || {}).textContent || ''); if (chip && card) w.counts.push([chip[2], card[2]]); }).observe(document.querySelector('.trans-model'), { childList: true, characterData: true, subtree: true }); })(); 1`);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelectorAll('.trans-row[data-status="machine"]').length >= 4`, 15000);
      await evaluate(`(t => { t.value = 'Mein eigener Text'; t.dispatchEvent(new Event('change', { bubbles: true })); })([...document.querySelectorAll('.trans-row[data-status="missing"]:not([hidden]) textarea')].pop()); 1`);   // (A2: a change of the person's own during the run)
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 120000); await sleep(800);
      const run = JSON.parse(await evaluate(`JSON.stringify({ said: __run246.said, counts: __run246.counts, status: document.querySelector('.trans-status').textContent, filter: document.querySelector('.trans-filter').value,
        shown: [...document.querySelectorAll('.trans-row:not([hidden])')].map(l => ({ look: !!l.dataset.look, chip: (c => c && !c.hidden ? c.textContent : '')(l.querySelector('.trans-look')), keep: l.querySelector('[data-trans="approve"]').textContent, again: (b => b ? b.textContent : '')(l.querySelector('[data-trans="row-machine"]')) })) })`));
      const during = run.said.slice(0, -1), titles = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('#stage > section.scene')].map(s => s.dataset.title || s.dataset.name))`));
      const named = during.map(text => (/^Slide \d+ of \d+: (.*)$/.exec(text) || [])[1]).filter(Boolean);
      check(named.length > 0 && named.every(title => titles.includes(title)) && during.every(text => !/\(text \d|texts shown/.test(text)),
        'ai246 A7/A9/A10: while the run goes the status line should name the slide in the original language, with no count of texts and no "texts shown": ' + JSON.stringify(during.slice(0, 6)));
      check(run.counts.length > 0 && run.counts.every(([chip, card]) => chip === card), 'ai246 A7: the note beside Translate everything should count the texts as the language card does: ' + JSON.stringify(run.counts.slice(0, 4)));
      check(/split them into \d+ undo steps: the first Ctrl\+Z takes back the last (?:\d+ texts|text), the next one your own change before it\./.test(run.status), 'ai246 A2 (round 247 A7): a run split by a change should say how many undo steps and what the first and next Ctrl+Z take back: ' + run.status);
      check(/Look at \d+ of them first: they may be off\./.test(run.status) && run.filter === 'look' && run.shown.length > 0 && run.shown.every(row => row.look && /^Look at this one: \S/.test(row.chip) && row.keep === 'Keep' && row.again === 'Try again') && run.shown.some(row => /: the same words as the original$/.test(row.chip)),
        'ai246 A14: after the run the translations that seem off should come first (Show: Look at), each marked with its reason, Keep and Try again: ' + JSON.stringify({ status: run.status, filter: run.filter, shown: run.shown.filter((row, at, all) => all.findIndex(other => other.chip === row.chip) === at), count: run.shown.length }));
      // A6: Undo after the end line: the line counts the run's texts in the slides now; Redo again
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrl('z', 'KeyZ'); await sleep(900);
      const undone = await evaluate(`document.querySelector('.trans-status').textContent`);
      await evaluate(`document.querySelector('[data-trans="machine"]').focus(); 1`);
      await ctrl('y', 'KeyY'); await sleep(900);
      const redone = await evaluate(`document.querySelector('.trans-status').textContent`);
      const left = Number((/in the slides now: (\d+)/.exec(undone) || [])[1]), back = Number((/in the slides now: (\d+)/.exec(redone) || [])[1]);
      check(/^Undo or Redo changed the slides since the last run\./.test(undone) && back > left, 'ai246 A6: after Undo and Redo the status line should count the run\'s texts in the slides again: ' + JSON.stringify({ undone, redone }));
      // A14: Ctrl+Shift+Enter translates a marked row again; Ctrl+Enter keeps one (it leaves the Look at list)
      await evaluate(`(s => { s.value = 'look'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-filter')); 1`); await sleep(500);
      const calls = await evaluate(`__ai246.calls`), looks = await evaluate(`document.querySelectorAll('.trans-row:not([hidden])').length`);
      await evaluate(`(f => f && f.focus())(document.querySelector('.trans-row:not([hidden]) .trans-field:not([hidden])')); 1`);
      await ctrl('Enter', 'Enter', true);
      const again = await waitFor(`__ai246.calls > ${calls} && document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 8000); await sleep(600);
      await evaluate(`(f => f && f.focus())(document.querySelector('.trans-row:not([hidden]) .trans-field:not([hidden])')); 1`);
      await ctrl('Enter', 'Enter'); await sleep(800);
      const kept = JSON.parse(await evaluate(`JSON.stringify({ shown: document.querySelectorAll('.trans-row:not([hidden])').length, status: document.querySelector('.trans-status').textContent })`));
      check(again && looks > 1 && kept.shown === looks - 1, 'ai246 A14: Ctrl+Shift+Enter should translate the row again and Ctrl+Enter keep it (one fewer to look at): ' + JSON.stringify({ again, looks, kept }));
      await press('Escape'); await sleep(400);

      // A4 + A11: the local model chosen without files: Set up… is the main button and comes back to Translations; Translate the whole deck names no "(Local model (…))"
      await evaluate(`localStorage.setItem('deck-local-ai.provider', 'local'); 1`);
      if (!await openTranslations()) { problems.push('ai246 A4: the Translations window did not open with the local model chosen'); return; }
      await waitFor(`!document.querySelector('[data-trans="setup"]').hidden`, 8000);
      const primary = await evaluate(`document.querySelector('[data-trans="setup"]').classList.contains('is-primary')`);
      await evaluate(`document.querySelector('[data-trans="setup"]').click(); 1`); await sleep(1200);
      const setup = JSON.parse(await evaluate(`JSON.stringify({ title: document.querySelector('#editorDialogTitle').textContent, back: (b => b ? b.textContent : '')(document.querySelector('.editor-dialog-back')), focus: document.activeElement && document.activeElement.matches('[data-ai-local-files]') })`));
      await press('Escape'); await sleep(1000);
      const returned = await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .trans') && document.querySelector('#editorDialogTitle').textContent`);
      check(primary && setup.back === '‹ Translations' && setup.focus && returned === 'Translations', 'ai246 A4/A11: Set up… should be the main button, open On-device AI with "‹ Translations" and the keyboard on Choose files, and Esc should come back to Translations: ' + JSON.stringify({ primary, setup, returned }));
      await press('Escape'); await sleep(400);
      await palette('Translate the whole deck');
      await waitFor(`!!document.querySelector('.ai-deck-go')`, 8000); await sleep(1200);
      const deckWindow = JSON.parse(await evaluate(`JSON.stringify({ intro: document.querySelector('.ai-deck .is-tip').textContent, setup: document.querySelector('.ai-deck-setup').classList.contains('is-primary'), go: document.querySelector('.ai-deck-go').classList.contains('is-primary') })`));
      check(/^The local model writes/.test(deckWindow.intro) && deckWindow.setup && !deckWindow.go, 'ai246 A11: Translate the whole deck without the model\'s files should say "The local model writes…" and make Set up… the main button: ' + JSON.stringify(deckWindow));
      await press('Escape'); await sleep(400);
      await evaluate(`localStorage.removeItem('deck-local-ai.provider'); 1`);

      // A1 + A14: a proposal that is only the request's words starts unticked with its note; the status line shows no id such as t0
      await evaluate(`document.querySelector('.editor-lang-button').click(); 1`); await sleep(300);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-action="pick-language"][data-value=""]') || document.querySelector('[data-action="pick-language"]')); 1`); await sleep(800);
      if (!await openPanel()) { problems.push('ai246 A1: the AI assistant did not open'); return; }
      await askNow('Make point 2 punchier');
      await waitFor(`!!document.querySelector('.editor-assistant .ai-row') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); await sleep(300);
      const echo = JSON.parse(await evaluate(`JSON.stringify({ rows: [...document.querySelectorAll('.ai-row')].map(li => ({ checked: li.querySelector('[data-ai-pick]').checked, note: (li.querySelector('.ai-row-note') || {}).textContent || '', sum: (li.querySelector('.ai-row-sum') || {}).textContent || '' })), status: document.querySelector('.ai-progress').textContent })`));
      check(echo.rows.length === 1 && !echo.rows[0].checked && /came back other than asked/.test(echo.rows[0].note) && /the words of your request/.test(echo.rows[0].sum) && !/t0/.test(echo.status),
        'ai246 A1/A14: a new text that only gives the request back should start unticked, say so, and the status line should show no id: ' + JSON.stringify(echo));
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
}

/** The part ai247. */
export async function ai247(ctx) {
  const { page, call, evaluate, waitFor, problems, press, check, startEditor } = ctx;
    // ---- Round 247 AI and translation: a translation check you can trust (A1: German is not "still English", Edit and Use the original on a flagged row), the Look at count is what
    //      Show lists (A2), one count of texts before and during a run (A4, A5), "1 translation marked as checked" (A8), Try again with the same words (A9), the keyboard after Set up… (A11)
    const FAKE_AI247 = `(() => {
      window.__ai247 = { calls: 0 };
      const word = (o, w) => /[<>{}]/.test(w) ? w : o.targetLanguage + w.toLowerCase();
      const german = 'Der Editor ist in derselben Datei und hier nicht im Netz, das ist sehr gut.';
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => { __ai247.calls++; return new Promise(done => setTimeout(() => done(/demo/i.test(text) ? text : /\\bfile\\b/i.test(text) && !/[<{]/.test(text) && text.split(' ').length > 6 ? german : text.split(' ').map(w => word(o, w)).join(' ')), 40)); }, destroy() {} }) };
      try { indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {}
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI247 });
    const ctrl = async (key, code) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key, code, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) }); await sleep(150); };
    const palette = async words => {
      await ctrl('k', 'KeyK'); await sleep(400);
      await evaluate(`(i => { i.value = ${JSON.stringify(words)}; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); })(document.querySelector('.palette-input')); 1`); await sleep(1200);
    };
    const openTranslations = async () => { await palette('translations'); return waitFor(`document.querySelectorAll('.trans-progress button').length >= 1 && !!document.querySelector('.trans-table .trans-row')`, 15000); };
    const filter = value => evaluate(`(s => { s.value = '${value}'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-filter')); 1`);
    const CARD = `((document.querySelector('.trans-progress [aria-pressed="true"] span') || {}).textContent || '')`;
    try {
      if (!await startEditor(1500, 950, false, page, 'next')) { problems.push('ai247: the editor did not open'); return; }
      if (!await openTranslations()) { problems.push('ai247: the Translations window did not open'); return; }
      await evaluate(`document.querySelector('[data-trans="io-menu"]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add"]').click(); 1`); await sleep(300);
      await evaluate(`(s => { s.value = 'de'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.trans-choice')); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-trans="add-ok"]').click(); 1`); await sleep(1200);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.trans-progress button')].find(b => b.dataset.code === 'de')); 1`); await sleep(800);
      // A4: before a run the card, the status line and the note count the same rows (a group of the same words once)
      await filter('all'); await sleep(500);
      const before = JSON.parse(await evaluate(`JSON.stringify({ card: ${CARD}, status: document.querySelector('.trans-status').textContent, note: document.querySelector('.trans-model').textContent, rows: document.querySelectorAll('.trans-row:not([hidden])').length })`));
      const [, done0, total0] = /^(\d+) of (\d+) texts/.exec(before.card) || [], left0 = Number((/^(\d+) texts? to translate/.exec(before.note) || [])[1]);
      check(Number(total0) === before.rows && before.status === before.rows + ' texts shown.' && Number(done0) + left0 === Number(total0), 'ai247 A4: the card, "N texts shown" and "N texts to translate" should count the same rows: ' + JSON.stringify(before));
      // A5: during the run the note and the card say the same number done
      await evaluate(`(() => { const w = window.__run247 = { pairs: [] }; new MutationObserver(() => { const chip = /^(\\d+) of (\\d+) done/.exec(document.querySelector('.trans-model').textContent), card = /^(\\d+) of (\\d+) texts/.exec(${CARD}); if (chip && card) w.pairs.push([chip[1] + '/' + chip[2], card[1] + '/' + card[2]]); }).observe(document.querySelector('.trans-model'), { childList: true, characterData: true, subtree: true }); })(); 1`);
      await evaluate(`document.querySelector('[data-trans="machine"]').click(); 1`);
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Stop'`, 8000);
      await waitFor(`document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 120000); await sleep(800);
      const pairs = JSON.parse(await evaluate(`JSON.stringify(__run247.pairs)`));
      check(pairs.length > 3 && pairs.every(([chip, card]) => chip === card), 'ai247 A5: while the run goes the note and the card should say the same number done: ' + JSON.stringify(pairs.filter(([chip, card]) => chip !== card).slice(0, 4)));
      // A1 + A2: German is not "still English"; Look at N is the number of rows Show lists
      const end = JSON.parse(await evaluate(`JSON.stringify({ status: document.querySelector('.trans-status').textContent, filter: document.querySelector('.trans-filter').value, card: ${CARD},
        rows: [...document.querySelectorAll('.trans-row:not([hidden])')].map(l => ({ chip: (c => c && !c.hidden ? c.textContent : '')(l.querySelector('.trans-look')), tr: l.querySelector('.trans-field').value,
          buttons: [...l.querySelectorAll('.trans-actions button')].filter(b => !b.hidden).map(b => b.textContent) })) })`));
      const lookAt = Number((/look at (\d+)/.exec(end.card) || [])[1]), firstLine = Number((/Look at (\d+) of them first/.exec(end.status) || [])[1]);
      check(end.filter === 'look' && lookAt === end.rows.length && firstLine === end.rows.length, 'ai247 A2: "look at N" on the card and in the end line should be the rows Show lists: ' + JSON.stringify({ lookAt, firstLine, shown: end.rows.length, status: end.status }));
      check(!end.rows.some(row => /Datei/.test(row.tr) && /still reads as/.test(row.chip)), 'ai247 A1: a German translation should never be marked "It still reads as English": ' + JSON.stringify(end.rows.filter(row => /Datei/.test(row.tr)).slice(0, 2)));
      check(end.rows.length > 1 && end.rows.every(row => ['Keep', 'Edit', 'Use the original', 'Try again'].every(name => row.buttons.includes(name))), 'ai247 A1: a flagged row should offer Keep, Edit, Use the original and Try again: ' + JSON.stringify(end.rows.slice(0, 2)));
      // A1: Edit puts the keyboard in the text; Keep says "1 translation" (A8) and goes on to the next row shown
      await evaluate(`[...document.querySelector('.trans-row:not([hidden])').querySelectorAll('[data-trans="edit"]')][0].click(); 1`); await sleep(300);
      const edited = await evaluate(`document.activeElement === document.querySelector('.trans-row:not([hidden]) .trans-field')`);
      const second = await evaluate(`[...document.querySelectorAll('.trans-row:not([hidden])')][1].dataset.row`);
      await evaluate(`document.querySelector('.trans-row:not([hidden]) [data-trans="approve"]').click(); 1`); await sleep(800);
      const kept = JSON.parse(await evaluate(`JSON.stringify({ status: document.querySelector('.trans-status').textContent, focus: (r => r ? r.dataset.row : '')(document.activeElement.closest('.trans-row')), shown: document.querySelectorAll('.trans-row:not([hidden])').length })`));
      check(edited && kept.status === '1 translation marked as checked.' && kept.focus === second && kept.shown === end.rows.length - 1, 'ai247 A1/A8: Edit should put the keyboard in the text; Keep should say "1 translation marked as checked." and go on to the next row: ' + JSON.stringify({ edited, kept, second }));
      // A1: Use the original: the row leaves the list, checked
      await evaluate(`document.querySelector('.trans-row:not([hidden]) [data-trans="copy"]').click(); 1`); await sleep(800);
      const used = JSON.parse(await evaluate(`JSON.stringify({ status: document.querySelector('.trans-status').textContent, shown: document.querySelectorAll('.trans-row:not([hidden])').length, card: ${CARD} })`));
      check(/^The original words are now the translation, marked as checked\./.test(used.status) && used.shown === kept.shown - 1 && Number((/look at (\d+)/.exec(used.card) || [0, 0])[1]) === used.shown, 'ai247 A1: Use the original should take the row out of the list, checked: ' + JSON.stringify(used));
      // A9: Try again that gets the same words back says so and keeps the row
      const same = await evaluate(`(l => l ? l.dataset.row : '')([...document.querySelectorAll('.trans-row:not([hidden])')].find(l => /same words/.test((l.querySelector('.trans-look') || {}).textContent || '') && /demo/i.test(l.querySelector('.trans-original').textContent)))`);   // (a text the stand-in gives back as it is, also on its own)
      if (same) {
        const calls = await evaluate(`__ai247.calls`);
        await evaluate(`document.querySelector('.trans-row[data-row="${same}"] [data-trans="row-machine"]').click(); 1`);
        await waitFor(`__ai247.calls > ${calls} && document.querySelector('[data-trans="machine"]').textContent === 'Translate everything'`, 8000); await sleep(600);
        const again = JSON.parse(await evaluate(`JSON.stringify({ status: document.querySelector('.trans-status').textContent, look: !!document.querySelector('.trans-row[data-row="${same}"]:not([hidden])[data-look]') })`));
        check(/^The translator gave the same words again, so nothing changed\./.test(again.status) && again.look, 'ai247 A9: Try again with the same words should say so and keep the row: ' + JSON.stringify(again));
      } else problems.push('ai247 A9: no row with the same words to try again');
      await press('Escape'); await sleep(400);

      // A11: back from Set up… (Esc): the keyboard is on the main button, in Translations and in Translate the whole deck
      await evaluate(`localStorage.setItem('deck-local-ai.provider', 'local'); 1`);
      if (!await openTranslations()) { problems.push('ai247 A11: the Translations window did not open with the local model chosen'); return; }
      await waitFor(`!document.querySelector('[data-trans="setup"]').hidden`, 8000);
      await evaluate(`document.querySelector('[data-trans="setup"]').click(); 1`); await sleep(1200);
      await press('Escape'); await sleep(1200);
      const trans = await evaluate(`(e => e.dataset.trans || e.className || e.tagName)(document.activeElement)`);
      await press('Escape'); await sleep(400);
      await palette('Translate the whole deck');
      await waitFor(`!!document.querySelector('.ai-deck-setup:not([hidden])')`, 8000); await sleep(600);
      await evaluate(`document.querySelector('.ai-deck-setup').click(); 1`); await sleep(1200);
      await press('Escape'); await sleep(1200);
      const deckFocus = await evaluate(`document.activeElement.className`);
      check(trans === 'setup' && /ai-deck-setup/.test(deckFocus), 'ai247 A11: back from Set up… the keyboard should be on Set up… again (no model files yet), not on the first card or list: ' + JSON.stringify({ trans, deckFocus }));
      await press('Escape'); await sleep(400);
      await evaluate(`localStorage.removeItem('deck-local-ai.provider'); 1`);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
}
