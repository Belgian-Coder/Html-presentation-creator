// ui_flows part ai250 (round 250, AI and copies): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=ai250 node tests/ui_flows.mjs).
//   Receipt: "What leaves with this copy" against the file editor.serialize writes with the same options, for every copy kind, on a deck with
//   languages, notes, production cues, comments, review ids, a rehearsal recording and a narration (A1, A4, A5, A13, A14).
//   AI: a made-up menu path in a French answer becomes the real one and gets Show me, which opens the menu at the item; a Dutch answer's real path
//   too (feature, A2); "Zet de titel van deze dia in het Frans" translates the title only (A3); a "Sprekersnotities:" label is taken off (A15).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** A stand-in model that answers the round's questions, and a stand-in translator. */
const FAKE_250 = `(() => {
  window.__deckTestHooks = true;   // (round 252: the page installs window.__deckCopyReceipt only for a test)
  const ask = text => (/Request[^:\\n]*: (.*)/s.exec(text) || [0, text])[1];
  const answer = text => /diapositive/i.test(ask(text)) ? { message: 'Voilà.', answer: 'Choisissez Fichier › Ajouter une diapositive.', actions: [] }
    : /delen/i.test(ask(text)) ? { message: 'Zo deel je.', answer: 'Kies File › Share and export… en kies daar hoe je deelt.', actions: [] }
    : /notes|notities/i.test(ask(text)) ? { message: 'Notities.', answer: '', actions: [{ type: 'setNotes', text: 'Sprekersnotities: Begin met de kosten van vorig jaar.' }] } : { message: '', answer: '', actions: [] };
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: text => Promise.resolve(JSON.stringify(answer(text))) };
  window.LanguageModel = { availability: async () => 'available', create: async () => session, params: async () => ({}) };
  window.Translator = { availability: async () => 'available', create: async o => ({ translate: text => Promise.resolve(text.split(' ').map(w => /[<>{}]/.test(w) ? w : o.targetLanguage + '_' + w).join(' ')), destroy() {} }) };
})(); 1`;

/** The deck with every private part a copy may leave out: a rehearsal recording, production cues, a comment, a review id and a narration (besides the notes and two languages it has). */
function fixtureOf(page, folder) {
  let text = readFileSync(page, 'utf8');
  const sound = 'data:audio/webm;base64,GkXfo0AgQoaBAUL3gQFC8oEEQvOBCEKChHdlYm1Ch4ECQoWBAhhTgGc=';
  text = text.replace('<div class="deck" id="deck" ', `<div class="deck" id="deck" data-rehearsal-audio='[{"id":"r1","asset":"audio/rehearsal-r1.webm","at":1,"ms":1000,"size":40,"cues":[]}]' `);
  text = text.replace('<script type="application/json" id="deckAssets">\n{\n', `<script type="application/json" id="deckAssets">\n{\n  "audio/rehearsal-r1.webm": "${sound}",\n  "audio/narration-numbers.webm": "${sound}",\n`);
  text = text.replace('<section class="scene" data-name="numbers" ', '<section class="scene" data-name="numbers" data-cues="Sound: intro music | at start" data-editor-note="[Ann] check the numbers" data-rid="r9" data-narration="audio/narration-numbers.webm" data-narration-length="1" ');
  const at = text.indexOf('<section class="scene" data-name="numbers" '), end = text.indexOf('</section>', at);
  text = text.slice(0, at) + text.slice(at, end).replace(/<(h[12])([^>]*?) data-tr-fr="[^"]*"/g, '<$1$2') + text.slice(end);   // (its heading not in French yet: A3 translates it)
  const file = join(folder, 'receipt250.html');
  writeFileSync(file, text);
  return file;
}

