// browser.mjs: the browser the three checks (render_check, theme_check, cue_parity) share: starts a headless Chrome or
// Edge with a throw-away profile, talks to it over the DevTools protocol, and closes it again.
//
// Windows: a browser that starts with a NEW profile checks whether the Windows password is empty by trying to log
// on with an empty one; many such runs in a row can LOCK the Windows account. seedPasswordCheck copies the answer the
// person's own Chrome/Edge already saved into the throw-away profile, so the check is not made.
// Do not remove that, and do not start browsers for these checks another way in a loop.
// The browser is closed at the end, also when the script is force-stopped (a watchdog process closes it) or runs longer
// than `minutes`; browsers left by earlier runs are swept; every browser call answers within 30 s.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir, homedir, platform } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const pause = ms => new Promise(r => setTimeout(r, ms));
/** Where a test's time went, in ms (round 311: the laps of the browser tests say it): `sleeps` (sleep), `waits` (waitFor and the quiet waits), `loads` (a page opened until its first slide, see `timed`). */
export const timing = { sleeps: 0, waits: 0, loads: 0 };
/** Runs `work` and counts all its time as `kind` (the sleeps and waits inside it are not counted twice). */
export async function timed(kind, work) {
  const before = { ...timing }, began = Date.now();
  try { return await work(); } finally { Object.assign(timing, before); timing[kind] += Date.now() - began; }
}
/** `settle(ms)`, when a test runner set it, takes the place of the pauses of 250 to 4000 ms (tests/flow_runner.mjs: until the page is quiet, at most `ms`). */
export const pace = { settle: null };
export const sleep = async (ms, whole) => {   // (`whole`: never shorter, for a "nothing happens" check)
  if (!whole && pace.settle && ms >= 250 && ms <= 4000) return pace.settle(ms);
  const began = Date.now();
  await pause(ms);
  timing.sleeps += Date.now() - began;
};
/** Every browser call answers within this time (a page that hangs must never freeze the script). */
const CALL_TIMEOUT_MS = 30000;
/** How long a presentation may take to show its first slide. */
export const START_MS = 60000;

/** The options the checks share, taken out of `args` (what is left: the file, an output folder). Always --templates and
    --width W --height H; with `slides` also --slide a,b, --shard i/n and --fast (then `wait` sleeps `fastFactor` of the time).
    `flag(name, fallback)` takes a check's own option with a value. */
export function parseOptions(args, { slides = true, fastFactor = 1 } = {}) {
  const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
  const has = name => { const i = args.indexOf(name); if (i >= 0) args.splice(i, 1); return i >= 0; };
  const options = { flag };
  if (slides) {
    const onlySlide = flag('--slide', null), shardArg = flag('--shard', null);
    options.onlySlide = onlySlide;
    options.onlySlides = onlySlide ? new Set(onlySlide.split(',')) : null;   // --slide a,b,c: only these
    options.shard = shardArg ? { i: Number(shardArg.split('/')[0]), n: Number(shardArg.split('/')[1]) } : null;   // --shard i/n: every n-th slide from i
    const { i, n } = options.shard || { i: 0, n: 1 };
    if (!(Number.isInteger(i) && Number.isInteger(n) && i >= 0 && i < n)) { console.error('--shard i/n needs 0 <= i < n (got ' + shardArg + ').'); process.exit(2); }
    options.fast = has('--fast');   // shorter waits
    options.wait = ms => sleep(options.fast ? Math.round(ms * fastFactor) : ms);
  }
  options.withTemplates = has('--templates');
  options.width = Number(flag('--width', 1600));
  options.height = Number(flag('--height', 900));
  return options;
}

/** Opens the presentation `file` (with ?templates=1 when `templates`) and waits up to `ms` for its first slide; false when it did not start. */
export function openDeck({ call, waitFor }, file, { templates = false, ms = START_MS } = {}) {
  return timed('loads', async () => {
    await call('Page.navigate', { url: pathToFileURL(resolve(file)).href + (templates ? '?templates=1' : '') });
    return waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, ms);
  });
}

