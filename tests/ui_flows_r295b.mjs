// ui_flows part r295b (round 295 B, the AI assistant and Share and export review): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r295b node tests/ui_flows.mjs).
//   C1 no model: the first chip is never Hide this slide.   H1 "help": one list of chips (the "Try:" row folds), the screen reader sentence not shown twice.   G1 "Write me a poem about the sea" says it is a guess.
//   A1 "Add a slide" in English, Dutch and French opens the same + New slide window.   M1 a reopened panel starts in its last model state at once (no "Checking…" while the browser answers).
//   S1 a one-slide talk: no Hide chip, "Hide this slide" refused (the slide stays shown), "Delete slide 2" says "1 slide".
//   E1 Share and export: Save at once or Choose and save…; the Images badge follows its choice (PNG, PDF, PPTX); the Pictures window offers JPEG.   P1 a slides-only copy has no data-estimate or data-spotlight.
//   N1 New presentation: only the chosen starter has the accent ring.   U1 a link to a slide name the file lacks says so at start-up.
// The unit tests are tests/ai-295.test.mjs.
import { pathToFileURL } from 'node:url';

/** A stand-in Prompt API that stays 'downloadable' (no model set up); its answer comes after `window.__aiSlow` ms (0 by default). */
const FAKE_295 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: async () => JSON.stringify({ message: '', answer: '', actions: [] }) };
  window.LanguageModel = { availability: () => new Promise(done => setTimeout(() => done('downloadable'), Number(sessionStorage.getItem('r295-slow')) || 0)), create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r295b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  const { result: { identifier: added } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_295 });
  try {
    const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
    const card = `!!document.querySelector('.editor-assistant .ai-download-ask')`;
    const shown = selector => `(e => !!e && getComputedStyle(e).display !== 'none' && e.getClientRects().length > 0)(document.querySelector(${JSON.stringify(selector)}))`;
    const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
    const enter = () => evaluate(`document.querySelector('.editor-assistant textarea').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true, cancelable: true })); 1`);
    const ask = async text => { await waitFor(`!document.querySelector('.editor-assistant [data-ai="ask"]').disabled`, 8000); await type(text); await enter(); await sleep(700); };
    const notNow = async () => { await evaluate(`(c => { const b = c && c.querySelectorAll('.editor-buttons button')[1]; if (b) b.click(); })(document.querySelector('.editor-assistant .ai-download-ask')); 1`); await sleep(400); };
    const chips = () => evaluate(`[...document.querySelectorAll('.editor-assistant .ai-empty .ai-chip')].map(b => b.textContent)`);
    const closeDialogs = async () => { for (let i = 0; i < 3 && await evaluate(`!!document.querySelector('.editor-dialog:not([hidden])')`); i++) { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(400); } };

    if (!await startEditor(1440, 900, false, page, 'title')) { problems.push('r295b: the editor did not open'); return; }
    if (!await openPanel()) { problems.push('r295b: the AI assistant did not open'); return; }
    await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);

    // ---- C1: the first chip is never Hide ----
    const first = await chips();
    check(first.length >= 3 && first[0] !== 'Hide this slide' && first.includes('Hide this slide'), 'r295b C1: no model, the chips start with Hide this slide or lack it on a long talk: ' + JSON.stringify(first));

    // ---- H1: "help" shows one list of chips, its sentence once ----
    await ask('help');
    const help = await evaluate(`({ row: ${shown('.editor-assistant .ai-empty')}, line: document.querySelectorAll('.editor-assistant .ai-log .ai-chip').length, tries: [...document.querySelectorAll('.editor-assistant .ai-try, .editor-assistant .ai-log li > span')].filter(e => /^Try:/.test(e.textContent) && e.getClientRects().length).length, said: ${said} })`);
    check(!help.row && help.line >= 2 && help.tries === 1, 'r295b H1: "help" shows the Try chips twice, or none: ' + JSON.stringify(help));

    // ---- G1: a guess is said as a guess ----
    await ask('Write me a poem about the sea');
    await waitFor(`!!document.querySelector('.editor-assistant .ai-understood') || ${card}`, 8000);
    const guess = await evaluate(`({ label: document.querySelector('.editor-assistant .ai-understood-label')?.textContent || '', guess: !!document.querySelector('.editor-assistant .ai-understood.is-guess') })`);
    check(guess.guess && /^Not sure what you mean\. My guess:$/.test(guess.label), 'r295b G1: "Write me a poem about the sea" reads as an understood Rewrite: ' + JSON.stringify(guess));
    if (await evaluate(card)) {
      const wait = await evaluate(`(c => ({ smaller: c.querySelector('.ai-download-smaller')?.tagName || '', head: Math.round(document.querySelector('.editor-assistant .ai-model').getBoundingClientRect().height) }))(document.querySelector('.editor-assistant .ai-download-ask'))`);
      check(wait.smaller === 'BUTTON', 'r295b G1: the smaller model in the waiting card is no button: ' + JSON.stringify(wait));
      await notNow();
    }
    await ask('go to slide 2');
    const header = await evaluate(`(m => ({ height: Math.round(m.getBoundingClientRect().height), reason: ${shown('.editor-assistant .ai-model-reason')}, wanted: document.querySelector('.editor-assistant').classList.contains('is-model-wanted') }))(document.querySelector('.editor-assistant .ai-model'))`);
    check(!header.reason && !header.wanted && header.height < 60, 'r295b G1: after a model ask and an instant command the model header stays tall: ' + JSON.stringify(header));

    // ---- A1: "add a slide" in three languages opens the same window ----
    const added = [];
    for (const request of ['Add a slide', 'Voeg een dia toe', 'Ajoute une diapositive']) {
      if (!await evaluate(`!!document.querySelector('.editor-assistant:not([hidden])')`)) await openPanel();
      await ask(request); await sleep(500);
      added.push(await evaluate(`({ layouts: !!document.querySelector('.editor-dialog:not([hidden]) .layout-find'), card: ${card} })`));
      if (await evaluate(card)) await notNow();
      await closeDialogs();
    }
    check(added.every(each => each.layouts && !each.card), 'r295b A1: "add a slide" in en, nl and fr does not open the same + New slide window: ' + JSON.stringify(added));

    // ---- M1: the panel opens in its last model state at once ----
    if (await startEditor(1440, 900, false, page, 'title') && await evaluate(`sessionStorage.setItem('r295-slow', '4000'); localStorage.setItem('presentation-editor.ai-no-model', 'true'); 1`) && await openPanel()) {
      const early = await evaluate(`({ bare: document.querySelector('.editor-assistant').classList.contains('is-no-model'), chips: [...document.querySelectorAll('.editor-assistant .ai-empty .ai-chip')].map(b => b.textContent), state: document.querySelector('.editor-assistant .ai-model-state').textContent })`);
      check(early.bare && early.chips[0] === 'Add a timeline slide', 'r295b M1: a reopened panel waits for the model check before it shows its state and chips: ' + JSON.stringify(early));
    } else problems.push('r295b M1: the editor or the panel did not open');
    await evaluate(`sessionStorage.removeItem('r295-slow'); 1`);

    // ---- S1: a one-slide talk ----
    if (await startEditor(1440, 900, false, page, 'title')) {
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
      await evaluate(`document.querySelector('.editor-menubar-menu [data-command="new"]').click(); 1`); await sleep(1400);
      const rings = await evaluate(`[...document.querySelectorAll('.editor-dialog:not([hidden]) :is(.starter-tile, .new-how-card)')].map(e => ({ c: e.className.split(' ').slice(0, 3).join('.'), ring: getComputedStyle(e).borderTopWidth === '2px' }))`);
      check(rings.filter(each => each.ring).length === 1 && /starter-tile/.test(rings.find(each => each.ring)?.c || ''), 'r295b N1: New presentation shows more than one card as chosen: ' + JSON.stringify(rings.filter(each => each.ring)));
      await evaluate(`document.querySelector('.starter-tile.is-blank').click(); 1`); await sleep(600);
      await evaluate(`document.querySelector('.new-how-card.new-here').click(); 1`); await sleep(1500);
      await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor-dialog button')].find(x => /^(Replace|Start over|Yes)/i.test(x.textContent.trim()))); 1`); await sleep(1200);
      const count = await evaluate(`document.querySelectorAll('.editor-slide-list li').length`);
      if (count !== 1) problems.push('r295b S1: New presentation › Blank did not make a one-slide talk: ' + count);
      else if (await openPanel()) {
        await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000); await sleep(600);
        const one = await chips();
        check(one.length && !one.includes('Hide this slide'), 'r295b S1: a one-slide talk offers Hide this slide: ' + JSON.stringify(one));
        await ask('Hide this slide');
        const hid = await evaluate(`({ said: ${said}, log: document.querySelector('.editor-assistant .ai-log').textContent, })`);
        check(/no slide left to present/.test(hid.said + hid.log) && !/is hidden in the talk/.test(hid.said + hid.log), 'r295b S1: hiding the only slide is reported as done: ' + JSON.stringify(hid));
        await ask('Delete slide 2');
        const missing = await evaluate(`${said} + ' ' + document.querySelector('.editor-assistant .ai-log').textContent`);
        check(/has 1 slide\./.test(missing) && !/1 slides/.test(missing), 'r295b S1: "Delete slide 2" on a one-slide talk: ' + missing);
      } else problems.push('r295b S1: the AI assistant did not open');
    } else problems.push('r295b S1: the editor did not open');

    // ---- E1, P1: Share and export ----
    if (await startEditor(1440, 900, false, page, 'title')) {
      await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
      await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(900);
      await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(300);
      const go = id => `document.querySelector('.share-card[data-card="${id}"] [data-go]')?.textContent`;
      const labels = await evaluate(`({ audience: ${go('audience')}, feedback: ${go('feedback')}, colleague: ${go('colleague')}, images: ${go('images')}, reading: ${go('reading')}, elsewhere: ${go('elsewhere')} })`);
      check(labels.audience === 'Save audience copy' && labels.feedback === 'Save review copy' &&   // (round 298: Get feedback's button names what it saves)
         labels.colleague === 'Save' && labels.images === 'Choose and save…' && labels.reading === 'Choose and save…' && labels.elsewhere === 'Choose and save…', 'r295b E1: the Save buttons do not say which save at once: ' + JSON.stringify(labels));
      const badges = [];
      for (const choice of ['pictures', 'carousel', 'pptx']) { await evaluate(`document.querySelector('.share-card[data-card="images"] [data-choice="${choice}"]').click(); 1`); await sleep(200); badges.push(await evaluate(`document.querySelector('.share-card[data-card="images"] .share-pic b').textContent`)); }
      check(badges.join('|') === 'PNG|PDF|PPTX', 'r295b E1: the Images badge does not follow its choice: ' + badges.join('|'));
      await evaluate(`document.querySelector('.share-card[data-card="images"] [data-choice="pictures"]').click(); 1`); await sleep(200);
      await evaluate(`document.querySelector('.share-card[data-card="images"] [data-go]').click(); 1`); await sleep(1200);
      const format = await evaluate(`(s => s ? { options: [...s.options].map(o => o.value), note: document.querySelector('.editor-dialog:not([hidden]) .pic-type-note')?.textContent || '' } : null)(document.querySelector('.editor-dialog:not([hidden]) .pic-type'))`);
      check(format && format.options.join('|') === 'png|jpeg' && /large for e-mail/.test(format.note), 'r295b E1: the Pictures window has no smaller JPEG choice: ' + JSON.stringify(format));
      await closeDialogs();
      const copy = await evaluate(`(h => { const d = new DOMParser().parseFromString(h, 'text/html'); return { estimates: d.querySelectorAll('section.scene[data-estimate]').length, spotlight: d.getElementById('deck').hasAttribute('data-spotlight'), own: new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html').querySelectorAll('section.scene[data-estimate]').length }; })(window.__deckCopyReceipt({ withoutEditor: true, withoutPresenter: true, withoutNotes: true }).html)`);
      check(copy.estimates === 0 && !copy.spotlight && copy.own > 0, 'r295b P1: a slides-only copy keeps the planned seconds or the spotlight settings: ' + JSON.stringify(copy));
    } else problems.push('r295b E1: the editor did not open');

    // ---- U1: a link to a slide the file lacks ----
    await call('Page.navigate', { url: 'about:blank' }); await sleep(300);
    await call('Page.navigate', { url: pathToFileURL(page).href + '#no-such-slide' });
    await waitFor(`!!document.querySelector('#stage > section.scene.is-active')`, 60000);
    const toast = await waitFor(`[...document.querySelectorAll('.toast')].some(t => /No slide is named “no-such-slide”/.test(t.textContent))`, 4000);
    check(toast, 'r295b U1: a link to a missing slide starts at the first slide without a word');
    const spoken = await waitFor(`/No slide is named “no-such-slide”/.test((document.getElementById('srAnnouncer') || {}).textContent || '')`, 4000);
    check(spoken, 'r295b U1: the screen reader says the missing name too (the first slide does not cancel it)');
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added });
  }
}
