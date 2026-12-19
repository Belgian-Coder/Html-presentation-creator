// docs_shots.mjs: takes the pictures of docs/ again from the built Presentation.html, in the default Dark theme, at the sizes the guide uses.
//   node tools/docs_shots.mjs [Presentation.html] [--out docs] [--only editor.png,presenter-view.png] [--list] [--full-colour]
// One headless Chrome or Edge for the whole run (the skill's browser.mjs: a throw-away profile, closed at the end; never one browser per picture).
// Each picture is a job: it opens the file fresh (cleared storage, first-run tips marked as seen), does what the guide describes and saves the
// screen or one part of it. A job that fails says so and leaves the old picture alone. Check the new pictures by eye before committing them.
// Windows the page opens (operator, overlay) are shot in their own target; a narrated copy is made from the file for its two pictures; the
// print pages are shot with print media emulated. Every picture is stored with at most 256 colours (png_palette.mjs): a third of the size.
import { launch, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { palettePng } from './png_palette.mjs';
import { writeFileSync, readFileSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : null; };
const OUT = resolve(flag('--out') || join(ROOT, 'docs'));
const ONLY = (flag('--only') || '').split(',').filter(Boolean);
const LIST = args.includes('--list') ? args.splice(args.indexOf('--list'), 1) : null;
const FULL_COLOUR = args.includes('--full-colour') ? args.splice(args.indexOf('--full-colour'), 1) : null;   // (every colour kept: a picture to compare with)
const FILE = resolve(args[0] || join(ROOT, 'Presentation.html'));

let b;   // the browser: { call, evaluate, waitFor, errors }
const js = code => b.evaluate(`(() => { ${code} })()`);
/** Runs `code` as if the person clicked (a window it opens is not blocked). */
const gesture = code => b.call('Runtime.evaluate', { expression: `(() => { ${code} })()`, userGesture: true, returnByValue: true });
/** Presses a key (modifiers: 'ctrl', 'shift', 'alt', joined by +). */
async function press(key, modifiers = '') {
  const bits = { alt: 1, ctrl: 2, meta: 4, shift: 8 }, mod = modifiers.split('+').filter(Boolean).reduce((sum, m) => sum + bits[m], 0);
  const code = key.length === 1 ? (/[a-z]/i.test(key) ? 'Key' + key.toUpperCase() : /\d/.test(key) ? 'Digit' + key : '') : key;
  const keyCode = key.length === 1 ? key.toUpperCase().charCodeAt(0) : { ArrowRight: 39, ArrowLeft: 37, ArrowDown: 40, ArrowUp: 38, Enter: 13, Escape: 27, F10: 121, Tab: 9 }[key];
  await b.call('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: keyCode, modifiers: mod, text: key.length === 1 && !(mod & 2) ? key : undefined });
  await b.call('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: keyCode, modifiers: mod });
}
const type = text => b.call('Input.insertText', { text });
const mouse = async (x, y) => { await b.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y }); };
/** A real mouse click in the middle of the first visible `selector` (selects an element on the editor's canvas). */
async function clickAt(selector) {
  const r = await rectOf(selector);
  if (!r) throw new Error('not on screen: ' + selector);
  const x = r.x + r.width / 2, y = r.y + r.height / 2;
  await b.call('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
  await b.call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await b.call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
}
/** Clicks the first visible element of `selector` whose words match `words` (a RegExp source; none: any). False when there is none. */
const click = (selector, words = '') => js(`const e = [...document.querySelectorAll(${JSON.stringify(selector)})].find(e => e.getClientRects().length && new RegExp(${JSON.stringify(words)}).test(e.textContent.trim())); if (!e) return false; e.click(); return true;`);
/** Removes the passing messages and the focus ring, so a picture shows the screen at rest. */
const calm = () => js(`document.activeElement && document.activeElement.blur && document.activeElement.blur(); document.querySelectorAll('.toast, .editor-toast').forEach(t => t.remove()); return 1;`);

/** Opens `file` at `hash` (with `query`) in a `width` × `height` window, storage cleared, first-run hints marked as seen. */
let useFile = null;   // (a copy of the file that a job made, opened instead of the real one)
async function open(hash = '', { query = '', width = 1600, height = 900, file = useFile || FILE, theme = '' } = {}) {
  await b.call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const url = pathToFileURL(file).href + query + hash;
  await b.call('Page.navigate', { url: pathToFileURL(file).href + '?docs-shots=0' });
  await b.waitFor(`document.readyState === 'complete' && !!document.getElementById('deck')`, 60000);
  await js(`localStorage.clear(); sessionStorage.clear(); const id = document.getElementById('deck').dataset.deckId;
    for (const [k, v] of Object.entries({ 'presentation-editor.toured': '1', 'presentation-editor.whatsnew': 'round-999', 'presentation-editor.tips-seen': '1', [id + '-deck.keyHint']: 'true' })) localStorage.setItem(k, v);
    ${theme ? `localStorage.setItem(id + '-deck.theme', JSON.stringify(${JSON.stringify(theme)}));` : ''} return 1;`);
  await b.call('Page.navigate', { url });
  await b.waitFor(`document.readyState === 'complete' && !!document.getElementById('deck')`, 60000);
  await sleep(1500);
}
/** Waits until the slide at `name` is on screen and its entrance has played. */
const settle = (ms = 2500) => sleep(ms);
/** Opens the editor on the slide `hash` and closes its start screen. */
async function editor(hash = '#numbers', options = {}) {
  await open(hash, options);
  if (options.prepare) await js(options.prepare + '; return 1;');   // (e.g. production cues put on a slide before the editor reads the file)
  await press('e');
  await b.waitFor(`!!document.querySelector('.editor:not([hidden]) .editor-stage .scene')`, 20000);
  await sleep(1500);
  await click('.welcome-tile[data-welcome="continue"], button', '^(Keep working on this|Look around the example|See the example)');
  await sleep(600);
  await js(`document.querySelectorAll('.editor-welcome, .help-new, .editor-coach').forEach(x => x.remove()); return 1;`);
  await sleep(1200);
  await calm();
}
/** Runs an editor command through Find an action (Ctrl+K): types `words`, then Enter. */
async function command(words) {
  await press('k', 'ctrl'); await sleep(500);
  await type(words); await sleep(600);
  await press('Enter'); await sleep(1500);
}
/** Opens the presenter view (P) on the slide `hash`; the audience window may be blocked: the view opens anyway. */
async function presenter(hash = '#numbers') {
  await open(hash);
  await press('p'); await sleep(2500);
  await b.waitFor(`!!document.querySelector('.presenter-panel, #presenterPanel, .presenter')`, 10000);
  await sleep(800); await calm();
}
/** The rectangle of the first visible `selector`, grown by `pad` px: { x, y, width, height, scale }. */
async function rectOf(selector, pad = 0) {
  return js(`const e = [...document.querySelectorAll(${JSON.stringify(selector)})].find(e => e.getClientRects().length); if (!e) return null; const r = e.getBoundingClientRect();
    return { x: Math.max(0, r.left - ${pad}), y: Math.max(0, r.top - ${pad}), width: r.width + 2 * ${pad}, height: r.height + 2 * ${pad}, scale: 1 };`);
}
/** Saves the screen (or the part `clip`) of the page (or of the window whose calls are `call`) as `name` in the output folder, with at most 256 colours. */
async function save(name, clip, call = b.call) {
  const shot = await call('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip } : {}));
  if (!shot.result) throw new Error('no picture: ' + JSON.stringify(shot.error));
  const png = Buffer.from(shot.result.data, 'base64');
  writeFileSync(join(OUT, name), FULL_COLOUR ? png : palettePng(png));
}
/** The page targets open now (their ids). */
const pageTargets = async () => ((await b.send('Target.getTargets')).result?.targetInfos || []).filter(t => t.type === 'page');
let afterJob = null;   // what a job leaves to undo once its picture is saved (a script it put in every page)
let mainTargets = new Set();   // the page of the run (the targets open at the start): every other window is closed after each job
/** Does `run` (which opens a window), then takes the new window whose address matches `pattern`: { call, js } in a `width` × `height` view. */
async function windowOpenedBy(run, pattern, { width = WINDOW.width, height = WINDOW.height } = {}) {
  const before = new Set((await pageTargets()).map(t => t.targetId));
  await run();
  let target = null;
  for (let i = 0; i < 100 && !target; i++) { await sleep(100); target = (await pageTargets()).find(t => !before.has(t.targetId) && pattern.test(t.url)); }
  if (!target) throw new Error('no window opened: ' + pattern);
  const { sessionId } = (await b.send('Target.attachToTarget', { targetId: target.targetId, flatten: true })).result;
  const call = (method, params) => b.send(method, params, sessionId);
  await call('Runtime.enable'); await call('Page.enable');
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  const run2 = async code => (await call('Runtime.evaluate', { expression: `(() => { ${code} })()`, returnByValue: true, userGesture: true })).result?.result?.value;
  return { call, js: run2, front: () => call('Page.bringToFront') };
}
/** Closes every window but the run's own page. */
async function closeOtherWindows() {
  for (const t of await pageTargets()) if (!mainTargets.has(t.targetId)) await b.send('Target.closeTarget', { targetId: t.targetId });
}
/** The presenter view on `hash` (with `prepare` run on the page first: cues, roles), then the window of the Connect row `row` (operator, overlay). */
async function presenterWindow(hash, row, prepare, pattern) {
  await open(hash);
  await js(prepare + '; return 1;');
  await press('p'); await sleep(2500);
  await b.waitFor(`!!document.querySelector('.presenter-panel, #presenterPanel, .presenter')`, 10000);
  await click('.presenter-more'); await sleep(600);
  await click('.presenter-more-menu button, .presenter-more button, button', '^Connect');
  await b.waitFor(`!!document.querySelector('[data-connect-run="${row}"]')`, 5000);
  return windowOpenedBy(() => gesture(`document.querySelector('[data-connect-run="${row}"]').click(); return 1;`), pattern);
}
/** A narrated copy of the file, as File › Save a narrated copy… makes it (no editor, no presenter view), every slide spoken by the computer from its
    speaker notes (data-narration-tts, "@2 " for a note of click 2): its path. */
let narratedFile = null;
function narratedCopy() {
  if (narratedFile) return narratedFile;
  const part = kind => new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g');   // (markedPart of js/03)
  const html = readFileSync(FILE, 'utf8').replace(part('EDITOR'), '').replace(part('PRESENTER'), '')
    .replace(/ id="deck"/, ' id="deck" data-narrated data-narrated-id="docs-shots" data-no-editor data-no-presenter')
    .replace(/(<section class="scene[^"]*"(?:[^>"']|"[^"]*"|'[^']*')*)>([\s\S]*?<\/section>)/g, (all, open, rest) => {   // (an attribute may hold a translation with tags)
      const notes = /<aside class="speaker-notes"(?:[^>"']|"[^"]*"|'[^']*')*>([\s\S]*?)<\/aside>/.exec(rest);
      if (!notes || / data-narration/.test(open)) return all;
      const lines = [...notes[1].matchAll(/<(p|li)([^>]*)>([\s\S]*?)<\/\1>/g)].map(([, , attributes, words]) => {
        const step = / data-note-step="(\d+)"/.exec(attributes), text = words.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        return text && (step ? '@' + step[1] + ' ' : '') + text;
      }).filter(Boolean);
      return lines.length ? open + ' data-narration-tts="' + lines.join('&#10;').replace(/"/g, '&quot;') + '">' + rest : all;
    });
  narratedFile = join(mkdtempSync(join(tmpdir(), 'docs-shots-')), 'Narrated.html');
  writeFileSync(narratedFile, html);
  return narratedFile;
}
/** A copy of the file with `attributes` added to the slide `name` (the production cues are read when the page starts): its path. */
function fileWithSlideAttributes(name, attributes) {
  const tag = name === 'deck' ? '(<div\\b[^>]*\\bid="deck")' : '(<section\\b[^>]*\\bdata-name="' + name + '")';   // ('deck': the presentation itself)
  const html = readFileSync(FILE, 'utf8').replace(new RegExp(tag), '$1 ' + attributes);
  const folder = mkdtempSync(join(tmpdir(), 'docs-shots-'));
  tempFolders.push(folder);
  writeFileSync(join(folder, 'Presentation.html'), html);
  return join(folder, 'Presentation.html');
}
const tempFolders = [];
/** The print pages of `kind` ('slides' or 'notes', as Settings › Print builds them) shown with print media in a window `width` px wide; the clip of the page of the slide `name` (or of its `part`), at most `maxHeight` px high. */
async function printPage(kind, name, maxHeight, width, part = '') {   // (the other pages are hidden: the page sits at the top, where the screen is)
  await open('#' + name, { width, height: 1400 });
  await settle();
  await js(`window.print = () => {}; document.getElementById('printKind').value = ${JSON.stringify(kind)}; document.getElementById('btnPrint').click(); return 1;`);
  await sleep(2500);
  await b.call('Emulation.setEmulatedMedia', { media: 'print', features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await sleep(1500);
  const box = await js(`const pages = [...document.querySelectorAll('.print-pages > .print-page')], page = pages.find(p => p.querySelector('[data-slide=${JSON.stringify(name)}]'));
    if (!page) return null; pages.forEach(p => { if (p !== page) p.style.display = 'none'; }); scrollTo(0, 0); const r = (${JSON.stringify(part)} ? page.querySelector(${JSON.stringify(part)}) : page).getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: Math.min(r.height, ${maxHeight}), scale: 1 };`);
  if (!box) throw new Error('no print page of ' + name);
  return box;
}

const WINDOW = { width: 1280, height: 720 };   // the extra windows' pictures
const jobs = {
  // ---- the audience's slides ----
  'slide-01-title.png': async () => { await open('#title'); await settle(3500); await mouse(300, 880); await sleep(1200); },
  'slide-08-race.png': async () => { await open('#race'); await settle(); for (let i = 0; i < 3; i++) { await press('ArrowRight'); await sleep(1400); } await mouse(800, 450); await sleep(800); },
  'audience-spotlight.png': async () => { await open('#numbers'); await settle(); await mouse(700, 420); await press('l'); await sleep(300); await mouse(720, 430); await sleep(1200); },
  'audience-zoom.png': async () => { await open('#numbers'); await settle(); await mouse(500, 400); await press('z'); await sleep(300); await mouse(520, 410); await sleep(1200); },
  'theme-light.png': async () => { await open('#numbers', { theme: 'Light' }); await settle(); },
  'theme-high-contrast.png': async () => { await open('#numbers', { theme: 'High contrast' }); await settle(); },
  'template-agenda.png': async () => { await open('#template-agenda', { query: '?templates=1' }); await settle(); },
  'template-chart.png': async () => { await open('#template-chart', { query: '?templates=1' }); await settle(3500); },
  'template-image.png': async () => { await open('#template-image', { query: '?templates=1' }); await settle(); },
  'template-process.png': async () => { await open('#template-process', { query: '?templates=1' }); await settle(); for (let i = 0; i < 4; i++) { await press('ArrowRight'); await sleep(700); } },
  'layout-decision-tree.png': async () => { await open('#template-decision-tree', { query: '?templates=1' }); await settle(); for (let i = 0; i < 4; i++) { await press('ArrowRight'); await sleep(900); } },
  'layout-sankey.png': async () => { await open('#template-sankey', { query: '?templates=1' }); await settle(4000); },
  'layout-uncertainty.png': async () => { await open('#template-uncertainty', { query: '?templates=1' }); await settle(); for (let i = 0; i < 2; i++) { await press('ArrowRight'); await sleep(2500); } },
  'layout-what-if.png': async () => { await open('#template-what-if', { query: '?templates=1' }); await settle(3500); },
  // ---- the presenter view ----
  'presenter-view.png': async () => { await presenter('#cockpit'); await press('ArrowRight'); await sleep(500); await press('ArrowLeft'); await sleep(1800); await calm(); },
  'presenter-more.png': async () => { await presenter(); await click('.presenter-more'); await sleep(1200); },
  'presenter-chapters.png': async () => { await presenter(); await press('c'); await sleep(1500); },
  'presenter-keys.png': async () => { await presenter(); await press('k'); await sleep(1500); },
  'presenter-slides.png': async () => { await presenter(); await press('g'); await sleep(2500); },
  'presenter-texts.png': async () => { await presenter(); await press('t'); await sleep(1500); },
  'presenter-checks.png': async () => {   // (a low battery and fonts still loading, as the guide shows the row with something to look at)
    const added = await b.call('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getBattery = () => Promise.resolve({ level: .18, charging: false });` });
    afterJob = () => b.call('Page.removeScriptToEvaluateOnNewDocument', { identifier: added.result.identifier });
    await presenter('#numbers');
    await js(`Object.defineProperty(document.fonts, 'status', { get: () => 'loading', configurable: true }); return 1;`);   // (only once the page runs: fonts that stay "loading" from the start keep the cover title measuring)
    await sleep(3500);
    return rectOf('.presenter-setup-slot', 8);   // (the warnings sit in the Set up line, right of its name; a slide without a production cue leaves them the whole line)
  },
  'presenter-images.png': async () => { await presenter('#numbers'); await press('t'); await sleep(1000); await click('.texts-drawer button, .texts-drawer [role="tab"]', '^Images$'); await sleep(1500); },
  'presenter-version.png': async () => { await presenter('#what-if'); if (!await click('.presenter-route-button')) throw new Error('no version button'); await sleep(1200); },   // (the example holds the talk version "5 min")
  'settings-panel.png': async () => { await open('#numbers'); await press('s'); await sleep(2500); await calm(); },
  'presenter-click-dots.png': async () => {   // (the dots under the slide: "Click 3 of 4")
    await presenter('#coach'); await press('ArrowRight'); await sleep(1200); await press('ArrowRight'); await sleep(1800); await calm();
    const dots = await rectOf('.presenter-steps', 0);
    if (!dots) throw new Error('no click dots');
    const top = Math.max(0, dots.y - 480);   // (high enough for the slide's eyebrow to be whole)
    return { x: 20, y: top, width: 900, height: dots.y + dots.height + 12 - top, scale: 1 };
  },
  // ---- extra windows (each opened from the presenter view's file in its own address) ----
  'confidence-monitor.png': async () => { await open('#numbers', Object.assign({ query: '?view=confidence' }, WINDOW)); await settle(3000); },
  'teleprompter.png': async () => { await open('#numbers', Object.assign({ query: '?view=prompter' }, WINDOW)); await settle(3000); },
  'reading-view.png': async () => { await open('#numbers', Object.assign({ query: '?view=reading' }, WINDOW)); await settle(3000); },
  'operator-window.png': async () => {
    const cues = 'Sound: short jingle\\nLights: spot on the speaker | at click 1\\nDemo: open the rehearsal report | at click 2';
    useFile = fileWithSlideAttributes('coach', 'data-cues="' + cues.replace(/\\n/g, '&#10;') + '"');
    afterJob = () => { useFile = null; };
    const operator = await presenterWindow('#coach', 'operator', '1', /view=operator/);
    await sleep(2000);
    for (let i = 0; i < 2; i++) { await b.call('Page.bringToFront'); await press('ArrowRight'); await sleep(1500); }
    await operator.front(); await sleep(1500);
    return { call: operator.call };
  },
  'broadcast-overlay.png': async () => {
    useFile = fileWithSlideAttributes('deck', `data-speaker-roles='{"Sam":"Product lead"}'`);
    afterJob = () => { useFile = null; };
    const overlay = await presenterWindow('#chapter-2', 'overlay', '1', /view=overlay/);
    await sleep(1500);
    await b.call('Page.bringToFront'); await sleep(800); await click('button', '^Controls'); await sleep(800); if (!await click('.presenter-overlay-show')) throw new Error('no Show lower third button'); await sleep(1200);
    await overlay.front(); await sleep(2500);
    return { call: overlay.call };
  },
  // ---- a narrated copy ----
  'narrated-start.png': async () => { await open('#title', { file: narratedCopy() }); await settle(2500); },
  'narrated-transcript.png': async () => {
    await open('#quiz', { file: narratedCopy() }); await settle(1500);
    await click('button', '^Start$'); await sleep(2500);
    await press('Escape'); await sleep(800); await calm();   // (stopped: the slide stays put; its note goes)
    await click('button', '^Transcript$'); await sleep(2000);
  },
  // ---- print pages ----
  'slides-page.png': async () => printPage('slides', 'numbers', 2000, 1280, '.print-slide'),
  'handout-page.png': async () => printPage('notes', 'numbers', 476, 730),
  // ---- the editor ----
  'editor.png': async () => { await editor(); },
  'editor-tour.png': async () => { await editor(); await click('[data-command="welcome"], button', '^Welcome screen and tour$') || await command('welcome screen'); await sleep(1200); await click('button', 'Take the 1-minute tour'); await sleep(2000); },
  'editor-file-menu.png': async () => { await b.call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false }); await editor('#numbers', { width: 1920, height: 1080 }); await click('.editor-menubar button, [role="menubar"] button', '^File$'); await sleep(700); await click('.menu-sub-head', '^Export'); await sleep(900); },
  'editor-add-slide.png': async () => { await editor(); await click('.editor-add-slide'); await sleep(3000); },
  'editor-layout-preview.png': async () => { await editor(); await click('.editor-add-slide'); await sleep(2500); await type('gauge'); await sleep(1200); await click('.layout-tile button', 'Preview'); await sleep(2500); },
  'editor-new-presentation.png': async () => { await editor(); await command('new presentation'); await sleep(2000); },
  'editor-slide.png': async () => { await editor(); await click('.editor-tabs [data-tab="slide"]'); await sleep(1500); },
  'editor-element.png': async () => { await editor(); await clickAt('.editor-stage .scene .stats'); await sleep(600); await click('.editor-tabs [data-tab="element"]'); await sleep(1500); },
  'editor-layers.png': async () => { await editor(); await click('.editor-tabs [data-tab="layers"]'); await sleep(1500); },
  'editor-animations.png': async () => { await editor('#race'); await click('.editor-tabs [data-tab="animations"]'); await sleep(800); await press('t'); await sleep(1800); },
  'editor-effect-settings.png': async () => { await editor('#poll'); await clickAt('.editor-stage .scene [class*="fx-poll"]'); await sleep(600); await click('.editor-tabs [data-tab="element"]'); await sleep(1500); },
  'editor-check.png': async () => { await editor(); await command('check my slides'); await sleep(3500); },
  'editor-find.png': async () => { await editor(); await press('k', 'ctrl'); await sleep(500); await type('border'); await sleep(1200); },
  'editor-icon-library.png': async () => { await editor(); await command('icon from the library'); await sleep(2500); },
  'editor-insert.png': async () => { await editor(); await click('.editor button', '^Insert$'); await sleep(1200); },
  'editor-versions.png': async () => { await editor('#numbers', { width: 1920, height: 1080 }); await command('earlier versions'); await sleep(2000); },
  'editor-ai-skill.png': async () => { await editor(); await command('use with an ai assistant'); await sleep(1500); },
  'editor-cues.png': async () => {   // (the Slide tab's Production cues form, filled)
    const cues = 'Sound: short jingle | at start\\nLights: spot on the speaker | at click 1 | stand by 1 click before\\nDemo: open the rehearsal report | at click 2 | no stand by';
    useFile = fileWithSlideAttributes('coach', 'data-cues="' + cues.replace(/\\n/g, '&#10;') + '"');
    afterJob = () => { useFile = null; };
    await editor('#coach');
    await click('.editor-tabs [data-tab="slide"]'); await sleep(1500);
    await js(`const f = document.querySelector('.cue-form'); if (!f) return 0; const d = f.closest('details'); if (d) d.open = true; f.scrollIntoView({ block: 'center' }); return 1;`); await sleep(1000);
  },
  'editor-share-export.png': async () => { await editor('#numbers', { width: 1920, height: 1080 }); await command('share and export'); await sleep(2000); await click('.share-more-toggle'); await sleep(1500); },
  'editor-theme-colours.png': async () => { await editor(); await command('theme and colours'); await sleep(2500); },
  'editor-talk-versions.png': async () => { await editor('#numbers', { width: 1920, height: 1080 }); await command('talk versions'); await sleep(2500); },
  'editor-version-pills.png': async () => {   // (work in the version "5 min": the Slide tab's pills, the dots in the slide list, then the switcher's list open)
    await editor('#what-if', { width: 1920, height: 1080 });
    if (!await click('.editor-version-button')) throw new Error('no version switcher'); await sleep(600);
    if (!await click('[data-action="pick-version"][data-value="v-5min"]')) throw new Error('no version row'); await sleep(800);
    await click('.editor-tabs [data-tab="slide"]'); await sleep(1000); await calm();
    await click('.editor-version-button'); await sleep(1000);
  },
  'editor-ai-assistant.png': async () => { await editor(); await command('ai assistant'); await sleep(2500); },
  'translations-window.png': async () => { await editor(); await command('translations every text'); await sleep(2500); },
};

if (LIST) { console.log(Object.keys(jobs).join('\n')); process.exit(0); }
mkdirSync(OUT, { recursive: true });
b = await launch({ width: 1600, height: 900, minutes: 30 });
mainTargets = new Set((await pageTargets()).map(t => t.targetId));
let failed = 0;
for (const [name, job] of Object.entries(jobs)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  b.errors.length = 0;
  try {
    await b.call('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    const result = await job();
    const { call, ...clip } = result && result.call ? result : { clip: result };
    await save(name, call ? undefined : clip.clip || undefined, call);
    console.log('ok  ', name, b.errors.length ? 'page errors: ' + JSON.stringify(b.errors.slice(0, 3)) : '');
  } catch (error) { failed++; console.log('FAIL', name, error.message); }
  finally {
    await closeOtherWindows();
    if (afterJob) { await afterJob(); afterJob = null; }
  }
}
await b.close();
if (narratedFile) rmSync(dirname(narratedFile), { recursive: true, force: true });
for (const folder of tempFolders) rmSync(folder, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
