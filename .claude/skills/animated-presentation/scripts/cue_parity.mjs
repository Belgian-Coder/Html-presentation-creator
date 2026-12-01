// cue_parity.mjs: checks that every way of showing a slide's click state shows the SAME state.
//   The cue state of a slide (click items shown, what is dimmed, what the effects show, the words a viewer can read) is set
//   by one function in the file (applyCueState). This script plays every slide live (real Next presses, waits until it has
//   settled) and compares the live state at the start, a middle click and the end with the still copy (thumbnails, print,
//   previews: window.__deckCue.still) and the picture export (Save slides as pictures; the editor is opened for it).
//   Compared: each click item (is-revealed, is-dimmed, visible or not; also the ones an effect makes), the slide's focus
//   mark, each effect's classes, and the readable words outside the effects.
//
//   node cue_parity.mjs <file.html> [--templates] [--slide a,b] [--fast] [--json out.json] [--width 1600 --height 900]
//   --templates: the slide templates (+ Slide layouts) too (?templates=1)   --slide a,b: only those slides   --fast: shorter waits
//
//   Documented exceptions (not compared): a slide without clicks plays by itself, so only its click items are compared;
//   at the end the still copy (a handout) shows nothing dimmed and the written items of an effect that draws itself live
//   (a terminal), so only is-revealed is compared there; the run-state marks of an effect (fx-live, fx-first,
//   fx-still, fx-paused, fx-open, *-instant, is-*), its run-time parts and the words it draws itself (a rolling number); the words of the six
//   slides with their own script (timeline, mindset, flow, docs, product, reuse); the inert / aria-hidden marks (a still
//   copy is hidden from assistive technology as a whole); the layer boxes of the pyramid (drawn undrawn live, so a box is shown
//   before its click, hidden in a copy: only is-revealed is compared); a faded-out click item counts as hidden (opacity under .15).
//   Exit code 1 when there are differences, 2 when the check could not run.
//
// Node 22+ (built-in WebSocket), Chrome or Edge installed (CHROME_PATH to choose). Nothing else, no npm packages.
// The browser is the same as render_check.mjs uses: a throw-away profile, the Windows password-check answer copied
// in (seedPasswordCheck: do not remove it), a watchdog process that closes the browser if this script is stopped,
// a sweep of browsers left by earlier runs, every browser call answered within 30 s, and a 25 minute limit.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir, homedir, platform } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const onlySlide = flag('--slide', null);
const onlySlides = onlySlide ? new Set(onlySlide.split(',')) : null;
const jsonOut = flag('--json', null);
const fast = args.includes('--fast'); if (fast) args.splice(args.indexOf('--fast'), 1);
const wait = ms => sleep(fast ? Math.round(ms * .5) : ms);
const withTemplates = args.includes('--templates'); if (withTemplates) args.splice(args.indexOf('--templates'), 1);
const width = Number(flag('--width', 1600)), height = Number(flag('--height', 900));
const [file] = args;
if (!file) { console.log('node cue_parity.mjs <file.html> [--templates] [--slide a,b] [--fast] [--json out.json]'); process.exit(2); }
const page = resolve(file);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function findBrowser() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const env = process.env, home = homedir();
  const list = {
    win32: [join(env.PROGRAMFILES || 'C:\\Program Files', 'Google\\Chrome\\Application\\chrome.exe'), join(env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Google\\Chrome\\Application\\chrome.exe'),
      join(env.LOCALAPPDATA || join(home, 'AppData\\Local'), 'Google\\Chrome\\Application\\chrome.exe'), join(env['PROGRAMFILES(X86)'] || 'C:\\Program Files (x86)', 'Microsoft\\Edge\\Application\\msedge.exe'),
      join(env.PROGRAMFILES || 'C:\\Program Files', 'Microsoft\\Edge\\Application\\msedge.exe')],
    darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', join(home, 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'), '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium'],
    linux: ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'],
  }[platform()] || [];
  const found = list.find(path => existsSync(path));
  if (!found) throw new Error('No Chrome or Edge found. Set CHROME_PATH to the browser program.');
  return found;
}

