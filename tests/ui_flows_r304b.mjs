// ui_flows part r304b (round 304 B, the outputs of a talk version): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r304b node tests/ui_flows.mjs).
//   A copy of the sample deck whose "5 min" version has times of its own (4:00 in all, the title 0:20).
//   V1 Share and export has the "Slides to output" bar (All slides + 5 min), on All slides at first; 5 min says each file holds 7 slides and the audience card's receipt counts 7.
//   V2 Send to the audience with 5 min: <stem>-5-min-slides.html with 7 slides, no versions list, no planned times; with notes: the version's own times are in data-estimate.
//   V3 Print or PDF with the bar on 5 min prints at once: the print copy holds the 7 slides and is named <stem>-5-min; the cue sheet window starts on 5 min and names its PDF after it.
//   V4 Present elsewhere (show pack) starts on 5 min: its zip and files are named after it, its cue sheet plans 4:00. Video starts on 5 min.
//   V5 Ctrl+P with versions asks This version / All slides first (All slides chosen in an editor that works in All slides); 5 min and Enter prints the version; Enter alone prints all.
//   V6 A deck without versions: no bar, and Ctrl+P prints at once.
//   V7 (run before V6) 5 min picked in the top bar's switcher: Ctrl+P presets This version, Share and export's bar starts on 5 min.
// The unit tests are tests/r304b.test.mjs.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const TIMES = { title: 20, 'what-if': 40, cockpit: 40, captions: 40, share: 40, next: 40, thanks: 20 };

