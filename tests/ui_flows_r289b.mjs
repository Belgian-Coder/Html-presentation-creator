// ui_flows part r289b (round 289, fixer B, the AI panel): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r289b node tests/ui_flows.mjs).
//   F1 a question that needs the model: the question is quoted above "Understood as", no seconds count while Download / Not now waits, the ask field stays in view (open since round 291, with the question);
//      Not now gives the field back with the question in it.
//   F2 "Make the font bigger" is no font refusal: Bigger text / Smaller text run at once without a model (nl and fr words too), 10% on the slide or the selected text, one undo step.
//   F5 "Shorten the notes of slide 3": the Understood as chip says Notes.   F4 the AI menu's internet note says "Some of these" only over more than one row.
//   F7 the On-device AI window is about 640 px wide, with Download under its sentence.
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** A stand-in Prompt API that stays 'downloadable': no model is set up. */
const FAKE_289 = `(() => {
  window.__deckTestHooks = true;
  const session = { inputQuota: 100000, measureInputUsage: async t => t.length / 4, clone: async () => session, destroy() {}, prompt: () => new Promise(done => setTimeout(() => done(JSON.stringify({ message: '', answer: '', actions: [] })), 40)) };
  window.LanguageModel = { availability: async () => 'downloadable', create: async () => session, params: async () => ({}) };
})(); 1`;

