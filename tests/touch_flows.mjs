// touch_flows.mjs: six flows of the real page driven with real touch input (CDP touch emulation, a mobile screen, Input.dispatchTouchEvent).
//   1. Phone 390x844: cold open shows the phone view (slide and words); swipe left goes on, swipe right back; the counter follows.
//   2. Phone 844x390 landscape: swipe works; a tap reveals the controls bar; its buttons are at least 44x44 px.
//   3. Live captions (a stand-in display call): a tap on the caption box shows A- / A+ (44x44); A+ changes the size.
//   4. Phone presenter view (More > Presenter view): Next / Back taps move the slide; the tools row shows.
//   5. Editor on a tablet 768x1024: opens the touch way, a tap selects a text, a long press on a slide opens its menu, the bars work.
//   6. Settings on a phone: opens as a sheet, the tabs scroll by swipe, a tap closes it.
//   8. Phone lying down 844x390: touch-played slide, 44 px hit areas, the bar waits for a tap; Settings at 683x384 keeps only its tab row.
//   9. Phone lying down 844x390: the presenter's More sheet reaches every row; the caption size buttons stay on screen at the largest size.
//  16. Round 213: tablet presenter Next is not under a tool; the phone presenter's Set up row and tool labels (en, nl, fr); Find as a full sheet; the progress bar's scrub bubble; a pair's name on its own line; a tap on slide 1; the lying phone's stage edge fades; forced colours; Settings: search order, no key hint, pull to close.
//  phone244. Round 244: PageUp/PageDown on the live slider, focus ring after a keyboard open, Tab through the live slide, tap to vote on the picture, 44 px live pads, chip focus, focus after a live vote, All slides Esc, the strip at 320 px, the tablet's what-if, the reading view's hash.
//  phone246. Round 246: the live slider's ends are its own, a tap outside the ⋯ menu only closes it (also on the progress bar), a second finger leaves the slider alone, the slider's magnet and bubble, the ⋯ menu's name, roving items and Tab, a tap vote is said, a tap between two poll rows votes.
//  phone247. Round 247: the scrim under the ⋯ menu (a drag on the bar, a swipe across or beside the menu), the menu closes when the talk moves, the full-screen poll's vote tag moves no row, the words' vote name; one finger mode for every slider: the tablet's ends and knob, magnet, bubble and tick, a second finger and a pinch leave the slider.
//  phone243. Round 243: live full-screen what-if and poll, chevrons in the margin, hint pill, focus after Close and a turn, ⋯ item and Enter on the picture.
//  18. Round 226: on a phone, Enter on a focused ⋯ item or quiz answer acts on it, the menu takes ArrowUp and ArrowDown, a held-back quiz question stays hidden.
//  phone250. Round 250: the agenda said once (chapter buttons in the words), Light after Dark back to Editorial, the lying phone's Colours button.
//  phone251. Round 251: ⋯ › Read aloud (a stand-in voice): the words read block by block, the word being said underlined, the row on top with Stop and the speed (44 px), a swipe reads the new click, ⋯ › Stop reading; the first slide still says Swipe left.
//  settings253. Round 253: Settings opens on Quick (tiles that fit without scrolling at 390x844 and 1366x768, the presenter's file and a copy for viewing; 44 px, roving keys, Calm motion, a card tile), the viewer's captions words, the phone's In this talk, a small side note said apart, Next on the closing grid said each time.
//  phone252. Round 252: a narrated copy in French on a phone: the caption stage (the line large, the word underlined, the line before fading, a tap plays from a line, the lesson sheet over it), its language marks, one slider and 44 px; 200% text, quiz answers read aloud, 568x320 and 667x375 lying, forced colours on the poll.
//  phone249. Round 249: the ⋯ sheet's Reading comfort row (44 px, roving keys, Auto follows the device, Dark stays, the words' size survives a reload, reduced motion), the lying title's one hint, French "label : value".
//  settings254. Round 254: Settings › Quick at 360x640 and lying down (fits, three a row, no All settings), the tiles in reading order and arrow order, a viewer's captions, the Word size sample, Easy reading's Theme state, the arrow not read, Calm motion held by the device, forced colours, reduced motion, 200% text.
//  place254. Round 254: Go on where you left off in a copy for viewing (swipe to 5, open again, the row, the chapters seen, a tap goes back, Forget my place, a computer's message, nothing in the presenter's file).
//  phone255. Round 255: Enter and Space on the full-screen slide's Turn, chevron and Close; In this talk on a tablet; Go on as the main action with a picture tick; Reset forgets the viewer's place.
//  17. Round 222: Settings tabs fully in view after a tap (en, nl, fr), the fade at a cut tab strip, every switch a 44 px row, a dense progress bar scrubbed by a finger with a bubble.
//  r310b. Round 310 B: a newcomer's first minutes with a finger: the first slide's touch line (en, nl), the editor's welcome on a phone and a tablet, Settings' current tab in view.
// Every tappable control met is also measured: under 44x44 px it goes in a WARN list (printed, never fails the test).
//
//   node tests/touch_flows.mjs [Presentation.html] [--shard i/n]     (a shard runs only its parts; test.py runs eight side by side)   exit 1 when a flow fails, 2 when the check could not run
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, openDeck, sleep, timed } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { quiet } from './quiet.mjs';
import { flowRunner } from './flow_runner.mjs';
import { phone, landscape, editorBar, editorTablet, editorMenus, lyingBar, steppers, effectWords, settings683, lyingPresenter, hash, firstLoad, myth, steps, presenterPhone, reading, lyingRows } from './touch_flows_phone_basics.mjs';
import { round213, round222, phoneAria, pollVoteMark, phoneWords224, editor225, swipeHint, editor226, keys226, titleOneHint, editor228, editor229, presenter229, final229, presenter230 } from './touch_flows_r213_230.mjs';
import { layout233, phone234, phone237, phone241, whatif241, phone242, phone243 } from './touch_flows_r233_243.mjs';
import { phone244, phone245, phone246, phone247Menu, phone247Slider, editor234, editor241Touch, goto234Touch, phone249, phone250, phone251 } from './touch_flows_r244_251.mjs';
import { phone255 } from './touch_flows_phone255.mjs';
import { r257a } from './touch_flows_r257a.mjs';
import { r258a } from './touch_flows_r258a.mjs';
import { r260a } from './touch_flows_r260a.mjs';
import { r262a } from './touch_flows_r262a.mjs';
import { r265a } from './touch_flows_r265a.mjs';
import { r267a } from './touch_flows_r267a.mjs';
import { r269a } from './touch_flows_r269a.mjs';
import { r271a } from './touch_flows_r271a.mjs';
import { r273a } from './touch_flows_r273a.mjs';
import { r275a } from './touch_flows_r275a.mjs';
import { r279a } from './touch_flows_r279a.mjs';
import { r281a } from './touch_flows_r281a.mjs';
import { r289a } from './touch_flows_r289a.mjs';
import { r298a } from './touch_flows_r298a.mjs';
import { r301a } from './touch_flows_r301a.mjs';
import { r306b } from './touch_flows_r306b.mjs';
import { r310b } from './touch_flows_r310b.mjs';
import { r321 } from './touch_flows_r321.mjs';
import { b118 } from './touch_flows_b118.mjs';

const here = dirname(fileURLToPath(import.meta.url));
let page = resolve(process.argv[2] || join(here, '..', 'Presentation.html'));
const worker = process.argv.includes('--worker');   // (test.py's work pool: parts by name on stdin, see tests/flow_runner.mjs)
const { call: browserCall, evaluate, waitFor, errors, close, key, send } = await launch({ width: 1366, height: 768, minutes: worker ? 180 : 10 });   // (the flows: about 2 to 4 minutes in eight shards, about 12 alone, more under load)
const problems = [], warnings = new Map();
const PAGE = page;   // (a part may point `page` at a copy for a while: the next part starts on the file again)
const runner = flowRunner({ label: 'touch_flows', onlyEnv: 'TOUCH_FLOWS_ONLY', problems, errors, warnings, browser: browserCall, evaluate, beforePart: async () => {
  page = PAGE;
  // (round 311: nothing the part before kept in this browser's storage: in the pool any part may come before; what the page writes on pagehide is cleared too)
  await evaluate(`addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`).catch(() => {});
  await browserCall('Page.navigate', { url: 'about:blank' }); await waitFor(`location.href === 'about:blank'`, 15000);
  if (process.env.TOUCH_CPU_THROTTLE) await call('Emulation.setCPUThrottlingRate', { rate: Number(process.env.TOUCH_CPU_THROTTLE) });   // (TOUCH_CPU_THROTTLE=20: the page runs 20 times slower, as in a loaded full run: taps and waits must still hold)
} });
const call = runner.call;
const CLOSE = '#btnCloseSettings';
const FAKE_SPEECH = `(() => { class R { constructor() { this.started = false; this.results = []; } start() { if (this.started) throw new DOMException('started', 'InvalidStateError'); this.started = true; window.__recognition = this; } stop() { this.started = false; setTimeout(() => this.onend && this.onend(), 5); } abort() { this.stop(); } }
  window.SpeechRecognition = window.webkitSpeechRecognition = R;
  window.__say = text => { const r = window.__recognition; if (!r || !r.started || !r.onresult) return false; const result = [{ transcript: text }]; result.isFinal = true; r.results.push(result); r.onresult({ resultIndex: r.results.length - 1, results: r.results }); return true; }; })();`;
const check = (ok, text) => { if (!ok) problems.push(text); return !!ok; };
const part = runner.part;   // (part(name, group, body): tests/flow_runner.mjs runs them: in order, one shard (--shard i/n: group g goes to shard g % n), TOUCH_FLOWS_ONLY=a,b, or as a worker of test.py; parts are independent: each opens its own page)
/** The editor's buttons and cards that look like the keyboard's focus ring (an outline, or an accent border all round on an unfilled control) and are not a selected item: none may stay after a finger used them (round 208). */
const RINGS = `(() => { const probe = document.createElement('i'); probe.style.color = 'var(--color-accent)'; document.querySelector('.editor').appendChild(probe); const accent = getComputedStyle(probe).color; probe.remove();
  return [...document.querySelectorAll('.editor :is(button, article, [role="button"], [tabindex]):not(.is-selected, [aria-selected="true"])')].filter(e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e);
    const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0, border = [s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor].every(c => c === accent) && parseFloat(s.borderTopWidth) > 0 && s.backgroundColor !== accent;
    return outline || border; }).map(e => (e.className || e.tagName).toString().slice(0, 40)); })()`;

