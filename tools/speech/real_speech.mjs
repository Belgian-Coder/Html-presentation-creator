// real_speech.mjs: tests the live captions and their translations on real speech. A Windows voice speaks a test talk (make_voices.ps1),
// a headless Chrome hears it as its microphone, the presentation shows captions, and this script compares what was said with what showed.
//   node D:\Projects\Html-presentation-creator\tools\speech\real_speech.mjs [--deck Presentation.html] [--voices .work\speech\voices]
//        [--profile .work\\speech\\chrome-profile] [--lang en,nl,fr] [--voice Zira] [--fillers off|on|both] [--translate] [--out .work\speech\report.md]
// First run make_voices.ps1 (it writes the WAV files). Uses the internet: Chrome's speech service and its translation models.
// Per voice: the words heard against the talk (word error rate, fillers left), and with --translate each translated line against a
// translation of the whole talk sentence by sentence (how far the live translation drifts), and when the first caption and translation showed.
// Not part of test.py: it needs the internet and takes about a minute per voice.
import { launch, openDeck, sleep } from '../../.claude/skills/animated-presentation/scripts/browser.mjs';
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { resolve, dirname, join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const option = (name, fallback) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : fallback; };
const deckFile = resolve(option('deck', join(ROOT, 'Presentation.html')));
const voiceFolder = resolve(option('voices', join(ROOT, '.work', 'speech', 'voices')));   // (the WAV files of make_voices.ps1: <lang>-<locale>-<Voice>.wav)
const voiceList = readdirSync(voiceFolder).map(name => /^([a-z]{2})-([a-z]{2}-[A-Z]{2})-(.+)\.wav$/.exec(name)).filter(Boolean)
  .map(([name, lang, locale, voice]) => ({ file: join(voiceFolder, name), lang, locale, voice, talk: join(ROOT, 'tools', 'speech', 'talks', lang + '.txt') }));
const langs = option('lang', 'en,nl,fr').split(','), voiceFilter = option('voice', ''), fillerModes = { off: [false], on: [true], both: [false, true] }[option('fillers', 'off')];
const translate = args.includes('--translate'), outFile = resolve(option('out', join(ROOT, '.work', 'speech', 'report.md')));
const profileFolder = resolve(option('profile', join(ROOT, '.work', 'speech', 'chrome-profile')));   // (kept: the translation models download once, as for a real user)
const LOCALE = { en: 'en-US', nl: 'nl-BE', fr: 'fr-BE' };   // the caption languages of CONFIG.captions.languages
const FILLER = /^(?:u+[hm]+|e+h+m*|e+u+h+|h+m+|e+r+m+)$/;