/** The part, with the helpers of ui_flows.mjs. */
export async function r289b({ call, evaluate, waitFor, sleep, check, problems, startEditor, openPanel, page }) {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_289 });
  const said = `document.querySelector('.editor-assistant .ai-progress').textContent`;
  const type = text => evaluate(`(t => { t.focus(); t.value = ${JSON.stringify(text)}; t.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.editor-assistant textarea')); 1`);
  const send = () => evaluate(`document.querySelector('.editor-assistant [data-ai="ask"]').click(); 1`);
  const ask = async text => { await waitFor(`!document.querySelector('.editor-assistant [data-ai="ask"]').disabled`, 8000); await type(text); await send(); };
  const notNow = async () => { await evaluate(`(b => b && b.click())([...document.querySelectorAll('.editor-assistant .ai-download-ask button')].find(b => b.textContent === 'Not now')); 1`); await waitFor(`!document.querySelector('.editor-assistant .ai-download-ask')`, 5000); await sleep(300); };
  const shot = name => (process.env.ASSISTANT_SHOTS ? call('Page.captureScreenshot', { format: 'png' }).then(r => writeFileSync(join(process.env.ASSISTANT_SHOTS, name), Buffer.from(r.result.data, 'base64'))) : null);
  if (!await startEditor(1366, 800, false, page, 'title')) { problems.push('r289b: the editor did not open'); return; }
  if (!await openPanel()) { problems.push('r289b: the AI assistant did not open'); return; }
  await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);

  // ---- F1: a question that needs the model, while Download / Not now waits ----
  const question = 'Rewrite this slide to be shorter';
  await ask(question);
  if (!await waitFor(`!!document.querySelector('.editor-assistant .ai-download-ask')`, 15000)) problems.push('r289b F1: no download question for a rewrite: ' + await evaluate(said));
  else {
    await sleep(4500, true);   // (the seconds would show from 3 s)
    const wait = await evaluate(`(p => { const items = [...p.querySelectorAll('.ai-log > li')], asked = p.querySelector('.ai-log .ai-asked'), understood = p.querySelector('.ai-log .ai-understood'), compose = p.querySelector('.ai-compose'), field = compose.querySelector('textarea'), note = compose.querySelector('.ai-wait'), elapsed = p.querySelector('.ai-elapsed'), r = compose.getBoundingClientRect(), f = field.getBoundingClientRect();
      return { asked: asked ? asked.textContent : '', askedFirst: !!asked && items.indexOf(asked) === 0 && (!understood || items.indexOf(understood) > items.indexOf(asked)), elapsed: elapsed.hidden ? '' : elapsed.textContent, compose: Math.round(r.height), field: Math.round(f.height), inView: f.bottom <= innerHeight + 1 && f.top >= 0, disabled: field.disabled, value: field.value, note: note && note.getClientRects().length ? note.textContent : '' }; })(document.querySelector('.editor-assistant'))`);
    await shot('r289b-wait.png');
    check(wait.askedFirst && wait.asked.includes(question), 'r289b F1: the question is not quoted at the top, above Understood as: ' + JSON.stringify(wait));
    check(!wait.elapsed, 'r289b F1: the seconds keep counting while Download / Not now waits: ' + JSON.stringify(wait));
    check(wait.compose > 40 && wait.field > 30 && wait.inView && !wait.disabled && wait.value === question && /Download or Not now/.test(wait.note), 'r289b F1: the ask field does not stay in view, open (round 291: a command that needs no model runs while the card waits), with the question and one line why: ' + JSON.stringify(wait));
    await notNow();
    const back = await evaluate(`(p => { const field = p.querySelector('.ai-compose textarea'); return { disabled: field.disabled, value: field.value, focused: document.activeElement === field, asked: !!p.querySelector('.ai-log .ai-asked'), ask: !p.querySelector('[data-ai="ask"]').disabled, note: (n => !!n && n.getClientRects().length > 0)(p.querySelector('.ai-wait')) }; })(document.querySelector('.editor-assistant'))`);
    check(!back.disabled && back.value === question && back.focused && back.ask && !back.note && !back.asked, 'r289b F1: Not now does not give back the ask field with the question in it: ' + JSON.stringify(back));
  }

  // ---- F5: the notes of a slide: the chip says Notes ----
  await ask('Shorten the notes of slide 3');
  if (await waitFor(`!!document.querySelector('.editor-assistant .ai-understood select[data-route-part="action"]')`, 15000)) {
    const action = await evaluate(`document.querySelector('.editor-assistant .ai-understood select[data-route-part="action"]').value`);
    check(action === 'notes', 'r289b F5: "Shorten the notes of slide 3" is understood as ' + action + ', not Notes');
  } else problems.push('r289b F5: no Understood as chips for "Shorten the notes of slide 3": ' + await evaluate(said));
  if (await waitFor(`!!document.querySelector('.editor-assistant .ai-download-ask')`, 8000)) await notNow();

  // ---- F2: Bigger text / Smaller text without a model, one undo step each ----
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-slide-list > li:first-child')); 1`); await sleep(800);
  const chosen = `(e => (e.getAttribute('data-text-size') || '').split(' ')[0] || e.style.fontSize || '')`;   // (the size as chosen, in % of the text's own size: Text size and A+ write it so)
  const sizes = `[...document.querySelectorAll('.editor-canvas section.scene :is(h1, h2, p, li)')].filter(e => e.textContent.trim()).map(${chosen})`;
  const before = await evaluate(sizes);
  for (const [request, size, words] of [['Make the font bigger', '110%', /10% bigger/], ['Maak de tekst kleiner', '', /10% smaller/], ['Texte plus grand', '110%', /10% bigger/]]) {
    await ask(request);
    await waitFor(`/10% (bigger|smaller)|as big or as small|I do not/.test(${said})`, 8000);
    const now = await evaluate(`({ said: ${said}, sizes: ${sizes}, card: !!document.querySelector('.editor-assistant .ai-download-ask'), undo: !!document.querySelector('.editor-assistant [data-ai-command-undo]') })`);
    check(words.test(now.said) && !now.card && now.undo, 'r289b F2: "' + request + '" was not done at once with Undo: ' + JSON.stringify(now));
    check(now.sizes.length && now.sizes.some(value => value === size) && now.sizes.every(value => value === size || !value), 'r289b F2: "' + request + '" did not make the slide\'s texts ' + (size || 'their own size') + ': ' + JSON.stringify(now.sizes));
  }
  await evaluate(`(b => b && b.click())(document.querySelector('.editor-assistant [data-ai-command-undo]')); 1`); await sleep(700);
  check(JSON.stringify(await evaluate(sizes)) === JSON.stringify(before), 'r289b F2: one Undo does not take "Texte plus grand" back in one step: ' + JSON.stringify({ before, after: await evaluate(sizes) }));
  // the selected text only
  const title = await evaluate(`(h => { if (!h) return null; const r = h.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })(document.querySelector('.editor-canvas section.scene h1, .editor-canvas section.scene h2'))`);
  if (title) {
    await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: title[0], y: title[1], button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: title[0], y: title[1], button: 'left', clickCount: 1 }); await sleep(600);
    await ask('Bigger text');
    await waitFor(`/10% bigger|as big/.test(${said})`, 8000);
    const picked = await evaluate(`({ said: ${said}, heading: ${chosen}(document.querySelector('.editor-canvas section.scene h1, .editor-canvas section.scene h2')), others: [...document.querySelectorAll('.editor-canvas section.scene :is(p, li)')].filter(e => e.textContent.trim()).map(${chosen}) })`);
    check(/selected text is 10% bigger/.test(picked.said) && picked.heading === '110%' && picked.others.every(value => !value), 'r289b F2: "Bigger text" with the title selected did not change only the title: ' + JSON.stringify(picked));
    await evaluate(`(b => b && b.click())(document.querySelector('.editor-assistant [data-ai-command-undo]')); 1`); await sleep(500);
  } else problems.push('r289b F2: the first slide has no title to select');

  // ---- G1, G6, G7: Bigger text on a slide with stats, taglines and a chart table; G2: a picture selected is no text ----
  if (await startEditor(1366, 800, false, page, 'numbers')) {
    if (!await openPanel()) { problems.push('r289b G1: the AI assistant did not open'); return; }
    await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);
    const skipped = '.speaker-notes, template, svg, script, style, code, pre, [data-fx-runtime], [data-no-edit], .qr-code, .slide-footer, [data-editor-drawing], .sr-only, figure.chart table';
    const scan = `(() => { const scene = document.querySelector('.editor-canvas section.scene'), own = e => [...e.childNodes].some(n => n.nodeType === 3 && /[\\p{L}\\p{N}]/u.test(n.nodeValue));
      const found = [...scene.querySelectorAll('*')].filter(e => !e.closest(${JSON.stringify(skipped)}) && own(e)), tops = found.filter(e => !found.some(o => o !== e && o.contains(e)));
      return { total: tops.length, grown: tops.filter(e => ((e.getAttribute('data-text-size') || '').split(' ')[0] || e.style.fontSize) === '110%').length, tables: [...scene.querySelectorAll('figure.chart :is(th, td)')].filter(e => e.style.fontSize).length, styles: [...scene.querySelectorAll('[style]')].map(e => e.getAttribute('style')).join('|') }; })()`;
    const base = await evaluate(scan);
    await ask('Bigger text');
    await waitFor(`/10% bigger|as big/.test(${said})`, 8000);
    const grown = await evaluate(scan);
    check(grown.total > 10 && grown.grown === grown.total && !grown.tables, 'r289b G1: "Bigger text" did not grow every text of the slide (stats, taglines, labels): ' + JSON.stringify({ base: base.total, grown }));
    await ask('Smaller text');
    await waitFor(`/10% smaller|as big/.test(${said})`, 8000);
    const back = await evaluate(scan);
    check(back.styles === base.styles && back.grown === 0, 'r289b G7: Bigger then Smaller text did not give the slide its own styles back: ' + JSON.stringify({ before: base.styles, after: back.styles }));
  } else problems.push('r289b G1: the editor did not open on #numbers');
  if (await startEditor(1366, 800, false, page, 'versions') && await openPanel()) {
    await waitFor(`document.querySelector('.editor-assistant').classList.contains('is-no-model')`, 8000);
    const frame = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })(document.querySelector('.editor-canvas section.scene .image-frame img'))`);
    if (frame) {
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: frame[0], y: frame[1], button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: frame[0], y: frame[1], button: 'left', clickCount: 1 }); await sleep(600);
      const styles = `[...document.querySelectorAll('.editor-canvas section.scene [style]')].map(e => e.getAttribute('style')).join('|')`, one = await evaluate(styles);
      await ask('Bigger text');
      await waitFor(`/Select a text|10% bigger|as big/.test(${said})`, 8000);
      check(/Select a text/.test(await evaluate(said)) && await evaluate(styles) === one, 'r289b G2: "Bigger text" with a picture selected changed the slide or did not ask for a text: ' + await evaluate(said));
    } else problems.push('r289b G2: no picture to select on #versions');
  } else problems.push('r289b G2: the editor did not open on #versions');

  // ---- F4: the AI menu's internet note (round 292: Simple menus end in a More… row, which shows the rest and needs no internet: not one of the AI rows) ----
  for (const menus of ['simple', 'full']) {
    if (!await startEditor(1366, 800, false, page, 'title', '', false, menus)) { problems.push('r289b F4: the editor did not open with the ' + menus + ' menus'); continue; }
    await evaluate(`document.querySelector('.editor-menubar [data-menu-id="ai"]').click(); 1`); await sleep(400);
    const menu = await evaluate(`(m => m && { rows: m.querySelectorAll('[data-command]:not([data-more])').length, note: (n => n ? n.textContent : '')(m.querySelector('.editor-menu-note.is-top')) })(document.querySelector('.editor-menubar-menu'))`);
    if (!menu) { problems.push('r289b F4: the AI menu did not open (' + menus + ')'); continue; }
    check(!(menu.rows < 2 && /^Some of these/.test(menu.note)) && !(menu.rows > 1 && /^This downloads/.test(menu.note)), 'r289b F4: the AI menu\'s note does not fit its rows (' + menus + '): ' + JSON.stringify(menu));
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300);
  }

  // ---- F7: the On-device AI window ----
  await evaluate(`document.querySelector('.editor-menubar [data-menu-id="ai"]').click(); 1`); await sleep(400);
  await evaluate(`(b => b && b.click())(document.querySelector('[data-command="ai-status"], [data-command="on-device-ai"]')); 1`);
  if (!await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .ai-box')`, 6000)) { problems.push('r289b F7: the On-device AI window did not open: ' + await evaluate(`[...document.querySelectorAll('.editor-menubar-menu [data-command]')].map(b => b.dataset.command).join()`)); return; }
  await waitFor(`!!document.querySelector('.editor-dialog .ai-plain-action button')`, 6000);
  const box = await evaluate(`(() => { const card = document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-card').getBoundingClientRect(), line = document.querySelector('.ai-plain-state').getBoundingClientRect(), button = document.querySelector('.ai-plain-action button'), b = button && button.getBoundingClientRect();
    return { width: Math.round(card.width), button: b ? { dx: Math.round(b.left - line.left), dy: Math.round(b.top - line.bottom) } : null }; })()`);
  await sleep(500); await shot('r289b-window.png');
  check(box.width >= 560 && box.width <= 680, 'r289b F7: the On-device AI window is not about 640 px wide: ' + JSON.stringify(box));
  check(box.button && Math.abs(box.button.dx) <= 4 && box.button.dy >= 0 && box.button.dy <= 16, 'r289b F7: Download is not right under its sentence: ' + JSON.stringify(box));
}