/** Windows: copy the saved "is the Windows password empty?" answer into the new profile (see the top of this file). */
function seedPasswordCheck(profile, browser) {
  if (platform() !== 'win32' || !process.env.LOCALAPPDATA) return;
  const vendor = /msedge/i.test(browser) ? ['Microsoft', 'Edge'] : ['Google', 'Chrome'];
  try {
    const saved = JSON.parse(readFileSync(join(process.env.LOCALAPPDATA, ...vendor, 'User Data', 'Local State'), 'utf8')).password_manager || {};
    if (!saved.os_password_last_changed) return;
    writeFileSync(join(profile, 'Local State'), JSON.stringify({ password_manager: { os_password_blank: saved.os_password_blank === true, os_password_last_changed: saved.os_password_last_changed } }));
  } catch { /* no saved answer */ }
}

// Test browsers left behind by runs that were force-stopped: each profile folder (deck-test-*, deck-render-*) holds
// owner.pid, the test script that started it. A browser whose script is gone (or whose profile has no owner and is
// older than 20 minutes) is closed and its folder removed. Windows only (elsewhere the process group kill suffices).
function sweepStaleBrowsers() {
  if (platform() !== 'win32') return;
  let list = [];
  try {
    const out = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command',
      "Get-CimInstance Win32_Process -Filter \"Name='chrome.exe' OR Name='msedge.exe'\" | Where-Object { $_.CommandLine -match 'deck-(test|render)-' } | Select-Object ProcessId,CommandLine | ConvertTo-Json -Compress"],
      { encoding: 'utf8', windowsHide: true, timeout: 20000 }).trim();
    list = out ? [].concat(JSON.parse(out)) : [];
  } catch { return; }
  const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  const stale = new Map();   // profile folder -> process ids
  for (const item of list) {
    const found = /--user-data-dir="?([^"]*?deck-(?:test|render)-[A-Za-z0-9-]+)/.exec(item.CommandLine || '');
    if (!found) continue;
    const dir = found[1];
    let owner = 0, old = true;
    try { owner = Number(readFileSync(join(dir, 'owner.pid'), 'utf8')); } catch { /* none */ }
    try { old = Date.now() - statSync(dir).mtimeMs > 20 * 60000; } catch { /* folder gone */ }
    if (owner ? alive(owner) : !old) continue;
    if (!stale.has(dir)) stale.set(dir, []);
    stale.get(dir).push(item.ProcessId);
  }
  for (const [dir, pids] of stale) {
    for (const pid of pids) { try { execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch { /* gone */ } }
    try { rmSync(dir, { recursive: true, force: true }); } catch { /* still locked: next sweep */ }
  }
  if (stale.size) console.error(`Closed ${stale.size} test browser(s) left by earlier runs.`);
}

const browserPath = findBrowser();
sweepStaleBrowsers();
const profile = mkdtempSync(join(tmpdir(), 'deck-render-'));
writeFileSync(join(profile, 'owner.pid'), String(process.pid));   // (sweepStaleBrowsers: whose browser this is)
seedPasswordCheck(profile, browserPath);
const child = spawn(browserPath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
  '--allow-file-access-from-files', `--window-size=${width},${height}`, 'about:blank'], { stdio: 'ignore', detached: platform() !== 'win32' });
let finished = false;
// (on Windows the started chrome.exe can hand over to another browser process and exit; the real one is asked below)
let browserPid = child.pid;
const kill = () => {
  for (const pid of new Set([browserPid, child.pid])) {
    try { if (platform() === 'win32') execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); else process.kill(-pid, 'SIGKILL'); } catch { /* gone */ }
  }
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* locked: the temp folder is cleaned later */ }
};
process.on('exit', () => { if (!finished) kill(); });
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(130));
// A force-stopped script (a tool timeout, Task Manager) runs no exit handler, so its browser kept running and filled
// the memory. A small separate watchdog closes the browser and removes its profile as soon as this script is gone.
const WATCHDOG = `const [parent, browser] = process.argv.slice(1, 3).map(Number), dir = process.argv[3];
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
const timer = setInterval(() => {
  if (!alive(browser)) { clearInterval(timer); return; }
  if (alive(parent)) return;
  clearInterval(timer);
  try { if (process.platform === 'win32') require('child_process').execFileSync('taskkill', ['/PID', String(browser), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); else process.kill(-browser, 'SIGKILL'); } catch {}
  setTimeout(() => { try { require('fs').rmSync(dir, { recursive: true, force: true }); } catch {} }, 1500);
}, 1000);`;
const startWatchdog = () => { try { spawn(process.execPath, ['-e', WATCHDOG, String(process.pid), String(browserPid), profile], { stdio: 'ignore', detached: true, windowsHide: true }).unref(); } catch { /* the exit handler still closes the browser */ } };
// A run never takes longer than 25 minutes: a hung page must not keep a browser open.
setTimeout(() => { console.error('Stopped: the check took longer than 25 minutes.'); process.exit(2); }, 25 * 60000).unref();

