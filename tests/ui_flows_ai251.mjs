// ui_flows part ai251 (round 251, AI / copies / start-up): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai251 node tests/ui_flows.mjs).
//   H1: a how-to question the model leaves empty shows the best menu item with Show me. H2: a made-up path in an answer becomes the real item, whole.
//   L1: Show me opens Share and export at the card of a command only it reaches; on a phone no Show me for the timeline. H3 + feature: "N minutes shorter" in
//   en, nl and fr shows a worked-out plan (strip and line), Apply makes a talk version with the exact total as one undo step, Ctrl+Z takes it back, no slide deleted;
//   a version of that length is named. M3: a translation and more says what is left and keeps it in the ask field. M4: "after slide 3" puts the new slide there.
//   L2, L3: the receipt says Editing / Presenter view, and a narrated copy's notes are chosen at Save.
import { quiet } from './quiet.mjs';

/** A stand-in model for the round's requests, and a stand-in translator. */
const FAKE_251 = `(() => {
  window.__deckTestHooks = true;   // (round 252: the page installs window.__deckCopyReceipt only for a test)
  const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, text])[1];
  const answer = text => { const q = ask(text);
    if (/delen|teilen/i.test(q)) return { message: '', answer: '', actions: [] };
    if (/test the animation/i.test(q)) return { message: 'Here.', answer: 'Then press Slide › Play to test.', actions: [] };
    if (/timeline/i.test(q)) return { message: 'Here.', answer: 'Use View › Timeline (animation panel).', actions: [] };
    if (/powerpoint/i.test(q)) return { message: 'Here.', answer: 'Use File › Share and export… › PowerPoint (.pptx)….', actions: [] };
    if (/pricing/i.test(q)) return { message: 'A slide.', answer: '', actions: [{ type: 'addSlide', layout: 'statement', title: 'Pricing', texts: ['Three plans'] }] };
    return { message: '', answer: '', actions: [] }; };
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: text => Promise.resolve(JSON.stringify(answer(text))) };
  window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
  window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => Promise.resolve(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), destroy() {} }) };
})(); 1`;

