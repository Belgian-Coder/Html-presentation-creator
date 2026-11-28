// theme_check.mjs: switches a presentation through every theme and runs the editor's own "Check my slides" in each:
// which texts are hard to read (contrast) and which do not fit, per theme. It uses the same measurements as the editor
// (it clicks the theme tiles and the Check button of the open editor), so a finding here is a finding there.
//
//   node theme_check.mjs <file.html> [--templates] [--theme "Light,Dark"] [--width 1600 --height 900]
//   --templates: the slide layouts of + Slide are checked too (they are added as slides to a temporary copy of the file;
//                the file itself is never changed)
//   --theme a,b: only these themes (names as the theme gallery shows them)
//
// Node 22+ (built-in WebSocket), Chrome or Edge installed (CHROME_PATH to choose). Nothing else, no npm packages.
// Prints, per theme, the rows of the check that are a contrast or fit problem (a row is one slide and one kind of problem,
// with its count); exit code 1 when there are problems or script errors. The browser gets its own throw-away profile and
// is closed at the end, also when this script is force-stopped (a watchdog process closes it) or runs longer than 15 minutes.
//
// Windows: a browser that starts with a NEW profile checks whether the Windows password is empty by trying to log
// on with an empty one; many such runs in a row can LOCK the Windows account. This script copies the answer the
// person's own Chrome/Edge already saved into the throw-away profile, so the check is not made (seedPasswordCheck).
// Do not remove that, and do not start browsers for this file another way in a loop.
import { spawn, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { tmpdir, homedir, platform } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const flag = (name, fallback) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : fallback; };
const onlyThemes = flag('--theme', null);
const onlyThemeNames = onlyThemes ? new Set(onlyThemes.split(',').map(name => name.trim())) : null;
const withTemplates = args.includes('--templates'); if (withTemplates) args.splice(args.indexOf('--templates'), 1);
const width = Number(flag('--width', 1600)), height = Number(flag('--height', 900));
const [file] = args;
if (!file) { console.log('node theme_check.mjs <file.html> [--templates] [--theme "Light,Dark"] [--width W --height H]'); process.exit(2); }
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
// A run never takes longer than 15 minutes: a hung page must not keep a browser open.
setTimeout(() => { console.error('Stopped: the check took longer than 15 minutes.'); process.exit(2); }, 15 * 60000).unref();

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
await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
const evaluate = async expression => { const r = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (r.error) throw new Error(r.error.message); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'evaluate failed'); return r.result?.result?.value; };
const waitFor = async (expression, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { try { if (await evaluate(expression)) return true; } catch { /* not yet */ } await sleep(50); } return false; };
const key = async (k, code, keyCode) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: keyCode }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: keyCode }); };

/** The file with its slide layouts added as slides before END OF THE SLIDES (the editor then checks them like any slide). */
function copyWithLayouts() {
  const html = readFileSync(page, 'utf8');
  const block = /<template id="slideTemplates">([\s\S]*?)<\/template>/.exec(html);
  const end = /^[ \t]*<!--[^\n]*END OF THE SLIDES[^\n]*-->/m.exec(html);
  if (!block || !end) return null;
  const folder = join(profile, 'copy');   // (inside the throw-away profile: removed with it, also by the watchdog)
  mkdirSync(folder, { recursive: true });
  const copy = join(folder, 'Presentation.html');
  writeFileSync(copy, html.slice(0, end.index) + block[1] + '\n' + html.slice(end.index));
  return copy;
}

// The editor's check, read from its screen: one row per slide and kind of problem.
const READ_ROWS = `[...document.querySelectorAll('.editor-check-item')].filter(row => /is-(contrast|fit)/.test(row.className)).map(row => {
  const title = (row.querySelector('p > b') || {}).textContent || '', text = row.querySelector('p').textContent.slice(title.length).trim();
  return { kind: /is-contrast/.test(row.className) ? 'contrast' : 'fit', slide: title.trim(), text, count: Number((/^(\\d+)\\s/.exec(text) || [])[1]) || 1 };
})`;

const report = { file: page, size: { width, height }, withTemplates, themes: [], errors: [], problems: 0 };
try {
  let target = page;
  if (withTemplates) {
    target = copyWithLayouts();
    if (!target) { console.log('--templates: this file has no slide layouts (no SLIDE TEMPLATES block), so only its slides are checked.'); target = page; }
  }
  await call('Page.navigate', { url: pathToFileURL(target).href });
  if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`)) { console.error('The presentation did not start (no active slide after 15 s).'); process.exitCode = 2; }
  else {
    // (fresh browser storage: no remembered theme or draft; the guided tour is marked as seen so it does not cover the editor)
    await evaluate(`localStorage.setItem('presentation-editor.toured', '1'); true`);
    // every font of the file loaded first: the first measurement after a theme change would else use a stand-in font
    await evaluate(`Promise.all(Array.from(document.fonts, face => face.load().catch(() => null))).then(() => document.fonts.ready).then(() => true)`);
    await key('e', 'KeyE', 69);
    const opened = await waitFor(`!!document.querySelector('.editor:not([hidden]) .editor-stage .scene') && !!document.querySelector('.editor-tabs [data-tab="deck"]')`, 10000);
    if (!opened) { console.error('The editor (E) did not open: a file saved without the editor cannot be checked.'); process.exitCode = 2; }
    else {
      await evaluate(`document.querySelector('.editor-tabs [data-tab="deck"]').click(); true`);   // (the All slides tab: the theme gallery and Check my slides)
      await sleep(400);
      const slideCount = await evaluate(`document.querySelectorAll('.editor-slide-list > li').length`);
      const names = (await evaluate(`[...document.querySelectorAll('[data-pick-theme]')].map(tile => tile.dataset.pickTheme)`)) || [];
      if (!names.length) { console.error('The theme gallery has no themes.'); process.exitCode = 2; }
      console.log(`${slideCount} slides${withTemplates && target !== page ? ' (with the layouts)' : ''}, ${names.length} themes.`);
      for (const name of names) {
        if (onlyThemeNames && !onlyThemeNames.has(name)) continue;
        const before = errors.length;
        await evaluate(`document.querySelector('[data-pick-theme="' + CSS.escape(${JSON.stringify(name)}) + '"]').click(); true`);
        await sleep(400);
        await evaluate(`document.querySelector('[data-action="check-deck"]').click(); true`);
        await sleep(300);
        const rows = await evaluate(READ_ROWS).catch(error => [{ kind: 'fit', slide: '', text: 'the check could not be read: ' + error.message, count: 1 }]);
        const problems = rows.reduce((sum, row) => sum + row.count, 0);
        report.themes.push({ theme: name, problems, rows, errors: errors.slice(before) });
        report.problems += problems;
        console.log(`${name}: ${problems ? problems + (problems === 1 ? ' problem' : ' problems') : 'no problems'}`);
        rows.forEach(row => console.log(`   ${row.slide ? row.slide + ': ' : ''}${row.text}`));
      }
    }
  }
  report.errors = errors;
} finally {
  try { await Promise.race([send('Browser.close'), sleep(2000)]); } catch { /* closing anyway below */ }
  try { socket.close(); } catch { /* closed */ }
  kill(); finished = true;
}
console.log(`${report.themes.length} themes checked, ${report.problems} problems, ${report.errors.length} script errors.`);
report.errors.forEach(error => console.log('  - script error: ' + error));
process.exit(process.exitCode || (report.problems || report.errors.length ? 1 : 0));
