// ui_flows part r303b (round 303 B, the review of the app's outputs): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r303b node tests/ui_flows.mjs).
//   O1 PowerPoint: each slide's words are a text box behind its picture, the picture's description is the slide's words, no notes parts when notes are not ticked,
//      docProps/app.xml, and the XML parts are deflated (method 8) and inflate back to valid XML.   O2 Save slides as pictures: the JPEG zip is named "-pictures-jpeg.zip".
//   O3 Show pack: the cue sheet's clicks are whole (no "…" at 40 characters), the README says "a current browser", the text files are deflated.
//   O4 Reading version: the contents' slide counts never wrap, the date is written out in words, the cube's Editor face says "In the full file", never "Built in".
//   O5 Share and export: "For presenters: with notes" says it holds the planned times and speakers.
// The unit tests are tests/r303b.test.mjs, tests/zip-writer.test.mjs, tests/pptx-carousel-crop.test.mjs, tests/test_pptx.py and tests/ai-295.test.mjs.

/** The part, with the helpers of ui_flows.mjs. */
export async function r303b({ evaluate, waitFor, sleep, check, problems, startEditor }) {
  // every download is caught as a blob in window.__r303Files (name -> blob); no save window (the zips are built in memory)
  const catchFiles = `(() => { window.__r303Files = {}; window.showSaveFilePicker = undefined; const mk = URL.createObjectURL.bind(URL); window.__r303Blobs = {};
    URL.createObjectURL = b => { const u = mk(b); window.__r303Blobs[u] = b; return u; };
    const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__r303Files[this.download] = window.__r303Blobs[this.href] || null; else click.call(this); }; return 1; })()`;
  // a zip read in the page: [{ name, method, text }] (a deflated part inflated by DecompressionStream; only text parts are read)
  const READ_ZIP = `async blob => { const bytes = new Uint8Array(await blob.arrayBuffer()), view = new DataView(bytes.buffer), end = bytes.length - 22, out = [];
    let at = view.getUint32(end + 16, true);
    for (let k = 0; k < view.getUint16(end + 10, true); k++) {
      const method = view.getUint16(at + 10, true), packed = view.getUint32(at + 20, true), nameLength = view.getUint16(at + 28, true), local = view.getUint32(at + 42, true);
      const name = new TextDecoder().decode(bytes.slice(at + 46, at + 46 + nameLength)), start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      let data = bytes.slice(start, start + packed);
      if (/\\.(xml|rels|html|txt)$/.test(name)) { if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); out.push({ name, method, text: new TextDecoder().decode(data) }); }
      else out.push({ name, method, text: '', size: data.length });
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return out; }`;
  const fileNamed = pattern => `Object.keys(window.__r303Files || {}).find(name => ${pattern}.test(name) && window.__r303Files[name])`;
  const openShare = async () => {
    await evaluate(`document.getElementById('editorMenu-file').click(); 1`); await sleep(400);
    await evaluate(`[...document.querySelectorAll('[role^=menuitem]')].find(e => /Share and export/.test(e.textContent)).click(); 1`); await sleep(900);
    await evaluate(`(b => { if (b && b.getAttribute('aria-expanded') !== 'true') b.click(); })(document.querySelector('.share-more-toggle')); 1`); await sleep(300);
  };
  const goCard = async (card, choice) => {
    await openShare();
    if (choice) { await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-choice="${choice}"]').click(); 1`); await sleep(250); }
    await evaluate(`document.querySelector('.share-card[data-card="${card}"] [data-go]').click(); 1`); await sleep(1000);
  };

  if (!await startEditor(1600, 900, false)) { problems.push('r303b: the editor did not open'); return; }
  await evaluate(catchFiles);

  // ---- O5: the notes copy says it holds the plan ----
  await openShare();
  await evaluate(`document.querySelector('.share-card[data-card="audience"] [data-choice="notes"]').click(); 1`); await sleep(300);
  const notesFacts = await evaluate(`document.querySelector('.share-card[data-card="audience"] .share-facts').textContent`);
  await evaluate(`document.querySelector('.share-card[data-card="audience"] [data-choice="slides"]').click(); 1`); await sleep(300);
  const slidesFacts = await evaluate(`document.querySelector('.share-card[data-card="audience"] .share-facts').textContent`);
  check(/planned times and speakers/.test(notesFacts) && !/planned times and speakers/.test(slidesFacts), 'r303b O5: the notes copy does not say it holds the planned times and speakers (or the slides-only copy does): ' + JSON.stringify({ notesFacts, slidesFacts }));
  await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-close, .editor-dialog:not([hidden]) [data-close]')?.click(); 1`); await sleep(400);

  // ---- O1: PowerPoint ----
  await goCard('images', 'pptx');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .pptx-go')`, 5000)) {
    await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .pptx-go').click(); 1`);
    if (await waitFor(`!!(${fileNamed('/\\.pptx$/')})`, 120000)) {
      const pptx = await evaluate(`(async () => { const parts = await (${READ_ZIP})(window.__r303Files[${fileNamed('/\\.pptx$/')}]);
        const xml = parts.filter(p => /\\.(xml|rels)$/.test(p.name)), slide = n => (parts.find(p => p.name === 'ppt/slides/slide' + n + '.xml') || {}).text || '';
        const bad = xml.filter(p => new DOMParser().parseFromString(p.text, 'application/xml').querySelector('parsererror')).map(p => p.name);
        const numbers = [...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.dataset.name === 'numbers') + 1;
        const words = n => [...slide(n).matchAll(/<a:t>([^<]*)<\\/a:t>/g)].map(m => m[1]);
        const descr = n => (/descr="([^"]*)"/.exec(slide(n)) || [])[1] || '';
        return { count: parts.filter(p => /^ppt\\/slides\\/slide\\d+\\.xml$/.test(p.name)).length, notes: parts.filter(p => /notesSlides\\/notesSlide/.test(p.name)).length, app: !!parts.find(p => p.name === 'docProps/app.xml'),
          stored: xml.filter(p => p.method !== 8).map(p => p.name), media: parts.filter(p => /^ppt\\/media\\//.test(p.name) && p.method !== 0).length, bad,
          textBoxes: parts.filter(p => /^ppt\\/slides\\/slide\\d+\\.xml$/.test(p.name) && /txBox="1"/.test(p.text)).length, behind: slide(numbers).indexOf('txBox') < slide(numbers).indexOf('<p:pic>'),
          numbersWords: words(numbers).length, numbersDescr: descr(numbers), numbersTitle: words(numbers)[0],
          noPicture: parts.filter(p => /^ppt\\/slides\\/slide\\d+\\.xml$/.test(p.name)).filter(p => { const rels = (parts.find(r => r.name === p.name.replace('slides/', 'slides/_rels/') + '.rels') || {}).text || '', targets = [...rels.matchAll(/Target="\\.\\.\\/(media\\/[^"]+)"/g)].map(m => 'ppt/' + m[1]); return !targets.length || !targets.every(t => parts.some(m => m.name === t && m.size > 100)); }).map(p => p.name) }; })()`);
      check(pptx && pptx.count === 27 && pptx.notes === 0 && pptx.app && !pptx.bad.length && !pptx.media, 'r303b O1: the .pptx parts are not sound (27 slides, no notes parts without notes, app.xml, valid XML, pictures stored): ' + JSON.stringify(pptx));
      check(pptx && pptx.textBoxes >= 20 && pptx.behind && pptx.numbersWords >= 4 && pptx.numbersDescr.length > pptx.numbersTitle.length + 20 && pptx.numbersDescr.length <= 250, 'r303b O1: the .pptx slides do not carry their words as text behind the picture, or the description is only the title: ' + JSON.stringify(pptx));
      check(pptx && !pptx.noPicture.length, 'r303b O1: these .pptx slides have no picture in the file: ' + JSON.stringify(pptx && pptx.noPicture));
      check(pptx && pptx.stored.filter(name => !/\[Content_Types\]|\.rels$/.test(name)).length <= 2, 'r303b O1 (zips deflate): the .pptx XML parts are stored, not deflated: ' + JSON.stringify(pptx && pptx.stored));
    } else problems.push('r303b O1: no .pptx was made');
  } else problems.push('r303b O1: the PowerPoint window did not open');

  // ---- O2: the JPEG pictures zip has its own name ----
  await goCard('images', 'pictures');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .pic-go')`, 5000)) {
    await evaluate(`(d => { const set = (sel, v) => { const s = d.querySelector(sel); s.value = v; s.dispatchEvent(new Event('change', { bubbles: true })); }; set('.pic-type', 'jpeg'); set('.pic-pack', 'zip'); set('.pic-size', d.querySelector('.pic-size').options[0].value); d.querySelector('.pic-go').click(); })(document.querySelector('.editor-dialog:not([hidden])')); 1`);
    if (await waitFor(`!!(${fileNamed('/\\.zip$/')})`, 120000)) {
      const name = await evaluate(fileNamed('/\\.zip$/'));
      check(/-pictures-jpeg\.zip$/.test(name), 'r303b O2: the JPEG pictures zip is not named for its pictures and their kind: ' + name);
    } else problems.push('r303b O2: no pictures zip was made');
  } else problems.push('r303b O2: the pictures window did not open');

  // ---- O3: the show pack ----
  await goCard('elsewhere');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .pack-save')`, 5000)) {
    await evaluate(`(d => { const how = d.querySelector('.pack-how'); if (how && [...how.options].some(o => o.value === 'zip')) { how.value = 'zip'; how.dispatchEvent(new Event('change', { bubbles: true })); } d.querySelector('.pack-save').click(); })(document.querySelector('.editor-dialog:not([hidden])')); 1`);
    if (await waitFor(`!!(${fileNamed('/show-pack.*\\.zip$/')})`, 60000)) {
      const pack = await evaluate(`(async () => { const parts = await (${READ_ZIP})(window.__r303Files[${fileNamed('/show-pack.*\\.zip$/')}]);
        const cue = (parts.find(p => /cue-sheet\\.html$/.test(p.name)) || {}).text || '', readme = (parts.find(p => /README\\.txt$/.test(p.name)) || {}).text || '';
        const clicks = [...cue.matchAll(/<li><b>\\d+<\\/b> ([^<]*)<\\/li>/g)].map(m => m[1]);
        return { methods: parts.map(p => p.method), cut: clicks.filter(text => /…$/.test(text) && text.length === 40), longest: Math.max(0, ...clicks.map(text => text.length)), current: /a current browser/.test(readme), chromeOnly: /in Chrome or Edge\\./.test(readme) }; })()`);
      check(pack && !pack.cut.length && pack.longest > 40, 'r303b O3: the cue sheet still cuts a click\'s words at 40 characters: ' + JSON.stringify(pack));
      check(pack && pack.current && !pack.chromeOnly, 'r303b O3: the show pack README still says Chrome or Edge only: ' + JSON.stringify(pack));
      check(pack && pack.methods.length === 5 && pack.methods.every(method => method === 8), 'r303b O3 (zips deflate): the show pack\'s text files are stored: ' + JSON.stringify(pack && pack.methods));
    } else problems.push('r303b O3: no show pack zip was made');
  } else problems.push('r303b O3: the show pack window did not open');

  if (process.env.R303_SIZES) console.log('r303b sizes ' + await evaluate(`JSON.stringify(Object.fromEntries(Object.entries(window.__r303Files).map(([name, blob]) => [name, blob && blob.size])))`));   // (R303_SIZES=1: the size of each file made, for the round's report)

  // ---- O4: the reading version ----
  await goCard('reading', 'plain');
  if (await waitFor(`!!document.querySelector('.editor-dialog:not([hidden]) .reading-save')`, 5000)) {
    await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .reading-save').click(); 1`);
    if (await waitFor(`!!(${fileNamed('/-reading\\.html$/')})`, 60000)) {
      const reading = await evaluate(`(async () => { const text = await window.__r303Files[${fileNamed('/-reading\\.html$/')}].text();
        const doc = new DOMParser().parseFromString(text, 'text/html'), made = (doc.querySelector('header .meta') || {}).textContent || '';
        const style = doc.querySelector('style').textContent;
        return { made, words: /made on [A-Z][a-z]+ \\d{1,2}, \\d{4}\\./.test(made), numeric: /\\d{1,2}\\/\\d{1,2}\\/\\d{4}/.test(made), nowrap: /nav \\.count \\{[^}]*white-space: nowrap/.test(style) && !/nav li \\{[^}]*flex-wrap: wrap/.test(style),
          builtIn: /Built in/.test(doc.body.textContent), fullFile: /In the full file/.test(doc.body.textContent), pressE: /Press E\\./.test(doc.body.textContent) }; })()`);
      check(reading && reading.words && !reading.numeric, 'r303b O4: the reading version\'s date is not written out in words: ' + JSON.stringify(reading));
      check(reading && reading.nowrap, 'r303b O4: a chapter\'s slide count can still wrap under its name: ' + JSON.stringify(reading));
      check(reading && !reading.builtIn && reading.fullFile && !reading.pressE, 'r303b O4: the reading version still says "Built in" (or a key hint) for the editor: ' + JSON.stringify(reading));
    } else problems.push('r303b O4: no reading version was made');
  } else problems.push('r303b O4: the reading version window did not open');
}
