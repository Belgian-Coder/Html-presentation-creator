// docs_shots.mjs: takes the pictures of docs/ again from the built Presentation.html, in the default Dark theme, at the sizes the guide uses.
//   node tools/docs_shots.mjs [Presentation.html] [--out docs] [--only editor.png,presenter-view.png] [--list]
// One headless Chrome or Edge for the whole run (the skill's browser.mjs: a throw-away profile, closed at the end; never one browser per picture).
// Each picture is a job: it opens the file fresh (cleared storage, first-run tips marked as seen), does what the guide describes and saves the
// screen or one part of it. A job that fails says so and leaves the old picture alone. Check the new pictures by eye before committing them.
import { launch, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = name => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : null; };
const OUT = resolve(flag('--out') || join(ROOT, 'docs'));
const ONLY = (flag('--only') || '').split(',').filter(Boolean);
const LIST = args.includes('--list') ? args.splice(args.indexOf('--list'), 1) : null;
const FILE = resolve(args[0] || join(ROOT, 'Presentation.html'));

let b;   // the browser: { call, evaluate, waitFor, errors }
const js = code => b.evaluate(`(() => { ${code} })()`);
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
async function open(hash = '', { query = '', width = 1600, height = 900, file = FILE, theme = '' } = {}) {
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
  await press('e');
  await b.waitFor(`!!document.querySelector('.editor:not([hidden]) .editor-stage .scene')`, 20000);
  await sleep(1500);
  await click('.welcome-tile[data-welcome="continue"], button', '^(Keep working on this|Look around the example)');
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
/** Saves the screen (or the part `clip`) as `name` in the output folder. */
async function save(name, clip) {
  const shot = await b.call('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip } : {}));
  if (!shot.result) throw new Error('no picture: ' + JSON.stringify(shot.error));
  writeFileSync(join(OUT, name), Buffer.from(shot.result.data, 'base64'));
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
  'presenter-images.png': async () => { await presenter('#numbers'); await press('t'); await sleep(1000); await click('.texts-drawer button, .texts-drawer [role="tab"]', '^Images$'); await sleep(1500); },
  // ---- extra windows (each opened from the presenter view's file in its own address) ----
  'confidence-monitor.png': async () => { await open('#numbers', Object.assign({ query: '?view=confidence' }, WINDOW)); await settle(3000); },
  'teleprompter.png': async () => { await open('#numbers', Object.assign({ query: '?view=prompter' }, WINDOW)); await settle(3000); },
  'reading-view.png': async () => { await open('#numbers', Object.assign({ query: '?view=reading' }, WINDOW)); await settle(3000); },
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
  'translations-window.png': async () => { await editor(); await command('translations every text'); await sleep(2500); },
};

/** Pictures this script does not take: they need a live talk (the check row with a problem, the operator window and the overlay fed by a
    presenting window), a narrated copy with narration, or the browser's print preview. Take them by hand, at the size the old picture has. */
const BY_HAND = ["presenter-checks.png", "operator-window.png", "broadcast-overlay.png", "narrated-start.png", "narrated-transcript.png", "slides-page.png", "handout-page.png"];

if (LIST) { console.log(Object.keys(jobs).join('\n') + '\nby hand: ' + BY_HAND.join(', ')); process.exit(0); }
mkdirSync(OUT, { recursive: true });
b = await launch({ width: 1600, height: 900, minutes: 30 });
let failed = 0;
for (const [name, job] of Object.entries(jobs)) {
  if (ONLY.length && !ONLY.includes(name)) continue;
  b.errors.length = 0;
  try {
    await b.call('Emulation.setEmulatedMedia', { media: '', features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
    const clip = await job();
    await save(name, clip || undefined);
    console.log('ok  ', name, b.errors.length ? 'page errors: ' + JSON.stringify(b.errors.slice(0, 3)) : '');
  } catch (error) { failed++; console.log('FAIL', name, error.message); }
}
await b.close();
process.exit(failed ? 1 : 0);