/** The facts of a written file that the receipt speaks about (in the page: DOMParser). */
const FACTS = `(html => { const d = new DOMParser().parseFromString(html, 'text/html'), stage = d.getElementById('stage'), deckEl = d.getElementById('deck');
  const assets = (b => { try { return Object.keys(JSON.parse(b ? b.textContent : '{}')).length; } catch (e) { return -1; } })(d.getElementById('deckAssets'));
  const themes = (b => { try { return Object.keys(JSON.parse(b.textContent).themes || {}).length; } catch (e) { return -1; } })(d.getElementById('deckThemes'));
  const langs = (() => { try { return JSON.parse(deckEl.getAttribute('data-languages') || '[]').map(e => e.code); } catch (e) { return []; } })();
  const trs = [...stage.querySelectorAll('*')].filter(e => [...e.attributes].some(a => /^data-tr-/.test(a.name))).length;
  return { slides: stage.querySelectorAll(':scope > section.scene').length, assets, themes, lang: (d.documentElement.getAttribute('lang') || '').toLowerCase(), opens: deckEl.getAttribute('data-open-language') || '', langs, trs,
    notes: stage.querySelectorAll('section.scene > aside.speaker-notes').length, transcripts: stage.querySelectorAll('section.scene[data-transcript]').length, cues: stage.querySelectorAll('[data-cues]').length,
    comments: stage.querySelectorAll('[data-editor-note]').length, rids: d.querySelectorAll('#stage [data-rid]').length, recordings: deckEl.hasAttribute('data-rehearsal-audio') ? 1 : 0, narration: stage.querySelectorAll('[data-narration]').length,
    layouts: d.querySelectorAll('template#slideTemplates').length, editor: /EDITOR-ONLY-START/.test(html) };
})`;

