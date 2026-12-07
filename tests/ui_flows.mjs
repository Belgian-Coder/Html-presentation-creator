// ui_flows.mjs: four flows of the real page in a browser, end to end.
//   1. Export subtitles…: a kept transcript (a stand-in speech recognizer) is saved as a zip that really downloads; Python's zipfile reads it
//      and its .vtt and .srt hold the words said.
//   2. The grid window (Edit as a grid…): Esc closes it; Esc in a cell just typed in first takes the typing back, a second Esc closes.
//   3. The Animations tab: dragging a row by its grip with the mouse reorders the rows; the ▲ button (the keyboard's way) does too.
//   4. Insert › Picture and Insert › Camera on full slides: the new element keeps a visible size on the slide (a full flex column or grid
//      once squeezed it to 1 px), is selected, and one Undo takes it away.
//
//   node tests/ui_flows.mjs [Presentation.html]     exit 1 when a flow fails, 2 when the check could not run
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { launch, openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const page = resolve(process.argv[2] || join(here, '..', 'Presentation.html'));
const folder = mkdtempSync(join(tmpdir(), 'ui-flows-'));
const FAKE_SPEECH = `(() => {
  class FakeRecognition { constructor() { window.__recognition = this; } start() { setTimeout(() => this.onstart && this.onstart(), 5); } stop() { setTimeout(() => this.onend && this.onend(), 5); } abort() {} }
  window.SpeechRecognition = window.webkitSpeechRecognition = FakeRecognition;
  window.__heard = [];
  window.__say = text => { const result = [{ transcript: text }]; result.isFinal = true; window.__heard.push(result); window.__recognition.onresult({ resultIndex: window.__heard.length - 1, results: window.__heard }); };
})();`;
const KEYS = { Escape: 27, ArrowDown: 40 };

const { call, evaluate, waitFor, errors, close } = await launch({ width: 1366, height: 768, minutes: 5 });
const problems = [];
/** Presses one key (a letter, or a name in KEYS). */
const press = async k => { const code = KEYS[k] ? k : 'Key' + k.toUpperCase(); await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: k, code, windowsVirtualKeyCode: KEYS[k] || k.toUpperCase().charCodeAt(0) }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: KEYS[k] || k.toUpperCase().charCodeAt(0) }); await sleep(120); };
/** The middle of the element `selector` finds (a JS expression), or null. */
const middle = selector => evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; })(${selector})`);
/** A mouse event at x, y. */
const mouse = (type, x, y, extra = {}) => call('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, ...extra });
/** A real mouse click on what `selector` finds; false when nothing is there. */
const click = async selector => { const at = await middle(selector); if (!at) return false; await mouse('mouseMoved', at[0], at[1], { button: 'none' }); await mouse('mousePressed', at[0], at[1]); await mouse('mouseReleased', at[0], at[1]); await sleep(400); return true; };
/** A mouse drag in `steps` moves. */
async function drag(x1, y1, x2, y2, steps = 20) {
  await mouse('mouseMoved', x1, y1, { button: 'none' }); await mouse('mousePressed', x1, y1);
  for (let i = 1; i <= steps; i++) { await mouse('mouseMoved', x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps, { buttons: 1 }); await sleep(16); }
  await mouse('mouseReleased', x2, y2); await sleep(500);
}
const check = (ok, text) => { if (!ok) problems.push(text); };
const slideIndex = name => evaluate(`[...document.querySelectorAll('#stage > section.scene')].findIndex(s => s.dataset.name === '${name}')`);

try {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_SPEECH });
  await call('Page.setInterceptFileChooserDialog', { enabled: true });   // (Insert › Picture opens the file chooser: none shows)
  await call('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });
  if (!await openDeck({ call, waitFor }, page)) { console.log('ui_flows: the presentation did not start'); process.exitCode = 2; }
  else {
    // ---- 1. Export subtitles… downloads a zip that reads back
    await sleep(800);
    await press('s'); await sleep(600);
    const tick = (id, on) => evaluate(`(e => { if (e.checked !== ${on}) e.click(); return e.checked; })(document.getElementById('${id}'))`);
    await tick('transcriptKeep', true); await tick('captionsShow', false); await tick('captionsOn', true); await sleep(1000);
    await press('Escape');
    await evaluate(`window.__say('Hello and welcome to this talk'); 1`); await sleep(1300);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(1000);
    await evaluate(`window.__say('The second slide, café'); 1`); await sleep(1300);
    await press('s'); await sleep(500); await tick('captionsOn', false); await sleep(1000);
    await evaluate(`document.getElementById('btnTranscripts').click(); 1`);
    await waitFor(`document.querySelectorAll('.transcripts-dialog[open] .tx-lines li').length >= 2`, 5000);
    check(await click(`document.querySelector('.transcripts-dialog .tx-export')`), 'subtitles: no Export subtitles… button in the Transcripts window');
    let zip = '';
    for (let i = 0; i < 40 && !zip; i++) { await sleep(250); zip = readdirSync(folder).find(name => name.endsWith('.zip')) || ''; }
    if (!zip) problems.push('subtitles: no zip downloaded (' + readdirSync(folder).join(', ') + ')');
    else {
      const read = execFileSync('python', ['-I', '-c', `import zipfile, sys, json