/** The words of a text for comparing: lower case, no signs, numbers and % written out the way the talks say them. */
function words(text, lang) {
  let t = String(text || '').toLowerCase().replace(/[’`]/g, "'");
  const percent = { en: ' percent', nl: ' procent', fr: ' pour cent' }[lang] || ' percent';
  t = t.replace(/(\d)\s*%/g, '$1' + percent).replace(/\b30\b/g, { en: 'thirty', nl: 'dertig', fr: 'trente' }[lang] || '30');
  return t.normalize('NFC').replace(/[^\p{L}\p{N}' -]+/gu, ' ').replace(/-/g, ' ').split(/\s+/).filter(Boolean);
}
/** Word error rate of `ref` against the best matching stretch of `hyp` (the talk loops: the stretch may start anywhere): { rate, errors }. */
function wordErrors(ref, hyp) {
  if (!ref.length) return { rate: 0, errors: 0 };
  let prev = new Array(hyp.length + 1).fill(0);   // (free start in hyp)
  for (let i = 1; i <= ref.length; i++) {
    const row = [i];
    for (let j = 1; j <= hyp.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (ref[i - 1] === hyp[j - 1] ? 0 : 1));
    prev = row;
  }
  const errors = Math.min(...prev);   // (free end in hyp)
  return { rate: errors / ref.length, errors };
}
/** One text from the scrolling caption windows of one language: each window's new words after its overlap with the text so far (the last word may grow). */
function stitch(windows) {
  let all = [];
  const low = w => w.toLowerCase();
  for (const window of windows) {
    const b = window.split(/\s+/).filter(Boolean);
    let best = -1, bestRun = 0;
    for (let i = Math.max(0, all.length - 40); i < all.length; i++) {
      let run = 0;
      while (i + run < all.length && run < b.length && (low(all[i + run]) === low(b[run]) || (i + run >= all.length - 2 && low(b[run]).startsWith(low(all[i + run]).slice(0, 2))))) run++;
      if (run > bestRun && (i + run >= all.length - 2 || run >= 6)) { best = i; bestRun = run; }
    }
    all = bestRun >= Math.min(3, b.length, all.length) && best >= 0 ? all.slice(0, best).concat(b) : all.concat(b);
  }
  return all.join(' ');
}
/** The length in seconds of a PCM WAV file. */
function wavSeconds(file) {
  const b = readFileSync(file);
  const byteRate = b.readUInt32LE(28);
  let at = 12;
  while (at < b.length - 8) { const id = b.toString('ascii', at, at + 4), size = b.readUInt32LE(at + 4); if (id === 'data') return size / byteRate; at += 8 + size; }
  return b.length / byteRate;
}

/** Runs one voice with the um filter on or off: the captions and translations that showed, and when. */
async function runVoice(voice, noFillers) {
  const lang = voice.lang, targets = translate ? langs.filter(l => l !== lang).concat(['en', 'nl', 'fr'].filter(l => l !== lang && !langs.includes(l))).slice(0, 2).map(l => LOCALE[l]) : [];
  const seconds = wavSeconds(voice.file);
  const browser = await launch({ width: 1366, height: 768, minutes: 9, profile: profileFolder, args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', `--use-file-for-fake-audio-capture=${voice.file}`] });
  const { call, evaluate, waitFor, errors, close } = browser;
  try {
    if (!await openDeck({ call, waitFor }, deckFile)) return { error: 'the presentation did not start' };
    const settings = { language: LOCALE[lang], noFillers, targets, translatedOnly: false };
    await evaluate(`(async () => {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true }); s.getTracks().forEach(t => t.stop());
      const input = (await navigator.mediaDevices.enumerateDevices()).find(d => d.kind === 'audioinput' && !['default', 'communications'].includes(d.deviceId));
      localStorage.setItem('deck-tools.microphone', JSON.stringify({ label: input.label, id: input.deviceId }));
      localStorage.setItem(((document.getElementById('deck').dataset.deckId || 'deck').replace(/[^\\w-]/g, '') || 'deck') + '-deck.captions', ${JSON.stringify(JSON.stringify(settings))});
      return true; })()`);
    // the translation models first, each from its own click (the browser starts one download per click): the test measures the
    // captions and translations, not the download (ui_flows and the unit tests cover the Download buttons)
    const gesture = async expression => { const r = await call('Runtime.evaluate', { expression, userGesture: true, awaitPromise: true, returnByValue: true }); return r.result && r.result.result ? r.result.result.value : null; };
    for (const target of targets) {   // (Chrome sometimes refuses a first download, NotSupportedError, while another runs: a new try works)
      let made = '';
      for (let attempt = 0; attempt < 4 && made !== 'made'; attempt++) {
        await call('Runtime.evaluate', { expression: `window.__made = 'waiting'; Translator.create({ sourceLanguage: '${lang}', targetLanguage: '${target.slice(0, 2)}' }).then(() => __made = 'made', e => __made = e.name), 0`, userGesture: true });
        for (let i = 0; i < 40 && (made = await evaluate('window.__made')) === 'waiting'; i++) await sleep(3000);
      }
      if (made !== 'made') return { error: `the ${lang} to ${target} translation model did not download (${made})` };
    }
    await openDeck({ call, waitFor }, deckFile);   // (again: the settings are read at start-up)
    const started = await evaluate(`(() => {
      window.__caps = []; const t0 = performance.now();
      const snap = () => { const bar = document.querySelector('.live-captions'); if (!bar) return;
        const rows = [...bar.querySelectorAll('.cap-line')];
        const lines = rows.length ? rows.map(r => ({ lang: (r.lang || '').slice(0, 2), translated: r.classList.contains('is-translated'), text: (r.querySelector('.cap-text') || r).textContent.trim() })) : [{ lang: '${lang}', translated: false, text: bar.textContent.trim() }];
        const key = JSON.stringify(lines), last = window.__caps[window.__caps.length - 1];
        if (lines.some(l => l.text) && (!last || last.key !== key)) window.__caps.push({ ms: Math.round(performance.now() - t0), key, lines }); };
      new MutationObserver(snap).observe(document.body, { subtree: true, childList: true, characterData: true });
      const box = document.getElementById('captionsOn'); if (!box) return 'no captionsOn';
      box.checked = true; box.dispatchEvent(new Event('change', { bubbles: true })); return 'ok'; })()`);
    if (started !== 'ok') return { error: 'captions did not start: ' + started };
    // the page asks for a click before it makes each translator (the browser hides which models are here until a page used them):
    // one click per language, as a person would after ticking them
    for (let i = 0; i < targets.length; i++) { await call('Input.dispatchMouseEvent', { type: 'mousePressed', x: 3, y: 3, button: 'left', clickCount: 1 }); await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 3, y: 3, button: 'left', clickCount: 1 }); await sleep(1500); }
    await sleep((seconds * 2 + 4) * 1000);   // (two passes of the looping talk: one is whole whatever the start)
    const caps = JSON.parse(await evaluate(`JSON.stringify(window.__caps)`));
    const state = await evaluate(`[(document.getElementById('captionsState') || {}).textContent, (document.getElementById('captionsDetail') || {}).textContent].filter(Boolean).join(' / ')`);
    const talk = readFileSync(voice.talk, 'utf8').replace(/^\uFEFF/, '');
    const reference = {};
    if (targets.length) {
      const sentences = talk.split(/(?<=[.!?])\s+|\n\s*\n/).map(s => s.trim()).filter(Boolean);
      for (const target of targets) reference[target.slice(0, 2)] = await gesture(`(async () => { const tr = await Translator.create({ sourceLanguage: '${lang}', targetLanguage: '${target.slice(0, 2)}' }); const out = []; for (const s of ${JSON.stringify(sentences)}) out.push(await tr.translate(s)); return out.join(' '); })()`);
    }
    return { caps, talk, reference, targets, state, errors: errors.filter(e => !/did not start/.test(e)) };
  } finally { await close(); }
}

/** The scores of one run: per language its stitched text, word errors, when it first showed; fillers left in the original. */
function score(voice, run) {
  const lang = voice.lang, changes = {};
  for (const cap of run.caps) for (const line of cap.lines) {
    const key = line.translated ? line.lang : lang, list = changes[key] = changes[key] || [];
    if (!list.length || list[list.length - 1].text !== line.text) list.push({ text: line.text, ms: cap.ms });
  }
  const end = run.caps.length ? run.caps[run.caps.length - 1].ms + 2000 : 0, READ_MS = 800;   // (a reader needs about this long to take in a changed caption)
  const result = { languages: {} };
  const refWords = words(run.talk, lang).filter(w => !FILLER.test(w) && w !== 'eh');
  for (const [key, list] of Object.entries(changes)) {
    const settled = list.filter((c, i) => (i + 1 < list.length ? list[i + 1].ms : end) - c.ms >= READ_MS || i + 1 === list.length);   // (what stayed long enough to read)
    const text = stitch((key === lang ? list : settled).map(c => c.text)), hyp = words(text, key);
    const ref = key === lang ? refWords : words(run.reference[key] || '', key);
    const wer = ref.length ? wordErrors(ref, hyp) : null;
    const seconds = Math.max(1, (end - list[0].ms) / 1000);
    result.languages[key] = { text, firstAt: list[0].ms, wer: wer && Math.round(wer.rate * 100), changesPerSecond: Math.round(list.length / seconds * 10) / 10,
      fillers: key === lang ? hyp.filter(w => FILLER.test(w)).length : undefined, reference: key === lang ? undefined : run.reference[key] };
  }
  return result;
}

const picked = voiceList.filter(v => langs.includes(v.lang) && (!voiceFilter || v.voice.toLowerCase().includes(voiceFilter.toLowerCase())));
if (!picked.length) { console.log('real_speech: no voice matches (run make_voices.ps1 first)'); process.exit(2); }
const report = ['# Real-speech caption test', '', `Deck: ${deckFile}`, `Run: ${new Date().toISOString()}`, '', '| Voice | Um filter | Heard: word errors | Fillers left | First caption | Translations: differ from a whole-sentence translation (first shown, changes a second) |', '|---|---|---|---|---|---|'];
const details = [];
for (const voice of picked) for (const noFillers of fillerModes) {
  const label = `${voice.locale} ${voice.voice.replace(/^Microsoft /, '')}`;
  process.stdout.write(`${label} (um filter ${noFillers ? 'on' : 'off'}) ... `);
  let run;
  try { run = await runVoice(voice, noFillers); } catch (error) { run = { error: String(error && error.message || error) }; }
  if (run.error) { console.log('ERROR ' + run.error); report.push(`| ${label} | ${noFillers ? 'on' : 'off'} | error: ${run.error} | | | |`); continue; }
  const s = score(voice, run), own = s.languages[voice.lang] || {};
  const tr = Object.entries(s.languages).filter(([k]) => k !== voice.lang).map(([k, v]) => `${k} ${v.wer ?? '?'}% (first ${v.firstAt} ms, ${v.changesPerSecond} changes/s)`).join(', ') || (run.targets.length ? 'none showed' : '');
  console.log(`heard ${own.wer ?? '?'}% errors, fillers left ${own.fillers ?? '?'}${tr ? ', translations ' + tr : ''}`);
  report.push(`| ${label} | ${noFillers ? 'on' : 'off'} | ${own.wer ?? '?'}% | ${own.fillers ?? '?'} | ${own.firstAt ?? '-'} ms | ${tr} |`);
  details.push(`## ${label}, um filter ${noFillers ? 'on' : 'off'}`, '', '**Talk:** ' + run.talk.replace(/\s+/g, ' ').trim(), '');
  for (const [key, v] of Object.entries(s.languages)) {
    details.push(`**${key} shown${key === voice.lang ? '' : ' (what stayed 0.8 s or more)'}:** ${v.text}`, '');
    if (v.reference) details.push(`**${key} whole-sentence translation:** ${v.reference}`, '');
  }
  if (run.state) details.push('**Captions state:** ' + run.state, '');
  if (!run.caps.length) console.log('  no captions; captions state: ' + run.state + (run.errors.length ? '; page errors: ' + run.errors.join(' / ') : ''));
  if (run.errors.length) details.push('**Page errors:** ' + run.errors.join(' / '), '');
}
mkdirSync(dirname(outFile), { recursive: true });
writeFileSync(outFile, report.concat(['', ...details]).join('\n') + '\n');
console.log('report: ' + outFile);