export async function ai250({ call, evaluate, waitFor, sleep, press, check, problems, startEditor, openPanel, askNow, folder, page }) {
  const file = fixtureOf(page, folder);
  const { result: { identifier: stub } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_250 });
  try {
    if (!await startEditor(1366, 900, false, file, 'numbers')) { problems.push('ai250: the editor did not open'); return; }
    // ---- the receipt against the written file, every copy kind ----
    const KINDS = [
      ['view', { withoutEditor: true }], ['share card (audience, slides only)', { withoutEditor: true, withoutPresenter: true, withoutNotes: true }], ['no presenter', { withoutPresenter: true }],
      ['review', { review: true }], ['narrated', { narrated: true, notesTranscript: true }], ['slides only', { withoutNotes: true, scope: { names: ['title', 'numbers', 'what-if'] } }],
      ['one language (nl, edit)', { language: 'nl' }], ['one language (fr, view)', { language: 'fr', withoutEditor: true }], ['show pack', { withoutEditor: true, showPack: true, openLanguage: 'nl' }], ['save as', { newFile: true }],
    ];
    const own = JSON.parse(await evaluate(`JSON.stringify(${FACTS}(window.__deckCopyReceipt({}).own))`));
    check(own.cues && own.comments && own.rids && own.recordings && own.narration && own.trs > 100 && own.langs.length === 2 && own.themes > 2, 'ai250: the fixture should hold every private part: ' + JSON.stringify(own));
    for (const [name, options] of KINDS) {
      const got = JSON.parse(await evaluate(`(r => JSON.stringify({ receipt: r.receipt, text: r.text, facts: ${FACTS}(r.html) }))(window.__deckCopyReceipt(${JSON.stringify(options)}))`));
      const { receipt, facts } = got, text = got.text.replace(/&#39;/g, "'"), out = Object.fromEntries(receipt.out.map(item => [item.key, item]));
      const says = key => !!out['copy.receipt.' + key], wrong = [];
      const lost = (key, had, has) => { if (says(key) !== (had > 0 && !has)) wrong.push(key + (says(key) ? ' is said, but the file keeps it' : ' left the file, but the receipt does not say so')); };
      if (receipt.slides.length !== facts.slides) wrong.push('slides ' + receipt.slides.length + ' vs ' + facts.slides);
      if (receipt.files.kept !== facts.assets) wrong.push('files ' + receipt.files.kept + ' vs ' + facts.assets);
      const codes = facts.langs.length || !facts.lang ? [facts.lang].concat(facts.langs) : [facts.lang];
      if (receipt.codes.join() !== codes.join()) wrong.push('languages ' + receipt.codes + ' vs ' + codes);
      if (receipt.opensCode !== (facts.opens || facts.lang)) wrong.push('opens ' + receipt.opensCode + ' vs ' + (facts.opens || facts.lang));
      if (receipt.slides.some(slide => slide.lang !== receipt.opensCode)) wrong.push('slide titles not in the language it opens in (A14)');
      lost('recordings', own.recordings, facts.recordings); lost('cues', own.cues, facts.cues); lost('comments', own.comments, facts.comments); lost('narration', own.narration, facts.narration);
      lost('translations', own.trs, facts.trs);   // (A1: a language baked in)
      lost('themes', own.themes, facts.themes === own.themes);   // (A4: the other themes of a copy for others)
      if (says('reviewIds') !== (own.rids > 0 && !facts.rids)) wrong.push('review ids');
      if (out['copy.receipt.reviewIds'] && out['copy.receipt.reviewIds'].own) wrong.push('review ids should be one of the editor\'s own parts (A5)');
      const notesGone = own.notes > 0 && facts.notes === 0;
      if (notesGone !== (says('notes') || receipt.transcripts > 0)) wrong.push('notes: the file has ' + facts.notes + ', the receipt says ' + JSON.stringify(out['copy.receipt.notes'] || null));
      if (receipt.transcripts !== (options.narrated ? facts.transcripts : 0)) wrong.push('transcripts kept ' + receipt.transcripts + ' vs ' + facts.transcripts + ' (A13)');
      if (out['copy.receipt.notes'] && out['copy.receipt.notes'].count + receipt.transcripts > receipt.slides.length) wrong.push('notes counted on more slides than the copy has');
      if (says('themes') && out['copy.receipt.themes'].count !== own.themes - facts.themes) wrong.push('themes ' + out['copy.receipt.themes'].count + ' vs ' + (own.themes - facts.themes));
      if (/Nothing is left out/.test(text) && receipt.out.length) wrong.push('"Nothing is left out" with lines left out');
      if (/interface texts|machine-translation marks|lines about the editor|speaker names and note steps|review ids/.test(text)) wrong.push('internal parts named (A5): ' + text.replace(/<[^>]+>/g, ' ').slice(0, 300));
      if (!facts.editor && receipt.out.some(item => !item.own) !== /the editor's own parts/.test(text)) wrong.push('the editor\'s own parts not said');
      check(!wrong.length, 'ai250 receipt (' + name + '): ' + wrong.join('; ') + ' ' + JSON.stringify({ out: receipt.out, facts }));
    }
    // A14: with the canvas in Dutch, Save as opens in English and lists the English titles; a copy for others opens in Dutch and lists the Dutch ones
    const titles = options => evaluate(`(r => JSON.stringify({ titles: r.slides.map(s => s.title), langs: [...new Set(r.slides.map(s => s.lang))], opens: r.opensCode }))(window.__deckCopyReceipt(${JSON.stringify(options)}).receipt)`).then(JSON.parse);
    const english = await titles({ newFile: true });
    const pick = async value => { await evaluate(`document.querySelector('.editor-lang-button').click(); 1`); await sleep(400); await evaluate(`(b => b && b.click())([...document.querySelectorAll('[data-action="pick-language"]')].find(b => b.dataset.value === ${JSON.stringify(value)})); 1`); await sleep(1200); };
    await pick('nl');
    const saveAs = await titles({ newFile: true }), view = await titles({ withoutEditor: true });
    check(JSON.stringify(saveAs) === JSON.stringify(english) && saveAs.opens === 'en' && view.opens === 'nl' && view.langs.join() === 'nl' && view.titles.join('|') !== english.titles.join('|'),
      'ai250 A14: with the canvas in Dutch, Save as should list the English titles (it opens in English), a copy for others the Dutch ones: ' + JSON.stringify({ english: english.titles.slice(0, 5), saveAs: saveAs.titles.slice(0, 5), view: view.titles.slice(0, 5), opens: [saveAs.opens, view.opens] }));
    await pick('');
    // ---- the AI assistant ----
    if (!await openPanel()) { problems.push('ai250: the AI assistant did not open'); return; }
    // feature + A2: a French question, a made-up path: the real one, with Show me
    await askNow('Comment ajouter une diapositive ?');
    await waitFor(`!!document.querySelector('.editor-assistant .ai-answer')`, 10000);
    const fr = await evaluate(`(a => a ? { text: a.innerText, buttons: [...a.querySelectorAll('.ai-show-me')].map(b => ({ text: b.textContent, id: b.dataset.aiShowMe, lang: b.lang, h: b.getBoundingClientRect().height })) } : null)(document.querySelector('.editor-assistant .ai-answer'))`);
    check(fr && !/Fichier ›/.test(fr.text) && /Slide › Add a slide/.test(fr.text) && fr.buttons.length === 1 && fr.buttons[0].id === 'add-slide' && fr.buttons[0].lang === 'en' && fr.buttons[0].h >= 24,
      'ai250 A2/feature: a made-up menu path ("Fichier › Ajouter une diapositive") should become Slide › Add a slide with one Show me button: ' + JSON.stringify(fr));
    if (fr && fr.buttons.length) {
      await evaluate(`document.querySelector('.editor-assistant .ai-show-me').click(); 1`); await sleep(400);
      const shown = await evaluate(`(f => ({ command: f && f.dataset.command, marked: !!f && f.classList.contains('is-shown-me'), menu: document.querySelector('.editor-menubar [aria-expanded="true"]')?.dataset.menuId || '' }))(document.activeElement)`);
      await sleep(2200);
      const later = await evaluate(`!!document.querySelector('.editor-menu .is-shown-me')`);
      check(shown.command === 'add-slide' && shown.marked && shown.menu === 'slide' && !later, 'ai250 feature: Show me should open the Slide menu with the keyboard on Add a slide, marked for 2 s: ' + JSON.stringify({ shown, later }));
      await press('Escape'); await sleep(400);
    }
    // a Dutch question with a real path: Show me opens File at Share and export…
    await askNow("Hoe kan ik mijn dia's delen?");
    await waitFor(`!!document.querySelector('.editor-assistant .ai-show-me')`, 10000);
    const nl = await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-show-me')].map(b => b.dataset.aiShowMe)`);
    check(nl.join() === 'share-export', 'ai250 feature: "dia\'s delen" should offer Show me for File › Share and export…: ' + JSON.stringify(nl));
    if (nl.length) {
      await evaluate(`document.querySelector('.editor-assistant .ai-show-me').focus(); 1`);
      for (const type of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) });
      await sleep(400);
      const focus = await evaluate(`document.activeElement && document.activeElement.dataset.command`);
      check(focus === 'share-export', 'ai250 feature: Enter on Show me should put the keyboard on Share and export… in the File menu: ' + focus);
      await press('Escape'); await sleep(400);
    }
    // A3: a translation of the title, asked in Dutch, is a translation of the title only (no English rewrite)
    await evaluate(`location.hash = '#numbers'; 1`); await sleep(300);
    await askNow('Zet de titel van deze dia in het Frans');
    const tr = await evaluate(`({ said: document.querySelector('.editor-assistant .ai-progress')?.textContent, rows: [...document.querySelectorAll('.editor-assistant .ai-row')].map(r => ({ text: r.innerText.slice(0, 200), on: r.querySelector('input')?.checked })) })`);
    check(tr.rows.length === 1 && /fr_/.test(tr.rows[0].text) && tr.rows[0].on && !/fr_.*\n.*fr_.*\n.*fr_/s.test(tr.rows[0].text), 'ai250 A3: "Zet de titel van deze dia in het Frans" should propose the French title only: ' + JSON.stringify(tr));
    await evaluate(`document.querySelector('.editor-assistant [data-ai="stop"]')?.click(); 1`);
    // A15: notes without a "Sprekersnotities:" label
    await askNow('Schrijf sprekersnotities voor deze dia');
    const notes = await evaluate(`[...document.querySelectorAll('.editor-assistant .ai-row')].map(r => r.innerText).join(' | ')`);
    check(/Begin met de kosten/.test(notes) && !/Sprekersnotities:/.test(notes), 'ai250 A15: the notes should lose the "Sprekersnotities:" label: ' + notes.slice(0, 300));
    await press('Escape'); await sleep(300);
  } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); }
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
}
