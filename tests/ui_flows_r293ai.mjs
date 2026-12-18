// ui_flows part r293ai (round 293, the AI review panel): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r293ai node tests/ui_flows.mjs).
//   H1 with a text selected and no model, "how do I add a picture?" and "where is the presenter view?" are answered from the menus: no download card.
//   L1 the live "Understood as" while typing: "redo", a how-to and "Add a slide" are Instant; "Draft a five-slide talk about Beethoven" is a whole new talk.
//   T1 Ask on that request opens Slides from my notes with the request in it.   I1 an instant command's result has its own row after its "Understood as" line.
//   W1 the waiting card: the smaller model's size, Stop hidden, no stray bullet, inside the panel.   C1 the "Try:" chips fold with a proposal.   F1 × gives the keyboard to the AI menu button.
// The unit tests are tests/ai-293.test.mjs.

/** A stand-in Prompt API that stays 'downloadable': no model is set up. */
const FAKE_293 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r293ai({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  const { result: { identifier: added } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_293 });
  try {
    const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
    const card = `!!document.querySelector('.editor-assistant .ai-download-ask')`;
    const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
    const enter = () => evaluate(`document.querySelector('.editor-assistant textarea').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true })); 1`);
    const ask = async text => { await waitFor(`!document.querySelector('.editor-assistant [data-ai="ask"]').disabled`, 8000); await type(text); await enter(); await sleep(600); };
    const live = async text => { await type(text); await waitFor(`(b => b && !b.hidden && b.textContent.trim().length > 0)(document.querySelector('.editor-assistant .ai-live'))`, 3000); await sleep(250);
      return evaluate(`(b => ({ words: b.querySelector('.ai-live-words')?.textContent || '', instant: !!b.querySelector('.ai-live-badge.is-instant'), badge: b.querySelector('.ai-live-badge')?.textContent || '' }))(document.querySelector('.editor-assistant .ai-live'))`); };
    const notNow = async () => { await evaluate(`(c => { const b = c && c.querySelectorAll('button')[1]; if (b) b.click(); })(document.querySelector('.editor-assistant .ai-download-ask')); 1`); await sleep(400); };
    if (!await startEditor(1366, 768, false, page, 'title')) { problems.push('r293ai: the editor did not open'); return; }
    if (!await openPanel()) { problems.push('r293ai: the AI assistant did not open'); return; }
    await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);

    // ---- H1: a how-to and a "where is" question with a text selected, no model ----
    const heading = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2 }; })(document.querySelector('.editor-stage section.scene :is(h1, h2)'))`);
    if (heading) {
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: heading.x, y: heading.y, button: 'left', clickCount: 1 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: heading.x, y: heading.y, button: 'left', clickCount: 1 });
      await sleep(700);
    }
    const picked = await evaluate(`(o => !!o && !o.disabled)(document.querySelector('.editor-assistant .ai-scope-select option[value="selection"]'))`);
    check(picked, 'r293ai H1: a click on the slide title should give the assistant a selected text');
    for (const question of ['how do I add a picture?', 'where is the presenter view?', 'Hoe voeg ik een tabel toe?']) {
      await ask(question);
      await waitFor(`!!document.querySelector('.editor-assistant .ai-answer') || ${card}`, 6000);
      const got = await evaluate(`({ answer: document.querySelector('.editor-assistant .ai-answer')?.textContent || '', card: ${card}, said: ${said} })`);
      check(got.answer && !got.card && !/needs/i.test(got.said), 'r293ai H1: "' + question + '" with a text selected should be answered from the menus, no download card: ' + JSON.stringify(got));
      if (got.card) await notNow();
    }

    // ---- L1: the live line matches what Ask does ----
    for (const [text, words] of [['redo', /^Redo the last change$/], ['how do I export as PDF?', /^Where it is in the menus$/], ['Comment exporter en PDF ?', /^Where it is in the menus$/], ['Add a slide', /New slide/]]) {
      const line = await live(text);
      check(line && line.instant && words.test(line.words), 'r293ai L1: while typing "' + text + '" the line should say ' + words + ' with Instant: ' + JSON.stringify(line));
    }
    const talkLine = await live('Draft a five-slide talk about Beethoven');
    check(talkLine && /^A whole new talk of 5 slides: Slides from my notes$/.test(talkLine.words) && !/Rewrite|This slide/.test(talkLine.words), 'r293ai L1: a five-slide talk should be a whole new talk, never This slide · Rewrite: ' + JSON.stringify(talkLine));

    // ---- T1: Ask on it opens Slides from my notes with the request ----
    await enter(); await sleep(900);
    const notes = await evaluate(`(t => t ? t.value : null)(document.querySelector('.editor-dialog .ai-deck textarea'))`);
    check(notes === 'Draft a five-slide talk about Beethoven' && !await evaluate(card), 'r293ai T1: Ask should open Slides from my notes with the request in it: ' + JSON.stringify(notes));
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-dialog .close-x, .editor-dialog [data-action="close"]')); 1`); await sleep(500);
    if (await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .ai-deck')`)) { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(500); }
    if (!await evaluate(`!!document.querySelector('.editor-assistant:not([hidden])')`)) await openPanel();

    // ---- I1: an instant command's result in its own row ----
    await ask('go to slide 3');
    const row = await evaluate(`(r => r ? { text: r.textContent, after: r.previousElementSibling?.className || '', echoed: document.querySelector('.editor-assistant .ai-progress').classList.contains('is-echoed') } : null)(document.querySelector('.editor-assistant .ai-log .ai-instant-said'))`);
    check(row && /slide 3/i.test(row.text) && /ai-understood/.test(row.after) && row.echoed, 'r293ai I1: "go to slide 3" should say its result in its own row right after "Understood as": ' + JSON.stringify(row));

    // ---- W1: the waiting card ----
    await evaluate(`location.hash = '#title'; 1`); await sleep(400);
    await ask('Rewrite this slide to be shorter');
    if (!await waitFor(card, 15000)) problems.push('r293ai W1: no download card for a rewrite: ' + await evaluate(said));
    else {
      const wait = await evaluate(`(() => { const c = document.querySelector('.editor-assistant .ai-download-ask'), b = document.querySelector('.editor-assistant .ai-body').getBoundingClientRect(), r = c.getBoundingClientRect(), fold = document.querySelector('.editor-assistant .ai-log li.ai-note-fold');
        return { smaller: c.querySelector('.ai-download-smaller')?.textContent || '', stop: document.querySelector('.editor-assistant [data-ai="stop"]').hidden, inside: r.left >= b.left && r.right <= b.right + 0.5, fold: fold ? getComputedStyle(fold).listStyleType : 'missing' }; })()`);
      check(/^Smaller model: Granite 4\.0 1b.*, 1\.02 GB…$/.test(wait.smaller) && wait.stop && wait.inside && wait.fold === 'none', 'r293ai W1: the card should name the smaller model\'s size, hide Stop, fit the panel, and the folded hint has no bullet: ' + JSON.stringify(wait));
      await notNow();
    }

    // ---- C1: the "Try:" chips fold while a proposal is listed ----
    const chips = await evaluate(`(p => { const e = p.querySelector('.ai-empty'); e.classList.add('is-compact'); p.classList.add('has-proposal'); const shown = getComputedStyle(e).display; p.classList.remove('has-proposal'); return { shown, after: getComputedStyle(e).display }; })(document.querySelector('.editor-assistant'))`);
    check(chips.shown === 'none' && chips.after !== 'none', 'r293ai C1: the "Try:" chips should fold while a proposal is listed: ' + JSON.stringify(chips));

    // ---- F1: × gives the keyboard to the AI menu button (the opener row went with its menu) ----
    await evaluate(`document.querySelector('.editor-assistant [data-ai="close"]').click(); 1`); await sleep(400);
    await openPanel();
    await evaluate(`document.querySelector('.editor-assistant [data-ai="close"]').click(); 1`); await sleep(400);
    const focus = await evaluate(`({ id: document.activeElement?.dataset?.menuId || '', tag: document.activeElement?.tagName || '' })`);
    check(focus.id === 'ai', 'r293ai F1: × should give the keyboard to the AI menu button: ' + JSON.stringify(focus));
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added }).catch(() => {});
    await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`).catch(() => {});
  }
}
