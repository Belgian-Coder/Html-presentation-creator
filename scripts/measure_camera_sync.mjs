// measure_camera_sync.mjs [minutes]: records the separate camera file (F5) end to end in real Chrome, with a canvas and a tone that
// flash and beep together at both ends, and measures sound against picture at each end with ffmpeg. Presenter view, OBS window, save.
// Needs Chrome and ffmpeg. Takes the minutes plus about 1. Exit 0: both ends within 100 ms and the file as long as the run.
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findBrowser } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), minutes = Number(process.argv[2] || 20);
const work = mkdtempSync(join(tmpdir(), 'camsync-')), downloads = join(work, 'downloads');
mkdirSync(downloads);
const chrome = process.env.CHROME || findBrowser();
const browser = spawn(chrome, ['--headless=new', '--do-not-de-elevate', '--no-first-run', '--autoplay-policy=no-user-gesture-required', '--disable-popup-blocking',
  '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--window-size=1600,900', '--remote-debugging-port=0', '--user-data-dir=' + join(work, 'profile'), 'about:blank'], { stdio: 'ignore', windowsHide: true });
const sleep = ms => new Promise(done => setTimeout(done, ms));
let failed = 1;
try {
  const portFile = join(work, 'profile', 'DevToolsActivePort');
  for (let at = 0; at < 100 && !existsSync(portFile); at++) await sleep(100);
  await sleep(200);
  const [port, path] = readFileSync(portFile, 'utf8').split('\n');
  const socket = new WebSocket('ws://127.0.0.1:' + port + path), waiting = new Map();
  let next = 0;
  socket.onmessage = event => { const message = JSON.parse(event.data), entry = waiting.get(message.id); if (entry) { waiting.delete(message.id); message.error ? entry.fail(new Error(message.error.message)) : entry.done(message.result); } };
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  const send = (method, params = {}, sessionId) => new Promise((done, fail) => { waiting.set(++next, { done, fail }); socket.send(JSON.stringify({ id: next, method, params, sessionId })); });
  const attach = async targetId => (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  const run = async (session, expression) => { const out = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }, session); if (out.exceptionDetails) throw new Error(out.exceptionDetails.exception.description); return out.result.value; };
  const until = async (session, expression, what) => { for (let at = 0; at < 200; at++) { if (await run(session, expression)) return; await sleep(100); } throw new Error('not seen: ' + what); };
  const key = async (session, value) => { for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: value, text: type === 'keyDown' ? value : undefined }, session); };

  await send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
  const { targetId } = await send('Target.createTarget', { url: pathToFileURL(join(root, 'Presentation.html')).href });
  const presenter = await attach(targetId);
  await until(presenter, `document.readyState === 'complete' && !!document.querySelector('section.scene')`, 'the talk');
  await sleep(1500);
  await key(presenter, 'p');
  await until(presenter, `!!document.querySelector('.presenter-view')`, 'the presenter view');
  await run(presenter, `window.open(location.href.split('#')[0] + '?view=obs', 'camsync-obs', 'width=1280,height=720') && true`).catch(() => {});
  let popup;
  for (let at = 0; at < 100 && !popup; at++) { popup = (await send('Target.getTargets')).targetInfos.find(item => item.type === 'page' && item.url.includes('view=obs')); await sleep(100); }
  const obs = await attach(popup.targetId);
  await until(obs, `!!document.querySelector('.obs-cam')`, 'the OBS window');
  await run(obs, `(() => { const canvas = document.createElement('canvas'); canvas.width = 640; canvas.height = 360; const paint = canvas.getContext('2d'); let white = 0, n = 0;
    setInterval(() => { paint.fillStyle = Date.now() < white ? '#fff' : '#000'; paint.fillRect(0, 0, 640, 360); paint.fillStyle = '#222'; paint.fillRect(n++ % 600, 340, 20, 10); }, 16);
    navigator.mediaDevices.getUserMedia = async () => { const audio = new AudioContext(); await audio.resume(); const tone = audio.createOscillator(), loud = audio.createGain(), out = audio.createMediaStreamDestination();
      tone.frequency.value = 1000; loud.gain.value = 0; tone.connect(loud).connect(out); tone.start();
      window.clap = () => { white = Date.now() + 300; loud.gain.setValueAtTime(.8, audio.currentTime); loud.gain.setValueAtTime(0, audio.currentTime + .3); };
      return new MediaStream([canvas.captureStream(30).getVideoTracks()[0], out.stream.getAudioTracks()[0]]); }; })()`);
  await key(obs, 'c'); await key(obs, 'c'); await key(obs, 'r');
  await until(presenter, `(chip => !!chip && !chip.hidden && /Camera/.test(chip.textContent))(document.querySelector('.presenter-camera-chip'))`, 'the chip in the presenter view');
  console.log('recording:', await run(presenter, `document.querySelector('.presenter-camera-chip').textContent`));
  await sleep(2000);
  await run(obs, 'window.clap()'); const first = Date.now(); await key(obs, 's');
  await sleep(minutes * 60000);
  await run(obs, 'window.clap()'); const wall = (Date.now() - first) / 1000;
  await sleep(2000);
  await key(obs, 'r');   // (done: the presenter view downloads it)
  const files = () => readdirSync(downloads).filter(name => !name.endsWith('.crdownload') && !name.endsWith('.tmp'));
  for (let at = 0; at < 600 && !(files().some(name => /\.(mp4|webm)$/.test(name)) && files().some(name => name.endsWith('.csv'))); at++) await sleep(100);
  const video = files().find(name => /\.(mp4|webm)$/.test(name));
  if (!video) throw new Error('nothing was saved: ' + readdirSync(downloads));
  await sleep(1000);
  const file = join(downloads, video), ffmpeg = args => spawnSync('ffmpeg', ['-hide_banner', '-nostats', ...args], { encoding: 'utf8', maxBuffer: 1e9 }).stderr;
  const flashes = [...ffmpeg(['-i', file, '-an', '-vf', 'negate,blackdetect=d=0.1:pic_th=0.9:pix_th=0.1', '-f', 'null', '-']).matchAll(/black_start:([\d.]+)/g)].map(match => Number(match[1]));
  const beeps = [...ffmpeg(['-i', file, '-vn', '-af', 'silencedetect=n=-30dB:d=0.5', '-f', 'null', '-']).matchAll(/silence_end: ([\d.]+)/g)].map(match => Number(match[1]))
    .filter(time => flashes.some(flash => Math.abs(flash - time) < 1));
  console.log('file:', video, '| marks:', readFileSync(join(downloads, files().find(name => name.endsWith('.csv'))), 'utf8').trim().replace(/\n/g, ' ; '));
  if (flashes.length !== 2 || beeps.length !== 2) throw new Error('flashes ' + flashes + ', beeps ' + beeps);
  const offsets = beeps.map((beep, at) => Math.round((beep - flashes[at]) * 1000)), drift = Math.round((flashes[1] - flashes[0] - wall) * 1000);
  console.log('minutes:', minutes, '| sound after picture: start', offsets[0], 'ms, end', offsets[1], 'ms | file against the clock:', drift, 'ms');
  failed = offsets.every(value => Math.abs(value) <= 100) && Math.abs(drift) <= 250 ? 0 : 1;
  socket.close();
} catch (error) {
  console.error('FAILED:', error.message);
} finally {
  browser.kill();
  await sleep(1500);
  try { rmSync(work, { recursive: true, force: true }); } catch { console.error('left behind:', work); }
}
process.exit(failed);
