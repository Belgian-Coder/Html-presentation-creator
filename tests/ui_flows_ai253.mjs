// ui_flows part ai253 (round 253, AI / copies / skill): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai253 node tests/ui_flows.mjs).
//   Feature + A2: "Write speaker notes for every slide" with a stand-in model asks one slide at a time ("Slide 7 of 27"), lists 27 rows (the backup slide left out), the slides
//   that have notes unticked; Apply is one undo step and one Ctrl+Z takes every new note back. A1: "Maak van dia 4 een vergelijking" opens slide 4 and Change layout with the
//   search; "Make slide 28 more formal" opens slide 28. A3: "Maak de toon formeler" asks for rewrites only. A4 + A5: "Voeg een slotdia toe met een oproep tot actie" asks for a
//   new slide with the closing layouts only, the deck outline, and places it at the end before the backup slide. A6: a rewrite that loses "press P" fails its check.
//   A7: Send to the audience lists only what this deck keeps private, the notes first. A11: "Result:" in the row summary.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { sourceOf } from './helpers.mjs';

/** A stand-in Prompt API: notes for one slide name it; a rewrite drops "press P"; a closing slide; every prompt and its schema logged in window.__ai253Log. */
const FAKE_253 = `(() => {
  window.__deckTestHooks = true;
  window.__ai253Log = [];
  const answer = text => {
    const slide = /Slide \\d+ of \\d+ "([^"]+)"/.exec(text);
    if (slide && /Write the speaker notes for this slide only/.test(text)) return { message: '', answer: '', actions: [{ type: 'setNotes', text: 'Stand-in notes for ' + slide[1] + '.' }] };
    const request = (/Request[^:\\n]*: (.*)/.exec(text) || [0, ''])[1];
    if (/slotdia/i.test(request)) return { message: 'Een slotdia.', answer: '', actions: [{ type: 'addSlide', layout: 'thanks', title: 'Doe vandaag mee', texts: ['Probeer het zelf', 'Stel je vragen'] }] };
    if (/toon/i.test(request)) return { message: 'Formeler.', answer: '', actions: [{ type: 'rewrite', target: 't0', text: 'Een formelere titel' }] };
    if (/formal/i.test(request) || /lost/.test(text)) return { message: 'More formal.', answer: '', actions: [{ type: 'rewrite', target: 't1', text: 'Timer functionality' }] };
    return { message: '', answer: '', actions: [] };
  };
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {},
    prompt: (text, options = {}) => { window.__ai253Log.push({ text, schema: JSON.stringify(options.responseConstraint || null) }); return new Promise(done => setTimeout(() => done(JSON.stringify(answer(text))), 40)); } };
  window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
})(); 1`;

/** A backup slide with an instruction to keep: "press P". */
const SLIDE = `<section class="scene" data-name="timer253" data-title="Timer" data-backup data-estimate="20">
    <div class="content">
      <h2>The timer</h2>
      <p>And a timer: press P.</p>
    </div>
  </section>
  `;

/** The fixture: the shipped deck (27 slides, each with notes) with the notes of slides 2 to 11 taken out and the backup slide at the end. */
function fixtureOf(page, folder) {
  let text = readFileSync(page, 'utf8'), seen = 0;
  const end = text.indexOf('<!-- ==================== END OF THE SLIDES');
  text = text.slice(0, end).replace(/<aside class="speaker-notes"[\s\S]*?<\/aside>/g, notes => (++seen >= 2 && seen <= 11 ? '' : notes)) + SLIDE + text.slice(end);
  const file = join(folder, 'ai253.html');
  writeFileSync(file, text);
  return file;
}