export async function ai251({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, askNow, page }) {
  const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_251 });
  /** Asks the panel and waits until `ready` (a page expression) holds. */
  const ask = async (text, ready) => {
    await evaluate(`(t => { t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
    return waitFor(ready, 12000);
  };
  const undo = async () => { await evaluate(`document.activeElement && document.activeElement.blur(); document.querySelector('.editor-canvas')?.focus?.(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(700); };
  const answerOf = `(a => a ? { text: a.innerText, lang: a.lang, buttons: [...a.querySelectorAll('.ai-show-me')].map(b => b.dataset.aiShowMe) } : null)([...document.querySelectorAll('.editor-assistant .ai-answer')].pop())`;
  try {
    if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('ai251: the editor did not open'); return; }
    // ---- L2, L3: the receipt ----
    const receipt = options => evaluate(`window.__deckCopyReceipt(${JSON.stringify(options)}).text.replace(/<[^>]+>/g, ' ').replace(/\\s+/g, ' ')`);
    const view = await receipt({ withoutEditor: true }), full = await receipt({ newFile: true }), narrated = await receipt({ narrated: true }), kept = await receipt({ narrated: true, notesTranscript: true });
    check(/Editing: no · Presenter view: yes/.test(view) && /Editing: yes · Presenter view: yes/.test(full) && /Show the slides/.test(view), 'ai251 L3: the receipt should say Editing and Presenter view: ' + JSON.stringify({ view: view.slice(0, 300), full: full.slice(0, 300) }));
    check(/Speaker notes: you choose when you save/.test(narrated) && !/speaker notes \(/.test(narrated) && /Editing: no · Presenter view: no/.test(narrated) && !/you choose when you save/.test(kept),
      'ai251 L2: the self-running card should say the notes are chosen at Save, not left out: ' + JSON.stringify({ narrated: narrated.slice(0, 400), kept: kept.slice(0, 400) }));
    if (!await openPanel()) { problems.push('ai251: the AI assistant did not open'); return; }
    // ---- H1: an empty answer to a how-to question (Dutch, German) ----
    for (const question of ["Hoe kan ik mijn dia's delen?", 'Wie kann ich meine Folien teilen?']) {
      await ask(question, `!!document.querySelector('.editor-assistant .ai-answer')`);
      const got = await evaluate(answerOf), said = await evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`);
      check(got && /^This may help: File › Share and export…$/.test(got.text.trim().split('\n')[0]) && got.lang === 'en' && got.buttons.join() === 'share-export' && !/No change that the editor can do/.test(said),
        'ai251 H1: an empty answer to "' + question + '" should show the best menu item with Show me: ' + JSON.stringify({ got, said }));
    }
    // ---- H2: a made-up path becomes the real item, whole ----
    await ask('How do I test the animation?', `!!document.querySelector('.editor-assistant .ai-answer')`);
    const h2 = await evaluate(answerOf);
    check(h2 && /^Then press Animate › Play the slide to test\.$/.test(h2.text.split('\n')[0]) && h2.buttons[0] === 'play-slide', 'ai251 H2: "Slide › Play" should become Animate › Play the slide, the rest of the sentence kept: ' + JSON.stringify(h2));
    // ---- L1: Show me of a command only Share and export reaches opens its card ----
    await ask('How do I make a PowerPoint?', `!!document.querySelector('.editor-assistant .ai-show-me')`);
    const pptx = await evaluate(answerOf);
    if (pptx && pptx.buttons.includes('export-pptx')) {
      await evaluate(`document.querySelector('.editor-assistant .ai-show-me[data-ai-show-me="export-pptx"]').click(); 1`); await sleep(600);
      const card = await evaluate(`(c => c ? { card: c.dataset.card, marked: c.classList.contains('is-shown-me'), focus: c.contains(document.activeElement), pressed: c.querySelector('[data-choice="pptx"]')?.getAttribute('aria-pressed') } : null)(document.querySelector('.share-card.is-shown-me'))`);
      check(card && card.card === 'images' && card.focus && card.pressed === 'true', 'ai251 L1: Show me for PowerPoint should open Share and export at the Images card with PowerPoint chosen: ' + JSON.stringify(card));
      await press('Escape'); await sleep(500);
    } else check(false, 'ai251 L1: the PowerPoint answer should offer Show me for export-pptx: ' + JSON.stringify(pptx));
    // ---- H3 + feature: a shorter talk, worked out ----
    if (!await evaluate(`!!document.querySelector('.editor-assistant:not([hidden])')`)) await openPanel();
    for (const [request, line] of [['Make this talk 10 minutes shorter', /^15:00 → 5:00: leave out \S.* \(\d:\d\d\) and \S.* \(\d:\d\d\), the rest −\d+%\.$/], ['Maak de presentatie 3 minuten korter', /^15:00 → 12:00: leave out /], ['Rends la présentation plus courte de 3 minutes', /^15:00 → 12:00: leave out /]]) {
      await ask(request, `!!document.querySelector('.editor-assistant .ai-shorter')`);
      const card = await evaluate(`(c => c ? { line: c.querySelector('.ai-shorter-line').textContent, cut: c.querySelectorAll('.ai-shorter-part.is-cut').length, parts: c.querySelectorAll('.ai-shorter-bar')[0].children.length, apply: c.querySelector('[data-ai-shorter="apply"]')?.textContent, show: !!c.querySelector('[data-ai-shorter="show"]'), notes: [...c.querySelectorAll('.editor-note')].map(n => n.textContent), h: c.querySelector('button').getBoundingClientRect().height } : null)(document.querySelector('.editor-assistant .ai-shorter'))`);
      const own = /10 minutes/.test(request);   // (round 255: the sample's "5 min" version exists: its own slides stay, only their times change, no chapter is cut)
      check(card && (own ? /^\d+:\d\d → 5:00: no chapter is left out, every slide [+−]\d+%\.$/.test(card.line) && card.cut === 0 : line.test(card.line) && card.cut >= 1) && card.parts > 3 && card.h >= 24, 'ai251 feature: "' + request + '" should show the plan line and the strip with cuts hatched: ' + JSON.stringify(card));
      if (own) check(card && card.show && /“5 min” keeps its own \d+ slides: only their planned times change/.test(card.notes.join(' ')) && /Update “5 min”/.test(card.apply), 'ai251 feature: a version of 5 min exists: it should be named, keep its own slides, with Show me: ' + JSON.stringify(card));
    }
    const before = await evaluate(`(() => { const d = document.querySelector('.editor-canvas') && window.__deckCopyReceipt ? new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html') : null; return d ? { routes: d.getElementById('deck').getAttribute('data-routes'), estimates: [...d.querySelectorAll('#stage > section.scene')].map(s => s.getAttribute('data-name') + ':' + s.getAttribute('data-estimate')), count: d.querySelectorAll('#stage > section.scene').length } : null; })()`);
    await evaluate(`document.querySelector('.editor-assistant [data-ai-shorter="apply"]').focus(); document.querySelector('.editor-assistant [data-ai-shorter="apply"]').click(); 1`); await sleep(800);
    const after = await evaluate(`(() => { const d = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'), routes = JSON.parse(d.getElementById('deck').getAttribute('data-routes') || '[]'), version = routes.find(r => r.name === '12 min');
      const est = name => { const s = d.querySelector('#stage > section.scene[data-name="' + name + '"]'); return s ? Number(s.getAttribute('data-estimate')) || 0 : -1; };
      const times = version && version.times || {};
      return { names: routes.map(r => r.name), version, sum: version ? version.slides.reduce((t, n) => t + (n in times ? times[n] : est(n)), 0) : -1, timed: version ? version.slides.every(n => n in times) : false, count: d.querySelectorAll('#stage > section.scene').length,
        estimates: [...d.querySelectorAll('#stage > section.scene')].map(s => s.getAttribute('data-name') + ':' + s.getAttribute('data-estimate')), said: document.querySelector('.editor-assistant .ai-progress').textContent, focus: document.activeElement?.dataset?.aiShorter || '' }; })()`);
    check(after.version && after.version.minutes === 12 && after.timed && after.sum === 720 && after.count === before.count && !after.version.slides.includes('race') && /“12 min” is ready: \d+ slides, 12:00\. Ctrl\+Z takes it back\./.test(after.said) && after.focus === 'show',
      'ai251 feature: Apply should make the "12 min" version with exactly 12:00 of planned time of its own, no slide deleted, the keyboard on Show me: ' + JSON.stringify({ after, before: before && before.count }));
    check(before && JSON.stringify(after.estimates) === JSON.stringify(before.estimates), 'round 251 review: Apply of a shorter version changed the slides\' own planned times (the full talk and the other versions would get shorter too): ' + JSON.stringify(after.estimates.filter((e, i) => before && e !== before.estimates[i])));
    await evaluate(`document.querySelector('.editor-assistant [data-ai-shorter="show"]').click(); 1`); await waitFor(`!!document.querySelector('.editor-dialog .editor-routes') && /12 min/.test(document.querySelector('.editor-dialog .editor-routes [aria-selected="true"], .editor-dialog .editor-routes .is-selected, .editor-dialog .editor-routes [aria-current="true"]')?.textContent || '')`, Math.max(3 * 700, 2000)); await quiet(evaluate, 700);
    const shown = await evaluate(`!!document.querySelector('.editor-dialog .editor-routes') && /12 min/.test(document.querySelector('.editor-dialog .editor-routes [aria-selected="true"], .editor-dialog .editor-routes .is-selected, .editor-dialog .editor-routes [aria-current="true"]')?.textContent || '')`);
    check(shown, 'ai251 feature: Show me should open Talk versions at "12 min"');
    await press('Escape'); await sleep(500);
    await undo();
    const back = await evaluate(`(() => { const d = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'); return { routes: d.getElementById('deck').getAttribute('data-routes'), estimates: [...d.querySelectorAll('#stage > section.scene')].map(s => s.getAttribute('data-name') + ':' + s.getAttribute('data-estimate')) }; })()`);
    check(back.routes === before.routes && JSON.stringify(back.estimates) === JSON.stringify(before.estimates), 'ai251 feature: one Ctrl+Z should take the version and the planned times back: ' + JSON.stringify({ routes: back.routes, changed: back.estimates.filter((e, i) => e !== before.estimates[i]) }));
    // ---- M3: a translation and more ----
    if (!await evaluate(`!!document.querySelector('.editor-assistant:not([hidden])')`)) await openPanel();
    await evaluate(`location.hash = '#numbers'; 1`); await sleep(400);
    await ask('Translate the notes to German and make the title shorter', `!!document.querySelector('.editor-assistant [data-ai="apply"]') && [...document.querySelectorAll('.editor-assistant .ai-log li')].some(l => /Not done yet/.test(l.textContent))`);
    const m3 = await evaluate(`({ log: [...document.querySelectorAll('.editor-assistant .ai-log li')].map(l => l.textContent), field: document.querySelector('.editor-assistant textarea').value, rows: document.querySelectorAll('.editor-assistant .ai-row').length })`);
    check(m3.rows >= 1 && m3.log.some(text => /^Not done yet: “make the title shorter”\./.test(text)) && m3.field === 'make the title shorter', 'ai251 M3: the translation should come with a line about the rest, kept in the ask field: ' + JSON.stringify(m3));
    // ---- M4: a new slide after slide 3 ----
    await evaluate(`location.hash = '#title'; 1`); await sleep(400);
    const third = await evaluate(`[...document.querySelectorAll('#stage > section.scene')][2].getAttribute('data-name')`);
    await askNow('add a slide about pricing after slide 3');
    const row = await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-row')].map(r => r.innerText).join(' | ')`);
    check(/New slide \(statement\) after slide 3 “/.test(row), 'ai251 M4: the row should say where the new slide goes: ' + row.slice(0, 200));
    await evaluate(`document.querySelector('.editor-assistant [data-ai="apply"]').click(); 1`); await sleep(900);
    const placed = await evaluate(`(() => { const d = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'), all = [...d.querySelectorAll('#stage > section.scene')]; return { third: all[2].getAttribute('data-name'), fourth: all[3].querySelector('h1, h2')?.textContent.trim() }; })()`);
    check(placed.third === third && placed.fourth === 'Pricing', 'ai251 M4: the new slide should come right after slide 3: ' + JSON.stringify(placed));
    await undo();
    // ---- L1: on a phone, no Show me for the timeline (the phone menus leave it out) ----
    if (!await startEditor(390, 844, true, page, 'title')) { problems.push('ai251: the editor did not open on a phone'); return; }
    if (!await openPanel()) { problems.push('ai251: the AI assistant did not open on a phone'); return; }
    await ask('How do I use the timeline?', `!!document.querySelector('.editor-assistant .ai-answer')`);
    const phone = await evaluate(answerOf);
    check(phone && /View › Timeline/.test(phone.text) && !phone.buttons.includes('timeline'), 'ai251 L1: on a phone the timeline answer should have no Show me (the phone menus leave it out): ' + JSON.stringify(phone));
    await press('Escape'); await sleep(300);
  } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
}