/** The two decks: the sample with its "5 min" version given times (talk304.html), and the sample without versions (plain304.html); null when the sample's version is not where it was. */
function fixturesOf(page, folder) {
  const html = readFileSync(page, 'utf8'), from = '"minutes":5}]';
  if (!html.includes(from)) return null;
  const timed = join(folder, 'talk304.html'), plain = join(folder, 'plain304.html');
  writeFileSync(timed, html.replace(from, '"minutes":5,"times":' + JSON.stringify(TIMES) + '}]'));
  writeFileSync(plain, html.replace(/ data-routes='[^']*'/, ''));
  return { timed, plain };
}

/** The part, with the helpers of ui_flows.mjs. */
export async function r304b({ call, evaluate, waitFor, sleep, check, problems, startEditor, folder, page }) {
  const files = fixturesOf(page, folder);
  if (!files) { problems.push('r304b: the sample deck has no "5 min" version to give times'); return; }
  // downloads are caught by name (window.__r304Files), preview tabs by their address and HTML (window.__r304Tabs); no save window, no new tab
  const catchAll = `(() => { window.__r304Files = {}; window.__r304Tabs = []; window.showSaveFilePicker = undefined; const mk = URL.createObjectURL.bind(URL), blobs = {};
    URL.createObjectURL = b => { const u = mk(b); blobs[u] = b; return u; };
    const click = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) window.__r304Files[this.download] = blobs[this.href] || null; else click.call(this); };
    window.open = url => { const at = String(url).indexOf('#'), base = at < 0 ? String(url) : String(url).slice(0, at); window.__r304Tabs.push({ hash: at < 0 ? '' : String(url).slice(at), blob: blobs[base] || null }); return { closed: false, focus() {}, postMessage() {} }; };
    return 1; })()`;
  const READ_ZIP = `async blob => { const bytes = new Uint8Array(await blob.arrayBuffer()), view = new DataView(bytes.buffer), end = bytes.length - 22, out = [];
    let at = view.getUint32(end + 16, true);
    for (let k = 0; k < view.getUint16(end + 10, true); k++) {
      const method = view.getUint16(at + 10, true), packed = view.getUint32(at + 20, true), nameLength = view.getUint16(at + 28, true), local = view.getUint32(at + 42, true);
      const name = new TextDecoder().decode(bytes.slice(at + 46, at + 46 + nameLength)), start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      let data = bytes.slice(start, start + packed);
      if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      out.push({ name, text: /\\.(html|txt)$/.test(name) ? new TextDecoder().decode(data) : '' });
      at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
    return out; }`;
  /** What a saved or opened page holds: its slides, the versions list, each slide's planned time and the preview stem. */
  const FACTS = `async blob => { const d = new DOMParser().parseFromString(await blob.text(), 'text/html'), deck = d.getElementById('deck'), slides = [...d.querySelectorAll('#stage > section.scene')];
    return { slides: slides.length, names: slides.map(s => s.getAttribute('data-name')), routes: deck.getAttribute('data-routes'), stem: deck.getAttribute('data-preview-copy'), estimates: Object.fromEntries(slides.map(s => [s.getAttribute('data-name'), s.getAttribute('data-estimate')])) }; }`;
  const FIVE = 'title,what-if,cockpit,captions,share,next,thanks';   // the slides of the 5 min version in the shipped example's data-routes
  const fileNamed = pattern => `Object.keys(window.__r304Files).find(name => ${pattern}.test(name) && window.__r304Files[name])`;
  const fileFacts = pattern => evaluate(`(async () => { const name = ${fileNamed(pattern)}; return name ? Object.assign({ name }, await (${FACTS})(window.__r304Files[name])) : null; })()`);
  const lastTab = () => evaluate(`(async () => { const tab = window.__r304Tabs[window.__r304Tabs.length - 1]; return tab && tab.blob ? Object.assign({ hash: tab.hash, count: window.__r304Tabs.length }, await (${FACTS})(tab.blob)) : null; })()`);
  const tabCount = () => evaluate(`window.__r304Tabs.length`);
  const closeDialog = async () => { await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .editor-dialog-close, .editor-dialog:not([hidden]) [data-close]')?.click(); 1`); await sleep(400); };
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
  const key = async (name, code, vk, modifiers = 0, text) => { await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers, key: name, code, windowsVirtualKeyCode: vk }); if (text) await call('Input.dispatchKeyEvent', { type: 'char', modifiers, key: name, text }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers, key: name, code, windowsVirtualKeyCode: vk }); await sleep(300); };
  const ctrlP = async () => { await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`); await key('p', 'KeyP', 80, 2); await sleep(500); };

  if (!await startEditor(1600, 900, false, files.timed)) { problems.push('r304b: the editor did not open'); return; }
  await evaluate(catchAll);
  const total = await evaluate(`document.querySelectorAll('#stage > section.scene').length`);

  // ---- V1: the bar ----
  await openShare();
  const bar = await evaluate(`(s => s && { options: [...s.querySelectorAll('.share-scope-radio')].map(r => r.value + '=' + r.closest('label').querySelector('b').textContent + '|' + r.closest('label').querySelector('small').textContent), value: (s.querySelector('.share-scope-radio:checked') || {}).value, select: !!document.querySelector('.share-scope select'), label: document.querySelector('.share-scope-label').textContent, count: document.querySelector('.share-scope-count').textContent })(document.querySelector('.share-scope .share-scope-version'))`);
  check(bar && bar.value === '' && !bar.select && bar.options.length === 2 && /^=All slides\|\d+ slides · \d+:\d\d$/.test(bar.options[0]) && /^0=5 min\|7 slides · 4:00/.test(bar.options[1]) && bar.label === 'Slides to output', 'r304b V1: Share and export has no "Slides to output" bar on All slides with the 5 min version (its own time 4:00): ' + JSON.stringify(bar));
  await evaluate(`document.querySelector('.share-scope-radio[value="0"]').click(); 1`); await sleep(300);
  const receipt = await evaluate(`(() => { const fold = document.querySelector('.share-card[data-card="audience"] details.copy-receipt'); if (!fold) return null; fold.open = true; return new Promise(done => setTimeout(() => done({ count: document.querySelector('.share-scope-count').textContent, text: fold.textContent }), 400)); })()`);
  check(receipt && receipt.count === '5 min: each file holds 7 slides, 4:00.' && /\b7 slides\b/.test(receipt.text), 'r304b V1: with 5 min the bar or the audience card\'s receipt does not count the version\'s 7 slides: ' + JSON.stringify(receipt && { count: receipt.count, text: receipt.text.slice(0, 160) }));
  await evaluate(`document.querySelector('.share-card[data-card="audience"] details.copy-receipt').open = false; 1`);

  // ---- V2: Send to the audience, slides only and with notes ----
  await evaluate(`document.querySelector('.share-card[data-card="audience"] [data-choice="slides"]').click(); 1`); await sleep(250);
  await evaluate(`document.querySelector('.share-card[data-card="audience"] [data-go]').click(); 1`);
  if (await waitFor(`!!(${fileNamed('/-slides\\.html$/')})`, 20000)) {
    const slides = await fileFacts('/-slides\\.html$/');
    check(slides.name === 'talk304-5-min-slides.html' && slides.slides === 7 && slides.names.join() === FIVE && !slides.routes && Object.values(slides.estimates).every(value => value === null), 'r304b V2: the audience copy of 5 min is not talk304-5-min-slides.html with its 7 slides, no versions and no planned times: ' + JSON.stringify(slides));
  } else problems.push('r304b V2: the audience copy (slides only) was not saved');
  await openShare();
  check(await evaluate(`(document.querySelector('.share-scope-radio:checked') || {}).value`) === '0', 'r304b V2: the bar forgot 5 min when Share and export opened again');
  await goCard('audience', 'notes');
  if (await waitFor(`!!(${fileNamed('/-with-notes\\.html$/')})`, 20000)) {
    const notes = await fileFacts('/-with-notes\\.html$/');
    check(notes.name === 'talk304-5-min-with-notes.html' && notes.slides === 7 && notes.names.join() === FIVE && !notes.routes && notes.estimates.title === '20' && notes.estimates['what-if'] === '40', 'r304b V2: the copy with notes of 5 min is not named after it or does not plan the version\'s own times (title 20 s, what-if 40 s): ' + JSON.stringify(notes));
  } else problems.push('r304b V2: the copy with notes was not saved');

  // ---- V3: Print or PDF and the cue sheet from the card ----
  let before = await tabCount();
  await goCard('print', 'slides');
  const asked = await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .output-print')`);
  if (asked) await closeDialog();
  const printed = await tabCount() > before ? await lastTab() : null;
  check(!asked && printed && /^#print-pdf\?white=[01]$/.test(printed.hash) && printed.slides === 7 && printed.names.join() === FIVE && printed.stem === 'talk304-5-min' && printed.names[0] === 'title', 'r304b V3: Print or PDF with the bar on 5 min did not print the version at once (7 slides, named talk304-5-min): ' + JSON.stringify({ asked, printed }));
  before = await tabCount();
  await goCard('print', 'cues');
  const cueVersion = await evaluate(`(s => s && s.value)(document.querySelector('.editor-dialog:not([hidden]) .cue-version'))`);
  check(cueVersion === 'v-5min', 'r304b V3: the cue sheet window does not start on 5 min: ' + JSON.stringify(cueVersion));
  if (cueVersion !== null) {
    await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .cue-go').click(); 1`); await sleep(800);
    const cues = await tabCount() > before ? await lastTab() : null;
    check(cues && /^#print-cues\?route=v-5min&/.test(cues.hash) && cues.stem === 'talk304-5-min', 'r304b V3: the cue sheet of 5 min is not named after it: ' + JSON.stringify(cues && { hash: cues.hash, stem: cues.stem }));
  }

  // ---- V4: the show pack and the video window start on 5 min ----
  await goCard('elsewhere');
  const packChoice = await evaluate(`(r => r && r.value)(document.querySelector('.editor-dialog:not([hidden]) input[name="scope"]:checked'))`);
  check(packChoice === '0', 'r304b V4: the show pack window does not start on 5 min: ' + JSON.stringify(packChoice));
  if (await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .pack-save')`)) {
    await evaluate(`document.querySelector('.editor-dialog:not([hidden]) .pack-save').click(); 1`);
    if (await waitFor(`!!(${fileNamed('/show-pack.*\\.zip$/')})`, 60000)) {
      const pack = await evaluate(`(async () => { const name = ${fileNamed('/show-pack.*\\.zip$/')}, parts = await (${READ_ZIP})(window.__r304Files[name]); const cue = parts.find(p => /-cue-sheet\\.html$/.test(p.name)), talk = parts.find(p => /-talk-with-notes\\.html$/.test(p.name)); return { talk: talk ? await (${FACTS})(new Blob([talk.text])) : null, name, parts: parts.map(p => p.name), cue: cue ? (cue.text.match(/<header>[\\s\\S]*?<\\/header>/) || [''])[0].replace(/<[^>]+>/g, ' ') : '' }; })()`);
      check(pack.talk && pack.talk.slides === 7 && pack.talk.names.join() === FIVE && /^talk304-5-min-show-pack-\d{4}-\d\d-\d\d\.zip$/.test(pack.name) && pack.parts.every(name => /^talk304-5-min-show-pack-[\d-]+\/(talk304-5-min-[\d-]+-|README)/.test(name)) && /5 min · 7 slides · planned 4:00/.test(pack.cue), 'r304b V4: the show pack of 5 min is not named after it or its cue sheet does not plan 4:00: ' + JSON.stringify(pack));
    } else problems.push('r304b V4: the show pack was not saved');
  }
  await goCard('video', 'auto');
  const video = await evaluate(`(s => s ? s.value : (document.querySelector('.share-card.is-off[data-card="video"]') ? 'off' : null))(document.querySelector('.editor-dialog:not([hidden]) .output-version'))`);
  check(video === '0' || video === 'off', 'r304b V4: the video window has no version field on 5 min: ' + JSON.stringify(video));
  await closeDialog();

  // ---- V5: Ctrl+P asks first ----
  before = await tabCount();
  await ctrlP();
  const ask = await evaluate(`(f => f && { choices: [...f.querySelectorAll('input[type=radio]')].map(r => r.value + (r.checked ? '*' : '') + '=' + r.nextElementSibling.textContent), focused: document.activeElement && document.activeElement.matches('.output-print input:checked') })(document.querySelector('.editor-dialog:not([hidden]) .output-print'))`);
  check(ask && ask.choices.length === 2 && /^\*=All slides/.test(ask.choices[0]) && /^0=5 min/.test(ask.choices[1]) && ask.focused && await tabCount() === before, 'r304b V5: Ctrl+P with versions does not ask All slides (chosen, focused) or 5 min first: ' + JSON.stringify(ask));
  if (ask) {
    await evaluate(`document.querySelector('.output-print input[value="0"]').focus(); document.querySelector('.output-print input[value="0"]').click(); 1`); await sleep(200);
    await key('Enter', 'Enter', 13, 0, '\r'); await sleep(800);
    const version = await tabCount() > before ? await lastTab() : null;
    check(version && version.slides === 7 && version.stem === 'talk304-5-min' && /^#print-pdf/.test(version.hash) && !await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .output-print')`), 'r304b V5: 5 min and Enter did not print the version (7 slides, talk304-5-min) and close the window: ' + JSON.stringify(version && { slides: version.slides, stem: version.stem, hash: version.hash }));
    before = await tabCount();
    await ctrlP();
    await key('Enter', 'Enter', 13, 0, '\r'); await sleep(800);
    const all = await tabCount() > before ? await lastTab() : null;
    check(all && all.slides === total && all.stem === 'talk304' && all.routes === null, 'r304b V5: Ctrl+P then Enter did not print all slides (named talk304): ' + JSON.stringify(all && { slides: all.slides, stem: all.stem, total }));
  }

  // ---- V7: the version picked in the top bar's switcher presets Ctrl+P (This version) and Share and export's bar ----
  await openShare();
  await evaluate(`document.querySelector('.share-scope-radio[value=""]').click(); 1`); await sleep(300);
  await closeDialog();
  await evaluate(`document.querySelector('.editor-version-button').click(); 1`); await sleep(400);
  const picked = await evaluate(`(b => { if (!b) return false; b.click(); return true; })(document.querySelector('.editor-version-menu [data-action="pick-version"][data-value="v-5min"]'))`); await sleep(400);
  check(picked && await evaluate(`document.querySelector('.editor-version-button .version-name').textContent`) === '5 min', 'r304b V7: the top bar\'s switcher did not offer or pick 5 min');
  before = await tabCount();
  await ctrlP();
  const preset = await evaluate(`(f => f && [...f.querySelectorAll('input[type=radio]')].map(r => r.value + (r.checked ? '*' : '')))(document.querySelector('.editor-dialog:not([hidden]) .output-print'))`);
  check(preset && preset.length === 2 && preset.filter(value => value.endsWith('*')).join() === '0*' && await tabCount() === before, 'r304b V7: Ctrl+P in an editor that works in 5 min does not preset This version: ' + JSON.stringify(preset));
  if (preset) await closeDialog();
  await openShare();
  const preBar = await evaluate(`(s => s && s.value)(document.querySelector('.share-scope-radio:checked'))`);
  check(preBar === '0', 'r304b V7: Share and export\'s bar does not start on 5 min, the version the editor works in: ' + JSON.stringify(preBar));
  await closeDialog();

  // ---- V6: no versions: no bar, Ctrl+P prints at once ----
  if (!await startEditor(1600, 900, false, files.plain)) { problems.push('r304b V6: the editor did not open on the deck without versions'); return; }
  await evaluate(catchAll);
  await openShare();
  check(await evaluate(`!document.querySelector('.share-scope')`), 'r304b V6: a deck without versions shows the "Slides to output" bar');
  await closeDialog();
  await ctrlP();
  const direct = await lastTab();
  check(direct && !await evaluate(`!!document.querySelector('.editor-dialog:not([hidden]) .output-print')`) && direct.stem === 'plain304' && /^#print-pdf/.test(direct.hash), 'r304b V6: Ctrl+P without versions did not print at once: ' + JSON.stringify(direct && { stem: direct.stem, hash: direct.hash }));
}