/** The part, with the helpers of ui_flows.mjs. */
export async function ai253({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, folder, page }) {
  const file = fixtureOf(page, folder);
  const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_253 });
  /** Asks the panel and waits until `ready` (a page expression) holds. */
  const ask = async (text, ready, wait = 15000) => {
    await evaluate(`window.__ai253Log.length = 0; (t => { t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
    return waitFor(ready, wait);
  };
  const notesOf = `(() => { const d = new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'); return [...d.querySelectorAll('#stage > section.scene')].map(s => ({ name: s.dataset.name, notes: (s.querySelector(':scope > aside.speaker-notes') || {}).textContent?.replace(/\\s+/g, ' ').trim() || '' })); })()`;
  const undo = async () => { await evaluate(`document.activeElement && document.activeElement.blur(); 1`); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(900); };
  try {
    if (!await startEditor(1366, 900, false, file, 'title')) { problems.push('ai253: the editor did not open'); return; }
    // B198. Run the writing tools on real DOM nodes, including a drawing with its own title.
    const writing = await evaluate(`(() => {
      ${['aiNodePoint', 'aiRangeAt', 'AI_TEXT_SKIP', 'notesOf', 'escapeHtml', 'aiWriting', 'aiChangedRange', 'aiPlaceFormatting', 'aiDropEmptyFormatting', 'aiRewriteIn'].map(name => sourceOf(name)).join('\n')}
      const editorCanvas = { change: change => change() };
      const editorTools = { ${sourceOf('unmarkSample', '19-tools-style-picture.js')} };
      const editor = { edit: change => change() }, editorLayers = { refuses: () => false }, ui = String, showToast = () => {};
      const scene = document.implementation.createHTMLDocument().body.appendChild(document.createElement('section'));
      scene.className = 'scene';
      scene.innerHTML = '<h2 data-sample aria-label="Old">Old <svg><title>Icon</title></svg><br><span>title</span></h2><aside class="speaker-notes"><p data-sample>Tip</p><p>Keep</p></aside>';
      const ensureSpeakerNotes = () => scene.lastChild, deckLanguages = { translationOf: () => null };
      let translated, code = '';
      const editorLanguages = { code: () => code, writeTitle() {}, store: (notes, lang, html) => { translated = html; return true; } };
      const h = scene.firstChild, assistant = h.cloneNode(true);
      aiRewriteIn(assistant, 'New');
      const copy = scene.appendChild(h.cloneNode(true));
      aiWriting.replaceText({ host: copy, start: 0, end: copy.textContent.length, text: copy.textContent }, 'New', 'Rewrite');
      aiWriting.setTitle(scene, 'New', 'Heading');
      copy.remove();
      code = 'nl';
      aiWriting.setTitle(scene, 'Nieuw', 'Heading');
      const translatedTitle = translated;
      aiWriting.addNotes(scene, 'Extra', 'Notes');
      return { title: h.outerHTML, translatedTitle, translated, original: scene.lastChild.textContent, rewrite: copy.innerHTML, assistant: assistant.innerHTML };
    })()`);
    check(writing.title === '<h2 aria-label="New">New<svg><title>Icon</title></svg><br><span></span></h2>', 'B198 title keeps children and clears the sample mark: ' + writing.title);
    check(writing.translatedTitle === 'Nieuw<svg><title>Icon</title></svg><br><span></span>', 'B198 translated heading keeps its children: ' + writing.translatedTitle);
    for (const kind of ['rewrite', 'assistant']) check(writing[kind] === 'New<svg><title>Icon</title></svg><br><span></span>', 'B198 ' + kind + ' keeps heading children: ' + writing[kind]);
    check(writing.translated === '<p>Keep</p><p>Extra</p>' && writing.original === 'TipKeep', 'B198 translated notes omit starter tips: ' + writing.translated);
    if (!await openPanel()) { problems.push('ai253: the AI assistant did not open'); return; }
    // ---- Feature + A2: notes for every slide ----
    const before = await evaluate(notesOf);
    await evaluate(`window.__ai253Said = []; new MutationObserver(() => window.__ai253Said.push(document.querySelector('.editor-assistant .ai-progress').textContent)).observe(document.querySelector('.editor-assistant .ai-progress'), { childList: true, characterData: true, subtree: true }); 1`);
    const listed = await ask('Write speaker notes for every slide', `!!document.querySelector('.editor-assistant [data-ai="apply"]')`, 30000);
    const rows = await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-row')].map(r => ({ name: r.querySelector('.ai-row-name').textContent, checked: r.querySelector('[data-ai-pick]').checked, note: (r.querySelector('.ai-row-note') || {}).textContent || '', body: r.querySelector('.ai-row-body').textContent }))`);
    const said = await evaluate(`window.__ai253Said.join(' | ')`), prompts = await evaluate(`window.__ai253Log.map(l => l.text).filter(text => /Write the speaker notes for this slide only/.test(text))`);   // (round 254: a slide's notes that lose a fact are asked once more: only the first ask of each slide counts here)
    const withNotes = before.filter(slide => slide.name !== 'timer253' && slide.notes).length;
    check(listed && rows.length === 27 && prompts.length === 27 && /Writing notes: slide 7 of 27/.test(said) && rows.every((row, at) => row.name.startsWith('Notes of slide ' + (at + 1) + ':')) && !rows.some(row => /timer253/.test(row.body)),
      'ai253 feature: 27 rows (one per slide, the backup slide left out), asked one slide at a time with "Slide 7 of 27": ' + JSON.stringify({ listed, count: rows.length, prompts: prompts.length, said: said.slice(0, 300), first: rows[0] }));
    check(withNotes === 17 && rows.filter(row => !row.checked).length === 17 && rows.filter(row => !row.checked).every(row => /has notes already/.test(row.note)) && rows.filter(row => row.checked).length === 10,
      'ai253 A2: the 17 slides with notes start unticked and say why, the 10 without are ticked: ' + JSON.stringify({ withNotes, unticked: rows.filter(row => !row.checked).length, notes: rows.map(row => row.note).filter(Boolean).slice(0, 2) }));
    check(/The deck/.test(prompts[6] || '') && /Slide 7 of 27/.test(prompts[6] || '') && /about \d+ words/.test(prompts[6] || ''), 'ai253 feature (round 254: numbered as the talk is, the backup slide left out): each prompt has the deck outline, the slide and the words wanted: ' + (prompts[6] || '').slice(0, 400));
    await evaluate(`document.querySelector('.editor-assistant [data-ai="apply"]').click(); 1`); await sleep(900);
    const applied = await evaluate(notesOf);
    const changed = applied.filter((slide, at) => slide.notes !== before[at].notes);
    check(changed.length === 10 && changed.every(slide => slide.notes === 'Stand-in notes for ' + slide.name + '.') && before.filter(slide => slide.notes).every(slide => applied.find(other => other.name === slide.name).notes === slide.notes),
      'ai253 feature: Apply writes the 10 ticked slides\' notes and keeps the others: ' + JSON.stringify(changed.map(slide => slide.name + ': ' + slide.notes).slice(0, 4)));
    await undo();
    const back = await evaluate(notesOf);
    check(JSON.stringify(back) === JSON.stringify(before), 'ai253 feature: one Ctrl+Z takes every new note back: ' + JSON.stringify(back.filter((slide, at) => slide.notes !== before[at].notes).map(slide => slide.name)));
    // ---- A3: the tone is a rewrite ----
    await ask('Maak de toon formeler', `!!document.querySelector('.editor-assistant [data-ai="apply"]')`);
    const tone = await evaluate(`window.__ai253Log.map(l => JSON.parse(l.schema)).filter(Boolean).map(s => (s.properties.actions.items || s.properties.actions.prefixItems[0]).properties.type)`);
    check(tone.length && tone.every(type => JSON.stringify(type.enum || [type.const]) === '["rewrite"]'), 'ai253 A3: "Maak de toon formeler" asks for rewrites only, no click steps: ' + JSON.stringify(tone));
    // ---- A4 + A5: a closing slide ----
    await ask('Voeg een slotdia toe met een oproep tot actie', `!!document.querySelector('.editor-assistant [data-ai="apply"]')`);
    const closing = await evaluate(`({ log: window.__ai253Log.map(l => ({ text: l.text, layouts: (JSON.parse(l.schema).properties.actions.items || {}).properties?.layout?.enum, types: (JSON.parse(l.schema).properties.actions.items || {}).properties?.type?.enum })), rows: [...document.querySelectorAll('.editor-assistant .ai-row-name')].map(n => n.textContent) })`);
    const first = closing.log[0] || {};
    check(JSON.stringify(first.layouts) === '["thanks","title-bullets"]' && first.types && first.types.includes('addSlide') && !first.types.includes('addPoint') && /closes the talk/.test(first.text) && /The deck \(slide number/.test(first.text) && /after slide 27/.test(closing.rows.join()),
      'ai253 A4/A5: a closing slide asks for a new slide with the closing layouts only and the deck outline, and goes at the end before the backup slide: ' + JSON.stringify({ layouts: first.layouts, types: first.types, rows: closing.rows }));
    // ---- A1 and A6: a slide named by its number ----
    await ask('Make slide 28 more formal', `!!document.querySelector('.editor-assistant [data-ai="apply"]')`);
    const a6 = await evaluate(`({ slide: (document.querySelector('.editor-slide-list [aria-current="true"], .editor-slide-list .is-selected') || {}).textContent || '', log: [...document.querySelectorAll('.editor-assistant .ai-log li')].map(li => li.textContent), rows: [...document.querySelectorAll('.editor-assistant .ai-row')].map(r => ({ checked: r.querySelector('[data-ai-pick]').checked, note: (r.querySelector('.ai-row-note') || {}).textContent || '' })), asked: window.__ai253Log.map(l => l.text).join('\\n---\\n') })`);
    check(/Opened slide 28: The timer/.test(a6.log.join()) && /And a timer: press P\./.test(a6.asked) && /lost "P"/.test(a6.asked) && a6.rows.length === 1 && !a6.rows[0].checked && /lost/.test(a6.rows[0].note),
      'ai253 A1/A6: "slide 28" opens slide 28 and asks about its texts; a rewrite that loses "press P" is sent back and its row starts unticked: ' + JSON.stringify({ log: a6.log, rows: a6.rows, asked: a6.asked.slice(-300) }));
    await ask('Maak van dia 4 een vergelijking', `!!document.querySelector('.editor-dialog:not([hidden]) .layout-find')`);
    const a1 = await evaluate(`({ search: document.querySelector('.editor-dialog .layout-find').value, focus: document.activeElement === document.querySelector('.editor-dialog .layout-find'), first: [...document.querySelectorAll('.editor-dialog .layout-tile button[data-action="add-template"]')].filter(b => b.getClientRects().length).slice(0, 3).map(b => b.dataset.template), said: document.querySelector('.editor-assistant .ai-progress').textContent, asked: window.__ai253Log.length })`);
    check(a1.search === 'vergelijking' && a1.focus && a1.first.includes('template-compare') && /slide 4/.test(a1.said) && a1.asked === 0,
      'ai253 A1: "Maak van dia 4 een vergelijking" opens Change layout on slide 4 with the search "vergelijking" (compare among the first), and asks no model: ' + JSON.stringify(a1));
    await press('Escape'); await sleep(500);
    // ---- A7: Send to the audience lists only what this deck keeps private, the notes first ----
    await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(300);
    await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(900);
    const priv = await evaluate(`(document.querySelector('.share-card[data-card=audience] .share-facts .is-out') || {}).textContent || ''`);
    check(/^Stays private: the speaker notes/i.test(priv.trim()) && !/recording|transcript|\\+\\d+ more/i.test(priv), 'ai253 A7: Send to the audience names only what this deck holds, the notes first: ' + priv);
    await press('Escape'); await sleep(400);
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub });
  }
}
