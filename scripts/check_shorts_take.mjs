// check_shorts_take.mjs: a real vertical take in headless Chrome (this tab shared, a fake camera and microphone): the saved
// video is 1080 x 1920. Run: node scripts/check_shorts_take.mjs [outFolder]; a picture of each second is saved as frames.png.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

const root = resolve(fileURLToPath(import.meta.url), '..', '..');
const out = resolve(process.argv[2] || join(root, '.work', 'shorts-take'));
mkdirSync(out, { recursive: true });
for (const name of readdirSync(out)) rmSync(join(out, name), { force: true });   // (an older video must never pass for this run's)
const { call, evaluate, waitFor, errors, close } = await launch({ width: 1600, height: 900, minutes: 4,
  args: ['--auto-accept-this-tab-capture', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
const fail = async message => { console.error('FAIL: ' + message, errors.slice(0, 5)); const shot = await call('Page.captureScreenshot', {}); if (shot.result) writeFileSync(join(out, 'fail.png'), Buffer.from(shot.result.data, 'base64')); await close(); process.exit(1); };
const step = async (expression, what, ms) => { if (!await waitFor(expression, ms)) await fail(what); };
const click = async selector => {
  const at = await evaluate(`(e => { if (!e) return null; const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })(document.querySelector(${JSON.stringify(selector)}))`);
  if (!at) await fail('nothing to click: ' + selector);
  for (const type of ['mousePressed', 'mouseReleased']) await call('Input.dispatchMouseEvent', { type, x: at[0], y: at[1], button: 'left', clickCount: 1 });
};
const key = async (name, code, modifiers = 0) => { for (const type of ['rawKeyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type, key: name, code: name, windowsVirtualKeyCode: code, modifiers }); await sleep(300); };

await call('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: out });
await call('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('presentation-editor.mode', 'full'); localStorage.setItem('presentation-editor.toured', '1'); } catch (e) {}` });
await call('Page.navigate', { url: pathToFileURL(join(root, 'Presentation.html')).href });
await step(`!!document.querySelector('.scene.is-active')`, 'the talk did not open', 30000);
await sleep(1500);
await evaluate(`document.body.focus(); 1`);
await key('e', 69);
await step(`!!document.querySelector('.editor-canvas')`, 'the editor did not open', 30000);
await sleep(2000);
await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); window.open = url => { window.__url = url; return {}; }; 1`);
if (await evaluate(`!!document.querySelector('.welcome-tile')`)) await key('Escape', 27);
await key('k', 75, 2);
await call('Input.insertText', { text: 'Record a take' });
await sleep(600);
await key('Enter', 13);
await sleep(800);
await evaluate(`(b => b && b.click())([...document.querySelectorAll('button')].filter(b => b.textContent.trim() === 'Open the recording tab').pop()); 1`);
await step(`!!document.querySelector('.take-from')`, 'the Record a take window did not open');
await evaluate(`(() => { const size = document.querySelector('.vid-size'); size.value = 'shorts'; size.dispatchEvent(new Event('change'));
  const to = document.querySelector('.take-to'); to.value = '2'; to.dispatchEvent(new Event('change')); return document.querySelector('.take-planned').textContent; })()`).then(text => console.log('window: ' + text));
await evaluate(`document.querySelector('.vid-go').click(); 1`);
await step(`!!window.__url`, 'no recording tab was opened', 30000);
const url = await evaluate(`window.__url`);
await call('Page.navigate', { url });
await step(`!!document.querySelector('.take-card button')`, 'the Start card did not show', 30000);
await sleep(1000);
await click('.take-card button');
await step(`!!document.querySelector('.take-bar')`, 'the recording did not start', 20000);
await sleep(3000);
{ const shot = await call('Page.captureScreenshot', {}); if (shot.result) writeFileSync(join(out, 'recording.png'), Buffer.from(shot.result.data, 'base64')); }
await key('ArrowRight', 39);
await sleep(2500);
await key('ArrowRight', 39);
await sleep(2500);
await key('Escape', 27);
await step(`!!document.querySelector('.take-slides li')`, 'the take was not listed', 20000);
await evaluate(`[...document.querySelectorAll('.take-card button')].find(b => b.textContent.includes('Save video')).click(); 1`);
let file;
for (let tries = 0; tries < 200 && !file; tries++) { await sleep(200); file = readdirSync(out).find(name => /\.(mp4|webm)$/.test(name)); }
if (!file) await fail('no video was saved');
await sleep(1000);
await close();
const path = join(out, file), hidden = { windowsHide: true, encoding: 'utf8' };
const size = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', path], hidden).trim();
execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', path, '-vf', 'fps=1,scale=360:640,tile=8x1', '-frames:v', '1', join(out, 'frames.png')], hidden);   // (a shared tab in headless Chrome gives frames only once something changes)
console.log(file + ': ' + size + (errors.length ? ' errors: ' + errors.slice(0, 5).join(' | ') : ''));
process.exit(size === '1080,1920' && !errors.length ? 0 : 1);