let port = null, wsPath = null;
for (let i = 0; i < 150 && !port; i++) { await sleep(100); try { [port, wsPath] = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').trim().split(/\r?\n/); } catch { /* not yet */ } }
if (!port) { console.error('The browser did not start.'); process.exit(2); }
const socket = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
await new Promise((ok, fail) => { socket.onopen = ok; socket.onerror = fail; });
let id = 0; const pending = new Map(), listeners = [];
socket.onmessage = message => { const data = JSON.parse(message.data); if (data.id && pending.has(data.id)) { pending.get(data.id)(data); pending.delete(data.id); } else listeners.forEach(l => l(data)); };
// every browser call answers within 30 s (a page that hangs must never freeze the script): after that it resolves with an error
const send = (method, params = {}, sessionId) => new Promise(done => { const n = ++id; const timer = setTimeout(() => { if (pending.delete(n)) done({ error: { message: 'no answer in 30 s: ' + method } }); }, 30000); pending.set(n, data => { clearTimeout(timer); done(data); }); try { socket.send(JSON.stringify(sessionId ? { id: n, method, params, sessionId } : { id: n, method, params })); } catch (e) { clearTimeout(timer); pending.delete(n); done({ error: { message: String(e) } }); } });
// the real browser process (to close it and everything it started), then the watchdog for it
try { const main = (await Promise.race([send('SystemInfo.getProcessInfo'), sleep(5000)]))?.result?.processInfo?.find(p => p.type === 'browser'); if (main?.id) browserPid = main.id; } catch { /* keep child.pid */ }
startWatchdog();

const { targetId } = (await send('Target.createTarget', { url: 'about:blank' })).result;
const { sessionId } = (await send('Target.attachToTarget', { targetId, flatten: true })).result;
const call = (method, params) => send(method, params, sessionId);
const errors = [];
listeners.push(m => {
  if (m.sessionId !== sessionId) return;
  if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' ').slice(0, 300));
  if (m.method === 'Page.javascriptDialogOpening') call('Page.handleJavaScriptDialog', { accept: true });
});
await call('Runtime.enable'); await call('Page.enable');
await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });   // (as most screens: animations on)
const evaluate = async expression => { const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.error) throw new Error(r.error.message); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'evaluate failed'); return r.result?.result?.value; };
const waitFor = async (expression, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await evaluate(expression)) return true; } catch { /* not yet */ } await sleep(50); } return false; };
const key = async (k, code, keyCode) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: keyCode }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: keyCode }); };

const ACTIVE = `document.querySelector('#stage > section.scene.is-active')`;
const SETTLED = `(() => typeof window.__deckSettled !== 'function' || window.__deckSettled())()`;
const BUSY = `typeof window.__deckBusy === 'function' && window.__deckBusy()`;
const LIVE = `(() => { const state = window.__deckCue.live(); return state ? JSON.stringify(state) : 'null'; })()`;
const OWN_CLICKS = new Set(['timeline', 'mindset', 'flow', 'docs', 'product', 'reuse']);   // slides whose clicks run their own script: their words are not compared
const report = { file: page, slides: 0, comparisons: 0, differences: [], notes: [] };

/** Differences between the live state and a still state of one slide at one step. */
function compare(slide, step, total, path, live, still) {
  const found = [], add = (kind, a, b) => found.push({ slide, step, total, path, kind, live: String(a).slice(0, 160), still: String(b).slice(0, 160) });
  const end = total > 0 && step >= total, plain = item => (end || slide === 'template-pyramid' ? item.split(' ').slice(0, 3).join(' ') : item);   // (the end of print and thumbnails: nothing dimmed, a handout, and an effect's written items shown where the live effect draws its own)
  const same = (kind, a, b, norm = text => text) => { const at = a.length === b.length ? a.findIndex((item, index) => norm(item) !== norm(b[index])) : 0; if (a.length !== b.length || at >= 0) add(kind, a[at] ?? a.length, b[at] ?? b.length); };
  same('items', live.items, still.items, plain);
  if (!total) return found;   // (a slide without clicks plays by itself: its effects and words move with time, a still shows them settled)
  if (!end && live.focus !== still.focus) add('focus', live.focus, still.focus);
  same('effects', live.fx, still.fx);
  if (!OWN_CLICKS.has(slide) && live.text.replace(/\s/g, '') !== still.text.replace(/\s/g, '')) add('words', live.text, still.text);
  return found;
}