/** A mobile screen of this size with a finger as the pointer, then the deck opened fresh (and a query for the address). */
async function device(width, height, query = '') {
  const started = await startDevice(width, height, query);
  if (!started) problems.push(`the page did not start at ${width} x ${height} ${query}`);   // (the checks behind "if (await device(...))" are skipped: never a silent pass)
  return started;
}
async function startDevice(width, height, query) {
  const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
  for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html|Viewer\.html/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});   // (an earlier part may leave an audience or extra window open: the editor rightly will not open while one is)
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true, screenWidth: width, screenHeight: height });
  await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await call('Emulation.setEmitTouchEventsForMouse', { enabled: false });
  const hash = query.startsWith('#') ? query : '';   // (a path with a # is no file: the hash is set once the deck is open)
  if (!await timed('loads', async () => {
  if (query.startsWith('?')) {   // (a language or ?templates=1 in the address: the file's own address, as the browser writes it; openDeck would take the query for part of the file name and wait out its 60 s)
    await call('Page.navigate', { url: pathToFileURL(page).href + query });
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector(${JSON.stringify(query.includes('view=remote') ? '.remote-page' : '#stage > section.scene.is-active')})`, 60000)) return false;   // (the phone remote's page shows no slide)
  } else if (!await openDeck({ call, waitFor }, hash ? page : page + query)) return false;
  return true;
  })) return false;
  await settle(0); await quiet(evaluate, 500);   // (round 310: then until the page is quiet, at most the old 0.5 s, instead of always 0.5 s)
  if (hash) await goTo(hash.slice(1), 300);
  return true;
}
let gestureStart = 0;   // (the clock of the finger that is down: seconds)
/** One touch event; with `after` (seconds from the touchStart) it carries its own timestamp, so a slow machine cannot stretch a tap past the page's 400 ms limit (the page reads event.timeStamp, not the time the test got round to sending it). */
const touch = (type, points, after) => {
  if (type === 'touchStart') gestureStart = Date.now() / 1000;
  const params = { type, touchPoints: points.map(([x, y, finger], id) => ({ x, y, id: finger ?? id })) };
  if (after !== undefined) params.timestamp = gestureStart + after;
  return call('Input.dispatchTouchEvent', params);
};
/** A tap with a finger. */
async function tap(x, y) { await touch('touchStart', [[x, y]], 0); await sleep(40); await touch('touchEnd', [], 0.05); await settled(450); }
/** After a gesture: until the page is quiet (round 311), at least a tenth of `ms` and at most `ms` (the fixed pause this was before). */
async function settled(ms) { const began = Date.now(); await sleep(Math.round(ms / 10)); await Promise.race([quiet(evaluate, Math.max(1, ms - (Date.now() - began)), 1), new Promise(done => setTimeout(done, ms + 200))]); }
/** A swipe from (x1, y1) to (x2, y2) in steps. */
async function swipe(x1, y1, x2, y2, steps = 8) {
  await touch('touchStart', [[x1, y1]], 0);
  for (let i = 1; i <= steps; i++) { await touch('touchMove', [[x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps]], 0.016 * i); await sleep(16); }
  await touch('touchEnd', [], 0.016 * steps + 0.016); await settled(600);
}
/** A finger held `ms` without moving. */
async function hold(x, y, ms = 800) { await touch('touchStart', [[x, y]], 0); await sleep(ms, true); await touch('touchEnd', [], ms / 1000); await sleep(500); }
/** The middle of what the expression `selector` finds, scrolled into view, or null. */
const middle = selector => evaluate(`(e => { if (!e) return null; e.scrollIntoView({ block: 'center', inline: 'center' }); const r = e.getBoundingClientRect(); return r.width && r.height ? [r.x + r.width / 2, r.y + r.height / 2] : null; })(${selector})`);
/** A tap on what the CSS `selector` finds; false when nothing visible is there. */
const tapOn = async css => { const at = await middle(`document.querySelector(${JSON.stringify(css)})`); if (!at) return false; await tap(at[0], at[1]); return true; };
const index = () => evaluate(`document.querySelector('#stage > section.scene.is-active') ? [...document.querySelectorAll('#stage > section.scene')].indexOf(document.querySelector('#stage > section.scene.is-active')) : -1`);
const where = async () => JSON.stringify([await index(), await evaluate(`window.__step ?? (document.querySelector('#slideCounter')?.textContent || '').trim()`)]);
const counter = () => evaluate(`(document.querySelector('#slideCounter')?.textContent || '').replace(/\\s+/g, ' ').trim()`);
/** Waits until the shown slide has stopped moving (instead of a fixed pause), then a moment more. */
const settle = async (extra = 150) => { await waitFor(`window.__deckSettled ? window.__deckSettled() : true`, 5000); await sleep(extra); };
/** Goes to the slide `name` and waits until it is shown and still. */
async function goTo(name, extra) {
  await evaluate(`location.hash = ${JSON.stringify(name)}; 1`);
  await waitFor(`document.querySelector('#stage > section.scene.is-active')?.dataset.name === ${JSON.stringify(name)}`, 8000);
  await settle(extra);
}
/** Measures each visible element of `selector` for a 44x44 hit area (its box or its ::after, whichever is bigger); small ones go in WARN under `label`. */
async function measure(label, selector) {
  const small = await evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(e => { const r = e.getBoundingClientRect(); return { name: (e.id || e.className || e.tagName).toString().slice(0, 40) + ' "' + (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 24) + '"', w: Math.round(r.width), h: Math.round(r.height) }; }).filter(s => s.w < 44 || s.h < 44)`);
  for (const s of small) warnings.set(`${label}: ${s.name} is ${s.w}x${s.h}`, 1);
}
/** The elements of `selector` that are visible and smaller than 44x44 (for a hard check). */
const tooSmall = selector => evaluate(`[...document.querySelectorAll(${JSON.stringify(selector)})].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { id: e.id || e.className, w: Math.round(r.width), h: Math.round(r.height) }; }).filter(s => s.w < 44 || s.h < 44)`);

const DECK = `document.getElementById('deck')`;

/** What every moved part gets: the page, the browser and the helpers above (the parts in tests/touch_flows_*.mjs take what they use; a part that changes the page under test stays here). */
const ctx = { here, page, call, evaluate, waitFor, errors, key, send, problems, warnings, CLOSE, FAKE_SPEECH, check, RINGS, device, touch, tap, swipe, hold, middle, tapOn, index, where, counter, settle, goTo, measure, tooSmall, DECK };
try {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_SPEECH });
  await part('phone', 0, () => phone(ctx));
  await part('landscape', 0, () => landscape(ctx));
  await part('editor-bar', 0, () => editorBar(ctx));
  await part('editor-tablet', 0, () => editorTablet(ctx));
  await part('editor-menus', 0, () => editorMenus(ctx));
  await part('lying-bar', 0, () => lyingBar(ctx));
  await part('steppers', 1, () => steppers(ctx));
  await part('effect-words', 4, () => effectWords(ctx));
  await part('settings-683', 2, () => settings683(ctx));
  await part('lying-presenter', 2, () => lyingPresenter(ctx));
  await part('hash', 2, () => hash(ctx));
  await part('first-load', 2, () => firstLoad(ctx));
  await part('myth', 2, () => myth(ctx));
  await part('steps', 2, () => steps(ctx));
  await part('presenter-phone', 3, () => presenterPhone(ctx));
  await part('reading', 3, () => reading(ctx));
  await part('lying-rows', 2, () => lyingRows(ctx));
  await part('round-213', 3, () => round213(ctx));
  await part('round-222', 3, () => round222(ctx));
  await part('phone-aria', 5, () => phoneAria(ctx));
  await part('poll-vote-mark', 1, () => pollVoteMark(ctx));
  await part('phone-words-224', 1, () => phoneWords224(ctx));

  // round 224: a quiz is answered by touch (pick, right or wrong, Next goes on), a 195 px screen keeps Back, Next and the menu, a viewer's menu has My notes and Bookmark, the notebook is touch sized
  await part('round-224-touch', 2, async () => {
    if (!await device(390, 844, '#quiz')) { problems.push('quiz 224: the phone did not start'); return; }
    const stepped = () => evaluate(`!!document.querySelector('#stage > section.scene.is-active .is-revealed')`);
    check(!await stepped() && await tapOn('.phone-choice[data-index="0"]'), 'quiz 224: no answer button on the quiz slide, or the slide went on at the start');
    await sleep(300);
    check(!await stepped(), 'quiz 224: a tap on an answer moved the slide on a click');
    check(await evaluate(`document.querySelector('.phone-choice[data-index="0"]').classList.contains('is-wrong') && !document.querySelector('.phone-choice.is-right')`), 'quiz 224: a wrong answer is not marked, or the right one is given away before its click');
    await tapOn('.phone-choice[data-index="2"]'); await sleep(300);
    check(await evaluate(`document.querySelectorAll('.phone-choice.is-picked').length === 1`), 'quiz 224: a second tap changed the answer');
    await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(900);
    check(await stepped() && await evaluate(`document.querySelector('.phone-choice[data-index="1"]').classList.contains('is-right')`), 'quiz 224: Next did not show the right answer on the slide and in the words');
    check(await evaluate(`!!document.querySelector('.phone-quiz .phone-quiz-question')?.textContent.trim()`), 'quiz 225: the question is not the first line of the words');
    check(await evaluate(`document.querySelector('.phone-quiz .phone-quiz-question')?.getAttribute('aria-hidden') === 'true'`), 'quiz 225 final: the screen reader hears the question twice (the visible line is not aria-hidden next to the slide heading)');
    check(await evaluate(`(h => !!h && getComputedStyle(h).display !== 'none' && /^Not quite\\. The right answer is marked/.test(h.textContent))(document.querySelector('.phone-quiz .phone-vote-hint'))`), 'quiz 225: the hint stays');
    if (await device(390, 844, '?templates=1')) { await evaluate(`location.hash = 'template-plans'; 1`); await sleep(1500); await evaluate(`document.getElementById('btnNext').click(); 1`); check(await waitFor(`/Team, best choice/.test(document.querySelector('.phone-text')?.textContent || '')`, Math.max(3 * 1200, 2000)),  'plans 225: the ribbon is not joined to the plan name ' + JSON.stringify(await evaluate(`(document.querySelector('.phone-text')||{textContent:''}).textContent.slice(0,400)`))); await quiet(evaluate, 1200); }
    if (!await device(390, 844, '#quiz')) { problems.push('quiz 225: the phone did not restart'); return; }
    // a quiz whose right answer carries no .quiz-correct mark: the words give nothing away until the click that shows it
    {
      const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os');
      const folder = mkdtempSync(join(tmpdir(), 'deck-nomark-')), unmarked = join(folder, 'NoMark.html');
      try {
        writeFileSync(unmarked, readFileSync(page, 'utf8').replace(/<small class="quiz-correct"[^>]*>[^<]*<\/small>/g, ''));
        const before = page;
        page = unmarked;
        const opened = await device(390, 844, '#quiz');
        page = before;
        if (!opened) problems.push('quiz 224 (no mark): the copy did not start');
        else {
          await sleep(1500);
          check(await evaluate(`!document.querySelector('.phone-choice.is-right') && !!document.querySelector('.phone-choice')`), 'quiz 224 (no mark): the right answer is given away before its click');
          await evaluate(`document.getElementById('btnNext').click(); 1`); check(await waitFor(`document.querySelector('.phone-choice[data-index="1"]')?.classList.contains('is-right')`, Math.max(3 * 900, 2000)),  'quiz 224 (no mark): Next did not mark the right answer'); await quiet(evaluate, 900);
        }
      } finally { rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); }
    }
    if (await device(195, 422, '#poll')) {
      await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(900);
      const bar = await evaluate(`['btnPrevious', 'btnNext', 'btnPhoneMore'].map(id => { const r = document.getElementById(id).getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth; }).concat([getComputedStyle(document.getElementById('slideCounter')).display === 'none'])`);
      check(bar.every(Boolean), 'zoom 224: at 195 px the bar does not hold Back, Next and the menu inside the screen (and nothing else): ' + bar);
    }
    // a viewer's copy (no editor, no presenter view): the menu has My notes and Bookmark; the notebook is touch sized
    const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os');
    let html = readFileSync(page, 'utf8');
    for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
    const viewerFolder = mkdtempSync(join(tmpdir(), 'deck-viewer-')), viewer = join(viewerFolder, 'Viewer.html');
    writeFileSync(viewer, html);
    const before = page;
    page = viewer;
    const opened = await device(390, 844, '#numbers');
    page = before;
    const dropViewer = () => { try { rmSync(viewerFolder, { recursive: true, force: true }); } catch (error) { /* a locked temp folder is left to the system */ } };
    if (!opened) { dropViewer(); problems.push('viewer 224: the copy did not start'); return; }
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); check(await waitFor(`!!document.querySelector('.phone-menu [data-do="notes"]') && !!document.querySelector('.phone-menu [data-do="bookmark"]')`, Math.max(3 * 400, 2000)),  'viewer 224: the menu has no My notes or Bookmark this slide'); await quiet(evaluate, 400);
    await tapOn('.phone-menu [data-do="notes"]'); await sleep(600);
    const book = await evaluate(`({ title: document.querySelector('.notebook-here-title').textContent, resize: getComputedStyle(document.querySelector('.notebook-text')).resize, small: [...document.querySelectorAll('.notebook button')].filter(b => b.getClientRects().length && b.getBoundingClientRect().height < 43.5).length })`);
    check(/^This slide: 5\.[ \u00a0]The numbers$/.test(book.title), 'viewer 224: the notebook names the chapter, not the slide: ' + book.title);
    check(book.resize === 'none' && book.small === 0, 'viewer 224: the notebook has a resize grip or buttons under 44 px: ' + JSON.stringify(book));
    dropViewer();
  });

  await part('editor225', 1, () => editor225(ctx));
  await part('swipe-hint', 3, () => swipeHint(ctx));
  await part('editor226', 1, () => editor226(ctx));
  await part('keys226', 1, () => keys226(ctx));

  // round 228 (phone): a fact's side note on its own line, a poll's share in the answer buttons (and no tiny - 42 + for a viewer), a 44 px link row with its host, thin bars for a bar chart's newest year, My notes count and bookmark stars, a lying screen's answer strip
  await part('phone-228', 2, async () => {
    if (!await device(390, 844, '#myth-fact')) { problems.push('phone 228: the phone did not start'); return; }
    await tapOn('#btnNext'); await tapOn('#btnNext'); await sleep(900);
    const note = await evaluate(`(n => n ? { display: getComputedStyle(n).display, top: n.getBoundingClientRect().top, mainTop: n.parentElement.getBoundingClientRect().top } : null)(document.querySelector('.phone-fact .phone-struck small'))`);
    check(note && note.display === 'block' && note.top > note.mainTop + 5, 'phone 228: the side note of a fact is not on its own line (' + JSON.stringify(note) + ')');
    // poll: nothing of the results before the click, then a share and a thin bar per answer, and no tiny adjust controls on the slide
    if (!await device(390, 844, '#poll')) { problems.push('phone 228: the poll did not open'); return; }
    check(await evaluate(`document.querySelectorAll('.phone-vote .phone-pct').length`) === 0, 'phone 228: the poll answers show a share before the click that shows the results');
    await tapOn('#btnNext'); await sleep(1500);
    check(await evaluate(`document.querySelectorAll('.phone-vote .phone-pct').length`) === 5 && await evaluate(`document.querySelectorAll('.phone-vote .phone-bar').length`) === 5, 'phone 228: after the click the poll answers do not show their share and bar');
    check(await evaluate(`[...document.querySelectorAll('#stage .is-active .fx-poll > .fx-adjust')].every(e => getComputedStyle(e).display === 'none')`), 'phone 228: the slide\'s - 42 + controls still show on a phone');
    const sum = () => evaluate(`[...document.querySelectorAll('.phone-vote .phone-pct')].map(e => parseInt(e.textContent, 10)).reduce((a, b) => a + b, 0)`);
    const before = await evaluate(`document.querySelectorAll('.phone-vote .phone-pct')[3].textContent`);
    await tapOn('.phone-vote:nth-of-type(4)'); await sleep(500);
    check(await evaluate(`document.querySelectorAll('.phone-vote .phone-pct')[3].textContent`) !== before && Math.abs(await sum() - 100) <= 3, 'phone 228: a vote did not change the shares in the buttons (' + before + ' to ' + await evaluate(`document.querySelectorAll('.phone-vote .phone-pct')[3].textContent`) + ')');
    // the link row
    await goTo('thanks', 400); await sleep(900);
    const link = await evaluate(`(a => a ? { h: a.getBoundingClientRect().height, text: a.textContent } : null)(document.querySelector('.phone-link a'))`);
    check(link && link.h >= 44 && /github\.io/.test(link.text), 'phone 228: the link row is under 44 px or names no host (' + JSON.stringify(link) + ')');
    // a bar chart: thin bars beside the table, following the click
    await goTo('race', 400); await tapOn('#btnNext'); await sleep(1200);
    const bars = () => evaluate(`[...document.querySelectorAll('.phone-text td.phone-bar-cell i')].map(i => Number(i.style.getPropertyValue('--w')).toFixed(2)).join(',')`);
    const one = await bars(); await tapOn('#btnNext'); await sleep(1200); const two = await bars();
    check(one.split(',').length === 5 && two.split(',').length === 5 && one !== two, 'phone 228: the race has no thin bars, or they do not follow a click (' + one + ' / ' + two + ')');
    // My notes count and a star on the bookmarked slide (a viewer's copy: no editor, no presenter view)
    {
      const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os');
      let html = readFileSync(page, 'utf8');
      for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
      const folder = mkdtempSync(join(tmpdir(), 'deck-viewer-')), viewer = join(folder, 'Viewer.html');
      writeFileSync(viewer, html);
      const before = page;
      page = viewer;
      const opened = await device(390, 844, '#numbers');
      page = before;
      if (!opened) problems.push('phone 228: the viewer copy did not start');
      else {
        await evaluate(`localStorage.clear(); 1`);
        await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
        check(await evaluate(`!document.querySelector('.phone-menu-badge')`), 'phone 228: My notes shows a count with nothing kept');
        await tapOn('.phone-menu [data-do="bookmark"]'); await sleep(500);
        await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
        check(await evaluate(`document.querySelector('.phone-menu [data-do="notes"] .phone-menu-badge')?.textContent`) === '1', 'phone 228: My notes does not count the bookmark');
        check(await evaluate(`document.querySelectorAll('.chapter-bar .phone-star').length`) === 1 && await evaluate(`(e => !!e && getComputedStyle(e).display === 'block')(document.querySelector('.chapter-bar .phone-star'))`), 'phone 228: no star shows over the bookmarked slide\'s segment');
      }
      try { rmSync(folder, { recursive: true, force: true }); } catch (error) { /* a locked temp folder is left to the system */ }
    }
    // lying phone and tablet: the answer strip of a quiz and a poll; a right answer is never marked before its click
    // a tablet or a touch board (1024 x 768, 1366 x 1024, maybe mirrored to a room) shows no answers over the slide
    for (const [w, h] of [[1024, 768], [1366, 1024]]) {
      if (!await device(w, h, '#poll')) { problems.push(`phone 228 ${w}x${h}: the poll did not open`); continue; }
      await sleep(1000);
      check(await evaluate(`![...document.querySelectorAll('.phone-strip')].some(strip => strip.getClientRects().length)`), `phone 228 ${w}x${h}: an answer strip shows on a tablet or touch board`);
    }
    for (const [w, h] of [[844, 390]]) {
      if (!await device(w, h, '#quiz')) { problems.push(`phone 228 ${w}x${h}: the quiz did not open`); continue; }
      await sleep(1200);
      const strip = await evaluate(`[...document.querySelectorAll('.phone-strip:not([hidden]) .phone-choice')].map(b => { const r = b.getBoundingClientRect(); return [Math.round(r.height), Math.round(r.top)]; })`);
      check(strip.length === 3 && strip.every(([height, top]) => height >= 44 && top < h), `phone 228 ${w}x${h}: the quiz has no answer strip of 44 px buttons (${JSON.stringify(strip)})`);
      if (!strip.length) continue;
      await tapOn('.phone-strip .phone-choice[data-index="0"]'); await sleep(500);
      check(await evaluate(`document.querySelectorAll('.phone-strip .is-right').length`) === 0 && await evaluate(`document.querySelectorAll('.phone-strip .is-wrong').length`) === 1, `phone 228 ${w}x${h}: a wrong pick before the click marked the right answer, or not itself wrong`);
      await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(1200);
      check(await evaluate(`document.querySelectorAll('.phone-strip .is-right').length`) === 1, `phone 228 ${w}x${h}: the right answer is not marked after its click`);
    }
    if (!await device(844, 390, '#poll')) { problems.push('phone 228: the lying poll did not open'); return; }
    await sleep(1000);
    check(await evaluate(`document.querySelectorAll('.phone-strip:not([hidden]) .phone-vote').length`) === 5, 'phone 228: the lying poll has no answer strip');
    // Space and Enter on a strip answer press that answer: the talk stays on the slide
    await evaluate(`document.querySelector('.phone-strip .phone-vote').focus(); 1`);
    for (const [key, code, vk] of [[' ', 'Space', 32], ['Enter', 'Enter', 13]]) { await call('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, text: key === ' ' ? ' ' : '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk }); await sleep(500); }
    check(await evaluate(`document.querySelector('#stage > section.scene.is-active')?.dataset.name`) === 'poll', 'phone 228: Space or Enter on a strip answer moved the talk on');
    await goTo('title', 400); await sleep(800);
    check(await evaluate(`!document.querySelector('.phone-strip:not([hidden])')`), 'phone 228: a slide without a quiz or poll shows an answer strip');
  });

  // a long talk on a tablet or touch board: the progress marks give way, every bar button stays inside the bar
  await part('long-bar-tablet', 2, async () => {
    for (const [w, h] of [[1024, 768], [700, 900]]) {
      if (!await device(w, h, '?templates=1')) { problems.push(`long bar ${w}x${h}: the presentation did not open`); continue; }
      const out = await evaluate(`(() => { const bar = document.querySelector('.controls'), box = bar.getBoundingClientRect(), strip = document.getElementById('chapterBar').getBoundingClientRect();
        return { slides: document.querySelectorAll('.chapter-bar button').length, strip: Math.round(strip.width), marks: Math.round(Math.max(...[...document.querySelectorAll('.chapter-bar button')].map(b => b.getBoundingClientRect().right)) - strip.right),
          out: [...bar.querySelectorAll(':scope > button')].filter(b => b.getClientRects().length).filter(b => { const r = b.getBoundingClientRect(); return r.right > box.right + .5 || r.left < box.left - .5 || r.right > innerWidth; }).map(b => b.id) }; })()`);
      check(out.slides > 90, `long bar ${w}x${h}: the talk is not long (${out.slides} slides)`);
      check(!out.out.length, `long bar ${w}x${h}: buttons outside the bar: ${out.out}`);
      check(out.marks <= 1 && out.strip > 40, `long bar ${w}x${h}: the progress marks leave their strip (${out.marks} px past a strip of ${out.strip} px)`);
    }
  });
  await part('title-one-hint', 3, () => titleOneHint(ctx));
  await part('editor228', 1, () => editor228(ctx));
  await part('editor229', 3, () => editor229(ctx));
  await part('presenter229', 3, () => presenter229(ctx));
  await part('final229', 1, () => final229(ctx));
  await part('presenter230', 5, () => presenter230(ctx));
  await part('phone230', 1, async () => {
  // ---- Round 230: the swipe hint stays off a lying phone's answer strip; a tap on a quiz card of a tablet does nothing; Bookmark names the slide's heading; the reading view swipes; My notes buttons keep one row
  if (!await device(844, 390, '#quiz')) { problems.push('phone 230: the lying phone did not start'); return; }
  await evaluate(`localStorage.clear(); sessionStorage.clear(); addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);   // (a part before may have presented in this tab, and a reloaded presenting window opens its presenter view again on purpose: the place it keeps on the way out is dropped too)
  await call('Page.reload', {});
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 30000);
  await sleep(2800, true);   // (the hint is due 1.8 s after the load)
  { const strip = await evaluate(`[...document.querySelectorAll('.phone-choice')].some(e => e.getClientRects().length)`), hint = await evaluate(`[...document.querySelectorAll('.fullscreen-hint')].filter(e => e.getClientRects().length).map(e => e.className + ' ' + e.textContent.trim().slice(0, 40))`);
  check(strip, 'phone 230: the lying phone shows no answer strip on the quiz ');
  check(!hint.length, "phone 230: the swipe hint shows over the lying phone's answer strip " + JSON.stringify(hint)); }
  if (!await device(1024, 768, '#quiz')) { problems.push('phone 230: the tablet did not start'); return; }
  const counter = () => evaluate(`document.getElementById('slideCounter').textContent`);
  const card = await middle(`document.querySelector('#stage .scene.is-active .quiz-answers > *')`);
  const was = await counter();
  if (card) { await tap(card[0], card[1]); await sleep(600); }
  check(card && await counter() === was, 'phone 230: a tap on a quiz card of a tablet moved the slide (' + was + ' to ' + await counter() + ')');
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os');
  let html = readFileSync(page, 'utf8');
  for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
  const folder = mkdtempSync(join(tmpdir(), 'deck-viewer-')), viewer = join(folder, 'Viewer.html'), before = page;
  writeFileSync(viewer, html);
  page = viewer;
  try {
    if (!await device(390, 844, '#numbers')) { problems.push('phone 230: the viewer copy did not start'); return; }
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
    await tapOn('.phone-menu [data-do="bookmark"]'); await sleep(500);
    const said = await evaluate(`[...document.querySelectorAll('.toast')].map(e => e.textContent).join(' | ')`);
    check(/Bookmarked: The numbers/.test(said), 'phone 230: Bookmark does not name the slide\'s heading: ' + said);
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
    await tapOn('.phone-menu [data-do="notes"]'); await sleep(600);
    const rows = await evaluate(`[...document.querySelectorAll('.notebook-items li, .notebook-all')].map(box => { const tops = [...box.querySelectorAll(':scope > .notebook-actions > button')].map(b => Math.round(b.getBoundingClientRect().top)); return tops.length ? new Set(tops).size : 1; })`);
    check(rows.length && rows.every(n => n === 1), 'phone 230: My notes buttons wrap onto several rows (' + rows + ')');
    if (!await device(844, 390, '?view=reading#numbers')) { problems.push('phone 230: the reading view did not start'); return; }
    const at = () => evaluate(`document.querySelector('.rv-count').textContent`), first = await at();
    await swipe(600, 250, 200, 250); await sleep(500);
    check(await at() !== first, 'phone 230: a sideways swipe does not turn the reading view\'s slide');
  } finally { page = before; try { rmSync(folder, { recursive: true, force: true }); } catch (error) { /* a locked temp folder is left to the system */ } }
  });

  await part('layout233', 1, () => layout233(ctx));
  await part('phone234', 1, () => phone234(ctx));
  await part('phone237', 1, () => phone237(ctx));
  await part('phone241', 5, () => phone241(ctx));
  await part('whatif241', 1, () => whatif241(ctx));
  await part('phone242', 5, () => phone242(ctx));
  await part('phone243', 4, () => phone243(ctx));
  await part('phone244', 4, () => phone244(ctx));
  await part('phone245', 0, () => phone245(ctx));
  await part('phone246', 2, () => phone246(ctx));
  await part('phone247-menu', 3, () => phone247Menu(ctx));
  await part('phone247-slider', 4, () => phone247Slider(ctx));
  await part('editor234', 3, () => editor234(ctx));
  await part('editor241-touch', 3, () => editor241Touch(ctx));
  await part('goto234-touch', 1, () => goto234Touch(ctx));
  await part('phone249', 5, () => phone249(ctx));
  await part('phone250', 4, () => phone250(ctx));
  await part('phone251', 2, () => phone251(ctx));
  await part('phone252', 4, async () => {
  // ---- Round 252 (phone, narrated, a11y): a stand-in narrated copy in French (data-narrated, spoken narration per language, data-transcript, a quiz's data-feedback; a stand-in voice
  //      that names each word) on an upright phone: the caption stage (the line large under the slide, the word underlined, the line before fading above, a tap plays from a line,
  //      the lesson's sheet over it), the language marks (P3), the bar's slider and 44 px targets (P9); then the phone view at 200% text (P4), the quiz answers read aloud (P2),
  //      the lying 568x320 strip (P6) and 667x375 bar (P7), forced colours on the poll (P1).
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os');
  const folder = mkdtempSync(join(tmpdir(), 'deck-narrated-')), copy = join(folder, 'Narrated.html'), before = page;
  const attr = text => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  const TTS = { title: ['Welcome to this short lesson. It shows one file that does it all.\n@1 Every slide can move.', 'Bienvenue dans cette courte leçon. Elle montre un fichier qui fait tout.\n@1 Chaque diapositive peut bouger.'],
    quiz: ['How many files does this demo need? Choose your answer.', 'De combien de fichiers cette démo a-t-elle besoin ? Choisissez votre réponse.'] };
  let html = readFileSync(page, 'utf8').replace('<div class="deck" id="deck" data-sample-deck', '<div class="deck" id="deck" data-narrated="" data-narrated-id="t252"');
  for (const [name, [en, fr]] of Object.entries(TTS)) html = html.replace(new RegExp('(<section class="scene[^"]*" data-name="' + name + '")'), `$1 data-narration-tts="${attr(en)}" data-narration-tts-fr="${attr(fr)}" data-transcript-fr="${attr(fr)}"`);
  html = html.replace('<div class="card"><b data-no-edit></b><span data-tr-nl="Een map met 40 bestanden"', '<div class="card" data-feedback="Not quite: one file holds it all." data-feedback-fr="Pas tout à fait : un seul fichier contient tout."><b data-no-edit></b><span data-tr-nl="Een map met 40 bestanden"');
  writeFileSync(copy, html);
  const VOICE = `(() => { window.__spoken = []; let busy = null; const fire = (u, name, extra) => { const ev = Object.assign({ name: 'word', charIndex: 0, charLength: 0, utterance: u }, extra || {}); if (u['on' + name]) u['on' + name](ev); };
    const fake = { speaking: false, paused: false, pending: false, speak(u) { __spoken.push({ text: u.text, lang: u.lang }); setTimeout(() => { busy = u; fire(u, 'start'); const words = [...u.text.matchAll(/\\S+/g)]; let i = 0;
      const next = () => { if (busy !== u) return; if (i < words.length) { const m = words[i++]; fire(u, 'boundary', { charIndex: m.index, charLength: m[0].length }); setTimeout(next, window.__wordMs || 300); } else { busy = null; fire(u, 'end'); } }; next(); }, 20); },
      cancel() { const u = busy; busy = null; if (u) fire(u, 'error', { error: 'interrupted' }); }, pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; })();`;
  const voice = (await call('Page.addScriptToEvaluateOnNewDocument', { source: VOICE })).result?.identifier;
  try {
    page = copy;
    if (!await device(390, 844, '?lang=fr')) { problems.push('phone 252: the narrated copy did not start'); return; }
    const start = await evaluate(`(b => b ? [b.getAttribute('lang'), b.querySelector('h2').getAttribute('lang'), b.querySelector('button').textContent.trim()] : null)(document.querySelector('.narrated-start'))`);
    check(start && start[0] === 'en' && start[1] === 'fr', 'phone 252 P3: the Start screen is not English with the deck title in French ' + JSON.stringify(start));
    await tapOn('.narrated-start button'); await sleep(1600, true);
    const stage = await evaluate(`(() => { const box = document.querySelector('.caption-stage'), now = box && box.querySelector('.is-now'), slide = document.getElementById('stage').getBoundingClientRect(), bar = document.querySelector('.controls').getBoundingClientRect();
      if (!box || box.hidden || !now) return null; const r = box.getBoundingClientRect(), s = now.querySelector('.is-spoken');
      return { on: document.getElementById('deck').classList.contains('has-caption-stage'), lang: now.getAttribute('lang'), group: box.getAttribute('lang'), size: parseFloat(getComputedStyle(now).fontSize), text: now.textContent.slice(0, 30), spoken: s ? s.textContent : '', underline: s ? getComputedStyle(s).textDecorationLine : '',
        under: r.top >= slide.bottom - 1 && r.bottom <= bar.top + 1, small: getComputedStyle(document.querySelector('#stage .media-captions') || document.body).visibility, height: Math.round(now.getBoundingClientRect().height) }; })()`);
    check(stage && stage.on && stage.lang === 'fr' && stage.group === 'en' && stage.size >= 22 && /^Bienvenue/.test(stage.text) && stage.spoken && /underline/.test(stage.underline) && stage.under && stage.small === 'hidden' && stage.height >= 44,
      'phone 252 FEATURE: the narrated copy on a phone has no caption stage under the slide with the line in French, 22 px or more, the word being said underlined ' + JSON.stringify(stage));
    await waitFor(`!!document.querySelector('.caption-stage .is-before1')`, 9000);
    const lines = await evaluate(`[...document.querySelectorAll('.caption-stage-line')].map(b => [b.className.replace('caption-stage-line ', ''), b.textContent.slice(0, 20), +getComputedStyle(b).opacity])`);
    check(lines.length === 2 && lines[0][0] === 'is-before1' && lines[0][2] < 1 && lines[1][0] === 'is-now' && /^Chaque/.test(lines[1][1]), 'phone 252 FEATURE: the line before does not fade above the one being said ' + JSON.stringify(lines));
    await evaluate(`__spoken = []; 1`);
    await tapOn('.caption-stage .is-before1'); await sleep(700);
    check(await evaluate(`__spoken.length > 0 && /^Bienvenue/.test(__spoken[0].text) && __spoken[0].lang === 'fr'`), 'phone 252 FEATURE: a tap on the line before does not play from it, in French ' + JSON.stringify(await evaluate(`__spoken.slice(0, 2)`)));
    // P9: the bar of a narrated copy under a finger: one slider, CC and the speed 44 px
    const bar = await evaluate(`(c => [c.getAttribute('role'), c.tabIndex, [...c.querySelectorAll('li')].every(li => li.inert)])(document.querySelector('.chapter-bar'))`);
    check(bar[0] === 'slider' && bar[1] === 0 && bar[2], 'phone 252 P9: the narrated copy progress bar on a phone is not one slider ' + JSON.stringify(bar));
    const small = await tooSmall('.controls > button:not([hidden])');
    check(!small.length, 'phone 252 P9: a button of the narrated bar is under 44 px ' + JSON.stringify(small));
    // P3 and P9: the transcript is English, its lines French; Close and the search 44 px
    await tapOn('.narrated-transcript-button'); await sleep(600);
    const panel = await evaluate(`(p => { const close = p.querySelector('.transcript-close').getBoundingClientRect(), search = p.querySelector('input').getBoundingClientRect(), line = p.querySelector('.transcript-line span'), head = p.querySelector('h3 span[lang="fr"]');
      return { lang: p.getAttribute('lang'), button: document.querySelector('.narrated-transcript-button').getAttribute('lang'), line: line && (line.closest('[lang]') || {}).getAttribute?.('lang'), head: head ? head.getAttribute('lang') : '', close: [Math.round(close.width), Math.round(close.height)], search: Math.round(search.height) }; })(document.getElementById('narratedTranscript'))`);
    check(panel.lang === 'en' && panel.button === 'en' && panel.line === 'fr' && panel.head === 'fr' && panel.close[0] >= 44 && panel.close[1] >= 44 && panel.search >= 44, 'phone 252 P3/P9: the transcript is not English with French lines, or Close and the search are under 44 px ' + JSON.stringify(panel));
    await tapOn('.transcript-close'); await sleep(500);
    // P3: the quiz: the big answers say their language, the feedback and the right answer too; the sheet slides over the caption stage
    await goTo('quiz', 1200);
    const choices = await evaluate(`[...document.querySelectorAll('.lesson-choices button')].map(b => [b.querySelector('b').textContent, (b.querySelector('span') || {}).getAttribute?.('lang') || ''])`);
    check(choices.length >= 2 && choices.every(choice => choice[1] === 'fr'), 'phone 252 P3: the big answers of the quiz are not marked French ' + JSON.stringify(choices));
    if (choices.length) {
      const over = await evaluate(`(() => { const sheet = document.querySelector('.lesson-feedback'), r = sheet.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + 20); return !!hit && sheet.contains(hit); })()`);
      check(over, 'phone 252 FEATURE: the lesson answer sheet is not over the caption stage');
      await tapOn('.lesson-choices button'); await sleep(800);
      const feedback = await evaluate(`(box => { const [first, more] = box.querySelectorAll('p'); return { box: box.getAttribute('lang'), first: first.getAttribute('lang'), text: first.textContent, more: more.innerHTML }; })(document.querySelector('.lesson-feedback'))`);
      check(feedback.box === 'en' && feedback.first === 'fr' && /^Pas tout/.test(feedback.text) && /<span lang="fr">Un seul/.test(feedback.more), 'phone 252 P3: the feedback or the right answer is not marked French in the English box ' + JSON.stringify(feedback));
    }
    page = before;
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: voice }).catch(() => {});
    // P4: the phone view at 200% text: the scrubber keeps 72 px, the ⋯ stays on screen
    await call('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
    try {
      if (!await device(390, 844)) { problems.push('phone 252 P4: the page did not start'); return; }
      const big = await evaluate(`(() => { const chap = document.querySelector('.chapter-bar').getBoundingClientRect(), more = document.getElementById('btnPhoneMore').getBoundingClientRect(); return { chap: Math.round(chap.width), more: Math.round(more.right), width: innerWidth, rem: getComputedStyle(document.documentElement).fontSize }; })()`);
      check(big.rem === '32px' && big.chap >= 72 && big.more <= big.width, 'phone 252 P4: at 200% text the scrubber is under 72 px or the ⋯ is off screen ' + JSON.stringify(big));
    } finally { await call('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }); }
    // P2: the quiz answers are read aloud ("A, …"), the hint is not
    if (!await device(390, 844, '#quiz')) { problems.push('phone 252 P2: the page did not start'); return; }
    await evaluate(`(() => { window.__spoken = []; const fake = { speak(u) { __spoken.push(u.text); window.__u = u; }, cancel() {}, pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
      Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; })(); 1`);
    await tapOn('#btnPhoneMore'); await sleep(500);
    await tapOn('.phone-menu [data-do="readAloud"]'); await sleep(400);
    const said = await evaluate(`(() => { for (let i = 0; i < 30 && window.__u; i++) { const before = __spoken.length; if (__u.onend) __u.onend(); if (__spoken.length === before) break; } return __spoken.slice(); })()`);
    check(said.some(text => /^A,\s?A folder of 40 files/.test(text)) && !said.some(text => /^Tap your answer/.test(text)), 'phone 252 P2: Read aloud skips the quiz answers or reads the hint ' + JSON.stringify(said));
    await tapOn('#btnPhoneMore'); await sleep(400); await tapOn('.phone-menu [data-do="readAloud"]'); await sleep(300);
    // P6: a 568x320 phone lying down: one bar row, the answer strip above it
    if (!await device(568, 320, '#quiz')) { problems.push('phone 252 P6: the page did not start'); return; }
    await tap(284, 120); await sleep(500);
    const lying = await evaluate(`(() => { const strip = document.querySelector('.phone-strip'), bar = document.querySelector('.controls').getBoundingClientRect(), s = strip && strip.getClientRects().length ? strip.getBoundingClientRect() : null; return { strip: s ? Math.round(s.bottom) : null, bar: [Math.round(bar.top), Math.round(bar.height)] }; })()`);
    check(lying.strip !== null && lying.strip <= lying.bar[0] && lying.bar[1] <= 66, 'phone 252 P6: at 568x320 the answer strip overlaps the bar, or the bar is two rows ' + JSON.stringify(lying));
    // P7: 667x375: every button of the bar 44x44
    if (!await device(667, 375)) { problems.push('phone 252 P7: the page did not start'); return; }
    await tap(333, 150); await sleep(500);
    const squeezed = await tooSmall('.controls > button:not(.slide-counter)');
    check(!squeezed.length, 'phone 252 P7: a bar button of a 667x375 phone lying down is under 44 px ' + JSON.stringify(squeezed));
    // P1: forced colours: the poll's bars are drawn in text colours, the winner in Highlight
    if (!await device(390, 844, '#poll')) { problems.push('phone 252 P1: the page did not start'); return; }
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] }); await sleep(300);
    const fills = await evaluate(`[...document.querySelectorAll('#stage .fx-poll .poll-fill')].map(f => [getComputedStyle(f).backgroundColor, getComputedStyle(f.parentElement).backgroundColor, f.parentElement.classList.contains('is-winner')])`);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }] });
    check(fills.length && fills.every(([fill, track]) => fill !== track), 'phone 252 P1: a poll bar has the colour of its track in forced colours ' + JSON.stringify(fills.slice(0, 3)));
    await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  } finally {
    page = before;
    await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: voice }).catch(() => {});
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  });

  await part('settings253', 1, async () => {
  // ---- Round 253 (settings, phone, a11y): Settings opens on Quick, a page of tiles that fits without scrolling at 390x844 and 1366x768 (the presenter's file and a copy for viewing),
  //      tiles of 44 px, roving arrow keys, Calm motion flips #calmMotion, a card tile opens its card, Settings reopens on Quick; a viewer's own words for the captions (P2);
  //      the phone's "In this talk" on the first slide (P3); a side note in small print said apart (P4); Next on the closing grid said each time (P6).
  const { readFileSync, writeFileSync, mkdtempSync, rmSync } = await import('node:fs'), { tmpdir } = await import('node:os');
  const folder = mkdtempSync(join(tmpdir(), 'deck-viewer253-')), viewer = join(folder, 'Viewer.html'), before = page;
  let html = readFileSync(page, 'utf8');
  for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
  writeFileSync(viewer, html);
  const QUICK = `(() => { const s = document.getElementById('settingsSections'), tab = document.querySelector('#settingsNav [aria-selected="true"]');
    return { page: tab && tab.dataset.page, open: !document.getElementById('settingsPanel').hidden, fits: s.scrollHeight <= s.clientHeight + 1, all: (b => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.bottom <= s.getBoundingClientRect().bottom + 1; })(document.getElementById('btnQuickAll')),
      tiles: [...document.querySelectorAll('#quickTiles .quick-tile')].map(t => (t.dataset.quick || t.querySelector('[data-quick]').dataset.quick.split('-')[0].replace(/size.*/, 'size'))),
      small: [...document.querySelectorAll('#quickTiles button')].filter(b => { const r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).map(b => b.dataset.quick),
      stops: [...document.querySelectorAll('#quickTiles button')].filter(b => b.tabIndex === 0).length, buttons: document.querySelectorAll('#quickTiles button').length }; })()`;
  const openSettings = async phone => { if (phone) { await tapOn('#btnPhoneMore'); await sleep(450); await tapOn('.phone-menu [data-opens="btnSettings"]'); } else await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(700); };
  const PRESENTER = ['language', 'captions', 'theme', 'easy', 'calm', 'length', 'rehearse', 'tech', 'print'], VIEWER_PHONE = ['version', 'language', 'captions', 'size', 'theme', 'easy', 'calm', 'readAloud', 'notes'], VIEWER_WIDE = ['version', 'language', 'captions', 'easy', 'theme', 'calm', 'readAloud', 'reading', 'notes'];   // (round 304: a copy for viewing with talk versions has the Version tile first, and quickTilesOrdered then packs the wide Theme tile after Size / Easy; round 254: a viewer has Live captions; an upright phone leaves out Reading view)
  try {
    for (const [width, height, file, want] of [[390, 844, before, PRESENTER], [1366, 768, before, PRESENTER], [390, 844, viewer, VIEWER_PHONE], [1366, 768, viewer, VIEWER_WIDE]]) {
      const label = `settings 253 ${width}x${height} ${file === viewer ? 'viewer' : 'presenter'}`;
      page = file;
      if (!await device(width, height)) { problems.push(label + ': the page did not start'); continue; }
      await openSettings(width < 600);
      const quick = await evaluate(QUICK);
      check(quick.open && quick.page === 'quick', label + ': Settings does not open on Quick ' + JSON.stringify(quick));
      check(quick.fits && quick.all, label + ': the Quick page does not fit without scrolling (All settings in view, 44 px) ' + JSON.stringify(quick));
      check(JSON.stringify(quick.tiles.filter((id, i, all) => all.indexOf(id) === i)) === JSON.stringify(want.filter(id => id !== 'language' || quick.tiles.includes('language'))), label + ': the tiles are ' + quick.tiles.join(' '));
      check(!quick.small.length && quick.stops === quick.buttons && quick.buttons > 1, label + ': a tile under 44 px or not a Tab stop (round 295: every tile is one) ' + JSON.stringify(quick));
      // roving keys: Right goes along, Down goes a row down, Home back to the first
      await evaluate(`document.querySelector('#quickTiles button').focus(); 1`);
      await key('ArrowRight', 'ArrowRight', 39); await sleep(120);
      const second = await evaluate(`[...document.querySelectorAll('#quickTiles button')].indexOf(document.activeElement)`);
      await key('ArrowDown', 'ArrowDown', 40); await sleep(120);
      const below = await evaluate(`(a => ({ at: [...document.querySelectorAll('#quickTiles button')].indexOf(a), lower: a.getBoundingClientRect().top > document.querySelector('#quickTiles button').getBoundingClientRect().bottom - 4, stop: a.tabIndex }))(document.activeElement)`);
      await key('Home', 'Home', 36); await sleep(120);
      const home = await evaluate(`[...document.querySelectorAll('#quickTiles button')].indexOf(document.activeElement)`);
      check(second === 1 && below.at > 1 && below.lower && below.stop === 0 && home === 0, label + ': the arrow keys do not move along the tiles ' + JSON.stringify({ second, below, home }));
      // Calm motion: a tap on its tile turns #calmMotion (the tile says so), a second tap turns it back
      const calmBefore = await evaluate(`document.getElementById('calmMotion').checked`);
      await tapOn('#quickTiles [data-quick="calm"]'); await sleep(300);
      const calm = await evaluate(`({ box: document.getElementById('calmMotion').checked, tile: document.querySelector('#quickTiles [data-quick="calm"]').getAttribute('aria-checked'), page: document.querySelector('#settingsNav [aria-selected="true"]').dataset.page })`);
      check(calm.box === !calmBefore && calm.tile === String(!calmBefore) && calm.page === 'quick', label + ': Calm motion\'s tile does not flip #calmMotion in place ' + JSON.stringify(calm));
      await tapOn('#quickTiles [data-quick="calm"]'); await sleep(300);
      check(await evaluate(`document.getElementById('calmMotion').checked`) === calmBefore, label + ': a second tap on Calm motion does not turn it back ' + await evaluate(`JSON.stringify({ calm: document.getElementById('calmMotion').checked, open: !document.getElementById('settingsPanel').hidden, toasts: [...document.querySelectorAll('.toast')].map(t => t.textContent.slice(0, 30)), hit: (t => { const r = t.getBoundingClientRect(); const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return (h.className || h.tagName) + ' ' + Math.round(r.y); })(document.querySelector('#quickTiles [data-quick="calm"]')) })`));
      // a card tile opens its card; closed and opened again, Settings is back on Quick
      const cardTile = want.includes('length') ? 'length' : 'reading';
      if (cardTile === 'length') {
        await tapOn('#quickTiles [data-quick="length"]'); await sleep(500);
        const card = await evaluate(`({ page: document.querySelector('#settingsNav [aria-selected="true"]').dataset.page, focus: document.activeElement && document.activeElement.id })`);
        check(card.page === 'talk' && card.focus === 'talkMinutes', label + ': the Talk length tile does not open its card with the keyboard on the field ' + JSON.stringify(card));
      } else await evaluate(`document.querySelector('#settingsNav [data-page="voice"]').click(); 1`);
      await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
      await openSettings(width < 600);
      check((await evaluate(QUICK)).page === 'quick', label + ': Settings does not open on Quick again after another page');
      if (file === viewer) {   // P2: a viewer keeps Live captions (the room's words on their own screen), in a viewer's words
        const captions = await evaluate(`(s => ({ shown: !s.hidden, note: s.querySelector('.settings-note').textContent.trim(), more: s.querySelector('.settings-how .settings-note').textContent.trim() }))(document.getElementById('captionsSection'))`);
        check(captions.shown && /in the room/.test(captions.note) && !/projector|presenter/i.test(captions.note + captions.more), label + ': the viewer\'s Live captions card is gone or speaks of the presenter ' + JSON.stringify(captions));
      }
      await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(300);
      if (width === 390 && file === before) {   // P3: the first slide on a phone lists the chapters; a tap goes there
        const chapters = await evaluate(`[...document.querySelectorAll('.phone-text .phone-chapter')].map(b => ({ to: Number(b.dataset.chapter), h: Math.round(b.getBoundingClientRect().height), title: b.querySelector('span').textContent }))`);
        check(chapters.length >= 2 && chapters.every(c => c.h >= 44) && chapters[0].to === 0, 'settings 253 P3: the phone\'s first slide has no "In this talk" list of 44 px rows ' + JSON.stringify(chapters));
        if (chapters.length >= 2) {
          await tapOn(`.phone-text .phone-chapter[data-chapter="${chapters[1].to}"]`); await sleep(900);
          check(await index() === chapters[1].to, 'settings 253 P3: a tap on a chapter did not go to its first slide');
        }
      }
      if (width === 1366 && file === before) {   // P4: a <small> side note is said apart; P6: every Next on the closing grid says the end
        await goTo('myth-fact', 400);
        for (let i = 0; i < 2; i++) { await key('PageDown', 'PageDown', 34); await sleep(700); }
        const said = await evaluate(`(document.getElementById('srAnnouncer') || {}).textContent || ''`);
        check(/enough\. open it/.test(said) && !/enough open/.test(said), 'settings 253 P4: the side note runs into its line: ' + said);
        const last = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].filter(s => !s.hasAttribute('data-backup') && !s.hasAttribute('data-skip')).pop().dataset.name`);
        await goTo(last, 400);
        for (let i = 0; i < 8 && !await evaluate(`document.getElementById('deck').classList.contains('is-talk-end')`); i++) { await key('PageDown', 'PageDown', 34); await sleep(500); }
        await sleep(1200);
        const first = await evaluate(`document.getElementById('srAnnouncer').textContent`);
        await evaluate(`document.getElementById('srAnnouncer').textContent = ''; 1`);
        await key('PageDown', 'PageDown', 34); await sleep(700);
        const again = await evaluate(`({ said: document.getElementById('srAnnouncer').textContent, end: document.getElementById('deck').classList.contains('is-talk-end') })`);
        check(/End of the talk/.test(first) && again.end && /End of the talk/.test(again.said), 'settings 253 P6: Next on the closing grid is not said each time ' + JSON.stringify({ first, again }));
      }
    }
  } finally {
    page = before;
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  });

  /** A copy for viewing of the page under test (the editor and the presenter view dropped, as an audience copy has them), in a new folder: { folder, viewer }. */
  const viewerCopy = async prefix => {
    const { readFileSync, writeFileSync, mkdtempSync } = await import('node:fs'), { tmpdir } = await import('node:os');
    const folder = mkdtempSync(join(tmpdir(), prefix)), viewer = join(folder, 'Viewer.html');
    let html = readFileSync(page, 'utf8');
    for (const kind of ['EDITOR', 'PRESENTER']) html = html.replace(new RegExp('/\\* ' + kind + '-ONLY-START[\\s\\S]*?' + kind + '-ONLY-END \\*/|<!-- ' + kind + '-ONLY-START -->[\\s\\S]*?<!-- ' + kind + '-ONLY-END -->', 'g'), '');
    writeFileSync(viewer, html);
    return { folder, viewer };
  };

  await part('settings254', 0, async () => {
  // ---- Round 254 (settings, phone, a11y): Settings › Quick fits 360x640 and a phone lying down (three a row, no All settings), in the presenter's file and a copy for viewing (P1, P8);
  //      the tiles read on screen in the DOM order and the arrow keys' order (P4); a viewer has Live captions, an upright phone no Reading view (P5); A− / A+ change a sample (P2);
  //      Easy reading's Theme state (P3); All settings' arrow is not read (P6); Calm motion held by the device (P7); forced colours, reduced motion and 200% text.
  const { rmSync } = await import('node:fs'), { folder, viewer } = await viewerCopy('deck-viewer254-'), before = page;
  const QUICK = `(() => { const s = document.getElementById('settingsSections'), box = document.getElementById('quickTiles'), shown = [...box.querySelectorAll('button[data-quick], .quick-all')].filter(b => b.getClientRects().length);
    const at = b => { const r = b.closest('.quick-tile, .quick-all').getBoundingClientRect(); return { top: Math.round(r.top), left: Math.round(r.left), bottom: Math.round(r.bottom) }; };
    const places = shown.map(at), order = places.every((p, i) => !i || p.top > places[i - 1].top + 2 || (Math.abs(p.top - places[i - 1].top) <= 2 && p.left >= places[i - 1].left));
    return { open: !document.getElementById('settingsPanel').hidden, fits: s.scrollHeight <= s.clientHeight + 1, order, count: shown.length, wide: box.scrollWidth <= box.clientWidth + 1,
      columns: getComputedStyle(box).gridTemplateColumns.split(' ').length, all: !!document.getElementById('btnQuickAll').getClientRects().length,
      tiles: [...box.querySelectorAll('.quick-tile')].map(t => t.dataset.quick || t.querySelector('[data-quick]').dataset.quick.replace(/^theme-.*/, 'theme').replace(/^size.*/, 'size')),
      states: Object.fromEntries([...box.querySelectorAll('.quick-state')].map(e => [e.dataset.state, e.textContent])), pressed: [...box.querySelectorAll('[aria-pressed="true"]')].map(b => b.dataset.quick),
      arrow: getComputedStyle(document.getElementById('btnQuickAll'), '::after').content }; })()`;
  const open = async () => { await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(800); return evaluate(QUICK); };
  /** Right from the first tile, once per tile: the keyboard meets them in the order they stand. */
  const arrows = async count => { await evaluate(`[...document.querySelectorAll('#quickTiles button')].find(b => b.getClientRects().length).focus(); 1`); const seen = [];
    for (let i = 0; i < count; i++) { seen.push(await evaluate(`[...document.querySelectorAll('#quickTiles button[data-quick], #quickTiles .quick-all')].filter(b => b.getClientRects().length).indexOf(document.activeElement)`)); await key('ArrowRight', 'ArrowRight', 39); await sleep(60); }
    return seen; };
  try {
    for (const [width, height, file] of [[360, 640, viewer], [360, 640, before], [844, 390, viewer], [844, 390, before], [390, 844, viewer], [1366, 768, viewer]]) {
      const label = `settings 254 ${width}x${height} ${file === viewer ? 'viewer' : 'presenter'}`;
      page = file;
      if (!await device(width, height)) { problems.push(label + ': the page did not start'); continue; }
      await evaluate(`localStorage.clear(); 1`);
      const quick = await open();
      check(quick.open && quick.fits, label + ': P1/P8 the Quick page does not fit without scrolling ' + JSON.stringify(quick));
      check(quick.order && quick.wide, label + ': P4 the tiles do not stand in the page\'s order ' + JSON.stringify(quick.tiles));
      const seen = await arrows(quick.count);
      check(seen.join() === [...Array(quick.count).keys()].join(), label + ': P4 the arrow keys do not go along the tiles in order ' + seen.join());
      check(/"\u203a"\s*\/\s*""/.test(quick.arrow), label + ': P6 All settings\' arrow is read ' + quick.arrow);
      check(!Object.values(quick.states).some(text => /not saved/.test(text)), label + ': a tile says "not saved" ' + JSON.stringify(quick.states));
      if (height < 500) check(!quick.all && quick.columns === 3, label + ': P8 lying down: not three a row, or All settings still shows ' + JSON.stringify({ all: quick.all, columns: quick.columns }));
      if (file === viewer) {
        check(quick.tiles.includes('captions'), label + ': P5 a viewer has no Live captions tile ' + quick.tiles.join(' '));
        if (width < 600) check(quick.tiles.includes('size') && !quick.tiles.includes('reading'), label + ': P5 an upright phone shows Reading view or no Word size ' + quick.tiles.join(' '));
      }
      if (width === 360 && file === viewer) {   // P2: A+ makes the sample between A− and A+ bigger, A− back
        const sample = () => evaluate(`parseFloat(getComputedStyle(document.querySelector('#quickTiles .quick-sample')).fontSize)`);
        const small = await sample();
        await tapOn('#quickTiles [data-quick="size1"]'); await sleep(250);
        const big = await sample();
        await tapOn('#quickTiles [data-quick="size-1"]'); await sleep(250);
        check(big > small && await sample() === small, label + ': P2 A+ / A− do not change the sample of the words ' + JSON.stringify({ small, big }));
      }
      if (width === 1366) {   // P3: after Easy reading the Theme tile names it, and none of Auto, Light, Dark is pressed
        await evaluate(`document.querySelector('#quickTiles [data-quick="easy"]').click(); 1`); await sleep(500);
        const easy = await evaluate(QUICK);
        check(/High contrast · Easy reading/.test(easy.states.theme) && !easy.pressed.some(name => /^theme-/.test(name)), label + ': P3 Easy reading leaves a theme pressed or says ' + easy.states.theme + ' ' + JSON.stringify(easy.pressed));
      }
      await evaluate(`localStorage.clear(); 1`);
    }
    // P7, reduced motion, forced colours, 200% text: a copy for viewing at 360x640
    page = viewer;
    const modes = [['reduced motion', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }], ['forced colours', { features: [{ name: 'forced-colors', value: 'active' }] }]];
    for (const [name, media] of modes) {
      await call('Emulation.setEmulatedMedia', media);
      try {
        if (!await device(360, 640)) { problems.push('settings 254 ' + name + ': the page did not start'); continue; }
        const quick = await open();
        check(quick.fits && quick.order, 'settings 254 ' + name + ': the Quick page does not fit or is out of order ' + JSON.stringify(quick));
        if (name === 'reduced motion') check(quick.states.calm === 'On (device)', 'settings 254 P7: Calm motion held by the device says ' + quick.states.calm);
      } finally { await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }, { name: 'forced-colors', value: 'none' }] }); }
    }
    await call('Page.setFontSizes', { fontSizes: { standard: 32, fixed: 26 } });
    try {
      if (!await device(360, 640)) problems.push('settings 254 200%: the page did not start');
      else {
        const quick = await open();
        check(quick.columns === 1 && quick.wide && quick.order, 'settings 254 200% text: the tiles are not one column in order, or run off the side ' + JSON.stringify({ columns: quick.columns, wide: quick.wide, order: quick.order }));
      }
    } finally { await call('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }); }
  } finally {
    page = before;
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  });

  await part('place254', 3, async () => {
  // ---- Round 254 feature: "Go on where you left off" in a copy for viewing on a phone: swipe to slide 5, open the file again, the first screen's 56 px row
  //      "Go on at 5 · …" (its name starts with the words shown: "Go on at 5 · … (slide 5 of N)", a picture), the chapters seen with words, a tap goes back to slide 5; ⋯ › Forget my place clears it;
  //      a computer gets a message with the same button; the presenter's file keeps nothing.
  const { rmSync } = await import('node:fs'), { folder, viewer } = await viewerCopy('deck-place254-'), before = page;
  const KEPT = `Object.keys(localStorage).filter(k => /viewerPlace$/.test(k)).length`;
  try {
    page = viewer;
    if (!await device(390, 844)) { problems.push('place 254: the page did not start'); return; }
    await evaluate(`localStorage.clear(); 1`);
    if (!await device(390, 844)) { problems.push('place 254: the page did not start again'); return; }
    check(!await evaluate(`!!document.querySelector('.phone-resume')`), 'place 254: a fresh copy already offers a place');
    for (let i = 0; i < 24 && await index() < 4; i++) await swipe(330, 200, 60, 200);
    check(await index() === 4, 'place 254: the swipes did not reach slide 5 ' + await index());
    if (!await device(390, 844)) { problems.push('place 254: the page did not open again'); return; }
    await sleep(500);
    const row = await evaluate(`(r => r && { name: r.getAttribute('aria-label'), text: r.querySelector('.phone-resume-words').textContent, h: Math.round(r.getBoundingClientRect().height), picture: !!r.querySelector('.phone-resume-stage'),
      above: !!document.querySelector('.phone-chapters-title') && !!(r.compareDocumentPosition(document.querySelector('.phone-chapters-title')) & 4), ticks: [...document.querySelectorAll('.phone-chapter small')].map(s => s.textContent.trim()) })(document.querySelector('.phone-text .phone-resume'))`);
    check(row && /^Go on at 5 · \S.* \(slide 5 of \d+\)$/.test(row.name) && row.name.replace(/\s+/g, ' ').startsWith(row.text.replace(/\s+/g, ' ').trim()) && /^Go on at 5 · \S/.test(row.text) && row.h >= 56 && row.picture && row.above, 'place 254: no 56 px "Go on at 5" row with a picture above In this talk ' + JSON.stringify(row));
    check(row && row.ticks.some(text => /Seen|of \d+ seen/.test(text)) && row.ticks.every(text => /\w/.test(text.replace('\u2713', ''))), 'place 254: the chapters seen are not marked in words ' + JSON.stringify(row && row.ticks));
    if (row) { await tapOn('.phone-text .phone-resume'); await sleep(900); }
    check(await index() === 4, 'place 254: a tap on the row did not go to slide 5 ' + await index());
    // ⋯ › Forget my place: nothing kept, the next open offers nothing
    await tapOn('#btnPhoneMore'); await sleep(450);
    const forget = await evaluate(`!!document.querySelector('.phone-menu [data-do="forgetPlace"]')`);
    check(forget, 'place 254: ⋯ has no Forget my place');
    if (forget) { await tapOn('.phone-menu [data-do="forgetPlace"]'); await sleep(400); }
    check(await evaluate(KEPT) === 0, 'place 254: Forget my place left the place in this browser');
    if (!await device(390, 844)) { problems.push('place 254: the page did not open a third time'); return; }
    check(!await evaluate(`!!document.querySelector('.phone-resume')`), 'place 254: a forgotten place is still offered');
    // a computer: the message at start-up with the same button
    for (let i = 0; i < 12 && await index() < 4; i++) { await key('ArrowRight', 'ArrowRight', 39); await sleep(350); }
    if (!await device(1366, 768)) { problems.push('place 254: the page did not start on a computer'); return; }
    await sleep(600);
    const toast = await evaluate(`(b => b && b.textContent)(document.querySelector('.toast button'))`);
    check(/^Go on at 5 · \S.* \(slide 5 of \d+\)$/.test(toast || ''), 'place 254: a computer is not offered the place in a message ' + toast);
    await evaluate(`localStorage.clear(); 1`);
    // the presenter's file keeps nothing
    page = before;
    if (!await device(390, 844)) { problems.push('place 254: the presenter\'s file did not start'); return; }
    await evaluate(`localStorage.clear(); 1`);
    for (let i = 0; i < 3; i++) await swipe(330, 200, 60, 200);
    check(await evaluate(KEPT) === 0, 'place 254: the presenter\'s file keeps a viewer\'s place');
  } finally {
    page = before;
    await evaluate(`localStorage.clear(); 1`).catch(() => {});
    rmSync(folder, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
  });

  await part('phone255', 6, () => phone255({ call, evaluate, sleep, check, problems, device, swipe, index, pageOf: () => page, usePage: file => { page = file; } }));   // (round 255: Enter and Space on the full-screen slide's buttons, the tablet's In this talk, Go on as the main action, Reset forgets the place; tests/touch_flows_phone255.mjs)
  await part('r257a', 6, () => r257a({ call, evaluate, sleep, check, problems, device, tap, goTo }));   // (round 257: a tap on the picture opens the slide full screen; tests/touch_flows_r257a.mjs)
  await part('r258a', 6, () => r258a({ call, evaluate, waitFor, sleep, check, problems, device, tap, goTo, pageOf: () => page, usePage: file => { page = file; } }));   // (round 258: narrow Settings, no keycap on touch, counter in forced colours, one Tab stop, Share this slide; tests/touch_flows_r258a.mjs)
  await part('r260a', 6, () => r260a({ call, evaluate, waitFor, sleep, check, problems, device, pageOf: () => page, usePage: file => { page = file; } }));   // (round 260: result card after a vote or quiz answer, gestures sheet name, menu focus; tests/touch_flows_r260a.mjs)
  await part('r262a', 6, () => r262a({ call, evaluate, waitFor, sleep, check, problems, device, pageOf: () => page, usePage: file => { page = file; } }));   // (round 262: Save as picture, Share fallback sheet, folded Settings tabs, notebook heading; tests/touch_flows_r262a.mjs)
  await part('r265a', 6, () => r265a({ call, evaluate, waitFor, sleep, check, problems, device, pageOf: () => page, usePage: file => { page = file; } }));   // (round 265: the tablet's answer strip, named poll group and menu, narrow sheet, whole file link, Poll pulse; tests/touch_flows_r265a.mjs)
  await part('r267a', 6, () => r267a({ evaluate, waitFor, sleep, check, problems, device }));   // (round 267: viewport-fit, theme-color, marked vote, eased poll fill; tests/touch_flows_r267a.mjs)
  await part('r269a', 7, () => r269a({ call, evaluate, waitFor, sleep, check, problems, device }));   // (round 269: safe-area insets on Settings, reading, editor, presenter, share sheet; theme-color while Black and White; tests/touch_flows_r269a.mjs)
  await part('r271a', 7, () => r271a({ call, evaluate, waitFor, sleep, check, problems, device }));   // (round 271: Tab in the phone's More menu keeps the keyboard on ⋯; tests/touch_flows_r271a.mjs)
  await part('r273a', 7, () => r273a({ call, evaluate, waitFor, sleep, check, problems, device, send, pageOf: () => page }));   // (round 273: the remote's talk clock, the click in Next, the slide list row, the keep-awake note, a dead link, the talk pulse; tests/touch_flows_r273a.mjs)
  await part('r275a', 7, () => r275a({ call, evaluate, waitFor, sleep, check, problems, device }));   // (round 275: larger device text keeps the slides inside the stage, the lying phone's bar, the counter at 320 px, the reading view's foot row; tests/touch_flows_r275a.mjs)
  await part('r279a', 7, () => r279a({ evaluate, waitFor, sleep, check, problems, device }));   // (round 279: the phone poll makes no claim of a shared count, picks kept after a reload, no editor line in the phone's words, the foot clears the bar; tests/touch_flows_r279a.mjs)
  await part('r281a', 7, () => r281a({ call, evaluate, waitFor, sleep, check, problems, device }));   // (round 281: tablet presenter targets 44 px, the tablet audience view, the editor's docks fold under the keyboard, the tablet hint; tests/touch_flows_r281a.mjs)
  await part('r289a', 7, () => r289a({ call, evaluate, waitFor, sleep, check, problems, device }));   // (round 289: Settings > Quick at 360 px keeps the switch off the words, the phone's ... sheet starts on the chosen colour, the kicker balances; tests/touch_flows_r289a.mjs)
  await part('r298a', 7, () => r298a({ evaluate, sleep, check, problems, device }));   // (round 298: the phone's chapter bar is one slider on a div in both turns, no 6 px buttons; tests/touch_flows_r298a.mjs)
  await part('r301a', 0, () => r301a({ evaluate, waitFor, sleep, check, problems, device }));   // (round 301: the tablet editor's Properties name, the upright tablet's notes band, the presenter's 44 px Set up row and 14 px tool names, the Welcome close; tests/touch_flows_r301a.mjs)
  await part('r306b', 1, () => r306b({ call, evaluate, waitFor, sleep, check, problems, device, tap, pageOf: () => page, usePage: file => { page = file; } }));   // (round 306 B: the review copy on a phone lying down, 16 px fields, the narrated quiz's short Yours and 44 px Continue, the swipe pill off the bar, the progress bubble at touch, the ⋯ menu at 360 x 640, Welcome back at the top, one bookmark per slide; tests/touch_flows_r306b.mjs)
  await part('r310b', 2, () => r310b({ evaluate, waitFor, sleep, check, problems, device, tap }));   // (round 310 B: a newcomer's first minutes with a finger: the first slide's touch line in en and nl, no Press or E, the editor's welcome on a phone and a tablet, Settings' tabs in view and no keyboard by itself; tests/touch_flows_r310b.mjs)
  await part('r321', 2, () => r321(ctx));   // (round 321: one finger at a time in the tablet editor; tests/touch_flows_r321.mjs)
  await part('b118', 2, () => b118(ctx));   // (B118: fields of 16 px on a phone; tests/touch_flows_b118.mjs)

  await runner.run();   // (round 311: script errors are counted per part)
} finally {
  await close();
}
