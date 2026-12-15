// ui_flows part ai255 (round 255, AI routing and output guards): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai255 node tests/ui_flows.mjs).
//   Before a model is there: a request that needs writing says what works now (and offers the download apart), "thanks!" is answered, "Delete slide 12" deletes it.
//   With a stand-in model: plain commands asked of no model (hide, move, duplicate, go to; each with the panel's Undo), "Make a 5-minute version of this talk" is a talk
//   version said as words (no chips), "Proofread this slide" with nothing to fix is a fine answer, an id given as a point is dropped, a changed chip stops Apply until
//   Ask again, the slide chip's options carry titles, and Ask again keeps the keyboard on a chip.

/** A stand-in Prompt API: 'downloadable' until window.__ai255Ready; a proofread gives the title back as it was, a new slide gets ids as points, a shorter title is "Short". */
const FAKE_255 = `(() => {
  window.__deckTestHooks = true;
  window.__ai255Log = [];
  window.__ai255Ready = false;
  const answer = text => {
    const request = (/Request[^:\\n]*: (.*)/.exec(text) || [0, ''])[1], title = (/t0[^"\\n]*"([^"]*)"/.exec(text) || [0, 'Title'])[1];
    if (/Proofread: fix only/.test(text)) return { message: 'No mistakes.', answer: '', actions: [{ type: 'rewrite', target: 't0', text: title }] };
    if (/slide about/i.test(request)) return { message: 'A slide.', answer: '', actions: [{ type: 'addSlide', layout: 'title-bullets', title: 'Next steps', texts: ['t0', 't1', 'Book a demo'] }] };
    if (/shorter/i.test(request)) return { message: 'Shorter.', answer: '', actions: [{ type: 'rewrite', target: 't0', text: 'Short' }] };
    return { message: '', answer: '', actions: [] };
  };
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {},
    prompt: (text, options = {}) => { window.__ai255Log.push(text); return new Promise(done => setTimeout(() => done(JSON.stringify(answer(text))), 40)); } };
  window.LanguageModel = { availability: async () => (window.__ai255Ready ? 'available' : 'downloadable'), create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function ai255({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, page }) {
  const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_255 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  /** Asks the panel and waits until `ready` (a page expression) holds. */
  const ask = async (text, ready, wait = 15000) => {
    await evaluate(`window.__ai255Log.length = 0; (t => { t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
    return waitFor(ready, wait);
  };
  const slides = `[...document.querySelectorAll('.editor-slide-list [data-index]')].map(li => li.querySelector('.editor-slide-title').textContent)`;
  const selected = `Number((document.querySelector('.editor-slide-list .is-selected') || { dataset: {} }).dataset.index) + 1`;
  const undo = async () => { await evaluate(`document.querySelector('.editor-assistant [data-ai-command-undo]').click(); 1`); await sleep(400); };
  try {
    if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('ai255: the editor did not open'); return; }
    await evaluate(`localStorage.removeItem('presentation-deck.ai.routeFixes'); 1`);
    if (!await openPanel()) { problems.push('ai255: the AI assistant did not open'); return; }
    const before = await evaluate(slides);
    // ---- No model yet: what works now is said; courtesy and a plain command need none ----
    await ask('Make the title shorter', `!!document.querySelector('.editor-assistant .ai-download-ask')`);
    const noModel = await evaluate(`({ log: [...document.querySelectorAll('.editor-assistant .ai-log li')].map(li => li.textContent).join(' | '), card: !!document.querySelector('.editor-assistant .ai-download-ask') })`);
    await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor-assistant .ai-download-ask button')].find(b => !b.classList.contains('is-primary'))); 1`);
    await waitFor(`!document.querySelector('.editor-assistant .ai-download-ask') && !document.querySelector('.editor-assistant [data-ai="ask"]').disabled`, 5000);
    check(noModel.card && /These work now without one: delete, hide, duplicate, move or open a slide/.test(noModel.log), 'ai255 feature: with no model, the panel says which requests work now, and the download is offered apart: ' + JSON.stringify(noModel));
    await ask('thanks!', `/welcome/.test(${said})`);
    check(/^You’re welcome\./.test(await evaluate(said)) && !await evaluate(`!!document.querySelector('.editor-assistant .ai-download-ask, .editor-assistant .ai-understood')`), 'ai255 O4: "thanks!" is answered at once, no model, no download question, no chips: ' + await evaluate(said));
    await ask('Delete slide 12', `/^Deleted slide 12/.test(${said})`);
    const deleted = await evaluate(slides);
    await undo();
    check(deleted.length === before.length - 1 && deleted[11] === before[12] && JSON.stringify(await evaluate(slides)) === JSON.stringify(before), 'ai255 feature: "Delete slide 12" works without a model, and Undo in the panel brings it back: ' + JSON.stringify({ before: before.length, deleted: deleted.length }));
    // ---- Plain commands with a model there: still asked of no model ----
    await evaluate(`window.__ai255Ready = true; 1`);
    await ask('Hide slide 4', `/^Slide 4 is hidden in the talk/.test(${said})`);
    const hidden = await evaluate(`({ mark: !!document.querySelectorAll('.editor-slide-list [data-index]')[3].querySelector('.editor-thumb-hidden'), asked: window.__ai255Log.length, understood: (document.querySelector('.editor-assistant .ai-understood-fixed') || {}).textContent || '' })`);
    await undo();
    check(hidden.mark && hidden.asked === 0 && hidden.understood === 'Hide slide 4 in the talk' && !await evaluate(`!!document.querySelectorAll('.editor-slide-list [data-index]')[3].querySelector('.editor-thumb-hidden')`), 'ai255 feature: "Hide slide 4" hides it (no model, said as Understood as), Undo shows it again: ' + JSON.stringify(hidden));
    await ask('Move slide 3 after slide 7', `/^Moved slide 3 to place 7/.test(${said})`);
    const moved = await evaluate(slides);
    await undo();
    check(moved[6] === before[2] && moved[2] === before[3] && JSON.stringify(await evaluate(slides)) === JSON.stringify(before), 'ai255 feature: "Move slide 3 after slide 7" puts it at place 7, Undo puts it back: ' + JSON.stringify(moved.slice(0, 8)));
    await ask('Dupliceer dia 2', `/^Duplicated slide 2/.test(${said})`);
    const copied = await evaluate(slides);
    await undo();
    check(copied.length === before.length + 1 && copied[2] === before[1] && (await evaluate(slides)).length === before.length, 'ai255 feature: "Dupliceer dia 2" copies slide 2 after it, Undo takes the copy away: ' + JSON.stringify(copied.slice(0, 4)));
    await ask('Va à la diapositive dix-sept', `/^Opened slide 17/.test(${said})`);
    check(await evaluate(selected) === 17 && await evaluate(`window.__ai255Log.length`) === 0, 'ai255 Astra: "Va à la diapositive dix-sept" opens slide 17, not 10: ' + await evaluate(said));
    // ---- O2 / Neon: a talk version is said as words, never as This slide · Rewrite ----
    await ask('Make a 5-minute version of this talk', `!!document.querySelector('.editor-assistant .ai-shorter')`);
    const version = await evaluate(`({ fixed: (document.querySelector('.editor-assistant .ai-understood-fixed') || {}).textContent || '', chips: document.querySelectorAll('.editor-assistant .ai-understood select').length, asked: window.__ai255Log.length, said: ${said} })`);
    check(version.fixed === 'Whole talk · a talk version of 5:00' && version.chips === 0 && version.asked === 0, 'ai255 O2: "Make a 5-minute version of this talk" is the talk version plan, said as Whole talk, asked of no model: ' + JSON.stringify(version));
    // ---- O3: proofreading with nothing to fix is a fine answer ----
    await evaluate(`location.hash = '#title'; 1`); await sleep(400);
    await ask('Proofread this slide', `/^No mistakes found on slide/.test(${said})`, 20000);
    const proof = await evaluate(`({ apply: !!document.querySelector('.editor-assistant .ai-apply-bar [data-ai="apply"]'), chips: [...document.querySelectorAll('.editor-assistant .ai-understood select')].map(s => s.value), prompt: window.__ai255Log.some(text => /Proofread: fix only/.test(text)) })`);
    check(!proof.apply && proof.prompt && proof.chips[1] === 'proofread', 'ai255 O3: "Proofread this slide" asks for mistakes only; the title given back as it was is no change and no Apply: ' + JSON.stringify(proof));
    // (round 255 final: "Proofread every slide" asks one slide at a time, every slide of the talk, and answers for the whole talk: no mistakes, or rows that each name their slide;
    //  the stand-in gives each title back as it reads it, which on a few slides differs from the title by an escaped mark)
    await ask('Proofread every slide', `/^(No mistakes found in the talk|Mistakes found: \\d+)/.test(${said})`, 60000);
    const every = await evaluate(`({ said: ${said}, rows: [...document.querySelectorAll('.editor-assistant .ai-row')].map(r => (r.querySelector('label') || r).textContent.trim().slice(0, 80)), asked: new Set(window.__ai255Log.filter(text => /Proofread: fix only/.test(text)).map(text => (/this is slide (\\d+)/.exec(text) || [0, ''])[1])).size, talk: [...document.querySelectorAll('#stage > section.scene')].filter(s => !s.hasAttribute('data-skip') && !s.hasAttribute('data-backup')).length })`);
    check((/^No mistakes found in the talk/.test(every.said) ? !every.rows.length : /^Mistakes found: \d+/.test(every.said) && every.rows.length > 0 && every.rows.every(row => /, slide \d+/.test(row))) && every.asked >= every.talk - 2 && every.asked > 5, 'ai255 final: "Proofread every slide" proofreads only the open slide, or says no whole-talk line: ' + JSON.stringify(every));
    // ---- O1: ids as points are dropped ----
    await ask('Add a slide about our next steps', `!!document.querySelector('.editor-assistant .ai-apply-bar [data-ai="apply"]')`, 20000);
    const rows = await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-row')].map(r => r.textContent).join(' | ')`);
    check(/Book a demo/.test(rows) && !/\bt[01]\b/.test(rows), 'ai255 O1: a new slide\'s points that are ids ("t0", "t1") are dropped: ' + rows.slice(0, 300));
    // ---- Astra / O10 / Neon: the chips: titles, Apply waits for Ask again, the keyboard stays on a chip ----
    await ask('Make the title of slide 3 shorter', `!!document.querySelector('.editor-assistant .ai-apply-bar [data-ai="apply"]')`, 20000);
    const options = await evaluate(`(s => ({ seven: s.querySelector('option[value="7"]').textContent, lang: s.querySelector('option[value="7"]').lang, all: !!s.querySelector('option[value="all"]') }))(document.querySelector('.editor-assistant .ai-understood select[data-route-part="slide"]'))`);
    check(/^7 · \S/.test(options.seven) && options.lang, 'ai255 O10: the slide chip lists "7 · title" in the slide language: ' + JSON.stringify(options));
    await evaluate(`(s => { s.focus(); s.value = '7'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.editor-assistant .ai-understood select[data-route-part="slide"]')); 1`); await sleep(300);
    const waiting = await evaluate(`document.querySelector('.editor-assistant [data-ai="apply"]').disabled`);
    await evaluate(`(s => { s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.editor-assistant .ai-understood select[data-route-part="slide"]')); 1`); await sleep(300);
    const back = await evaluate(`document.querySelector('.editor-assistant [data-ai="apply"]').disabled`);
    check(waiting === true && back === false, 'ai255 Astra: a changed chip stops Apply until Ask again; set back, Apply works again: ' + JSON.stringify({ waiting, back }));
    await evaluate(`(s => { s.value = '7'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.editor-assistant .ai-understood select[data-route-part="slide"]')); (b => { b.focus(); b.click(); })(document.querySelector('.editor-assistant [data-route-again]')); 1`);   // (the button has the keyboard when it is pressed)
    await waitFor(`/Opened slide 7/.test([...document.querySelectorAll('.editor-assistant .ai-log li')].map(li => li.textContent).join(' ')) && !!document.querySelector('.editor-assistant .ai-apply-bar [data-ai="apply"]')`, 20000);
    const focus = await evaluate(`({ part: document.activeElement && document.activeElement.dataset.routePart, body: document.activeElement === document.body, active: document.activeElement && document.activeElement.outerHTML.slice(0, 80) })`);
    check(focus.part === 'slide' && !focus.body, 'ai255 Neon: Ask again keeps the keyboard on the chip it changed, never on the page: ' + JSON.stringify(focus));
    const forget = await evaluate(`(b => !!b && (b.focus(), b.click(), true))(document.querySelector('.editor-assistant [data-route-forget]'))`);
    if (forget) await sleep(800);
    check(forget && !await evaluate(`document.activeElement === document.body`), 'ai255 Neon: Forget keeps the keyboard in the panel: ' + JSON.stringify({ forget, understood: await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-understood')].map(li => li.innerHTML.slice(0, 300))`) }));
  } finally {
    await evaluate(`localStorage.removeItem('presentation-deck.ai.routeFixes'); 1`).catch(() => {});
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub });
  }
}