try {
  await call('Page.navigate', { url: pathToFileURL(page).href + (withTemplates ? '?templates=1' : '') });
  if (!await waitFor(`document.readyState === 'complete' && !!${ACTIVE}`)) throw new Error('the presentation did not start (no active slide after 15 s)');
  if (!await evaluate(`!!window.__deckCue`)) throw new Error('this file has no window.__deckCue (an older version of the presentation)');
  const names = (await evaluate(`[...document.querySelectorAll('#stage > section.scene')].map(scene => scene.dataset.name)`)).filter(name => !onlySlides || onlySlides.has(name));
  const live = new Map();   // slide name -> { total, states: { step: state } }
  // phase A: each slide played with Next presses, and the page's still copy (print, thumbnails, preview) at the start, a middle click and the end
  for (const name of names) {
    await evaluate(`location.hash = ${JSON.stringify(name)}; true`);
    if (!await waitFor(`${ACTIVE}?.dataset.name === ${JSON.stringify(name)}`, 5000)) { report.notes.push(`${name}: could not be shown`); continue; }
    await wait(900);
    await waitFor(SETTLED, 10000);
    const start = JSON.parse(await evaluate(LIVE));
    const total = start.steps, points = [...new Set([0, total >= 2 ? Math.floor(total / 2) : 0, total])];
    const states = { 0: start };
    live.set(name, { total, states });
    for (let step = 1; step <= total; step++) {
      for (let attempt = 0; attempt < 3; attempt++) {   // (a slide that plays holds the next press: it is tried again)
        await key('ArrowRight', 'ArrowRight', 39);
        if (await waitFor(`window.__deckCue.live()?.step === ${step}`, 1500)) break;
        await waitFor(`!(${BUSY})`, 5000);
      }
      if (!points.includes(step)) { await wait(250); continue; }
      await wait(500);
      await waitFor(SETTLED, 10000);
      states[step] = JSON.parse(await evaluate(LIVE));
      if (states[step]?.step !== step) { report.notes.push(`${name}: could not reach click ${step}`); delete states[step]; }
    }
    for (const step of points.filter(step => states[step])) {
      const still = JSON.parse(await evaluate(`JSON.stringify(window.__deckCue.still(${JSON.stringify(name)}, ${step}))`));
      report.comparisons++;
      report.differences.push(...compare(name, step, total, 'copy', states[step], still));
    }
    report.slides++;
  }
  // phase B: the picture export (Save slides as pictures) needs the editor open
  await key('e', 'KeyE', 69);
  if (!await waitFor(`!!document.querySelector('.editor:not([hidden]) .editor-stage .scene') && typeof window.__deckCuePicture === 'function'`, 10000)) report.notes.push('the editor did not open: the picture export was not compared');
  else for (const [name, { total, states }] of live) {
    for (const step of Object.keys(states).map(Number)) {
      const picture = JSON.parse(await evaluate(`JSON.stringify(window.__deckCuePicture(${JSON.stringify(name)}, ${step}))`));
      report.comparisons++;
      report.differences.push(...compare(name, step, total, 'picture', states[step], picture));
    }
  }
} catch (error) {
  console.error('The check failed: ' + (error?.message || error)); process.exitCode = 2;
} finally {
  report.errors = errors;
  if (jsonOut) { try { writeFileSync(resolve(jsonOut), JSON.stringify(report, null, 1)); } catch { /* not writable */ } }
  try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* closing anyway below */ }
  try { socket.close(); } catch { /* closed */ }
  kill(); finished = true;
}
console.log(`${report.slides} slides, ${report.comparisons} comparisons, ${report.differences.length} differences, ${errors.length} script errors.`);
report.differences.slice(0, 60).forEach(d => console.log(`  - ${d.slide} click ${d.step}/${d.total} [${d.path}] ${d.kind}: live "${d.live}" | still "${d.still}"`));
if (report.differences.length > 60) console.log(`  ... ${report.differences.length - 60} more (use --json)`);
report.notes.forEach(note => console.log('  note: ' + note));
errors.forEach(text => console.log('  script error: ' + text));
process.exit(process.exitCode || (report.differences.length || errors.length ? 1 : 0));
