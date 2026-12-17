// ui_flows part ai254 (round 254, AI / copies / skill): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai254 node tests/ui_flows.mjs).
//   A4-A7: "Write speaker notes for every slide" with a stand-in model that first writes stage directions: each prompt has the slide's numbers (the count-up 99), its notes now,
//   "Slide 7 of 27" (the talk's own numbers), the outline by slide headings; notes that are stage directions or lose "Press X" are asked once more, and the rows end up in the
//   first person with the keys kept. A11: Stop keeps "Stopped: notes for N of 27 slides.". Feature: "Understood as" chips (Slide · Action, New slide · At the end · closing),
//   keyboard and size; a changed chip asks again with that route and is kept for the same request. A1: "Make slide 5 a comparison" opens Change layout. A2: "the last slide".
//   A3: "Voeg aan het einde een dankdia toe" goes after the last slide. A9: "Delete slide 12" deletes it without the model (round 255), Undo brings it back.

/** A stand-in Prompt API: notes first as a stage direction, then (asked again) in the first person with the facts the check named; a closing slide; every prompt logged in window.__ai254Log. */
const FAKE_254 = `(() => {
  window.__deckTestHooks = true;
  window.__ai254Log = [];
  window.__ai254Slow = 40;
  let slide = '';
  const answer = text => {
    const named = /Slide \\d+ of \\d+ "([^"]+)"/.exec(text);
    if (named && /Write the speaker notes for this slide only/.test(text)) { slide = named[1]; return { message: '', answer: '', actions: [{ type: 'setNotes', text: 'Introduce the ' + slide + ' slide.' }] }; }
    if (/^Your notes/.test(text)) { const facts = [...text.matchAll(/"([^"]+)"/g)].map(found => found[1]); return { message: '', answer: '', actions: [{ type: 'setNotes', text: 'I walk you through ' + slide + '.' + (facts.length ? ' Remember: ' + facts.map(fact => 'press ' + fact).join(', ') + '.' : '') }] }; }
    const request = (/Request[^:\\n]*: (.*)/.exec(text) || [0, ''])[1];
    if (/dankdia|thank/i.test(request)) return { message: 'Een dankdia.', answer: '', actions: [{ type: 'addSlide', layout: 'thanks', title: 'Dank je wel', texts: ['Vragen?', 'hello@example.com'] }] };
    if (/shorter/i.test(request)) return { message: 'Shorter.', answer: '', actions: [{ type: 'rewrite', target: 't0', text: 'Thanks' }] };
    return { message: '', answer: '', actions: [] };
  };
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {},
    prompt: (text, options = {}) => { window.__ai254Log.push({ text, schema: JSON.stringify(options.responseConstraint || null) }); return new Promise((done, fail) => { const timer = setTimeout(() => done(JSON.stringify(answer(text))), window.__ai254Slow); if (options.signal) options.signal.addEventListener('abort', () => { clearTimeout(timer); fail(new DOMException('Stopped', 'AbortError')); }); }); } };
  window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function ai254({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, page }) {
  const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_254 });
  /** Asks the panel and waits until `ready` (a page expression) holds. */
  const ask = async (text, ready, wait = 15000) => {
    await evaluate(`window.__ai254Log.length = 0; (t => { t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
    return waitFor(ready, wait);
  };
  const status = () => evaluate(`document.querySelector('.editor-assistant .ai-progress').textContent`);
  const chips = `[...document.querySelectorAll('.editor-assistant .ai-understood select')].map(s => ({ part: s.dataset.routePart, value: s.value, shown: s.selectedOptions[0].textContent, label: s.getAttribute('aria-label'), height: Math.round(s.getBoundingClientRect().height), width: Math.round(s.getBoundingClientRect().width) }))`;
  const applyReady = `!!document.querySelector('.editor-assistant [data-ai="apply"]')`;
  try {
    if (!await startEditor(1366, 900, false, page, 'title')) { problems.push('ai254: the editor did not open'); return; }
    await evaluate(`localStorage.removeItem('presentation-deck.ai.routeFixes'); 1`);
    if (!await openPanel()) { problems.push('ai254: the AI assistant did not open'); return; }
    // ---- A4-A7: notes for every slide ----
    const listed = await ask('Write speaker notes for every slide', applyReady, 40000);
    const log = await evaluate(`window.__ai254Log.map(l => l.text)`), firsts = log.filter(text => /Write the speaker notes for this slide only/.test(text));
    const rows = await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-row')].map(r => r.querySelector('.ai-row-body').textContent)`);
    const numbers = firsts.find(text => /"numbers"/.test(text)) || '';
    check(listed && firsts.length === 27 && /Slide 7 of 27 /.test(firsts[6] || '') && !firsts.some(text => /of 28/.test(text)), 'ai254 A7: 27 slides, numbered as the talk is ("Slide 7 of 27"): ' + JSON.stringify({ listed, count: firsts.length, seventh: (/Slide 7 of \d+[^\n]*/.exec(firsts[6] || '') || [''])[0] }));
    const outline = (firsts[0] || '').split('\n\nSlide')[0], titles = outline.split('\n').filter(line => /^\d+\./.test(line));
    check(titles.length === 27 && new Set(titles.map(line => line.replace(/^\d+\.\s*\S+:?\s*/, '').replace(/\s*\(.*$/, ''))).size >= 20, 'ai254 A7: the outline names each slide by its heading, not its chapter six times over: ' + JSON.stringify(titles.slice(0, 8)));
    check(/- 100\b/.test(numbers) || /\b100\b[^\n]*layouts/.test(numbers), 'ai254 A4: the numbers slide\'s prompt has its count-up numbers (100 layouts): ' + numbers.split('Texts:')[1]?.slice(0, 300));
    const withOld = firsts.filter(text => /Notes now \(keep their facts, numbers and key presses\):/.test(text));
    check(withOld.length >= 10 && firsts.every(text => /in the first person/.test(text) && /Never write stage directions/.test(text)) && /It is the last slide: it closes the talk/.test(firsts[26] || ''),
      'ai254 A5/A6: prompts carry the notes now, ask for the first person, and the last slide closes the talk: ' + JSON.stringify({ withOld: withOld.length, last: (firsts[26] || '').slice(-500) }));
    const again = log.filter(text => /^Your notes/.test(text));
    const pressed = firsts.map(text => { const old = (text.split('Notes now (keep their facts, numbers and key presses):\n')[1] || '').split('\n\nRequest:')[0]; return [...old.matchAll(/(?<![\p{L}])[Pp]ress (\p{Lu})(?![\p{L}])/gu)].map(found => found[1]); });
    const keptKeys = pressed.every((keys, at) => keys.every(key => new RegExp('press ' + key + '\\b').test(rows[at] || '')));
    check(again.length === 27 && rows.length === 27 && rows.every(body => /I walk you through/.test(body) && !/Introduce the/.test(body)) && pressed.some(keys => keys.length) && keptKeys,
      'ai254 A5/A6: stage directions and lost keys are asked once more; every row is in the first person and keeps "press X": ' + JSON.stringify({ again: again.length, rows: rows.slice(0, 3), pressed: pressed.filter(keys => keys.length) }));
    // ---- A11: Stop keeps the count ----
    await evaluate(`window.__ai254Slow = 250; 1`);
    await ask('Write speaker notes for every slide', `/slide 4 of 27/.test(document.querySelector('.editor-assistant .ai-progress').textContent)`, 20000);
    await evaluate(`document.querySelector('.editor-assistant [data-ai="stop"]').click(); 1`);
    await waitFor(`!document.querySelector('.editor-assistant [data-ai="ask"]').disabled`, 8000); await sleep(400);
    check(/^Stopped: notes for \d+ of 27 slides\.$/.test(await status()), 'ai254 A11: Stop keeps the count of the notes done: ' + await status());
    await evaluate(`window.__ai254Slow = 40; 1`);
    // ---- A1 + feature: "Make slide 5 a comparison" opens Change layout; the chips say Slide 5 · Change layout → comparison ----
    await ask('Make slide 5 a comparison', `!!document.querySelector('.editor-dialog:not([hidden]) .layout-find')`);
    const a1 = await evaluate(`({ search: document.querySelector('.editor-dialog .layout-find').value, asked: window.__ai254Log.length })`);
    const dialogOpen = () => evaluate(`!!(f => f && f.getClientRects().length)(document.querySelector('.editor-dialog .layout-find'))`);
    for (let tries = 0; tries < 3 && await dialogOpen(); tries++) { await press('Escape'); await sleep(500); }   // (the first Esc may clear the search field)
    check(!await dialogOpen(), 'ai254 A1: Esc closes Change layout');
    const chips1 = await evaluate(chips), group = await evaluate(`(g => g && ({ role: g.getAttribute('role'), name: document.getElementById(g.getAttribute('aria-labelledby')).textContent }))(document.querySelector('.editor-assistant .ai-understood-chips'))`);
    check(a1.search === 'comparison' && a1.asked === 0 && JSON.stringify(chips1.map(chip => chip.value)) === '["5","layout"]' && chips1[1].shown === 'Change layout → comparison' && group && group.role === 'group' && group.name === 'Understood as' && chips1.every(chip => chip.label && chip.height >= 24 && chip.width >= 24),
      'ai254 A1/feature: "Make slide 5 a comparison" opens Change layout searched for comparison (no model) and says "Understood as: Slide 5 · Change layout → comparison" in named chips of 24 px or more: ' + JSON.stringify({ a1, chips1, group }));
    // ---- A2: the last slide ----
    await ask('Make the last slide shorter', applyReady);
    const a2 = await evaluate(`({ log: [...document.querySelectorAll('.editor-assistant .ai-log li')].map(li => li.textContent).join(' | '), chips: ${chips} })`);
    check(/Opened slide 27/.test(a2.log) && a2.chips[0] && a2.chips[0].value === 'last', 'ai254 A2: "the last slide" opens slide 27, the chip says Last slide: ' + JSON.stringify({ log: a2.log.slice(0, 200), chips: a2.chips.map(chip => chip.value) }));
    // ---- A3 + feature: a thank-you slide at the end; a corrected Place is asked again and kept ----
    await evaluate(`location.hash = '#title'; 1`); await sleep(400);
    await ask('Voeg aan het einde een dankdia toe', applyReady);
    const a3 = await evaluate(`({ rows: [...document.querySelectorAll('.editor-assistant .ai-row-name')].map(n => n.textContent), chips: ${chips}, tag: (document.querySelector('.editor-assistant .ai-understood-tag') || {}).textContent || '' })`);
    check(/after slide 27/.test(a3.rows.join()) && JSON.stringify(a3.chips.map(chip => chip.value)) === '["slide","end"]' && a3.tag === 'closing', 'ai254 A3/feature: "Voeg aan het einde een dankdia toe" is a new closing slide after slide 27, said as New slide · At the end · closing: ' + JSON.stringify(a3));
    await evaluate(`(s => { s.focus(); s.value = '3'; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.editor-assistant .ai-understood select[data-route-part="place"]')); 1`);
    await sleep(900);
    const waiting = await evaluate(`({ asked: window.__ai254Log.length, again: (b => !!b && !b.hidden && b.getClientRects().length > 0 && b.textContent)(document.querySelector('.editor-assistant .ai-understood [data-route-again]')), rows: [...document.querySelectorAll('.editor-assistant .ai-row-name')].map(n => n.textContent) })`);
    check(waiting.again === 'Ask again' && /after slide 27/.test(waiting.rows.join()), 'ai254 WCAG 3.2.2: a changed chip only shows Ask again; it asks nothing until Enter or the button: ' + JSON.stringify(waiting));
    await evaluate(`(s => s.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })))(document.querySelector('.editor-assistant .ai-understood select[data-route-part="place"]')); 1`);
    await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && [...document.querySelectorAll('.editor-assistant .ai-row-name')].some(n => /after slide 3\\b/.test(n.textContent))`, 15000);
    const fixed = await evaluate(`({ rows: [...document.querySelectorAll('.editor-assistant .ai-row-name')].map(n => n.textContent), chips: ${chips}, focus: document.activeElement && document.activeElement.dataset.routePart, active: document.activeElement && (document.activeElement.tagName + '.' + document.activeElement.className), kept: JSON.parse(localStorage.getItem('presentation-deck.ai.routeFixes') || '[]') })`);
    check(/after slide 3\b/.test(fixed.rows.join()) && fixed.chips[1] && fixed.chips[1].value === '3' && fixed.focus === 'place' && fixed.kept.length === 1 && fixed.kept[0].request === 'voeg aan het einde een dankdia toe',
      'ai254 feature: Place → After slide 3 asks again, the new slide goes after slide 3, the keyboard stays on the chip, the correction is kept: ' + JSON.stringify(fixed));
    await ask('Voeg aan het einde een dankdia toe', applyReady);
    const again2 = await evaluate(`({ rows: [...document.querySelectorAll('.editor-assistant .ai-row-name')].map(n => n.textContent), chips: ${chips} })`);
    check(/after slide 3\b/.test(again2.rows.join()) && again2.chips[1].value === '3', 'ai254 feature: the same request again uses the kept correction: ' + JSON.stringify(again2));
    await evaluate(`document.querySelector('.editor-assistant .ai-understood [data-route-forget]').click(); 1`);
    await waitFor(`!!document.querySelector('.editor-assistant [data-ai="apply"]') && [...document.querySelectorAll('.editor-assistant .ai-row-name')].some(n => /after slide 27\\b/.test(n.textContent))`, 15000);
    const forgot = await evaluate(`({ rows: [...document.querySelectorAll('.editor-assistant .ai-row-name')].map(n => n.textContent), kept: JSON.parse(localStorage.getItem('presentation-deck.ai.routeFixes') || '[]').length, other: localStorage.getItem('deck-ai.routeFixes') })`);
    check(/after slide 27\b/.test(forgot.rows.join()) && forgot.kept === 0 && forgot.other === null, 'ai254 final: Forget this correction asks again from the words and keeps nothing; corrections are kept per presentation: ' + JSON.stringify(forgot));
    await evaluate(`localStorage.removeItem('presentation-deck.ai.routeFixes'); 1`);
    // ---- A9 (round 255: a plain command): "Delete slide 12" deletes it without the model, one undo step, and the panel's Undo brings it back ----
    const count = await evaluate(`document.querySelectorAll('.editor-slide-list [data-index]').length`);
    await ask('Delete slide 12', `/^Deleted slide 12/.test(document.querySelector('.editor-assistant .ai-progress').textContent)`);
    const a9 = await evaluate(`({ said: document.querySelector('.editor-assistant .ai-progress').textContent, asked: window.__ai254Log.length, count: document.querySelectorAll('.editor-slide-list [data-index]').length })`);
    await evaluate(`document.querySelector('.editor-assistant [data-ai-command-undo]').click(); 1`); await sleep(400);
    const undone = await evaluate(`document.querySelectorAll('.editor-slide-list [data-index]').length`);
    check(a9.asked === 0 && a9.count === count - 1 && undone === count, 'ai254 A9 (round 255): "Delete slide 12" deletes it, asks no model, and Undo brings it back: ' + JSON.stringify({ a9, count, undone }));
  } finally {
    await evaluate(`localStorage.removeItem('presentation-deck.ai.routeFixes'); 1`).catch(() => {});
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub });
  }
}