z = zipfile.ZipFile(sys.argv[1]); assert z.testzip() is None
print(json.dumps({ name: z.read(name).decode('utf-8') for name in z.namelist() }))`, join(folder, zip)]).toString();
      const files = JSON.parse(read), names = Object.keys(files);
      const vtt = names.find(name => name.endsWith('-en.vtt')), srt = names.find(name => name.endsWith('-en.srt'));
      check(vtt && /^WEBVTT/.test(files[vtt]) && /-->/.test(files[vtt]) && files[vtt].includes('Hello and welcome to this talk') && files[vtt].includes('café'), 'subtitles: the .vtt in the zip is wrong: ' + JSON.stringify(files[vtt]));
      check(srt && /^1\r\n\d\d:\d\d:\d\d,\d{3} --> /.test(files[srt]) && files[srt].includes('The second slide, café'), 'subtitles: the .srt in the zip is wrong: ' + JSON.stringify(files[srt]));
    }
    await evaluate(`document.querySelector('.transcripts-dialog').close(); 1`);
    await press('Escape');

    // ---- 2. The grid window and Esc
    await press('e');
    await waitFor(`!!document.querySelector('.editor-canvas')`, 10000); await sleep(900);
    await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around/.test(b.textContent))?.click(); 1`); await sleep(300);
    const goSlide = async name => { await evaluate(`document.querySelectorAll('.editor-slide-list > li')[${await slideIndex(name)}].click(); 1`); await sleep(700); };
    await goSlide('race');
    await click(`document.querySelector('.editor-canvas section.scene figure.chart')`);
    await click(`document.querySelector('.editor [data-tab="element"]')`);
    const gridOpen = () => evaluate(`!!document.querySelector('.is-grid-window') && !document.querySelector('.editor-dialog').hidden`);
    const openGrid = async () => { await evaluate(`(b => { const d = b && b.closest('details'); if (d) d.open = true; return 1; })(document.querySelector('.editor-grid-open'))`); await click(`document.querySelector('.editor-grid-open')`); await sleep(500); };
    await openGrid();
    if (!await gridOpen()) problems.push('grid: Edit as a grid… did not open the window');
    else {
      check(await evaluate(`!!document.activeElement.closest('.is-grid-window [data-r][data-c]')`), 'grid: no cell has the keyboard after opening');
      await press('Escape'); await sleep(300);
      check(!await gridOpen(), 'grid: Esc in a cell (nothing typed) did not close the window');
      await openGrid();
      await press('ArrowDown');
      const was = await evaluate(`document.activeElement.value`);
      await call('Input.insertText', { text: '99' }); await sleep(200);
      await press('Escape'); await sleep(300);
      check(await gridOpen() && await evaluate(`document.activeElement.value`) === was, 'grid: the first Esc after typing did not take the typing back (or closed the window)');
      await press('Escape'); await sleep(300);
      check(!await gridOpen(), 'grid: the second Esc did not close the window');
    }

    // ---- 3. Reordering the animation rows: grip drag and ▲
    await goSlide('process');
    await click(`document.querySelector('.editor [data-tab="animations"]')`);
    const rows = () => evaluate(`[...document.querySelectorAll('.anim-row')].filter(r => r.querySelector(':scope > .anim-grip')).map(r => r.dataset.path + ' ' + (r.querySelector('.anim-target, .anim-name')?.textContent || r.textContent).trim().slice(0, 30))`);
    const texts = list => list.map(line => line.replace(/^\S+ /, ''));
    const before = texts(await rows());
    const grips = await evaluate(`[...document.querySelectorAll('.anim-grip')].filter(g => g.getClientRects().length).map(g => { const r = g.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.height]; })`);
    if (before.length < 2 || grips.length < 2) problems.push('animations: fewer than two rows with a grip on the process slide');
    else {
      await drag(grips[0][0], grips[0][1], grips[1][0], grips[1][1] + grips[1][2] * 0.6);
      const dragged = texts(await rows());
      check(dragged[0] === before[1] && dragged[1] === before[0], 'animations: dragging the first grip below the second did not swap them: ' + JSON.stringify([before.slice(0, 2), dragged.slice(0, 2)]));
      check(await click(`[...document.querySelectorAll('.anim-row')].filter(r => r.querySelector(':scope > .anim-grip'))[1]?.querySelector('[data-action="anim-earlier"]')`), 'animations: no ▲ button on the second row');
      const moved = texts(await rows());
      check(moved[0] === before[0] && moved[1] === before[1], 'animations: ▲ on the second row did not move it up: ' + JSON.stringify(moved.slice(0, 2)));
    }
    // ---- 4. A new picture or camera on a full slide keeps a visible size
    for (const name of ['numbers', 'cockpit', 'process', 'title']) {
      await goSlide(name);
      for (const kind of ['image', 'camera']) {
        await evaluate(`document.querySelector('.editor-canvas section.scene .content > *:last-child')?.click(); 1`); await sleep(300);
        const count = `document.querySelectorAll('.editor-canvas section.scene :is(.image-frame, .fx-webcam)').length`;
        const was = await evaluate(count);
        await evaluate(`(b => { b.dataset.action = 'insert-kind'; b.dataset.kind = '${kind}'; document.querySelector('.editor').appendChild(b); b.click(); b.remove(); return 1; })(document.createElement('button'))`); await sleep(900);
        const got = await evaluate(`(() => { const scene = document.querySelector('.editor-canvas section.scene'), frame = [...scene.querySelectorAll(':is(.image-frame, .fx-webcam)')].pop(); if (!frame) return null;
          const r = frame.getBoundingClientRect(), s = scene.getBoundingClientRect(); return { height: r.height / s.height, width: r.width / s.width, on: r.top >= s.top - 1 && r.bottom <= s.bottom + 1, selected: frame.classList.contains('is-editor-selected') }; })()`);
        check(got && got.height > 0.08 && got.width > 0.08 && got.on && got.selected, `insert: a new ${kind} on the ${name} slide is not a visible, selected element on the slide: ` + JSON.stringify(got));
        await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(600);
        check(await evaluate(count) === was, `insert: one Undo did not take the new ${kind} off the ${name} slide`);
      }
    }
    if (errors.length) problems.push('script errors: ' + errors.slice(0, 3).join(' | '));
  }
} finally {
  await close();
  rmSync(folder, { recursive: true, force: true });
}
console.log(`ui_flows: 4 flows, ${problems.length} problems`);
problems.forEach(problem => console.log('  ' + problem));
if (problems.length) process.exitCode = 1;
