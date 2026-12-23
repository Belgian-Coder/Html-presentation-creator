// ui_flows part editor268 (round 268, the editor): saving twice keeps the noscript exactly as built, and a save into a file identical to the loaded one asks nothing.
// Run by tests/ui_flows.mjs (UI_FLOWS_ONLY=editor268 node tests/ui_flows.mjs).
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { cpSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The text of the page's noscript box as a file holds it (its raw start, up to the closing tag). */
const noscriptOf = text => { const at = text.indexOf('<noscript>'); return at < 0 ? '' : text.slice(at, text.indexOf('</noscript>', at) + 11); };

export async function editor268({ call, evaluate, sleep, check, problems, startEditor, page }) {
  const loaded = readFileSync(page, 'utf8');
  const built = noscriptOf(loaded);
  check(built.startsWith('<noscript><p lang="en"'), 'editor268: the built file has no raw noscript to compare');
  // a small server plays the disk: GET gives the file now on it (first the built one), POST is a save (the page reloads after each save)
  const saves = [];
  let disk = Buffer.from(loaded, 'utf8');
  const server = createServer((request, response) => {
    response.setHeader('Access-Control-Allow-Origin', '*'); response.setHeader('Access-Control-Allow-Headers', '*');
    if (request.method === 'OPTIONS') { response.end(); return; }
    if (request.method === 'GET') { response.end(disk); return; }
    const chunks = []; request.on('data', chunk => chunks.push(chunk)); request.on('end', () => { disk = Buffer.concat(chunks); saves.push(disk.toString('utf8')); response.end('ok'); });
  }).listen(0, '127.0.0.1');   // (this computer only: the answer holds the whole presentation)
  if (!server.listening) await new Promise(resolve => server.once('listening', resolve));
  const port = server.address().port;
  const stub = (await call('Page.addScriptToEvaluateOnNewDocument', { source: `window.showSaveFilePicker = async () => ({ kind: 'file', name: 'Presentation.html', queryPermission: async () => 'granted', requestPermission: async () => 'granted',
    getFile: async () => new File([await (await fetch('http://127.0.0.1:${port}/')).blob()], 'Presentation.html', { lastModified: 1 }),
    createWritable: async () => { const parts = []; return { write: async x => parts.push(x), close: async () => { await fetch('http://127.0.0.1:${port}/', { method: 'POST', body: new Blob(parts) }); }, abort: async () => {} }; } });` })).result.identifier;
  try {
    const asked = [];
    let file = page;
    for (let round = 0; round < 2; round++) {
      if (!await startEditor(1366, 768, false, file)) { problems.push('editor268: the editor did not open in round ' + round); return; }
      const count = saves.length;
      await evaluate(`document.activeElement && document.activeElement.blur(); document.body.focus(); 1`);
      await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', modifiers: 2, key: 's', code: 'KeyS', windowsVirtualKeyCode: 83 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', modifiers: 2, key: 's', code: 'KeyS', windowsVirtualKeyCode: 83 });
      for (let tries = 0; tries < 40 && saves.length === count; tries++) {
        await sleep(500);
        if (await evaluate(`/another version/i.test(document.body.innerText)`).catch(() => false)) { asked.push(round); break; }
      }
      await sleep(1500);
      if (round === 0 && saves.length) { file = join(mkdtempSync(join(tmpdir(), 'e268-')), 'Presentation.html'); writeFileSync(file, saves[0]); }   // (the second round opens the file the first save wrote)
    }
    check(asked.length === 0, 'editor268: Ctrl+S into a file identical to the loaded one asked about "another version" (round ' + asked.join() + ')');
    check(saves.length === 2, 'editor268: two saves wrote ' + saves.length + ' file(s)');
    if (saves.length) {   // extract of a saved file takes nothing back into src/shell (a copy of src/ in a temporary folder)
      const root = join(dirname(fileURLToPath(import.meta.url)), '..'), work = mkdtempSync(join(tmpdir(), 'e268x-')), saved = join(work, 'saved.html');
      cpSync(join(root, 'src'), join(work, 'src'), { recursive: true }); cpSync(join(root, 'build.py'), join(work, 'build.py')); writeFileSync(saved, saves[0]);
      const run = spawnSync('python', ['build.py', '--extract', saved, 'shell'], { cwd: work, encoding: 'utf8', timeout: 120000 });
      check(run.status === 0 && /extract: 0 part\(s\) changed/.test(run.stdout), 'editor268: extract of a saved file changed src/shell ' + (run.stdout || run.stderr || '').slice(0, 200));
    }
    saves.forEach((text, i) => check(noscriptOf(text) === built, 'editor268: save ' + (i + 1) + ' wrote the noscript other than built: ' + noscriptOf(text).slice(0, 110)));
  } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: stub }).catch(() => {}); server.close(); }
}
