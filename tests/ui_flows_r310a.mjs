// ui_flows part r310a (round 310 A, the files the product writes): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r310a node tests/ui_flows.mjs).
//   F1 Share and export on "All slides": the Carousel window starts on All slides (never the shorter "5 min"), and so does Pictures, whose Format note says what the slides come to.
//   F2 Reading version: a chapter slide reads as its heading, without its big "01".
//   F3 A print copy (#print-handout, #print-lines, #print-pdf) is named <stem>-handout / -lines / -slides when it prints (start-up gave the tab the deck's title first);
//      the handout's slide is centred and about 63% of the page width, and its notes leave out "Press →", "Swipe left" and "Click three times".
//   F4 Carousel, whole slide on a square page, of the slide with a picture to its edge (local-ai, has-bleed, its picture painted as stripes): a band whose edge line varies a lot is the theme's background, not streaks of the picture.
// The unit tests are tests/r310a.test.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r310a({ call, evaluate, waitFor, sleep, check, problems, startEditor, leavePage, folder, page }) {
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

  // ---- F4: the carousel's bands beside a picture at the slide's edge take the theme's background ----
  const bleed = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.dataset.name === 'local-ai')`);
  await evaluate(`(li => li && li.click())(document.querySelector('.editor-slide-list > li[data-index="${bleed}"]')); 1`); await sleep(800);
  await evaluate(`(style => { style.id = 'r310Stripes'; style.textContent = '.scene[data-name="local-ai"] .image-frame.is-bleed { background-image: repeating-linear-gradient(0deg, #fff 0 60px, #000 60px 120px) !important; } .scene[data-name="local-ai"] .image-frame.is-bleed img { visibility: hidden !important; }'; document.head.appendChild(style); })(document.createElement('style')); 1`);   // (the picture made a busy one: white and black stripes along the slide's right edge; the slide pictures take the page's CSS)
  await goCard('images', 'carousel');
  if (bleed >= 0 && await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .carousel-go')`, 5000)) {
    await evaluate(`(d => { const set = (el, value) => { el.value = value; el.dispatchEvent(new Event('change', { bubbles: true })); };
      const current = d.querySelector('input[name="scope"][value="current"]'); current.checked = true; current.dispatchEvent(new Event('change', { bubbles: true }));
      set(d.querySelector('.carousel-shape'), 'square'); set(d.querySelector('.carousel-format'), 'png'); set(d.querySelector('.carousel-fit'), 'whole');
      const numbers = d.querySelector('.carousel-numbers'); if (numbers.checked) numbers.click();
      d.querySelector('.carousel-go').click(); })(document.querySelector('.editor-dialog:not([hidden])')); 1`);
    const named = `Object.keys(window.__r310Files).find(name => /-carousel-1x1-.*local-ai.*\\.png$/.test(name) && window.__r310Files[name])`;
    if (await waitFor(`!!(${named})`, 60000)) {
      const bands = await evaluate(`(async () => { const bitmap = await createImageBitmap(window.__r310Files[${named}]), canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
        const c = canvas.getContext('2d', { willReadFrequently: true }); c.drawImage(bitmap, 0, 0);
        const probe = document.createElement('canvas').getContext('2d'); probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue('--color-background').trim() || '#000'; probe.fillRect(0, 0, 1, 1);
        const bg = [...probe.getImageData(0, 0, 1, 1).data].slice(0, 3), W = canvas.width, margin = Math.round(W * 0.05), scale = Math.min((W - 2 * margin) / 1600, (W - 2 * margin) / 900);
        const w = Math.round(1600 * scale), h = Math.round(900 * scale), x = Math.round((W - w) / 2), y = Math.round((W - h) / 2);
        const line = (x0, y0, dx, dy, n) => { const d = c.getImageData(x0, y0, dx ? n : 1, dy ? n : 1).data, out = []; for (let i = 0; i < d.length; i += 4) out.push([d[i], d[i + 1], d[i + 2]]); return out; };
        const spread = px => { const buckets = []; for (let b = 0; b < 24; b++) { const part = px.slice(Math.floor(b * px.length / 24), Math.floor((b + 1) * px.length / 24)); buckets.push([0, 1, 2].map(k => part.reduce((a, p) => a + p[k], 0) / part.length)); } return Math.max(...[0, 1, 2].map(k => Math.max(...buckets.map(p => p[k])) - Math.min(...buckets.map(p => p[k])))); };
        const off = px => Math.max(...px.map(p => Math.max(...p.map((v, k) => Math.abs(v - bg[k])))));
        return [['left', line(x + 1, y, 0, 1, h), line(Math.round(x / 2), y, 0, 1, h)], ['right', line(x + w - 2, y, 0, 1, h), line(x + w + Math.round(x / 2), y, 0, 1, h)],
          ['top', line(0, y + 1, 1, 0, W), line(0, Math.round(y / 2), 1, 0, W)], ['bottom', line(0, y + h - 2, 1, 0, W), line(0, y + h + Math.round(y / 2), 1, 0, W)]].map(([side, edge, band]) => ({ side, spread: Math.round(spread(edge)), off: off(band) })); })()`);
      const busy = (bands || []).filter(b => b.spread >= 150);
      check(busy.length > 0, 'r310a F4: no carousel band of local-ai lies beside a picture any more, F4 tests nothing: ' + JSON.stringify(bands));
      check(busy.every(b => b.off <= 6), 'r310a F4: a carousel band beside a picture at the slide\'s edge is not the theme\'s background (streaks of the picture): ' + JSON.stringify(bands));
    } else problems.push('r310a F4: no carousel picture was made for local-ai');
  } else problems.push('r310a F4: the Carousel window did not open on local-ai');
  await closeDialog();
  await evaluate(`document.getElementById('r310Stripes')?.remove(); 1`);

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
  const identifier = (await call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__printed = 0; window.print = function () { window.__printed++; window.__printTitle = document.title; };' })).result.identifier;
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
    await leavePage(); await sleep(200);   // (the print copy shares the file's storage: the editor's session keys (versionsOpened) go with it, so the next part starts fresh)
  }
}