export function findBrowser() {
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
// A folder the sweep may delete: one launch() made itself (its marker is in it), directly inside the temp folder; never a kept or a person's own profile.
export const MARKER = 'deck-throwaway.marker';
export function sweepable(dir, root = tmpdir()) {
  try {
    return /^deck-(test|render)-/.test(basename(dir)) && existsSync(join(dir, MARKER)) && realpathSync.native(dirname(resolve(dir))) === realpathSync.native(root);
  } catch { return false; }
}

function sweepStaleBrowsers() {
  if (platform() !== 'win32') return;
  const stamp = join(tmpdir(), 'deck-test-sweep.stamp');   // (one sweep a minute: twenty browsers of one test run start side by side, and twenty process lists at once slowed their start)
  try { if (Date.now() - statSync(stamp).mtimeMs < 60000) return; } catch { /* no sweep yet */ }
  try { writeFileSync(stamp, String(process.pid)); } catch { /* sweep anyway */ }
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
    if (!sweepable(dir)) continue;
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

/** What a Windows test's input means on a Mac: Ctrl+click is Cmd+click (a Mac makes a right-click of Ctrl), and a key sent by a test edits only with its native command named (Ctrl+Z, Enter, Backspace...). */
export function asMac(method, params) {
  if (method === 'Input.dispatchMouseEvent') return (params.modifiers || 0) & 2 ? { ...params, modifiers: (params.modifiers & ~2) | 4 } : params;
  if (method !== 'Input.dispatchKeyEvent') return params;
  if (params.commands || (params.type !== 'rawKeyDown' && params.type !== 'keyDown')) return params;
  const mods = params.modifiers || 0, key = String(params.key || '').toLowerCase();
  const name = mods === 2 ? { z: 'undo', y: 'redo', x: 'cut', c: 'copy', v: 'paste', a: 'selectAll' }[key] : mods === 10 && key === 'z' ? 'redo'
    : mods === 0 || mods === 8 ? { enter: mods ? 'insertLineBreak' : 'insertNewline', backspace: 'deleteBackward', delete: 'deleteForward' }[key] : '';
  return name ? { ...params, commands: [name] } : params;
}

/** Flags for a test browser (round 311): no timer or renderer throttling of a window in the background (the audience, operator and reading windows), no extensions, updates, sync or sound. */
const QUIET_FLAGS = ['--disable-background-timer-throttling', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-extensions',
  '--disable-component-update', '--disable-default-apps', '--disable-sync', '--mute-audio'];

/** The calls over the browser's socket. A lost connection, or a watched page that crashed or closed, answers every
    waiting and later call with an error at once (`gone` says why), so a script never waits for a page that is not there. */
export function connect(socket) {
  let id = 0, gone = '', page = {};
  const pending = new Map(), listeners = [];
  const call = (method, params) => send(method, params, page.sessionId);
  const lose = why => { if (gone) return; call.gone = gone = why; for (const done of pending.values()) done({ error: { message: gone } }); pending.clear(); };
  socket.onclose = () => lose('the browser closed the connection');
  socket.onmessage = message => {
    const data = JSON.parse(message.data);
    if (data.id && pending.has(data.id)) { pending.get(data.id)(data); pending.delete(data.id); return; }
    if (data.method === 'Target.targetCrashed' && data.params.targetId === page.targetId) lose('the page crashed');
    if (data.method === 'Target.detachedFromTarget' && data.params.sessionId === page.sessionId) lose('the page closed');
    listeners.forEach(l => l(data));
  };
  // every browser call answers within 30 s (a page that hangs must never freeze the script): after that it resolves with an error
  const send = (method, params = {}, sessionId) => new Promise(done => {
    if (gone) return done({ error: { message: gone } });
    if (process.env.DECK_TEST_AS_WINDOWS && method.startsWith('Input.')) params = asMac(method, params);
    const n = ++id;
    const timer = setTimeout(() => { if (pending.delete(n)) done({ error: { message: 'no answer in ' + CALL_TIMEOUT_MS / 1000 + ' s: ' + method } }); }, CALL_TIMEOUT_MS);
    pending.set(n, data => { clearTimeout(timer); done(data); });
    try { socket.send(JSON.stringify(sessionId ? { id: n, method, params, sessionId } : { id: n, method, params })); }
    catch (e) { clearTimeout(timer); pending.delete(n); done({ error: { message: String(e) } }); }
  });
  return { send, call, listeners, watch: (targetId, sessionId) => { page = { targetId, sessionId }; }, get gone() { return gone; } };
}

// Starts the browser and opens one page session. Returns { call, evaluate, waitFor, key, errors, close }.
// errors collects the page's script errors and console errors; `close()` closes the browser and removes its profile.
export async function launch({ width = 1600, height = 900, minutes = 15, args = [], profile: kept = '' } = {}) {   // (args: extra browser flags, e.g. a fake microphone; profile: a folder kept between runs, e.g. for downloaded models)
  const browserPath = findBrowser();
  sweepStaleBrowsers();
  const profile = kept ? resolve(kept) : mkdtempSync(join(tmpdir(), 'deck-render-'));
  if (kept) { mkdirSync(profile, { recursive: true }); rmSync(join(profile, 'DevToolsActivePort'), { force: true }); }   // (a kept profile: the port of its last run is stale)
  if (!kept) writeFileSync(join(profile, MARKER), '');   // (sweepable: ours to delete)
  writeFileSync(join(profile, 'owner.pid'), String(process.pid));   // (sweepStaleBrowsers: whose browser this is)
  if (!kept || !existsSync(join(profile, 'Local State'))) seedPasswordCheck(profile, browserPath);
  const child = spawn(browserPath, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check',
    '--allow-file-access-from-files', `--window-size=${width},${height}`, ...QUIET_FLAGS, ...args, 'about:blank'], { stdio: 'ignore', detached: platform() !== 'win32' });
  let finished = false;
  // (on Windows the started chrome.exe can hand over to another browser process and exit; the real one is asked below)
  let browserPid = child.pid;
  const kill = () => {
    for (const pid of new Set([browserPid, child.pid])) {
      try { if (platform() === 'win32') execFileSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); else process.kill(-pid, 'SIGKILL'); } catch { /* gone */ }
    }
    if (!kept) try { rmSync(profile, { recursive: true, force: true }); } catch { /* locked: the temp folder is cleaned later */ }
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
  // A run never takes longer than `minutes`: a hung page must not keep a browser open.
  setTimeout(() => { console.error(`Stopped: the check took longer than ${minutes} minutes.`); process.exit(2); }, minutes * 60000).unref();

  // (up to a minute: with twenty test browsers starting side by side on a busy machine, one took longer than the 15 s this waited before round 250)
  let port = null, wsPath = null;
  const waitFrom = Date.now();
  while (!port && Date.now() - waitFrom < START_MS) { await pause(100); try { [port, wsPath] = readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').trim().split(/\r?\n/); } catch { /* not yet */ } }
  if (!port) { console.error(`The browser did not start (no debugging port after ${Math.round((Date.now() - waitFrom) / 1000)} s; ${Math.round(process.uptime())} s since this script started).`); process.exit(2); }
  const socket = new WebSocket(`ws://127.0.0.1:${port}${wsPath}`);
  await new Promise((ok, fail) => { socket.onopen = ok; socket.onerror = fail; });
  const link = connect(socket), { send, listeners } = link;
  // the real browser process (to close it and everything it started), then the watchdog for it
  try { const main = (await Promise.race([send('SystemInfo.getProcessInfo'), pause(5000)]))?.result?.processInfo?.find(p => p.type === 'browser'); if (main?.id) browserPid = main.id; } catch { /* keep child.pid */ }
  try { spawn(process.execPath, ['-e', WATCHDOG, String(process.pid), String(browserPid), kept ? '' : profile], { stdio: 'ignore', detached: true, windowsHide: true }).unref(); } catch { /* the exit handler still closes the browser */ }

  const { targetId } = (await send('Target.createTarget', { url: 'about:blank' })).result;
  const { sessionId } = (await send('Target.attachToTarget', { targetId, flatten: true })).result;
  link.watch(targetId, sessionId);
  const { call } = link;
  const errors = [], others = new Set();   // (others: the sessions of windows the page opened, whose script errors count too)
  listeners.push(m => {
    if (m.method === 'Target.targetCreated' && m.params.targetInfo.type === 'page' && m.params.targetInfo.openerId === targetId) {
      send('Target.attachToTarget', { targetId: m.params.targetInfo.targetId, flatten: true }).then(({ result }) => { if (result) { others.add(result.sessionId); send('Runtime.enable', {}, result.sessionId); } });
      return;
    }
    if (others.has(m.sessionId)) { if (m.method === 'Runtime.exceptionThrown') errors.push('second window: ' + (m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text)); return; }
    if (m.sessionId !== sessionId) return;
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description?.split('\n')[0] || m.params.exceptionDetails.text);
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map(a => a.value || a.description).join(' ').slice(0, 300));
    if (m.method === 'Page.javascriptDialogOpening') call('Page.handleJavaScriptDialog', { accept: true });
  });
  await call('Runtime.enable'); await call('Page.enable');
  // The tests press Ctrl and read 'Ctrl' in texts: on a Mac, test.py asks the page to call itself Windows (an iPad, a Mac with touch, stays what it is). Nor does it hyphenate there: a Windows test browser has no word lists, a Mac one does (an adopted sheet is never saved into a copy).
  if (process.env.DECK_TEST_AS_WINDOWS) await call('Page.addScriptToEvaluateOnNewDocument', { source: "{ const real = Object.getOwnPropertyDescriptor(Navigator.prototype, 'platform').get; Object.defineProperty(Navigator.prototype, 'platform', { configurable: true, get() { const value = real.call(this); return /^Mac/.test(value) && !this.maxTouchPoints ? 'Win32' : value; } }); const sheet = new CSSStyleSheet(); sheet.replaceSync('* { hyphens: manual !important; }'); document.adoptedStyleSheets = [sheet]; }" });
  await send('Target.setDiscoverTargets', { discover: true });   // (never Target.setAutoAttach: it made pages hang while they load, round 337)
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });   // (as most screens: animations on)
  const evaluate = async expression => { const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.error) throw new Error(r.error.message); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'evaluate failed'); return r.result?.result?.value; };
  const waitFor = (expression, ms = 15000) => timed('waits', async () => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await evaluate(expression)) return true; } catch (error) { if (link.gone) throw error; /* not yet */ } await pause(50); } return false; });
  const key = async (k, code, keyCode) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: keyCode }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: keyCode }); };
  const close = async () => {
    try { await Promise.race([send('Browser.close'), pause(2000)]); } catch { /* closing anyway below */ }
    try { socket.close(); } catch { /* closed */ }
    kill(); finished = true;
  };
  return { profile, call, evaluate, waitFor, key, errors, close, send };   // (send: a browser-level call, or one to another target's session: a window the page opened)
}
