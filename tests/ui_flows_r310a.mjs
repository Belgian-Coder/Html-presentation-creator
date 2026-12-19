// ui_flows part r310a (round 310 A, the files the product writes): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r310a node tests/ui_flows.mjs).
//   F1 Share and export on "All slides": the Carousel window starts on All slides (never the shorter "5 min"), and so does Pictures, whose Format note says what the slides come to.
//   F2 Reading version: a chapter slide reads as its heading, without its big "01".
//   F3 A print copy (#print-handout, #print-lines, #print-pdf) is named <stem>-handout / -lines / -slides when it prints (start-up gave the tab the deck's title first);
//      the handout's slide is centred and about 63% of the page width, and its notes leave out "Press →", "Swipe left" and "Click three times".
// The unit tests are tests/r310a.test.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r310a({ call, evaluate, waitFor, sleep, check, problems, startEditor, folder, page }) {
  const catchAll = `(() => { window.__r310Files = {}; window.showSaveFilePicker = undefined; const mk = URL.createObjectURL.bind(URL), blobs = {};
    URL.createObjectURL = b => { const u = mk(b); blobs[u] = b; return u; };
    const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__r310Files[this.download] = blobs[this.href] || null; else click.call(this); };
    return 1; })()`;
  const closeDialog = async () => { await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-close, .editor-dialog:not([hidden]) [data-close]')?.click(); 1`); await sleep(400); };
  const openShare = async () => {
    await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(900);
    await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(300);
  };
  const goCard = async (card, choice) => {
    await openShare();
    await evaluate(`(r => r && r.click())(document.querySelector('.share-scope-radio[value=""]')); 1`); await sleep(250);   // (the bar on All slides)
    if (choice) { await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-choice="${choice}"]').click(); 1`); await sleep(250); }
    await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-go]').click(); 1`); await sleep(1000);
  };
  const scopeOf = `(d => d && { value: (d.querySelector('input[name="scope"]:checked') || {}).value, count: (d.querySelector('.scope-count') || {}).textContent || '' })(document.querySelector('.editor-dialog:not([hidden])'))`;

  if (!await startEditor(1600, 900, false)) { problems.push('r310a: the editor did not open'); return; }
  await evaluate(catchAll);
  const total = await evaluate(`document.querySelectorAll('#stage > section.scene:not([data-backup])').length`);
  const versions = await evaluate(`(document.getElementById('deck').getAttribute('data-routes') || '').includes('"id"')`);
  check(versions && total > 20, 'r310a: the sample deck no longer has a talk version and more than 20 slides, F1 tests nothing: ' + JSON.stringify({ versions, total }));

  // ---- F1: Carousel and Pictures follow "All slides" ----
  await goCard('images', 'carousel');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .carousel-go')`, 5000)) {
    const carousel = await evaluate(scopeOf);
    check(carousel && carousel.value === '' && new RegExp('\\b' + total + '\\b').test(carousel.count), 'r310a F1: the Carousel window does not start on All slides chosen in Share and export: ' + JSON.stringify({ carousel, total }));
  } else problems.push('r310a F1: the Carousel window did not open');
  await closeDialog();
  await goCard('images', 'pictures');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .pic-go')`, 5000)) {
    const pictures = await evaluate(`Object.assign(${scopeOf}, { note: document.querySelector('.editor-dialog:not([hidden]) .pic-type-note').textContent })`);
    check(pictures && pictures.value === '' && new RegExp('These ' + total + ' slides: about \\d+ MB as PNG, about [\\d.,]+ MB as JPEG').test(pictures.note) && /large for e-mail/.test(pictures.note), 'r310a F1: the Pictures window does not start on All slides or its Format note gives no size: ' + JSON.stringify({ pictures, total }));
  } else problems.push('r310a F1: the Pictures window did not open');
  await closeDialog();

  // ---- F2: the reading version reads a chapter slide without its "01" ----
  await goCard('reading', 'plain');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .reading-save')`, 5000)) {
    await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .reading-save').click(); 1`);
    const named = `Object.keys(window.__r310Files).find(name => /-reading\\.html$/.test(name) && window.__r310Files[name])`;
    if (await waitFor(`!!(${named})`, 60000)) {
      const reading = await evaluate(`(async () => { const d = new DOMParser().parseFromString(await window.__r310Files[${named}].text(), 'text/html');
        const heads = [...d.querySelectorAll('h2, h3')].filter(h => /Layouts that move|Present it|Share it/.test(h.textContent));
        const box = h => h.closest('section, article') || h.parentElement;
        return { found: heads.length, stray: heads.map(h => [...box(h).querySelectorAll('p, div, li, span')].filter(e => /^\\s*0[1-9]\\s*$/.test(e.textContent)).length).reduce((a, b) => a + b, 0) }; })()`);
      check(reading && reading.found >= 3 && reading.stray === 0, 'r310a F2: a chapter slide of the reading version still reads its big "01": ' + JSON.stringify(reading));
    } else problems.push('r310a F2: no reading version was made');
  } else problems.push('r310a F2: the reading version window did not open');
  await closeDialog();

  // ---- F3: a print copy names its PDF; the handout's layout and notes ----
  const copy = join(folder, 'print310.html');
  writeFileSync(copy, readFileSync(page, 'utf8').replace('<div class="deck" id="deck"', '<div class="deck" id="deck" data-preview-copy="Talk-Q4"'));
  const { identifier } = await call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__printed = 0; window.print = function () { window.__printed++; window.__printTitle = document.title; };' });
  try {
    for (const [hash, name] of [['#print-handout?white=1', 'Talk-Q4-handout'], ['#print-lines?white=1', 'Talk-Q4-lines'], ['#print-pdf?white=0', 'Talk-Q4-slides']]) {
      await call('Page.navigate', { url: 'about:blank' }); await sleep(200);
      await call('Page.navigate', { url: pathToFileURL(copy).href + hash });
      if (!await waitFor('window.__printed > 0', 40000)) { problems.push('r310a F3: the print copy at ' + hash + ' did not print'); continue; }
      const title = await evaluate('window.__printTitle');
      check(title === name, 'r310a F3: the print copy at ' + hash + ' offers the PDF name ' + JSON.stringify(title) + ', not ' + name);
      if (name !== 'Talk-Q4-handout') continue;
      await call('Emulation.setEmulatedMedia', { media: 'print' }); await sleep(300);
      const layout = await evaluate(`(() => { const pages = [...document.querySelectorAll('.print-pages .print-page')].filter(p => p.querySelector('.print-slide'));
        const shapes = pages.slice(0, 4).map(p => { const page = p.getBoundingClientRect(), slide = p.querySelector('.print-slide').getBoundingClientRect(); return { mm: Math.round(slide.width * 25.4 / 96), centred: Math.abs((slide.left - page.left) - (page.right - slide.right)) < 2 }; });
        const lines = [...document.querySelectorAll('.print-pages .print-notes :is(p, li)')].map(n => n.textContent.trim());
        return { shapes, directions: lines.filter(line => /^(Press →|Swipe left|Click three times|No click needed)/.test(line)), notes: lines.join(' ').length, size: getComputedStyle(document.querySelector('.print-notes')).fontSize }; })()`);
      await call('Emulation.setEmulatedMedia', { media: '' });
      check(layout && layout.shapes.length === 4 && layout.shapes.every(s => s.centred && s.mm === 120), 'r310a F3: the handout\'s slide is not centred at 120 mm (about 63% of the A4 text width): ' + JSON.stringify(layout && layout.shapes));
      check(layout && layout.notes > 200 && !layout.directions.length && parseFloat(layout.size) >= 14, 'r310a F3: the handout\'s notes keep stage directions or are too small: ' + JSON.stringify(layout && { directions: layout.directions, size: layout.size }));
    }
  } finally {
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    await call('Page.navigate', { url: 'about:blank' }); await sleep(200);
  }
}
