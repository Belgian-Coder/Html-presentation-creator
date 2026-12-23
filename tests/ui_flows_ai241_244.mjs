// ui_flows parts ai241, phone242, ai242, ai243, ai244 (the AI assistant, rounds 241 to 244, and phone242): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai241 node tests/ui_flows.mjs).
//   Moved out of ui_flows.mjs in round 309, unchanged: each part is a function of the harness's helpers (ctx); what each one checks is in the header of ui_flows.mjs.
import { opened } from './helpers.mjs';
import { quiet } from './quiet.mjs';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** The part ai241. */
export async function ai241(ctx) {
  const { page, folder, call, evaluate, waitFor, problems, press, mouse, check, leavePage, startEditor, openPanel } = ctx;
    // ---- Round 241 AI assistant: the proposal as named rows with old and new words (del/ins said by a screen reader), the text outlined on the slide on hover and focus,
    //      a change the request did not name marked, a row that still fails the check unticked, a keys-and-touch pair as one row, an accent kept; Enter asks;
    //      the local model: "Ready to load", the window without Chrome's table, its own status line, the seconds and what it does, "Stopping…" until the worker has ended
    const FAKE_AI241 = `(() => {
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const rows = { message: 'Four changes.', actions: [{ type: 'rewrite', target: 't0', text: 'HTML presentation creator · demo' }, { type: 'rewrite', target: 't1', text: 'Your whole talk in a single file' },
        { type: 'rewrite', target: 't2', text: 'Slides · Presenter view · Studio' }, { type: 'rewrite', target: 't3', text: 'Press → to begin · E to edit' }, { type: 'rewrite', target: 't4', text: 'Swipe left to begin' }] };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: text => Promise.resolve(JSON.stringify(/diff241/.test(ask(text)) ? rows : { message: '', actions: [] })) };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI241 });
    try {
      if (!await startEditor(1366, 768, false, page, 'title') || !await openPanel()) { problems.push('ai241: the editor or the AI assistant did not open'); return; }
      check(await evaluate(`(t => t && t.tagName === 'H2' && !document.querySelector('.editor-assistant [aria-level]'))(document.getElementById('aiAssistantTitle'))`), 'ai241: the panel title is not a real h2, or a heading still has aria-level');
      check(await evaluate(`document.querySelector('.ai-resize').getBoundingClientRect().width >= 24 && [...document.querySelectorAll('.ai-width')].every(b => /wider|narrower/i.test(b.getAttribute('aria-label')) && b.getBoundingClientRect().width >= 24)`), 'ai241: the resize edge or the width buttons are under 24 px or have no name');
      check(await evaluate(`/slide 1 “Your whole talk in one file”/.test(document.querySelector('.ai-looked').textContent)`), 'ai241: "Looked at" does not name the slide number and its heading: ' + await evaluate(`document.querySelector('.ai-looked').textContent`));
      check(await evaluate(`!!document.querySelector('[data-ai="ask"] kbd') && /Shift\\+Enter/.test(document.getElementById(document.querySelector('.editor-assistant textarea').getAttribute('aria-describedby')).textContent)`), 'ai241: the Ask button does not show its key, or the ask field does not say Shift+Enter');
      // Enter asks; Shift+Enter does not
      await evaluate(`(t => { t.focus(); t.value = 'diff241 rewrite the title'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 8, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 8, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(600);
      check(await evaluate(`!document.querySelector('.ai-row') && !document.querySelector('.ai-progress').textContent`), 'ai241: Shift+Enter asked');
      await press('Enter');
      if (!await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 12000)) { problems.push('ai241: Enter in the ask field did not ask (' + await evaluate(`document.querySelector('.ai-progress').textContent`) + ')'); return; }
      const rows = JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-row')].map(row => ({ name: row.querySelector('.ai-row-name').textContent, picks: row.querySelector('input').dataset.aiPick, checked: row.querySelector('input').checked, extra: row.classList.contains('is-extra'), failed: row.classList.contains('is-failed'),
        del: !!row.querySelector('del .sr-only') && /removed:/.test(row.querySelector('del').textContent), ins: !!row.querySelector('ins .sr-only') && /added:/.test(row.querySelector('ins').textContent), body: row.querySelector('.ai-row-body').textContent, described: (row.querySelector('input').getAttribute('aria-describedby') || '').split(' ').every(id => !!document.getElementById(id)) })))`));
      const named = name => rows.find(row => row.name === name);
      check(rows.length === 4, 'ai241: 5 rewrites with a keys-and-touch pair should be 4 rows: ' + JSON.stringify(rows.map(row => row.name)));
      check(named('Title') && named('Title').checked && !named('Title').extra && named('Title').del && named('Title').ins && /single/.test(named('Title').body), 'ai241: the Title row is missing, unticked, marked, or has no del/ins with "removed:"/"added:": ' + JSON.stringify(named('Title')));
      check(named('Small label') && named('Small label').failed && !named('Small label').checked, 'ai241: the row that still fails the check (same words) is not unticked: ' + JSON.stringify(named('Small label')));
      check(named('Text 3') && named('Text 3').extra && !named('Text 3').checked, 'ai241: a text the request did not name is not marked "Not asked for", or starts ticked (round 242: unticked): ' + JSON.stringify(named('Text 3')));
      check(named('Subtitle (keyboard and touch)') && named('Subtitle (keyboard and touch)').picks.split(' ').length === 2 && /Keyboard:.*Touch:/.test(named('Subtitle (keyboard and touch)').body), 'ai241: the keys-and-touch pair is not one row with two changes: ' + JSON.stringify(rows.map(row => [row.name, row.picks])));
      check(rows.every(row => row.described), 'ai241: a tick box points to a description that is not there');
      // hover outlines the row's text on the slide; focus does too; away: gone
      const boxOf = () => evaluate(`(b => b && !b.hidden ? JSON.parse(JSON.stringify(b.getBoundingClientRect())) : null)(document.querySelector('.ai-target-box'))`);
      const near = (box, selector) => evaluate(`(e => { if (!e || !${JSON.stringify(box)}) return false; const r = e.getBoundingClientRect(), b = ${JSON.stringify(box)}; return b.left <= r.left + 1 && b.top <= r.top + 1 && b.right >= r.right - 1 && b.bottom >= r.bottom - 1 && b.width < r.width + 40; })(document.querySelector(${JSON.stringify(selector)}))`);
      const title = await evaluate(`(r => { const body = document.querySelector('.editor-assistant .ai-body'); body.scrollTop += r.getBoundingClientRect().top - body.getBoundingClientRect().top - 8; const b = r.getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })([...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Title'))`);   // (no scrollIntoView: it would scroll the slide area too; the panel's own list scrolls, as a person would, since round 242's rows are taller)
      await mouse('mouseMoved', title[0], title[1], { button: 'none' }); await sleep(400);
      const hovered = await boxOf();
      check(hovered && await near(hovered, '.editor-stage h1'), 'ai241: hovering the Title row did not outline the title on the slide: ' + JSON.stringify(hovered));
      await mouse('mouseMoved', 5, 300, { button: 'none' }); await sleep(300);
      check(!await boxOf(), 'ai241: the outline stayed after the pointer left the rows');
      await evaluate(`[...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Text 3').querySelector('input').focus(); 1`); await sleep(300);
      const focused = await boxOf();
      check(focused && await near(focused, '.editor-stage .tagline'), 'ai241: a row with the keyboard did not outline its text: ' + JSON.stringify(focused));
      // (round 293: a new proposal folds the ask field on a 768 px window; the keyboard then leaves the rows for the field when it shows, else for "Ask something else" under them)
      const left = await evaluate(`(f => { const to = f && f.getClientRects().length ? f : document.querySelector('.editor-assistant [data-ai="compose"]'); if (!to) return 'nothing'; to.focus(); return document.activeElement === to && !document.activeElement.closest('.ai-row') ? '' : 'still ' + document.activeElement.className; })(document.querySelector('.editor-assistant textarea'))`); await sleep(300);
      check(!left, 'ai241: the keyboard could not leave the rows: ' + left);
      check(!await boxOf(), 'ai241: the outline stayed after the keyboard left the rows');
      const shot = await call('Page.captureScreenshot', { format: 'png' });
      if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai241-rows.png'), Buffer.from(shot.result.data, 'base64'));
      // Apply: the ticked rows only, the accent kept around the new word, both versions of the pair changed (the "Not asked for" rows ticked by hand first)
      await evaluate(`[...document.querySelectorAll('.ai-row.is-extra')].forEach(r => { const box = r.querySelector('input'); if (!box.checked) box.click(); }); 1`);
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      const after = JSON.parse(await evaluate(`JSON.stringify({ eyebrow: document.querySelector('.editor-stage .eyebrow').textContent.trim(), h1: document.querySelector('.editor-stage h1').textContent.trim(), accent: (s => s && s.textContent)(document.querySelector('.editor-stage .tagline .highlight')), tagline: document.querySelector('.editor-stage .tagline').textContent.replace(/\\s+/g, ' ').trim(), touch: document.querySelector('.editor-stage .subtitle.on-touch').textContent.trim(), keys: document.querySelector('.editor-stage .subtitle.on-keys').textContent.replace(/\\s+/g, ' ').trim(), caps: document.querySelectorAll('.editor-stage .subtitle.on-keys .key-cap').length })`));
      check(after.h1 === 'Your whole talk in a single file' && after.touch === 'Swipe left to begin' && /to begin/.test(after.keys) && after.caps === 2, 'ai241: Apply did not change the ticked texts (both versions of the pair, key caps kept): ' + JSON.stringify(after));
      check(after.eyebrow === 'HTML presentation creator\u00a0· demo', 'ai241: the unticked row was applied');   // (round 247: the slide's own no-break space before the dot; the unticked rewrite has a plain space)
      check(after.accent === 'Studio' && /Studio$/.test(after.tagline), 'ai241: the rewrite dropped the accent span around the changed last word: ' + JSON.stringify(after));
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    // the local model, with a stand-in runtime pack whose answer to "slow241" keeps the worker busy for 5 s after Stop
    const runtime = join(folder, 'local-ai-runtime.js'), model = join(folder, 'stand-in-241.gguf');
    writeFileSync(model, 'GGUF stand-in');
    writeFileSync(runtime, `self.LocalAiRuntime = { wasm: async () => new Uint8Array([0, 97, 115, 109]), Wllama: class {
      async loadModel() {} exit() { return Promise.resolve(); } getLoadedContextInfo() { return { metadata: { 'general.name': 'Stand-in 241' } }; }
      async saveSlotState() { return new Uint8Array([1]); } async restoreSlotState() { return 1; }
      async *createChatCompletion(options) { const last = options.messages[options.messages.length - 1].content; if (/slow241/.test(last)) { yield { prompt_progress: { processed: 1, total: 2 } }; await new Promise(done => setTimeout(done, 7000)); } yield { choices: [{ delta: { content: JSON.stringify({ message: '', answer: '', actions: [] }) } }] }; }
    } };`);
    await leavePage(); await sleep(200);
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai241: the editor did not open for the local model'); return; }
    await evaluate(`indexedDB.deleteDatabase('deck-local-ai'); 1`); await sleep(300);
    await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(300);
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-menubar-menu [data-command="ai-status"]')); 1`); await sleep(700);
    await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="local"]')); 1`); await sleep(500);
    const root = (await call('DOM.getDocument', { depth: 0 })).result.root.nodeId, input = (await call('DOM.querySelector', { nodeId: root, selector: '[data-ai-local-files]' })).result.nodeId;
    await call('DOM.setFileInputFiles', { nodeId: input, files: [runtime, model] });
    const kept = await waitFor(`(e => !!e && !!e.getClientRects().length && /^Kept in this browser: /.test(e.textContent))(document.querySelector('.ai-local-kept'))`, 15000);   // (round 244: the one "Kept" line names the files)
    check(kept && await evaluate(`(document.querySelector('.ai-provider').textContent.match(/Kept in this browser/g) || []).length === 1 && ![...document.querySelectorAll('.toast')].some(t => t.getClientRects().length && /Kept/.test(t.textContent))`), 'ai241: picking the files did not say "Kept in this browser" once in the window (or a toast still covers it)');
    check(await evaluate(`[...document.querySelectorAll('.ai-model-facts dd')].some(d => /^Ready to load/.test(d.textContent)) && document.querySelector('.ai-model-live').classList.contains('sr-only')`), 'ai241: the local model not loaded yet does not say "Ready to load", or "Ready" is shown twice: ' + await evaluate(`[...document.querySelectorAll('.ai-model-facts dd')].map(d => d.textContent).join(' | ')`));
    check(await evaluate(`[...document.querySelectorAll('.ai-box .ai-builtin-part')].length >= 3 && [...document.querySelectorAll('.ai-box .ai-builtin-part')].every(p => p.hidden && !p.getClientRects().length) && !document.querySelector('.ai-table').getClientRects().length`), 'ai241: with the local model chosen the window still shows the intro or the table of Chrome');
    await press('Escape'); await sleep(400);
    if (!await openPanel()) { problems.push('ai241: the panel did not open with the local model'); return; }
    await waitFor(`/Ready/.test(document.querySelector('.ai-model-state').textContent)`, 15000); await sleep(800);
    await evaluate(`(t => { t.focus(); t.value = 'slow241'; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
    await press('Enter');
    const timed = await waitFor(`(e => !e.hidden && /^\\d+ s · /.test(e.textContent))(document.querySelector('.ai-elapsed'))`, 8000);
    check(timed, 'ai241: a long local question shows no seconds and activity: ' + await evaluate(`document.querySelector('.ai-elapsed').textContent`));
    await evaluate(`document.querySelector('[data-ai="stop"]').click(); 1`); await sleep(300);
    const stopping = JSON.parse(await evaluate(`JSON.stringify({ line: document.querySelector('.ai-progress').textContent, ask: document.querySelector('[data-ai="ask"]').disabled, stop: document.querySelector('[data-ai="stop"]').hidden })`));
    check(stopping.line === 'Stopping…' && stopping.ask && stopping.stop, 'ai241: right after Stop the panel should say "Stopping…" with Ask waiting: ' + JSON.stringify(stopping));
    const settled = await waitFor(`document.querySelector('.ai-progress').textContent === 'Stopped.' && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
    check(settled, 'ai241: once the worker ended the panel did not say "Stopped." with Ask ready');
    await press('Escape'); await sleep(300);
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {} 1`);
}

/** The part phone242. */
export async function phone242(ctx) {
  const { waitFor, page, call, evaluate, problems, press, check, freshPage } = ctx;
    // ---- Round 242 Settings on a phone: the tab list says its direction and drops the panel roles while searching, the compact header keeps a small title, a tab's focus ring is not cut off, Esc from the phone menu's Settings goes back to the ⋯ button
    const openAt = opened(problems, 'ui_ai241_244 openAt', async (width, height, touch) => {
      await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch });
      await call('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: 5 });
      if (!await freshPage()) return false;
      await sleep(1500); await evaluate(`document.body.focus(); 1`);
      return true;
    });
    // a phone upright: Settings from the ⋯ menu; Esc returns to ⋯
    if (await openAt(390, 844, true)) {
      await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
      await evaluate(`(item => item && item.click())(document.querySelector('.phone-menu [data-opens="btnSettings"], .phone-menu [data-do="settings"]')); 1`); await sleep(900);
      const nav = await evaluate(`(n => ({ orientation: n.getAttribute('aria-orientation'), role: n.getAttribute('role'), open: !document.querySelector('.settings-panel').hidden, panels: [...document.querySelectorAll('.settings-page')].filter(p => p.getAttribute('role') === 'tabpanel').length }))(document.getElementById('settingsNav'))`);
      check(nav.open && nav.role === 'tablist' && nav.orientation === 'horizontal' && nav.panels >= 1, 'phone 242 P10: the phone\'s tab strip is not marked horizontal ' + JSON.stringify(nav));
      // a search shows all pages: no tab panels then
      await evaluate(`(i => { i.value = 'colour'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(600);
      const searching = await evaluate(`[...document.querySelectorAll('.settings-page')].filter(p => p.getAttribute('role') === 'tabpanel').length`);
      check(searching === 0, 'phone 242 P10: while searching, ' + searching + ' pages still say tabpanel');
      await evaluate(`(i => { i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(500);
      check(await evaluate(`[...document.querySelectorAll('.settings-page')].filter(p => p.getAttribute('role') === 'tabpanel').length`) >= 1, 'phone 242 P10: the tab panels do not come back after the search');
      // the compact header keeps a title
      await evaluate(`(s => { s.scrollTop = 400; s.dispatchEvent(new Event('scroll')); })(document.getElementById('settingsSections')); 1`); await sleep(500);
      const compact = await evaluate(`(c => ({ on: c.classList.contains('is-compact'), title: (h => h && h.getClientRects().length > 0 && h.getBoundingClientRect().width > 20)(c.querySelector('.settings-header > h2')) }))(document.querySelector('.settings-card'))`);
      check(!compact.on || compact.title, 'phone 242 P8: the compact Settings header lost its title ' + JSON.stringify(compact));
      await press('Escape'); check(await waitFor(`document.activeElement === document.getElementById('btnPhoneMore')`, Math.max(3 * 700, 2000)),  'phone 242 P14: Esc from Settings (opened from the ⋯ menu) does not return to the ⋯ button: ' + await evaluate(`document.activeElement.id || document.activeElement.tagName`)); await quiet(evaluate, 700);
    } else problems.push('phone 242: the phone page did not open');
    // a wide window: the list is vertical; a landscape phone: the tab's focus ring lies inside the strip
    if (await openAt(1366, 768, false)) {
      await press('s'); await sleep(900);
      check(await evaluate(`document.getElementById('settingsNav').getAttribute('aria-orientation')`) === 'vertical', 'phone 242 P10: the side list of Settings is not marked vertical');
      await press('Escape'); await sleep(400);
    }
    if (await openAt(683, 384, true)) {
      await press('s'); await sleep(900);
      const ring = await evaluate(`(b => { b.focus(); return getComputedStyle(b).outlineOffset; })(document.querySelector('#settingsNav button.is-current'))`);
      check(parseFloat(ring) < 0, 'phone 242 P9: the focused Settings tab\'s ring is outside the scrolling strip (offset ' + ring + ')');
      await press('Escape'); await sleep(400);
    }
    await call('Emulation.setTouchEmulationEnabled', { enabled: false }); await call('Emulation.clearDeviceMetricsOverride');
}

/** The part ai242. */
export async function ai242(ctx) {
  const { page, folder, call, evaluate, waitFor, send, problems, press, click, check, leavePage, startEditor, openPanel, askNow } = ctx;
    // ---- Round 242 AI assistant: the fix rounds said as a count (never the check's words to the model), "Not asked for" rows unticked, the status line names a text the request
    //      named that got no change and drops a message that only repeats the request, a rewrite in another language than the slide's caught on its own, point and ask on exactly
    //      the selected text (whatever the scope chip says), what was asked against what came back, Try again on one row (the other ticks stay), notes added after the old ones;
    //      the On-device AI window: one listener however often it opens, the kept files named, "Choose other files…", the model's own name, no "Model from" row, focus on the chosen radio
    const FAKE_AI242 = `(() => {
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1], prompts = window.__p242 = [];
      let last = '';
      const answer = text => {
        prompts.push(text);
        const request = ask(text) || last, round = /The editor checked your actions/.test(text);
        if (!round && ask(text)) last = ask(text).split('\\n')[0];
        if (/Try again for t1 only/.test(text)) return { message: '', actions: [{ type: 'rewrite', target: 't1', text: 'Retry title words' }] };
        if (/^fix242/.test(request)) return { message: 'Shorter title.', actions: [{ type: 'rewrite', target: 't1', text: round ? 'One file talk' : 'Your whole talk in one file' }] };
        if (/^extra242/.test(request)) return { message: 'Title shortened.', actions: [{ type: 'rewrite', target: 't0', text: 'Studio demo' }] };
        if (/^lang242/.test(request)) return { message: '', actions: [{ type: 'rewrite', target: 't1', text: 'Je hele talk in een bestand van de dag' }] };
        if (/^two242/.test(request)) return { message: 'Two changes.', actions: [{ type: 'rewrite', target: 't0', text: 'Studio demo' }, { type: 'rewrite', target: 't1', text: 'One file talk' }] };
        const picked = (/Selected: (t\\d+)/.exec(text) || [])[1];
        if (/selected text shorter/.test(request) && picked) return { message: 'Make the selected text shorter', actions: [{ type: 'rewrite', target: picked, text: 'One file talk' }, { type: 'rewrite', target: 't5', text: 'Not this one' }] };
        if (/speaker notes about the selected text/.test(request)) return { message: '', actions: [{ type: 'setNotes', text: 'Point at the title and pause for a moment.' }] };
        return { message: '', actions: [] };
      };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: text => Promise.resolve(JSON.stringify(answer(text))) };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI242 });
    const rowsNow = async () => JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-row')].map(row => ({ name: row.querySelector('.ai-row-name').textContent, checked: row.querySelector('input').checked, extra: row.classList.contains('is-extra'), failed: row.classList.contains('is-failed'),
      body: row.querySelector('.ai-row-body').textContent, sum: (s => s ? s.textContent : '')(row.querySelector('.ai-row-sum')), off: !!row.querySelector('.ai-row-sum.is-off'), note: (n => n ? n.textContent : '')(row.querySelector('.ai-row-note')), retry: !!row.querySelector('[data-ai-retry]') })))`));
    const status = () => evaluate(`document.querySelector('.ai-progress').textContent`);
    const askAndWait = async text => { await askNow(text); return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); };
    try {
      if (!await startEditor(1366, 768, false, page, 'title') || !await openPanel()) { problems.push('ai242: the editor or the AI assistant did not open'); return; }
      // A1: a fix round is said as a count, never as the words the check gave the model; A3: a message that only repeats the request is left out
      if (!await askAndWait('fix242 make the title shorter')) { problems.push('ai242: the fix round asked nothing back: ' + await status()); return; }
      const log = await evaluate(`[...document.querySelectorAll('.ai-log li:not(.ai-understood)')].map(li => li.textContent)`);   // (round 255: the "Understood as" chips list slide titles, "don’t15 · …"; their menus are checked in ai254 and ai255)
      check(log.some(line => /^Fixed \d problems?\.$/.test(line)) && !log.some(line => /(?<![\p{L}\d])t\d|same words|change them as asked/iu.test(line)), 'ai242: the log should say "Fixed 2 problems." and never the check\'s words to the model: ' + JSON.stringify(log));
      check(/^Done\./.test(await status()), 'ai242: a message that only repeats the request ("Shorter title.") should be left out of the status line: ' + await status());
      let rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Title' && rows[0].checked && /Asked: shorter/.test(rows[0].sum) && /Result: 6 → 3 words/.test(rows[0].sum) && !rows[0].off && rows[0].retry, 'ai242: the Title row should be ticked, say "Asked: shorter · Result: 6 → 3 words" and offer Try again: ' + JSON.stringify(rows));
      // A2 + A3: the request named the Title, only the Eyebrow came back: the row starts unticked and the status line says so (not "Title shortened.")
      await askAndWait('extra242 make the title shorter');
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Small label' && rows[0].extra && !rows[0].checked && /did not name/.test(rows[0].note), 'ai242: a "Not asked for" row should start unticked and say why: ' + JSON.stringify(rows));
      check(await status() === 'Title: no change. 1 change to another text, left unticked.', 'ai242: the status line should say the Title got no change: ' + await status());
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(300);
      check(/^Nothing is ticked/.test(await status()) && await evaluate(`document.querySelector('.editor-stage .eyebrow').textContent.trim() !== 'Studio demo'`), 'ai242: Apply with nothing ticked should change nothing and say why: ' + await status());
      // A4: a rewrite in Dutch on an English slide is caught on its own (said in its row's summary), and a request whose language the little words do not tell still asks for the slide's language
      //     (round 242 final: a language problem alone never unticks a row: the detector misreads short texts, so the row stays ticked and its summary says the language)
      await askAndWait('lang242 titel herschrijven');
      rows = await rowsNow();
      check(rows.length === 1 && !rows[0].failed && rows[0].checked && rows[0].off && /words in Dutch, not English/.test(rows[0].sum), 'ai242: a Dutch rewrite on an English slide should be said in its own row (ticked: a language problem alone never unticks it): ' + JSON.stringify(rows));
      check(await evaluate(`window.__p242.some(p => /lang242/.test(p) && /whatever language the request is in/.test(p))`), 'ai242: the first prompt should ask for the slide\'s language whatever the request\'s language');
      // Try again on one row: the other row keeps the tick the person set
      await askAndWait('two242 rewrite the title and the eyebrow');
      await evaluate(`[...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Small label').querySelector('input').click(); 1`);
      const asked = await evaluate(`window.__p242.length`);
      if (!await click(`[...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Title').querySelector('[data-ai-retry]')`)) { problems.push('ai242: no Try again on the Title row'); return; }
      await waitFor(`/^Tried again/.test(document.querySelector('.ai-progress').textContent) && !document.querySelector('[data-ai="ask"]').disabled`, 8000);
      rows = await rowsNow();
      const title = rows.find(row => row.name === 'Title'), eyebrow = rows.find(row => row.name === 'Small label');
      check(title && /Retry title words/.test(title.body) && title.checked && eyebrow && !eyebrow.checked && /Studio demo/.test(eyebrow.body), 'ai242: Try again should change only the Title row and keep the Eyebrow unticked: ' + JSON.stringify(rows));
      check(await evaluate(`window.__p242.length === ${asked} + 1 && /Try again for t1 only/.test(window.__p242[window.__p242.length - 1])`), 'ai242: Try again should ask once, for t1 only');
      check(await evaluate(`(b => !!b && document.activeElement === b)([...document.querySelectorAll('.ai-row')].find(r => r.querySelector('.ai-row-name').textContent === 'Title').querySelector('[data-ai-retry]'))`), 'ai242: after Try again the keyboard should stay on that row\'s button');
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      const after = JSON.parse(await evaluate(`JSON.stringify({ h1: document.querySelector('.editor-stage h1').textContent.trim(), eyebrow: document.querySelector('.editor-stage .eyebrow').textContent.trim() })`));
      check(after.h1 === 'Retry title words' && after.eyebrow !== 'Studio demo', 'ai242: Apply after Try again should write the new title and leave the unticked eyebrow: ' + JSON.stringify(after));
      await press('Escape'); await sleep(300);
      // point and ask: the selected text, whatever the scope chip says
      await leavePage(); await sleep(200);
      if (!await startEditor(1366, 768, false, page, 'title') || !await openPanel()) { problems.push('ai242: the editor did not open again'); return; }
      check(await evaluate(`document.querySelector('.ai-point').hidden`), 'ai242: the point-and-ask bar shows with nothing selected');
      await evaluate(`(s => { s.value = 'slide'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.ai-scope-select')); 1`);
      await click(`document.querySelector('.editor-stage h1')`); await sleep(500);
      const bar = JSON.parse(await evaluate(`JSON.stringify((b => ({ shown: !b.hidden && b.getClientRects().length > 0, label: b.querySelector('.ai-point-label').textContent, buttons: [...b.querySelectorAll('[data-ai-point]')].map(x => x.textContent), small: [...b.querySelectorAll('button')].filter(x => x.getBoundingClientRect().height < 24).length }))(document.querySelector('.ai-point')))`));
      check(bar.shown && /Your whole talk/.test(bar.label) && bar.buttons.join('|') === 'Shorter|Punchier|Translate to Dutch|Notes' && !bar.small, 'ai242: with the title selected the bar should name it and offer Shorter, Punchier, Translate to Dutch and Notes (24 px): ' + JSON.stringify(bar));
      await click(`document.querySelector('[data-ai-point="shorter"]')`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
      rows = await rowsNow();
      const prompt = await evaluate(`window.__p242[window.__p242.length - 1]`);
      check(rows.length === 1 && rows[0].name === 'Title' && rows[0].checked && /Asked: shorter/.test(rows[0].sum), 'ai242: Shorter should give one row, for the selected Title: ' + JSON.stringify(rows));
      check(/Selected: t0/.test(prompt) && !/Your whole talk in one file[\s\S]*Studio/.test(prompt) && /Request[^:]*: Make the selected text shorter/.test(prompt), 'ai242: point and ask should send only the selected text, whatever the scope chip says: ' + prompt.slice(0, 400));
      check(await evaluate(`document.querySelector('.editor-assistant textarea').value === 'Make the selected text shorter'`), 'ai242: the ask field should show what was asked');
      if (process.env.ASSISTANT_SHOTS) { await click(`document.querySelector('.editor-stage h1')`); await sleep(400); writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai242-point.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); }
      check(/^Done\./.test(await status()), 'ai242: the model echoing the request should not be the status line: ' + await status());
      // Notes for the selected text: added after the notes the slide has, which keep their keys-only and touch-only lines
      await click(`document.querySelector('.editor-stage h1')`); await sleep(400);
      await click(`document.querySelector('[data-ai-point="notes"]')`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Speaker notes' && /This is a real presentation/.test(rows[0].body) && /Point at the title/.test(rows[0].body) && /Asked: speaker notes/.test(rows[0].sum) && /more words of notes/.test(rows[0].sum), 'ai242: Notes should add to the old notes, with a summary: ' + JSON.stringify(rows));
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      const notes = JSON.parse(await evaluate(`JSON.stringify((a => [...a.children].map(p => [p.className, p.textContent.slice(0, 20)]))(document.querySelector('.editor-stage section.scene aside.speaker-notes')))`));
      check(notes.length === 4 && notes[1][0] === 'on-keys' && notes[2][0] === 'on-touch' && /Point at the title/.test(notes[3][1]), 'ai242: the notes added for a selected text should keep the old paragraphs and their marks: ' + JSON.stringify(notes));
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    // the On-device AI window: one listener however often it opens; the kept files named; the model's own name before it loads; focus goes with the choice
    const runtime = join(folder, 'local-ai-runtime.js'), model = join(folder, 'stand-in-242.gguf');
    const pair = (key, value) => { const k = Buffer.from(key), v = Buffer.from(value), n = b => { const x = Buffer.alloc(8); x.writeBigUInt64LE(BigInt(b)); return x; }, t = Buffer.alloc(4); t.writeUInt32LE(8); return Buffer.concat([n(k.length), k, t, n(v.length), v]); };
    const head = Buffer.alloc(24); head.write('GGUF'); head.writeUInt32LE(3, 4); head.writeBigUInt64LE(0n, 8); head.writeBigUInt64LE(2n, 16);
    writeFileSync(model, Buffer.concat([head, pair('general.architecture', 'granite'), pair('general.name', 'Stand-in 242')]));
    writeFileSync(runtime, `self.LocalAiRuntime = { wasm: async () => new Uint8Array([0, 97, 115, 109]), Wllama: class { async loadModel() {} exit() { return Promise.resolve(); } getLoadedContextInfo() { return { metadata: { 'general.name': 'Stand-in 242' } }; } async saveSlotState() { return new Uint8Array([1]); } async restoreSlotState() { return 1; } async *createChatCompletion() { yield { choices: [{ delta: { content: '{"message":"","answer":"","actions":[]}' } }] }; } } };`);
    await leavePage(); await sleep(200);
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai242: the editor did not open for the window'); return; }
    await evaluate(`indexedDB.deleteDatabase('deck-local-ai'); 1`); await sleep(300);
    const openWindow = async () => { await evaluate(`document.querySelector('#editorMenu-ai').click(); 1`); await sleep(300); await evaluate(`(b => b && b.click())(document.querySelector('.editor-menubar-menu [data-command="ai-status"]')); 1`); await sleep(500); };
    const listeners = async () => (await call('Runtime.evaluate', { expression: `(getEventListeners(document)['ai-model-state'] || []).length`, includeCommandLineAPI: true, returnByValue: true })).result.result.value;
    await openWindow(); await press('Escape'); await sleep(300);
    const once = await listeners();
    for (let time = 0; time < 7; time++) { await openWindow(); await press('Escape'); await sleep(250); }
    const later = await listeners();
    check(later <= once && once <= 2, 'ai242: opening the On-device AI window 8 times should not add listeners: ' + once + ' then ' + later);
    await openWindow();
    await evaluate(`document.querySelector('input[name="ai-provider"][value="builtin"]').focus(); document.querySelector('input[name="ai-provider"][value="local"]').closest('label').click(); 1`); await sleep(500);
    check(await evaluate(`document.activeElement === document.querySelector('input[name="ai-provider"][value="local"]') && document.activeElement.checked`), 'ai242: after the choice changed the keyboard should be on the chosen radio, not the one left');
    const before = JSON.parse(await evaluate(`JSON.stringify({ kept: document.querySelector('.ai-local-kept').textContent, choose: document.querySelector('.ai-local-choose-text').textContent, help: document.querySelector('.ai-local-set .ai-local-help .editor-note').textContent, rows: [...document.querySelectorAll('.ai-model-facts dt')].map(d => d.textContent) })`));
    check(before.kept === 'No files kept yet.' && before.choose === 'Choose files…' && !/build_ai_runtime|section 17/.test(before.help) && /AI on this computer/.test(before.help) && !before.rows.includes('Model from'), 'ai242: the window before any file: ' + JSON.stringify(before));
    const root = (await call('DOM.getDocument', { depth: 0 })).result.root.nodeId, input = (await call('DOM.querySelector', { nodeId: root, selector: '[data-ai-local-files]' })).result.nodeId;
    await call('DOM.setFileInputFiles', { nodeId: input, files: [runtime, model] });
    await waitFor(`/^Kept in this browser: /.test((document.querySelector('.ai-local-kept') || {}).textContent || '')`, 15000); await sleep(500);
    const kept = JSON.parse(await evaluate(`JSON.stringify({ kept: document.querySelector('.ai-local-kept').textContent, choose: document.querySelector('.ai-local-choose-text').textContent, name: document.querySelector('.ai-model-facts dd').textContent, label: (i => [...(i.getAttribute('aria-labelledby') || '').split(' ')].map(id => (document.getElementById(id) || {}).textContent).join(' '))(document.querySelector('[data-ai-local-files]')) })`));
    check(/local-ai-runtime\.js/.test(kept.kept) && /stand-in-242\.gguf/.test(kept.kept) && kept.choose === 'Choose other files…' && /^Choose other files…/.test(kept.label), 'ai242: once kept, the window should name the files and offer "Choose other files…": ' + JSON.stringify(kept));
    check(kept.name === 'Stand-in 242', 'ai242: the window should use the model\'s own name before it loads, as the panel does: ' + JSON.stringify(kept));
    const shot = await call('Page.captureScreenshot', { format: 'png' });
    if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai242-window.png'), Buffer.from(shot.result.data, 'base64'));
    const room = JSON.parse(await evaluate(`JSON.stringify((d => { const g = d.querySelector('.editor-template-grid').getBoundingClientRect(), b = d.querySelector('.ai-provider').getBoundingClientRect(); return { grid: Math.round(g.width), box: Math.round(b.right - g.left) }; })(document.querySelector('.editor-dialog')))`));
    check(room.box >= room.grid * 0.85, 'ai242: the local model part should use the window\'s width, not leave a third empty: ' + JSON.stringify(room));
    await press('Escape'); await sleep(300);
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); indexedDB.deleteDatabase('deck-local-ai'); } catch (e) {} 1`);
}

/** The part ai243. */
export async function ai243(ctx) {
  const { page, call, evaluate, waitFor, problems, press, click, check, leavePage, startEditor, openPanel, askNow } = ctx;
    // ---- Round 243 AI assistant: Apply and the status line in a footer under the rows (always in view), a row whose words are not what was asked starts unticked,
    //      Shorter that gives back the chapter title is caught, the status line drops a message about the chapter, "6 → 1 word"; in a translated view Translate says
    //      "Translate again from English", its row shows the original, the translation it replaces and the new one, and Keep mine keeps the person's translation;
    //      the On-device AI window opened from Find an action gives the keyboard back to the editor (683x384, 768x1024) and says "Forget both files"
    const FAKE_AI243 = `(() => {
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const answer = text => {
        const request = ask(text), round = /The editor checked your actions/.test(text);
        if (/^long243/.test(request)) return { message: '', actions: [{ type: 'rewrite', target: 't0', text: 'A much longer eyebrow line that says a lot more than before about the demo' }, { type: 'rewrite', target: 't1', text: 'Your whole talk, every slide and every note, in one single file that you can mail' }, { type: 'rewrite', target: 't2', text: 'Slides, a presenter view and an editor, all of them in the same one file' }, { type: 'setNotes', text: 'Say hello. Then tell them what the file holds, and why one file is enough for a whole talk with slides, notes and pictures.' }] };
        if (/^punch243/.test(request)) return { message: '', actions: [{ type: 'rewrite', target: 't1', text: round ? 'Your whole talk in one file and every slide and note of it as well' : 'Your whole talk in one file and every slide and note of it as well' }] };
        if (/^short243/.test(request)) return { message: 'Shorter text for Welcome.', actions: [{ type: 'rewrite', target: 't1', text: 'Welcome' }] };
        if (/^one243/.test(request)) return { message: '', actions: [{ type: 'rewrite', target: 't1', text: 'Talk' }] };
        return { message: '', actions: [] };
      };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: text => Promise.resolve(JSON.stringify(answer(text))) };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => Promise.resolve(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), destroy() {} }) };
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI243 });
    const rowsNow = async () => JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-row')].map(row => ({ name: row.querySelector('.ai-row-name').textContent, checked: row.querySelector('input').checked, off: row.classList.contains('is-off'),
      body: row.querySelector('.ai-row-body').textContent, sum: (s => s ? s.textContent : '')(row.querySelector('.ai-row-sum')), note: (n => n ? n.textContent : '')(row.querySelector('.ai-row-note')) })))`));
    const status = () => evaluate(`document.querySelector('.ai-progress').textContent`);
    const askAndWait = async text => { await askNow(text); return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); };
    const findAction = async words => {
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
      await call('Input.insertText', { text: words }); await sleep(500); await press('Enter'); await sleep(1200);
    };
    try {
      if (!await startEditor(1366, 768, false, page, 'title') || !await openPanel()) { problems.push('ai243: the editor or the AI assistant did not open'); return; }
      // A2: a long proposal at 1366x768: Apply is in the footer, outside the rows' scroll box, in view and inside the panel; the status line beside it
      if (!await askAndWait('long243 rewrite every text')) { problems.push('ai243: the long proposal did not come: ' + await status()); return; }
      const foot = JSON.parse(await evaluate(`JSON.stringify((() => { const apply = document.querySelector('[data-ai="apply"]'), body = document.querySelector('.ai-body'), panel = document.querySelector('.editor-assistant'), r = apply.getBoundingClientRect(), p = panel.getBoundingClientRect(), s = document.querySelector('.ai-progress').getBoundingClientRect();
        return { inBody: body.contains(apply), scrolls: body.scrollHeight > body.clientHeight + 4, top: Math.round(r.top), bottom: Math.round(r.bottom), height: innerHeight, inPanel: r.left >= p.left - 1 && r.right <= p.right + 1 && r.bottom <= p.bottom + 1, beside: Math.abs((s.top + s.bottom) / 2 - (r.top + r.bottom) / 2) < 40 || s.bottom <= r.top + 2, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === apply, rows: document.querySelectorAll('.ai-row').length }; })())`));
      check(!foot.inBody && foot.inPanel && foot.bottom <= foot.height && foot.top >= 0 && foot.hit && foot.beside && foot.rows >= 3, 'ai243: Apply should sit in the footer under the rows, in view, with the status line: ' + JSON.stringify(foot));
      await evaluate(`document.querySelector('.ai-body').scrollTop = 0; 1`); await sleep(200);
      check(await evaluate(`(a => { const r = a.getBoundingClientRect(); return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === a; })(document.querySelector('[data-ai="apply"]'))`), 'ai243: Apply should stay in view with the rows scrolled to the top');
      if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai243-footer.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
      // A1: punchier that came back longer starts unticked and says why
      await askAndWait('punch243 make the title punchier');
      let rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Title' && !rows[0].checked && rows[0].off && /longer than before/.test(rows[0].sum) && /starts unticked/.test(rows[0].note), 'ai243: a punchier title that came back longer should start unticked and say why: ' + JSON.stringify(rows));
      // A7 + A9: Shorter that gives back the chapter title is caught and unticked; the message about the chapter is not the status line
      await askAndWait('short243 make the title shorter');
      rows = await rowsNow();
      check(rows.length === 1 && !rows[0].checked && /chapter title/.test(rows[0].sum), 'ai243: a title rewritten as the chapter title should be caught and unticked: ' + JSON.stringify(rows));
      check(/^Done\./.test(await status()), 'ai243: a message about the chapter ("Shorter text for Welcome.") should give way to the done line: ' + await status());
      // A10: one word
      await askAndWait('one243 make the title shorter');
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].checked && /6 → 1 word$/.test(rows[0].sum), 'ai243: one word should be said as "6 → 1 word": ' + JSON.stringify(rows));
      await press('Escape'); await sleep(300);
      // A3 + A5: the Dutch view: Translate says it starts again from English; the row shows the original, the Dutch it replaces and the new Dutch; Keep mine keeps it
      await leavePage(); await sleep(200);
      if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai243: the editor did not open for the translated view'); return; }
      await evaluate(`document.querySelector('.editor-slide-list li')?.click(); 1`); await sleep(400);
      await findAction('Show the next language of the slides');
      if (!await evaluate(`!!document.querySelector('.editor-stage [data-tr-orig]')`) || !await openPanel()) { problems.push('ai243: the Dutch view or the panel did not open'); return; }
      await click(`document.querySelector('.editor-stage h1')`); await sleep(500);
      const label = await evaluate(`(b => b ? b.textContent : '')(document.querySelector('[data-ai-point="translate"]'))`);
      check(label === 'Translate again from English', 'ai243: in the Dutch view Translate should say it starts again from English: ' + label);
      await click(`document.querySelector('[data-ai-point="translate"]')`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
      const tr = JSON.parse(await evaluate(`JSON.stringify((i => i ? { source: i.querySelector('.ai-tr-source').textContent, del: (d => d ? d.textContent : '')(i.querySelector('del')), ins: i.querySelector('ins').textContent, keep: !!i.querySelector('[data-ai-keep]'), delLang: (d => d ? d.lang : '')(i.querySelector('del')) } : null)(document.querySelector('.ai-tr-item')))`));
      check(tr && /Your whole talk in one file/.test(tr.source) && /Je hele talk in één bestand/.test(tr.del) && tr.delLang === 'nl' && /nl_Your/i.test(tr.ins) && tr.keep, 'ai243: the Translate row should show the original as context, the Dutch it replaces struck through and the new Dutch, with Keep mine: ' + JSON.stringify(tr));
      await evaluate(`document.querySelector('[data-ai-keep]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      check(/every ticked text keeps your own translation/.test(await status()) && await evaluate(`[...document.querySelectorAll('.editor-stage h1')].some(h => /Je hele talk/.test(h.textContent))`), 'ai243: Keep mine should keep the Dutch title and say nothing was applied: ' + await status());
      await evaluate(`document.querySelector('[data-ai-keep]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('[data-ai="apply"]').click(); 1`); await sleep(900);
      check(await evaluate(`[...document.querySelectorAll('.editor-stage h1')].some(h => /nl_Your/i.test(h.textContent))`), 'ai243: without Keep mine, Apply should write the new Dutch title');
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    // A12 + A11: the On-device AI window opened from Find an action: Esc gives the keyboard to the AI menu (or the menu bar), never to the page; "Forget both files"
    for (const [width, height] of [[683, 384], [768, 1024]]) {
      await leavePage(); await sleep(200);
      if (!await startEditor(width, height, false, page, 'title')) { problems.push('ai243: the editor did not open at ' + width + 'x' + height); continue; }
      await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
      await findAction('On-device AI');
      if (!await waitFor(`!document.querySelector('.editor-dialog').hidden && !!document.querySelector('.ai-provider')`, 5000)) { problems.push('ai243: Find an action did not open the On-device AI window at ' + width + 'x' + height); continue; }
      await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="local"]')); 1`); check(await waitFor(`(b => !!b && b.textContent === 'Forget both files')(document.querySelector('[data-ai-local-forget]'))`, Math.max(3 * 300, 2000)),  'ai243: the button should say "Forget both files"'); await quiet(evaluate, 300);
      await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="builtin"]')); 1`); await sleep(200);
      await press('Escape'); await sleep(500);
      const where = await evaluate(`(a => a && a !== document.body ? (a.id || a.className || a.tagName) : 'body')(document.activeElement)`);
      check(where !== 'body' && await evaluate(`!!document.activeElement.closest('.editor')`), 'ai243: at ' + width + 'x' + height + ' Esc in the On-device AI window opened from Find an action should give the keyboard to the editor, not ' + where);
    }
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); } catch (e) {} 1`);
}

/** The part ai244. */
export async function ai244(ctx) {
  const { page, call, evaluate, waitFor, problems, press, click, check, leavePage, startEditor, openPanel, askNow } = ctx;
    // ---- Round 244 AI assistant: a request that names a text ("make the title shorter", in en, nl and fr) offers the model only that text; a named text that came back
    //      with the same words offers "Try the title again"; the notes given back with ' for ’ are the same words (unticked); point and ask on a keys-and-touch pair changes
    //      both and its Translate row names the text and the slide's heading; at 683x384 (1366x768 at 200%) a proposal folds the ask field and Apply is in view;
    //      Share and export opens Send to the audience on Slides only; the On-device AI window points at its own Download buttons and folds the local model's help
    const FAKE_AI244 = `(() => {
      window.__ai244 = { prompts: [], targets: [] };
      const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, ''])[1];
      const idsOf = (text, label) => ((new RegExp('\\n' + label + ': ([^(]*)\\\\(').exec(text) || [0, ''])[1].match(/t\\d+/g) || []);
      const textOf = (text, id) => (new RegExp('^' + id + ': (.*)$', 'm').exec(text) || [0, ''])[1];
      const allowed = schema => { const a = schema && schema.properties && schema.properties.actions; if (!a) return []; if (a.prefixItems) return a.prefixItems.map(item => item.properties.target.const); const t = a.items && a.items.properties && a.items.properties.target; return t && t.enum ? t.enum : []; };
      const answer = (text, schema) => {
        const request = ask(text), round = /Your last try/.test(text);
        if (/^Write speaker notes/.test(request)) { const notes = (/\\nNotes: (.*)/.exec(text) || [0, ''])[1]; return { message: '', actions: [{ type: 'setNotes', text: notes.replace(/\\u2019/g, "'") }] }; }
        if (/^Make the selected text shorter/.test(request)) return { message: '', actions: idsOf(text, 'Selected').map(id => ({ type: 'rewrite', target: id, text: /Press E/.test(textOf(text, id)) ? 'Press E: short ' + id : 'Short ' + id })) };   // (round 253: a good answer keeps the key to press)
        if (/^same244/.test(request)) { const id = idsOf(text, 'Named')[0] || 't0'; __ai244.same = [id, textOf(text, id)]; return { message: '', actions: [{ type: 'rewrite', target: id, text: round ? 'Your talk' : textOf(text, id) }] }; }
        if (!request && __ai244.same) return { message: '', actions: [{ type: 'rewrite', target: __ai244.same[0], text: __ai244.same[1] }] };   // (a fix round of the same ask: the same words again)
        if (/^long244/.test(request)) return { message: '', actions: ['t0', 't1', 't2', 't4'].map(id => ({ type: 'rewrite', target: id, text: 'A longer line for ' + id + ' that says much more about this demo than before, and then some more words' })) };
        const ok = allowed(schema), id = ok.length ? ok[0] : 't0'; return { message: '', actions: [{ type: 'rewrite', target: id, text: /Press E/.test(textOf(text, id)) ? 'Press E for your talk' : 'Your talk' }] };   // (the first text the schema allows: before round 244 that was the eyebrow; round 253: a good answer keeps the key to press)
      };
      const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: (text, options) => { __ai244.prompts.push(text); __ai244.targets.push(allowed(options && options.responseConstraint)); return Promise.resolve(JSON.stringify(answer(text, options && options.responseConstraint))); } };
      window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
      window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => Promise.resolve(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), destroy() {} }) };
    })(); 1`;
    const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_AI244 });
    const rowsNow = async () => JSON.parse(await evaluate(`JSON.stringify([...document.querySelectorAll('.ai-row')].map(row => ({ name: row.querySelector('.ai-row-name').textContent, checked: row.querySelector('input').checked,
      body: row.querySelector('.ai-row-body').textContent, sum: (s => s ? s.textContent : '')(row.querySelector('.ai-row-sum')) })))`));
    const status = () => evaluate(`document.querySelector('.ai-progress').textContent`);
    const askAndWait = async text => { await evaluate(`__ai244.same = null; 1`); await askNow(text); return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); };
    const pointAt = async (selector, kind) => {
      await click(`document.querySelector('.editor-stage ${selector}')`); await sleep(500);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai-point="${kind}"]')); 1`);
      return waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000);
    };
    try {
      if (!await startEditor(1366, 768, false, page, 'next') || !await openPanel()) { problems.push('ai244: the editor or the AI assistant did not open'); return; }
      // A2: "make the title shorter" in en, nl and fr: the model is offered only the title, and the row is the title's
      for (const request of ['Make the title shorter', 'Maak de titel korter', 'Raccourcis le titre']) {
        await evaluate(`__ai244.prompts = []; __ai244.targets = []; 1`);
        await askAndWait(request);
        const seen = JSON.parse(await evaluate(`JSON.stringify({ named: /\\nNamed: t1 /.test(__ai244.prompts[0] || ''), targets: __ai244.targets[0] })`));
        const rows = await rowsNow();
        check(seen.named && JSON.stringify(seen.targets) === '["t1"]' && rows.length === 1 && rows[0].name === 'Title' && rows[0].checked, 'ai244: "' + request + '" should offer the model only the title (t1) and give a ticked Title row: ' + JSON.stringify({ seen, rows }));
      }
      // A13: the named title came back with the same words: "Try the title again" beside the status line; it asks for the title once more
      await askAndWait('same244 make the title shorter');
      let rows = await rowsNow();
      const again = await evaluate(`(b => b && b.getClientRects().length ? b.textContent : '')(document.querySelector('[data-ai="retry-named"]'))`);
      check(rows.length === 1 && rows[0].name === 'Title' && !rows[0].checked && again === 'Try the title again', 'ai244: a named title that came back the same should start unticked and offer "Try the title again": ' + JSON.stringify({ rows, again }));
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai="retry-named"]')); 1`);
      await waitFor(`!document.querySelector('[data-ai="ask"]').disabled && !document.querySelector('.ai-row.is-busy')`, 12000); await sleep(300);
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].checked && /Your talk/.test(rows[0].body) && await evaluate(`!document.querySelector('[data-ai="retry-named"]')?.getClientRects().length`), 'ai244: "Try the title again" should give the title new words, ticked, and go away: ' + JSON.stringify(rows));
      // A5 + A12: point and ask on the keys version of a keys-and-touch pair changes the touch version too; Translate names the text and the slide's heading
      await pointAt('li.on-keys span', 'shorter');
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Point 1 (keyboard and touch)' && /Keyboard/.test(rows[0].body) && /Touch/.test(rows[0].body), 'ai244: Shorter on a keys-and-touch point should change both versions in one row: ' + JSON.stringify(rows));
      await pointAt('li.on-keys span', 'translate');
      rows = await rowsNow();
      check(rows.length === 1 && /Translate Point 1 \(keyboard and touch\) on slide “Make it your own talk” into Dutch/.test(rows[0].body) && !/Share it/.test(rows[0].body) && (rows[0].body.match(/nl_/g) || []).length >= 2, 'ai244: Translate on a keys-and-touch point should translate both and name the text and the slide heading, not the chapter: ' + JSON.stringify(rows));
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai="apply"]')); 1`); await sleep(900);
      const changes = await evaluate(`document.querySelector('.ai-changes').textContent`);
      check(/Make it your own talk/.test(changes) && !/Share it/.test(changes), 'ai244: the list of changes should name the slide by its heading: ' + changes.slice(0, 200));
      await press('Escape'); await sleep(300);
      // A3: the French view: notes given back with ' for ’ are the same words: not added after the old ones, unticked
      await leavePage(); await sleep(200);
      if (!await startEditor(1366, 768, false, page, 'next')) { problems.push('ai244: the editor did not open for the French view'); return; }
      const findAction = async words => {
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75 }); await sleep(500);
        await call('Input.insertText', { text: words }); await sleep(500); await press('Enter'); await sleep(1200);
      };
      for (let i = 0; i < 3 && !await evaluate(`/votre présentation/.test(document.querySelector('.editor-stage h2')?.textContent || '')`); i++) await findAction('Show the next language of the slides');
      if (!await evaluate(`/votre présentation/.test(document.querySelector('.editor-stage h2')?.textContent || '')`) || !await openPanel()) { problems.push('ai244: the French view or the panel did not open'); return; }
      await pointAt('li.on-keys span', 'notes');
      rows = await rowsNow();
      check(rows.length === 1 && rows[0].name === 'Speaker notes' && !rows[0].checked && (rows[0].body.match(/votre tour/g) || []).length === 1, 'ai244: French notes given back with \' for ’ should be the same words, said once and unticked: ' + JSON.stringify(rows));
      await press('Escape'); await sleep(300);
      // A1: 1366x768 at 200% (683x384): a proposal folds the ask field, Apply is in view and takes the click, the keyboard is on the proposal; New question brings the field back
      await leavePage(); await sleep(200);
      if (!await startEditor(683, 384, false, page, 'next') || !await openPanel()) { problems.push('ai244: the panel did not open at 683x384'); return; }
      await click(`document.querySelector('.editor-stage li.on-keys span')`); await sleep(500);
      await evaluate(`(b => b && b.focus())(document.querySelector('[data-ai-point="shorter"]')); (b => b && b.click())(document.querySelector('[data-ai-point="shorter"]')); 1`);
      await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && !document.querySelector('[data-ai="ask"]').disabled`, 12000); await sleep(400);
      const fold = JSON.parse(await evaluate(`JSON.stringify((() => { if (!document.querySelector('[data-ai="apply"]') || !document.querySelector('.ai-row')) return { missing: document.querySelector('.ai-progress').textContent }; const apply = document.querySelector('[data-ai="apply"]'), r = apply.getBoundingClientRect(), row = document.querySelector('.ai-row').getBoundingClientRect(), panel = document.querySelector('.editor-assistant').getBoundingClientRect();
        return { compose: !!document.querySelector('.ai-compose').getClientRects().length, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) === apply, inView: r.top >= panel.top && r.bottom <= Math.min(panel.bottom, innerHeight), box: [r.top, r.bottom, panel.top, panel.bottom, innerHeight].map(Math.round), rowSeen: row.top < panel.bottom && row.bottom > panel.top, focus: document.activeElement.className || document.activeElement.tagName, other: (b => b && b.getClientRects().length ? b.textContent : '')(document.querySelector('[data-ai="compose"]')) }; })())`));
      check(!fold.compose && fold.hit && fold.inView && fold.rowSeen && /ai-heading/.test(fold.focus) && fold.other === 'New question', 'ai244: at 683x384 a proposal should fold the ask field, keep the row and Apply in view (Apply takes the click) and give the keyboard to the proposal: ' + JSON.stringify(fold));
      if (process.env.ASSISTANT_SHOTS) writeFileSync(join(process.env.ASSISTANT_SHOTS, 'ai244-683.png'), Buffer.from((await call('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
      await evaluate(`(b => b && b.click())(document.querySelector('[data-ai="compose"]')); 1`); await sleep(400);
      const open = JSON.parse(await evaluate(`JSON.stringify({ compose: !!document.querySelector('.ai-compose').getClientRects().length, focus: document.activeElement === document.querySelector('.editor-assistant textarea'), sticky: getComputedStyle(document.querySelector('.ai-compose')).position })`));
      check(open.compose && open.focus && open.sticky === 'static', 'ai244: New question should bring the ask field back (not fixed over the rows) with the keyboard in it: ' + JSON.stringify(open));
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
    // A7: Send to the audience opens on Slides only, also after "For presenters: with notes" was chosen and saved
    await leavePage(); await sleep(200);
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai244: the editor did not open for Share and export'); return; }
    const openShare = async () => { await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300); await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(800); };
    const pressed = () => evaluate(`(b => b ? b.dataset.choice : '')(document.querySelector('.share-card[data-card=audience] [data-choice][aria-pressed="true"]'))`);
    await openShare();
    await evaluate(`(b => b && b.click())(document.querySelector('.share-card[data-card=audience] [data-choice="notes"]')); 1`); await sleep(200);
    check(await pressed() === 'notes', 'ai244: the notes choice of Send to the audience did not take');
    await evaluate(`window.showSaveFilePicker = async () => { throw new DOMException('The user aborted a request.', 'AbortError'); }; (b => b && b.click())(document.querySelector('.share-card[data-card=audience] [data-go]')); 1`); await sleep(1200);
    await openShare();
    check(await pressed() === 'slides', 'ai244: Send to the audience should open on Slides only after a Save with notes, not ' + await pressed());
    await press('Escape'); await sleep(300);
    // A10 + A11: the On-device AI window: the built-in model to download points at the Download buttons below; the local model's help folds in a details with one spelling
    const NANO_LATER = `window.LanguageModel = { availability: async () => 'downloadable', create: async () => { throw new Error('no'); }, params: async () => ({}) }; 1`;
    const { result: { identifier: later } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: NANO_LATER });
    try {
      await leavePage(); await sleep(200);
      if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('ai244: the editor did not open for the On-device AI window'); return; }
      await evaluate(`(b => b && b.click())(document.querySelector('[data-menu-id="ai"]')); 1`); await sleep(300);
      await evaluate(`(b => b && b.click())(document.querySelector('[data-command="ai-status"]')); 1`); await sleep(1500);
      const reason = await evaluate(`(p => p && !p.hidden ? p.textContent : '')(document.querySelector('.ai-reason'))`);
      check(/with the Download button below\./.test(reason) && !/AI › On-device AI/.test(reason), 'ai244: in the On-device AI window the reason should point at the Download button below (round 255: the one button of the plain line; the list is folded): ' + reason);
      await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="local"]')); 1`); await sleep(400);
      const help = JSON.parse(await evaluate(`JSON.stringify((d => ({ details: !!d && d.tagName === 'DETAILS', open: !!d && d.open, text: d ? d.textContent : '', status: document.querySelector('.ai-local-kept').getAttribute('role'), live: document.querySelectorAll('.ai-provider [role="status"], .ai-provider [aria-live]').length }))(document.querySelector('.ai-local-help')))`));
      check(help.details && !help.open && /Granite 4\.0 1b/.test(help.text) && !/1B/.test(help.text) && help.status === null && help.live === 1, 'ai244 (round 252 A3, A4): the local model help should be a details, folded (Download comes first), with one spelling "1b"; the window has one status line, the kept line is none: ' + JSON.stringify(help));
      await evaluate(`(r => r && r.click())(document.querySelector('input[name="ai-provider"][value="builtin"]')); 1`); await sleep(200);
      await press('Escape'); await sleep(300);
    } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: later }).catch(() => {}); }
    await evaluate(`try { localStorage.removeItem('deck-local-ai.provider'); } catch (e) {} 1`);
}
