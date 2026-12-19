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
// Every tappable control met is also measured: under 44x44 px it goes in a WARN list (printed, never fails the test).
//
//   node tests/touch_flows.mjs [Presentation.html] [--shard i/n]     (a shard runs only its parts; test.py runs eight side by side)   exit 1 when a flow fails, 2 when the check could not run
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launch, openDeck, sleep } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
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

const here = dirname(fileURLToPath(import.meta.url));
let page = resolve(process.argv[2] || join(here, '..', 'Presentation.html'));
const { call, evaluate, waitFor, errors, close, key, send } = await launch({ width: 1366, height: 768, minutes: 10 });   // (the flows: about 2 to 4 minutes in eight shards, about 12 alone, more under load)
const problems = [], warnings = new Map();
const CLOSE = '#btnCloseSettings';
const FAKE_SPEECH = `(() => { class R { constructor() { this.started = false; this.results = []; } start() { if (this.started) throw new DOMException('started', 'InvalidStateError'); this.started = true; window.__recognition = this; } stop() { this.started = false; setTimeout(() => this.onend && this.onend(), 5); } abort() { this.stop(); } }
  window.SpeechRecognition = window.webkitSpeechRecognition = R;
  window.__say = text => { const r = window.__recognition; if (!r || !r.started || !r.onresult) return false; const result = [{ transcript: text }]; result.isFinal = true; r.results.push(result); r.onresult({ resultIndex: r.results.length - 1, results: r.results }); return true; }; })();`;
const check = (ok, text) => { if (!ok) problems.push(text); };
const shardAt = process.argv.indexOf('--shard'), shard = shardAt > 0 ? (([index, count]) => ({ index, count }))(process.argv[shardAt + 1].split('/').map(Number)) : null;
/** Runs one part of the test when this shard has it (`--shard i/n`: the parts of group g go to shard g % n; without it all run); prints the part's seconds when TEST_LAPS is set. Parts are independent: each opens its own page. */
let partsRun = 0;   // (the parts this run (or shard) ran: the summary line counts them)
async function part(name, group, body) {
  if (shard && group % shard.count !== shard.index) return;
  if (process.env.TOUCH_FLOWS_ONLY && !process.env.TOUCH_FLOWS_ONLY.split(',').includes(name)) return;   // (TOUCH_FLOWS_ONLY=a,b runs only those parts, to chase one failure)
  partsRun++;
  const began = Date.now();
  if (process.env.TOUCH_CPU_THROTTLE) await call('Emulation.setCPUThrottlingRate', { rate: Number(process.env.TOUCH_CPU_THROTTLE) });   // (TOUCH_CPU_THROTTLE=20: the page runs 20 times slower, as in a loaded full run: taps and waits must still hold)
  await body();
  if (process.env.TEST_LAPS) console.log(`LAP ${name}: ${((Date.now() - began) / 1000).toFixed(0)} s`);
}
/** The editor's buttons and cards that look like the keyboard's focus ring (an outline, or an accent border all round on an unfilled control) and are not a selected item: none may stay after a finger used them (round 208). */
const RINGS = `(() => { const probe = document.createElement('i'); probe.style.color = 'var(--color-accent)'; document.querySelector('.editor').appendChild(probe); const accent = getComputedStyle(probe).color; probe.remove();
  return [...document.querySelectorAll('.editor :is(button, article, [role="button"], [tabindex]):not(.is-selected, [aria-selected="true"])')].filter(e => { if (!e.getClientRects().length) return false; const s = getComputedStyle(e);
    const outline = s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0, border = [s.borderTopColor, s.borderRightColor, s.borderBottomColor, s.borderLeftColor].every(c => c === accent) && parseFloat(s.borderTopWidth) > 0 && s.backgroundColor !== accent;
    return outline || border; }).map(e => (e.className || e.tagName).toString().slice(0, 40)); })()`;

/** A mobile screen of this size with a finger as the pointer, then the deck opened fresh (and a query for the address). */
async function device(width, height, query = '') {
  const self = ((await call('Target.getTargetInfo')).result || {}).targetInfo || {};
  for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && t.targetId !== self.targetId && /Presentation\.html|Viewer\.html/.test(t.url)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});   // (an earlier part may leave an audience or extra window open: the editor rightly will not open while one is)
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true, screenWidth: width, screenHeight: height });
  await call('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await call('Emulation.setEmitTouchEventsForMouse', { enabled: false });
  const hash = query.startsWith('#') ? query : '';   // (a path with a # is no file: the hash is set once the deck is open)
  if (query.startsWith('?')) {   // (a language or ?templates=1 in the address: the file's own address, as the browser writes it; openDeck would take the query for part of the file name and wait out its 60 s)
    await call('Page.navigate', { url: pathToFileURL(page).href + query });
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 60000)) return false;
  } else if (!await openDeck({ call, waitFor }, hash ? page : page + query)) return false;
  await settle(500);
  if (hash) await goTo(hash.slice(1), 300);
  return true;
}
let gestureStart = 0;   // (the clock of the finger that is down: seconds)
/** One touch event; with `after` (seconds from the touchStart) it carries its own timestamp, so a slow machine cannot stretch a tap past the page's 400 ms limit (the page reads event.timeStamp, not the time the test got round to sending it). */
const touch = (type, points, after) => {
  if (type === 'touchStart') gestureStart = Date.now() / 1000;
  const params = { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) };
  if (after !== undefined) params.timestamp = gestureStart + after;
  return call('Input.dispatchTouchEvent', params);
};
/** A tap with a finger. */
async function tap(x, y) { await touch('touchStart', [[x, y]], 0); await sleep(40); await touch('touchEnd', [], 0.05); await sleep(450); }
/** A swipe from (x1, y1) to (x2, y2) in steps. */
async function swipe(x1, y1, x2, y2, steps = 8) {
  await touch('touchStart', [[x1, y1]], 0);
  for (let i = 1; i <= steps; i++) { await touch('touchMove', [[x1 + (x2 - x1) * i / steps, y1 + (y2 - y1) * i / steps]], 0.016 * i); await sleep(16); }
  await touch('touchEnd', [], 0.016 * steps + 0.016); await sleep(600);
}
/** A finger held `ms` without moving. */
async function hold(x, y, ms = 800) { await touch('touchStart', [[x, y]], 0); await sleep(ms); await touch('touchEnd', [], ms / 1000); await sleep(500); }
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

try {
  await call('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_SPEECH });
  await part('phone', 0, async () => {
  // ---- 1. Phone portrait
  if (!await device(390, 844)) { console.log('touch_flows: the presentation did not start'); process.exitCode = 2; }
  else {
    check(await evaluate(`matchMedia('(pointer: coarse)').matches`), 'phone: pointer: coarse does not match under touch emulation (the test cannot run)');
    check(await evaluate(`${DECK}.classList.contains('is-phone-view')`), 'phone: a cold open on a 390x844 touch screen does not show the phone view');
    const words = await evaluate(`(document.querySelector('.phone-text')?.innerText || '').trim().length`);
    check(words > 10, 'phone: the phone view shows no words under the slide (' + words + ' characters)');
    const box = await evaluate(`(r => [r.width, r.height])(document.querySelector('#stage > section.scene.is-active').getBoundingClientRect())`);
    check(box[0] > 300 && box[1] > 150, 'phone: the slide is not shown at a usable size: ' + box);
    const state = async () => JSON.stringify([await index(), await counter(), await evaluate(`(document.querySelector('.phone-text')?.innerText || '').length`), await evaluate(`document.querySelectorAll('#stage > section.scene.is-active [data-reveal-step].is-revealed').length`)]);
    const first = await state();
    await swipe(300, 150, 80, 150);
    const second = await state();
    check(second !== first, 'phone: a swipe left on the slide did not go to the next click or slide');
    await swipe(80, 150, 300, 150);
    check(await state() === first, 'phone: a swipe right did not go back to where it was: ' + first + ' vs ' + await state());
    for (let i = 0; i < 4; i++) await swipe(300, 150, 80, 150);
    const slideNow = await index();
    check(slideNow > 0, 'phone: four swipes left did not move on the slide index (' + slideNow + ')');
    const c = await counter();
    check(new RegExp('(^|\\D)' + (slideNow + 1) + '(\\D|$)').test(c), `phone: the counter "${c}" does not follow the slide (slide ${slideNow + 1})`);
    await measure('phone view', '.controls > button, .controls .chapter-bar');
    // (round 211: the Tab order of the slim bar is its picture, left to right; the dot strip says the arrow keys move along it)
    const order = await evaluate(`(() => { const items = [...document.querySelectorAll('.controls > *')].filter(e => e.getClientRects().length).map(e => ({ id: e.id || e.className, x: e.getBoundingClientRect().x })); return { dom: items.map(i => i.id), seen: [...items].sort((a, b) => a.x - b.x).map(i => i.id), label: document.getElementById('chapterBar').getAttribute('aria-label') }; })()`);
    check(JSON.stringify(order.dom) === JSON.stringify(order.seen), 'phone: the Tab order of the bar (' + order.dom.join(', ') + ') is not its picture from left to right (' + order.seen.join(', ') + ')');
    check(/arrow/i.test(order.label), 'phone: the dot strip name does not say the arrow keys move along it (' + order.label + ')');
    // (round 211: the dot strip is one scrub area for a finger: a swipe along it picks the slide under the finger)
    const strip = await evaluate(`(r => [r.x, r.y + r.height / 2, r.width])(document.getElementById('chapterBar').getBoundingClientRect())`);
    const beforeScrub = await index();
    await swipe(strip[0] + strip[2] * 0.1, strip[1], strip[0] + strip[2] * 0.9, strip[1], 10); await sleep(400);
    check(await index() - beforeScrub >= 5, 'phone: a finger dragged along the dot strip did not pick slides under it (' + beforeScrub + ' to ' + await index() + ')');

    // ---- 6. Settings on a phone
    await tapOn('#btnPhoneMore');
    check(await evaluate(`!document.querySelector('.phone-menu')?.hidden`), 'settings: the ⋯ button did not open the menu');
    await measure('phone menu', '.phone-menu button');
    await tapOn('.phone-menu [data-opens="btnSettings"]'); await sleep(900);
    const open = () => evaluate(`!document.getElementById('settingsPanel').hidden`);
    check(await open(), 'settings: Settings from the ⋯ menu did not open on a phone');
    const sheet = await evaluate(`(r => [r.width, r.height, innerWidth, innerHeight])(document.querySelector('.settings-card').getBoundingClientRect())`);
    check(sheet[0] >= sheet[2] - 40, 'settings: the settings window is not a (nearly) full-width sheet on a phone: ' + sheet);
    const nav = await evaluate(`(n => { const r = n.getBoundingClientRect(); return { scroll: n.scrollLeft, over: n.scrollWidth > n.clientWidth, y: r.y + r.height / 2 }; })(document.getElementById('settingsNav'))`);
    check(nav.over, 'settings: the tabs do not overflow their row, so there is nothing to scroll by swipe');
    await swipe(340, nav.y, 40, nav.y);
    check(await evaluate(`document.getElementById('settingsNav').scrollLeft`) > nav.scroll, 'settings: a swipe on the tab row did not scroll the tabs');
    await measure('settings', '#settingsNav button, #btnCloseSettings');
    for (const page of ['talk', 'voice', 'look', 'advanced']) {   // (a finger: every tab, switch row and slider row of a page is 44 px high at least; the selected tab is on screen)
      await evaluate(`document.querySelector('#settingsNav [data-page="${page}"]')?.click()`); await sleep(400);
      const small = await tooSmall('#settingsNav button, .settings-page:not([hidden]) :is(.check-field, .range-field)');
      check(!small.length, 'settings: under 44 px for a finger on the ' + page + ' page: ' + JSON.stringify(small.slice(0, 3)));
      const inside = await evaluate(`(c => { const r = c.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })(document.querySelector('#settingsNav .is-current'))`);
      check(inside, 'settings: the selected tab (' + page + ') is not inside the screen');
    }
    // (captions need the settings: switch them on here, for flow 3)
    await evaluate(`(() => { for (const id of ['captionsShow', 'captionsOn']) { const e = document.getElementById(id); if (e && !e.checked) e.click(); } return 1; })()`); await sleep(800);
    check(await tapOn(CLOSE), 'settings: no close button on screen');
    await sleep(600);
    check(!await open(), 'settings: a tap on the close button did not close the sheet');

    // ---- 3. Captions: a tap shows A- / A+, A+ changes the size
    const said = await evaluate(`window.__say('Hello and welcome to this talk')`);
    check(said, 'captions: the stand-in recognizer never started (captions did not switch on)');
    await sleep(1200);
    const sizeOf = () => evaluate(`getComputedStyle(document.documentElement).getPropertyValue('--caption-scale').trim()`);
    if (await evaluate(`!!document.querySelector('.live-captions.is-shown')`)) {
      await sleep(5000);   // (the intro reveal of the buttons ends)
      await evaluate(`window.__say('Another line of words'); 1`); await sleep(600);
      await tapOn('.live-captions'); await sleep(300);
      const tools = await evaluate(`(t => !!t && getComputedStyle(t).opacity > 0.5 && getComputedStyle(t).visibility !== 'hidden')(document.querySelector('.live-captions .cap-tools'))`);
      check(tools, 'captions: a tap on the caption box did not show the A- / A+ buttons');
      const small = await tooSmall('.live-captions .cap-tools button');
      small.forEach(b => warnings.set(`captions: ${b.id || 'button'} is ${b.w}x${b.h}`, 1));
      const before = await sizeOf();
      await tapOn('.live-captions .cap-tools button:last-of-type');
      check(await sizeOf() !== before, 'captions: tapping A+ did not change the caption size (' + before + ')');
    } else problems.push('captions: no caption box shown after speech');

    // ---- 4. Phone presenter view
    await tapOn('#btnPhoneMore');
    check(await tapOn('.phone-menu [data-opens="btnPresenter"]'), 'presenter: the ⋯ menu has no Presenter view item');
    await sleep(1500);
    const pres = await evaluate(`(() => { const p = document.querySelector('.presenter-view'); return !!p && !p.hidden && p.getClientRects().length > 0; })()`);
    check(pres, 'presenter: the presenter view did not open in the phone');
    if (pres) {
      const at = () => evaluate(`(s => s ? s.dataset.name + '|' + s.querySelectorAll('.is-revealed').length : '')(document.querySelector('#stage > section.scene.is-active'))`);
      const a = await at();
      check(await tapOn('.presenter-phone-next'), 'presenter: no visible Next button');
      await sleep(600); const b = await at();
      check(a !== b, 'presenter: a tap on Next did not move the slide or a click: ' + a);
      check(await tapOn('.presenter-phone-back'), 'presenter: no visible Back button');
      check(await at() === a, 'presenter: a tap on Back did not return to ' + a + ' (got ' + await at() + ')');
      check(await evaluate(`!!document.querySelector('.presenter-tools') && document.querySelector('.presenter-tools').getClientRects().length > 0`), 'presenter: the tools row is not visible');
      check(await evaluate(`(b => !b || b.getClientRects().length === 0)(document.querySelector('.presenter-open-drawer[data-drawer="keys-drawer"]'))`), 'presenter 228: a touch screen shows the Keys button (no keys to list)');
      await measure('presenter', '.presenter-controls button, .presenter-phone-next, .presenter-phone-back, .presenter-exit');
    }
  }
  });

    await part('landscape', 0, async () => {
    // ---- 2. Phone landscape
    if (!await device(844, 390)) problems.push('landscape: the presentation did not start');
    else {
      const phoneOn = await evaluate(`${DECK}.classList.contains('is-phone-view')`);
      check(!phoneOn, 'landscape: the upright phone view shows on a lying phone');
      const i0 = await index(), st0 = await evaluate(`document.querySelectorAll('#stage .is-revealed').length`);
      await swipe(600, 200, 200, 200);
      check(await index() !== i0 || await evaluate(`document.querySelectorAll('#stage .is-revealed').length`) !== st0, 'landscape: a swipe left did not go on');
      await swipe(200, 200, 600, 200);
      check(await index() === i0, 'landscape: a swipe right did not go back');
      await evaluate(`${DECK}.classList.add('is-idle'); 1`);
      await tap(422, 195); await sleep(300);   // (the middle shows the controls)
      const bar = await evaluate(`(c => !document.getElementById('deck').classList.contains('is-idle') && c.getBoundingClientRect().width > 0 && getComputedStyle(c).opacity > 0.5)(document.querySelector('.controls'))`);
      check(bar, 'landscape: a tap in the middle of the slide did not reveal the controls bar');
      // (round 212: the slide counter stays on one line in the bar, with room for three digits: "87 / 121" never folds into "87 /" over "121")
      const counterBox = await evaluate(`(c => { c.textContent = '87 / 121'; const range = document.createRange(); range.selectNodeContents(c); const tops = new Set([...range.getClientRects()].map(r => Math.round(r.top))); return { lines: tops.size, width: c.getBoundingClientRect().width, white: getComputedStyle(c).whiteSpace }; })(document.getElementById('slideCounter'))`);
      check(counterBox.lines === 1 && counterBox.white === 'nowrap' && counterBox.width >= 80, 'landscape: the slide counter folds "87 / 121" over two lines or is too narrow for three digits ' + JSON.stringify(counterBox));
      const small = await tooSmall('.controls > button');
      small.forEach(b => problems.push(`landscape: control ${b.id} is ${b.w}x${b.h} px, under 44x44`));
      await measure('landscape', '.controls .chapter-bar, .controls .slide-counter');
      // captions lying down: A- / A+ are 44x44 on screen (the stage shrinks for the bar, so the --stage-scale alone is not the real scale)
      await evaluate(`(() => { for (const id of ['captionsShow', 'captionsOn']) { const e = document.getElementById(id); if (e && !e.checked) e.click(); } return 1; })()`); await sleep(600);
      if (await evaluate(`window.__say('Hello and welcome to this talk')`)) {
        await sleep(600); await evaluate(`window.__say('Another line of words'); document.querySelector('.live-captions')?.classList.add('is-tools'); 1`); await sleep(500);
        const capSmall = await tooSmall('.live-captions .cap-tools button');
        capSmall.forEach(b => problems.push(`landscape: caption button ${b.id || 'button'} is ${b.w}x${b.h} px, under 44x44`));
        check(await evaluate(`document.querySelectorAll('.live-captions .cap-tools button').length`) === 2, 'landscape: the caption box has no A- / A+ buttons');
      }
      // the end of the talk lying down: a list of slides with a Back button, not the grid of tiny tiles
      await evaluate(`(() => { const last = document.querySelectorAll('#stage > section.scene:not([data-backup])'); location.hash = '#' + last[last.length - 1].dataset.name; return 1; })()`); await sleep(1200);
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(1500);
      if (await evaluate(`document.getElementById('deck').classList.contains('is-talk-end')`)) {
        const end = await evaluate(`(l => { const b = document.querySelector('.phone-end-back'); const r = b && b.getBoundingClientRect(); return { shown: !!l && l.getClientRects().length > 0, cols: l ? getComputedStyle(l).gridTemplateColumns.split(' ').length : 0, back: r ? [Math.round(r.width), Math.round(r.height)] : null }; })(document.querySelector('.phone-end-list'))`);
        check(end.shown && end.cols === 3, 'landscape: the end of the talk shows no 3-column list of slides ' + JSON.stringify(end));
        check(end.back && end.back[1] >= 44, 'landscape: the end of the talk has no Back button of 44 px: ' + JSON.stringify(end.back));
        await tapOn('.phone-end-back'); await sleep(1500);
        check(await evaluate(`!document.getElementById('deck').classList.contains('is-talk-end')`), 'landscape: Back to the last slide did not leave the end of the talk');
      } else problems.push('landscape: Next on the last slide did not open the end of the talk');
    }
    });

    await part('editor-bar', 0, async () => {
    // ---- 4b. Editor top bar on a 1366x768 touch screen stays one row (round 209: 44 px buttons with labels wrapped it to two rows)
    if (!await device(1366, 768)) problems.push('editor bar: the presentation did not start at 1366x768 with touch');
    else {
      await key('e', 'KeyE', 69); await sleep(2500);
      if (await evaluate(`!!document.querySelector('.welcome-tile')`)) { await key('Escape', 'Escape', 27); await sleep(500); }
      const barHeight = await evaluate(`document.querySelector('.editor-bar')?.getBoundingClientRect().height || 0`);
      check(barHeight > 0 && barHeight < 80, `editor bar: at 1366x768 with touch the top bar is ${Math.round(barHeight)} px high (two rows)`);
    }
    });
    await part('editor-tablet', 0, async () => {
    // ---- 5. Editor on a tablet 768x1024
    if (!await device(768, 1024)) problems.push('editor: the presentation did not start on the tablet');
    else {
      await tapOn('#btnPhoneMore'); 
      const menu = await tapOn('.phone-menu [data-opens="btnEditor"]');
      check(menu, 'editor: the ⋯ menu has no Edit item on the tablet');
      const opened = await waitFor(`!!document.querySelector('.editor-canvas')`, 10000);
      check(opened, 'editor: Edit from the ⋯ menu did not open the editor on a tablet');
      if (opened) {
        await sleep(900);
        await evaluate(`[...document.querySelectorAll('button')].find(b => /Look around|See the example/.test(b.textContent))?.click(); 1`); await sleep(500);
        const tourUp = await evaluate(`(t => !!t && t.getClientRects().length > 0)(document.querySelector('.editor-tour'))`);
        if (tourUp) { await tapOn('.editor-tour button'); await sleep(500); }
        // (the first tour step opens the slide list over the left of the slide, a moment after the click and later under load: leave the tour, then wait until the finger would really land on the text)
        await evaluate(`document.querySelector('.coach-hide')?.click(); 1`);
        const landsOnText = () => evaluate(`(e => { if (!e) return false; const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2, hit = document.elementFromPoint(x, y); return !!hit && !!hit.closest('.editor-canvas section.scene') && !document.querySelector('.editor.has-drawer'); })(document.querySelector('.editor-canvas section.scene :is(h1, h2, p)'))`);
        await waitFor(`(() => { const e = document.querySelector('.editor-canvas section.scene :is(h1, h2, p)'); if (!e) return false; const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!hit && !!hit.closest('.editor-canvas section.scene') && !document.querySelector('.editor.has-drawer'); })()`, 8000);
        await sleep(300);
        if (!await landsOnText()) { await tapOn('.editor-dock-close'); await sleep(700); }   // (a drawer still open: close it as a user would)
        const text = await middle(`document.querySelector('.editor-canvas section.scene :is(h1, h2, p)')`);
        if (!text) problems.push('editor: no text on the canvas slide to tap');
        else {
          await tap(text[0], text[1]); await sleep(600);
          check(await evaluate(`!!document.querySelector('.editor-canvas :is(h1, h2, p).is-editor-selected, .editor-canvas .template-title.is-editor-selected') || !!document.querySelector('section.scene .is-editor-selected')`), 'editor: a tap on a text did not select it');
          // (round 208: the move grip of a block in the layout stands outside its left edge or above it, over no words of this or another text; a tip toast stays above the strip; Esc asks nothing of a finger)
          const geo = await evaluate(`(() => { const s = document.querySelector('.editor-selection'), m = document.querySelector('.editor-selection .editor-move'), t = document.querySelector('.toast'), b = document.querySelector('.editor-bottom'); const r = e => e && e.getClientRects().length ? e.getBoundingClientRect() : null; const S = r(s), M = r(m), T = t && getComputedStyle(t).opacity > 0.3 ? r(t) : null, B = r(b);
            const covers = M ? [...document.querySelectorAll('.editor-canvas section.scene :is(h1, h2, h3, p, li, .eyebrow)')].filter(e => { const x = r(e); return x && x.width && M.left < x.right - 1 && M.right > x.left + 1 && M.top < x.bottom - 1 && M.bottom > x.top + 1; }).map(e => e.tagName + ' ' + e.textContent.trim().slice(0, 20)) : [];
            return { grip: S && M ? { outside: M.right <= S.left + 1 || M.bottom <= S.top + 1, covers } : null, toastOverStrip: T && B ? T.bottom > B.top + 1 : false }; })()`);
          if (geo.grip) check(geo.grip.outside && !geo.grip.covers.length, 'editor: the move grip of the selected text is not outside its left or top edge, or covers words: ' + JSON.stringify(geo.grip));
          check(!geo.toastOverStrip, 'editor: a tip toast lies over the slide strip');
          await evaluate(`for (let i = 0; i < 3; i++) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); await sleep(400);
          check(await evaluate(`![...document.querySelectorAll('.toast')].some(t => /Esc/.test(t.textContent))`), 'editor: Esc on a touch screen shows "Press Esc again" (a finger has no Esc)');
        }
        const bars = await evaluate(`({ top: [...document.querySelectorAll('.editor-bar')].some(e => e.getClientRects().length), slides: !!document.querySelector('.editor-compact-slides')?.getClientRects().length, panel: !!document.querySelector('.editor-compact-panel')?.getClientRects().length })`);
        check(bars.top, 'editor: the top bar is not visible on the tablet');
        check(bars.slides && bars.panel, 'editor: the top bar has no Slides and Properties buttons on the tablet');
        // (upright tablet: the slides sit in a film strip along the bottom; a long press on one opens its menu; the Slides button opens the drawer list)
        const film = await middle(`document.querySelectorAll('.film-item')[1] || document.querySelector('.film-item')`);
        if (!film) problems.push('editor: no slide strip on the tablet (no .film-item on screen)');
        else {
          await hold(film[0], film[1], 1000);
          const menuUp = await evaluate(`[...document.querySelectorAll('.editor-context-menu, .editor [role="menu"]')].some(m => m.getClientRects().length && !m.hidden)`);
          check(menuUp, 'editor: a long press on a slide in the strip did not open its menu');
          await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); await sleep(300);
        }
        if (bars.slides) {
          await tapOn('.editor-compact-slides'); await sleep(600);
          const item = await middle(`document.querySelectorAll('.editor-slide-list > li')[1]`);
          check(item && item[0] > 0 && item[0] < 768, 'editor: the Slides button did not bring the slide list on screen');
          // (round 206: the drawer lists slides small, the icon row is one labelled More, and a held slide lifted and let go without moving opens its menu)
          const drawer = await evaluate(`(() => { const t = document.querySelector('.editor-slide-list > li .editor-thumb'), more = document.querySelector('.editor-slide-more'); return { thumb: t ? Math.round(t.getBoundingClientRect().width) : 0, more: !!more && more.getClientRects().length > 0 && /More/.test(more.textContent), strip: [...document.querySelectorAll('.editor-slide-actions .editor-icon-strip')].some(e => e.getClientRects().length) }; })()`);
          check(drawer.thumb > 0 && drawer.thumb <= 150, 'editor: the slide drawer shows pictures ' + drawer.thumb + ' px wide (150 or less wanted: several slides at a glance)');
          check(drawer.more && !drawer.strip, 'editor: the slide drawer has no labelled More button (or still shows the bare icon row)');
          const row = await middle(`document.querySelectorAll('.editor-slide-list > li')[2]`);
          if (row) {
            await hold(row[0], row[1], 1000);
            check(await evaluate(`[...document.querySelectorAll('.editor-context-menu, .editor [role="menu"]')].some(m => m.getClientRects().length && !m.hidden)`), 'editor: a held slide in the drawer, lifted and let go without moving, did not open its menu');
            await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); await sleep(400);
          }
          await tapOn('.editor-dock-close'); await sleep(400);
        }
        if (bars.panel) {
          await tapOn('.editor-compact-panel'); await sleep(700);
          const names = await evaluate(`[...document.querySelectorAll('.editor-panel [data-tab]')].filter(e => e.getClientRects().length).map(e => e.dataset.tab)`);
          check(names.length > 0, 'editor: Properties button did not bring the property tabs on screen');
          const other = names.find(n => n !== 'element') || names[1];
          if (other) {
            await tapOn(`.editor-panel [data-tab="${other}"]`); await sleep(400);
            check(await evaluate(`(e => !!e && (e.classList.contains('is-current') || e.getAttribute('aria-selected') === 'true'))(document.querySelector('.editor-panel [data-tab="${other}"]'))`), `editor: a tap on the ${other} tab did not select it`);
          }
          const open = await evaluate(RINGS);
          check(!open.length, 'editor: with the Properties sheet open a control shows a ring like the keyboard focus: ' + open.join(', '));
          await tapOn('.editor-compact-panel'); await sleep(700);
          const left = await evaluate(RINGS);
          check(!left.length, 'editor: after the Properties sheet closed by a tap a ring stays on ' + left.join(', '));
        }
        (await tooSmall('.editor-bar button')).forEach(b => problems.push(`editor: top bar button ${b.id} is ${b.w}x${b.h} px, under 44x44`));
        await measure('editor', '.editor-bar button, .editor-panel [data-tab]');
      }
    }
    });

    await part('editor-menus', 0, async () => {
    // ---- 7. Editor on a tablet lying down 1024x768, and a phone 390x844: menus as sheets (round 206)
    for (const [w, h] of [[1024, 768], [390, 844]]) {
      if (!await device(w, h)) { problems.push(`menus ${w}: the presentation did not start`); continue; }
      if (w < 700) { await tapOn('#btnPhoneMore'); await tapOn('.phone-menu [data-opens="btnEditor"]'); }
      else await evaluate(`document.getElementById('btnEditor').click(); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push(`menus ${w}: the editor did not open`); continue; }
      await sleep(1500);
      await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); 1`); await sleep(600);
      const hidesBar = await evaluate(`!document.querySelector('.editor-menubar')?.getClientRects().length`);
      await tapOn('.editor-more-button'); await sleep(700);
      const rows = await evaluate(`[...document.querySelectorAll('.editor-more-menu [role="menuitem"], .editor-more-menu button')].filter(e => e.getClientRects().length).map(e => e.textContent.trim().replace(/\\s+/g, ' '))`);
      if (hidesBar) { check(rows.some(r => /^File/.test(r)), `menus ${w}: More does not list File when the menu bar is hidden`); check(!rows.some(r => /^AI/.test(r)) || await evaluate(`!!window.LanguageModel || !!window.Summarizer || !!window.Writer || !!window.Rewriter`), `menus ${w}: More lists AI where the browser has no on-device AI`); }
      else check(!rows.some(r => /^(File|Edit|Insert|Format|Slide|Animate|Arrange|View|Help)/.test(r)), `menus ${w}: More lists the menus the bar already shows: ` + rows.join(' | '));
      if (hidesBar) {
        await evaluate(`[...document.querySelectorAll('.editor-more-menu [role="menuitem"]')].find(e => /^File/.test(e.textContent.trim()))?.click(); 1`); await sleep(700);
        check(await evaluate(`!!document.querySelector('.menu-sheet-back')?.getClientRects().length`), `menus ${w}: the File sheet has no "‹ File" back row`);
      } else {
        await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); await sleep(400);
        await tapOn('.editor-menubar button'); await sleep(700);
        check(await evaluate(`!!document.querySelector('.menu-sheet-title')?.getClientRects().length`), `menus ${w}: the File sheet has no title row`);
      }
      check(await evaluate(`[...document.querySelectorAll('.editor-menu kbd')].every(e => !e.getClientRects().length)`), `menus ${w}: keyboard hints (Ctrl+S ...) show in a touch menu`);
      const sheet = await evaluate(`(m => { const r = m && m.getBoundingClientRect(); return r ? [Math.round(r.top), Math.round(r.bottom), innerHeight] : null; })(document.querySelector('.editor-menu:not([hidden])'))`);
      if (sheet) check(sheet[0] >= 40 && sheet[1] <= sheet[2] + 1, `menus ${w}: the menu sheet runs off the screen: ` + sheet);
      if (w < 700) {   // (round 208: the phone's form card and its Slide switch show their state without a ring like the keyboard's focus)
        await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); await sleep(400);
        await evaluate(`document.querySelector('.menu-sheet-close, .editor-menu [aria-label="Close"]')?.click(); 1`); await sleep(400);
        const rings = await evaluate(RINGS);
        check(!rings.length, `menus ${w}: after the menu sheet closed a ring like the keyboard focus shows on ` + rings.join(', '));
      }
      {   // (round 221: a dialog opened by a tap keeps its focus on the window itself: no ring on its x like the keyboard's)
        await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); 1`); await sleep(400);
        await tapOn('.editor-compact-slides'); await sleep(500);
        if (await tapOn('[data-action="add-slide"]')) {
          await sleep(900);
          const inDialog = await evaluate(RINGS);
          check(!inDialog.length, `menus ${w}: with a dialog opened by a tap a control shows a ring like the keyboard focus: ` + inDialog.join(', '));
          await tapOn('[data-action="close-dialog"]'); await sleep(400);
        }
      }
    }
    });

  await part('lying-bar', 0, async () => {
  // ---- 8. Phone lying down, 844x390: a slide played by touch keeps its bar away and every control has a 44 px hit area; Settings in a low window keeps only its tab row
  if (await device(844, 390, '#what-if')) {
    await evaluate(`location.hash = 'what-if'; 1`); await sleep(1800);
    const small = await evaluate(`(() => { const sc = Number(getComputedStyle(document.querySelector('.stage')).getPropertyValue('--stage-scale')) || 1;
      return [...document.querySelectorAll('section.scene.is-active :is(.wi-step, .wi-reset, .wi-chips button, .fx-adjust button)')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'), pad = a.content !== 'none' && a.position === 'absolute';
        return { name: (e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 12), w: Math.round(Math.max(r.width, pad ? parseFloat(a.width) * sc : 0)), h: Math.round(Math.max(r.height, pad ? parseFloat(a.height) * sc : 0)) }; }).filter(s => s.w < 44 || s.h < 44); })()`);
    for (const s of small) check(false, `landscape phone: ${s.name} has a ${s.w}x${s.h} hit area on a slide played by touch (44x44 wanted)`);
    check(await evaluate(`document.querySelector('.fx-what-if button') !== null`), 'landscape phone: the what-if slide has no buttons to measure');
    // (round 211: the pad must really catch a finger: elementFromPoint 20 px from the centre, up, down, left and right; at least three of the five points, a - or + grows to one side only)
    const reach = await evaluate(`(() => [...document.querySelectorAll('section.scene.is-active :is(.wi-step, .wi-reset, .wi-chips button)')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let ok = 0; for (const [dx, dy] of [[0, 0], [-20, 0], [20, 0], [0, -20], [0, 20]]) { const t = document.elementFromPoint(cx + dx, cy + dy); if (t && (t === e || e.contains(t))) ok++; } return { name: (e.className || e.tagName) + ' ' + (e.textContent || '').trim().slice(0, 12), ok }; }).filter(s => s.ok < 4))()`);
    for (const s of reach) check(false, `landscape phone: ${s.name} catches a finger at ${s.ok} of 5 points 20 px around its centre (what-if pads are covered or too small)`);
    // the poll: after the first click its steppers sit in the middle of their rows, and a tap on a row adds one vote (it never changes the slide)
    await evaluate(`location.hash = 'poll'; 1`); await sleep(1800);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(2800);
    const pollSmall = await evaluate(`(() => { const sc = Number(getComputedStyle(document.querySelector('.stage')).getPropertyValue('--stage-scale')) || 1;
      return [...document.querySelectorAll('section.scene.is-active .fx-poll .fx-adjust button')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'), pad = a.content !== 'none' && a.position === 'absolute';
        return { w: Math.round(Math.max(r.width, pad ? parseFloat(a.width) * sc : 0)), h: Math.round(Math.max(r.height, pad ? parseFloat(a.height) * sc : 0)) }; }).filter(s => s.w < 44 || s.h < 44); })()`);
    check(pollSmall.length === 0, 'landscape phone: a poll stepper has a hit area under 44x44');
    const offRow = await evaluate(`[...document.querySelectorAll('section.scene.is-active .fx-poll')].some(row => { const a = row.querySelector('.fx-adjust').getBoundingClientRect(), r = row.getBoundingClientRect(); return Math.abs(a.y + a.height / 2 - (r.y + r.height / 2)) > 4; })`);
    check(!offRow, 'landscape phone: a poll stepper floats off the middle of its row');
    const votesBefore = await evaluate(`document.querySelector('section.scene.is-active .fx-poll .fx-adjust input').value`);
    const slideBefore = await index();
    const bar = await middle(`document.querySelector('section.scene.is-active .fx-poll .poll-track')`);
    if (bar) { await tap(bar[0], bar[1]); await sleep(900); }
    check(Number(await evaluate(`document.querySelector('section.scene.is-active .fx-poll .fx-adjust input').value`)) === Number(votesBefore) + 1 && await index() === slideBefore, 'landscape phone: a tap on a poll row does not add one vote (or it changed the slide)');
    const votesMid = Number(await evaluate(`document.querySelector('section.scene.is-active .fx-poll .fx-adjust input').value`));
    const label = await middle(`document.querySelector('section.scene.is-active .fx-poll .poll-label')`);
    if (label) { await tap(label[0], label[1]); await sleep(900); }
    check(!!label && Number(await evaluate(`document.querySelector('section.scene.is-active .fx-poll .fx-adjust input').value`)) === votesMid + 1 && await index() === slideBefore, 'landscape phone / tablet: a tap on a grown poll row\'s label does not add a vote (or it changed the slide)');
    await evaluate(`document.getElementById('deck').classList.add('is-idle'); 1`);
    await evaluate(`document.dispatchEvent(new Event('visibilitychange')); 1`);
    await swipe(600, 150, 300, 150); await swipe(300, 150, 600, 150); await sleep(500);
    check(await evaluate(`document.getElementById('deck').classList.contains('is-idle')`), 'landscape phone: the bar came up by itself on a slide played by touch and covers its bottom rows');
  }
  });
  await part('steppers', 1, async () => {
  // ---- 8b. Round 212: lying down, the number steppers of the counted effects have 44 px areas (the box in the middle too), and a tap on the wheel or the before-after slider leaves the bar away
  if (await device(844, 390, '?templates=1')) {
    for (const name of ['template-gauge', 'template-odometer', 'template-waffle', 'template-timer']) {
      await goTo(name);
      await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(2800);
      const small = await evaluate(`(() => { const sc = (Number(getComputedStyle(document.querySelector('.stage')).getPropertyValue('--stage-scale')) || 1) * (Number(getComputedStyle(document.querySelector('.stage')).getPropertyValue('--bar-shrink')) || 1);
        return [...document.querySelectorAll('section.scene.is-active .fx-adjust :is(button, input)')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(), a = getComputedStyle(e, '::after'), pad = a.content !== 'none' && a.position === 'absolute';
          return { name: e.tagName + ' ' + (e.getAttribute('aria-label') || ''), w: Math.round(Math.max(r.width, pad ? parseFloat(a.width) * sc : 0)), h: Math.round(Math.max(r.height, pad ? parseFloat(a.height) * sc : 0)) }; }).filter(x => x.w < 43 || x.h < 43); })()`);
      for (const x of small) check(false, `landscape phone: ${name} ${x.name} has a ${x.w}x${x.h} hit area (44x44 wanted)`);
    }
    for (const [name, part] of [['template-wheel', '.fx-wheel'], ['template-before-after', '.fx-before-after']]) {
      await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await sleep(1800);
      await evaluate(`document.getElementById('deck').classList.add('is-idle'); 1`);
      const at = await middle(`document.querySelector('section.scene.is-active ${part}')`);
      if (at) { await tap(at[0], at[1]); await sleep(500); }
      check(!!at && await evaluate(`document.getElementById('deck').classList.contains('is-idle')`), `landscape phone: a tap on ${part} shows the controls bar over the effect`);
    }
  }
  });
  await part('effect-words', 4, async () => {
  // ---- 8c. Round 212: the phone words of the effects (what readingText says): the counted number, the cards under their lanes, the labels of the values, no stray glyphs
  if (await device(390, 844, '?templates=1')) {
    const WORDS = {
      'template-gauge': ['72%', 'of customers are happy'], 'template-waffle': ['37 of 100'], 'template-timer': ['5 minutes to try it'], 'template-odometer': ['1,284+'],
      'template-kanban': ['Doing\nReview with the team', 'Done\nWrite the outline'], 'template-balance': ['Pros: Easy to learn, Saves hours, Quick to set up'],
      'template-line-draw': ['Jan: 12', 'Mar: 31 (Launch)'], 'template-matrix': ['Quick wins\nIdea one'], 'template-uncertainty': ['Onboarding: 3.2 (1.8 to 4.6)'],
      'template-bubble': ['Nordics: Spend per customer (€) 140, Retention (%) 91, size 18'], 'template-heatmap': ['Busiest: week 8, day 3'], 'template-device': ['A phone and a laptop'], 'template-browser': ['example.com/launch'],
      'template-performance-breakdown': ['Network (ms)\t'], 'template-notifications': ['Mail 9 min ago\n\nYour report is ready to read.'],
    };
    for (const [name, wanted] of Object.entries(WORDS)) {
      await goTo(name);
      const steps = await evaluate(`(window.__deckCue && window.__deckCue.live() || {}).steps || 0`);
      for (let k = 0; k < steps; k++) { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(300); }
      await settle(300);
      const words = await evaluate(`(document.querySelector('.phone-text') || { innerText: '' }).innerText`);
      for (const text of wanted) check(words.includes(text), `phone words ${name}: "${text.replace(/\n/g, ' / ')}" is missing (${JSON.stringify(words.slice(0, 160))})`);
      check(!words.split('\n').some(line => /^[+%MCTR]$/.test(line.trim())), `phone words ${name}: a lone glyph stands on a line`);
    }
    // round 223: a stat's number never breaks over two lines ("72" over "%"), and a table of words fits the panel
    for (const name of ['template-gauge', 'template-stats', 'template-big-number', 'template-stacked', 'template-performance-breakdown', 'template-score-breakdown', 'template-benchmark', 'template-trends']) {
      await goTo(name);
      const steps = await evaluate(`(window.__deckCue && window.__deckCue.live() || {}).steps || 0`);
      for (let k = 0; k < steps; k++) { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(300); }
      await settle(900);
      const fit = await evaluate(`(() => { const box = document.querySelector('.phone-text'); if (!box) return null; return { wrapped: [...box.querySelectorAll('.phone-stat > b:first-child')].filter(b => b.getBoundingClientRect().height > parseFloat(getComputedStyle(b).fontSize) * 1.6).map(b => b.textContent), wide: [...box.querySelectorAll('.rv-table')].filter(t => t.scrollWidth > t.clientWidth + 1).length }; })()`);
      check(!!fit && fit.wrapped.length === 0, `phone words ${name}: a stat's number breaks over two lines (${JSON.stringify(fit && fit.wrapped)})`);
      check(!!fit && fit.wide === 0, `phone words ${name}: a table is wider than the panel`);
    }
    // an interval chart without group rows: the rows stand side by side, none nested under the first
    await evaluate(`location.hash = 'template-uncertainty'; 1`); await sleep(1200);
    await evaluate(`document.querySelectorAll('section[data-name="template-uncertainty"] .fx-interval li.group').forEach(li => li.remove()); 1`);
    for (let k = 0; k < 3; k++) { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(450); }
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 }); await sleep(800);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 }); await sleep(1200);
    const flat = await evaluate(`(() => { const ul = document.querySelector('.phone-text ul'); return ul ? [ul.querySelectorAll('li').length, ul.querySelectorAll('li li').length] : null; })()`);
    check(flat && flat[0] > 1 && flat[1] === 0, 'phone words uncertainty without groups: rows are nested under the first (' + JSON.stringify(flat) + ')');
  }
  });
  await part('settings-683', 2, async () => {
  await call('Emulation.setDeviceMetricsOverride', { width: 683, height: 384, deviceScaleFactor: 1, mobile: false });
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  if (await openDeck({ call, waitFor }, page)) {
    await sleep(1200);
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await waitFor(`(p => !!p && !p.getAnimations({ subtree: true }).some(a => a.playState === 'running'))(document.getElementById('settingsPanel'))`, 10000); await sleep(200);   // (a busy shard: the panel's opening glide is over before the tab row is measured)
    // (round 230: below 450 px high the head is one compact row and the sections scroll under it; the tab row stays in view)
    await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); 1`); await sleep(300);   // (round 253: Settings opens on Quick, which fits; the cards that scroll are on Talk)
    const navBefore = await evaluate(`Math.round(document.getElementById('settingsNav').getBoundingClientRect().top)`);
    await evaluate(`document.getElementById('settingsSections').scrollTop = 300; 1`); await sleep(300);
    const at = await evaluate(`(c => { const n = document.getElementById('settingsNav').getBoundingClientRect(); return { navTop: Math.round(n.top), navBottom: Math.round(n.bottom), scrolled: c.scrollTop, scrolls: c.scrollHeight > c.clientHeight }; })(document.getElementById('settingsSections'))`);
    check(at.scrolls && at.scrolled > 0, 'settings 683x384: the settings sections do not scroll: ' + JSON.stringify(at));
    check(at.navTop === navBefore && at.navBottom <= 90, 'settings 683x384: the tab row does not stay in view at the top while the sections scroll (' + navBefore + ' then ' + JSON.stringify(at) + ')');
  }
  });

  await part('lying-presenter', 2, async () => {
  // ---- 9. Phone lying down 844x390: the presenter's More sheet scrolls to every row, and the caption size buttons stay on screen at the largest size (round 208)
  if (!await device(844, 390)) problems.push('landscape presenter: the presentation did not start');
  else {
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`(() => { for (const id of ['captionsShow', 'captionsOn']) { const e = document.getElementById(id); if (e && !e.checked) e.click(); } return 1; })()`); await sleep(500);
    await tapOn(CLOSE); await sleep(500);
    for (let i = 0; i < 4; i++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: ']', code: 'BracketRight', keyCode: 221, bubbles: true })); 1`); await sleep(200); }
    const LONG_LINE = `window.__say('Today we want to talk about how the numbers changed over the last quarter and what that means for the team going forward')`;
    await waitFor(`!!(window.__recognition && window.__recognition.started)`, 15000);   // (round 243: a start waits for the check of this computer; a loaded run listens later)
    await evaluate(LONG_LINE + `; 1`); await waitFor(`!!document.querySelector('.live-captions.is-shown')`, 8000);
    await tapOn('.live-captions'); await sleep(400);
    await evaluate(LONG_LINE + `; 1`); await sleep(150);   // (the line again: a loaded run may pass the 4 s silence that hides the box)
    const chips = await evaluate(`(c => { if (!c) return null; const t = [...c.querySelectorAll('.cap-tools button')].map(b => b.getBoundingClientRect()), r = c.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return { n: t.length, on: t.every(q => q.top >= 0 && q.bottom <= innerHeight && q.left >= 0 && q.right <= innerWidth), share: r.height / s.height }; })(document.querySelector('.live-captions.is-shown'))`);
    if (!chips) problems.push('landscape captions: no caption box shown at the largest size');
    else {
      check(chips.n === 2 && chips.on, 'landscape captions: the A- / A+ buttons are off screen at the largest size');
      check(chips.share < 0.45, 'landscape captions: the box covers ' + Math.round(chips.share * 100) + '% of the slide at the largest size (40% wanted)');
    }
    await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
    await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"], .presenter-more')?.click(); 1`); await sleep(600);
    const more = await evaluate(`(p => { if (!p || p.hidden) return null; const r = p.getBoundingClientRect(); p.scrollTop = p.scrollHeight; const rows = [...p.querySelectorAll('button')].filter(b => b.getClientRects().length), last = rows[rows.length - 1] && rows[rows.length - 1].getBoundingClientRect(); p.scrollTop = 0; const first = rows[0] && rows[0].getBoundingClientRect(); return { top: r.top, bottom: r.bottom, scrolls: getComputedStyle(p).overflowY !== 'visible', lastIn: !!last && last.bottom <= innerHeight + 1, firstIn: !!first && first.top >= -1 }; })(document.querySelector('.presenter-more-panel'))`);
    if (!more) problems.push('landscape presenter: the More list did not open');
    else {
      check(more.top >= -1 && more.bottom <= 391, 'landscape presenter: the More sheet leaves the screen (' + Math.round(more.top) + ' to ' + Math.round(more.bottom) + ' of 390)');
      check(more.scrolls && more.firstIn && more.lastIn, 'landscape presenter: the first or the last More row cannot be reached by scrolling the sheet');
    }
    const shown = await evaluate(`[...document.querySelectorAll('.presenter-more-group button[hidden]')].filter(b => getComputedStyle(b).display !== 'none').length`);   // (round 209)
    check(shown === 0, 'landscape presenter: ' + shown + ' hidden More buttons show');
    const clear = await evaluate(`(p => p ? p.getBoundingClientRect().right <= innerWidth - 40 : null)(document.getElementById('presenterMorePanel'))`);
    check(clear !== false, 'landscape presenter: the More sheet sits under the right edge tab');
  }
  });

  await part('hash', 2, async () => {
  // ---- 10. Phone 390x844 opened at #name: Back goes to the slide before (round 209); a tap at the left edge counts
  let hashed = await device(390, 844);
  if (hashed) {   // (a load with the hash: a fresh page at the address #numbers)
    await call('Page.navigate', { url: 'about:blank' }); await sleep(300);
    const url = await evaluate(`1`).then(() => 'file:///' + page.replace(/\\/g, '/').replace(/^\//, '') + '#numbers');
    await call('Page.navigate', { url });
    hashed = await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 15000); await settle(300);
  }
  if (!hashed) problems.push('phone hash: the presentation did not start');
  else {
    const before = await evaluate(`history.length`), at = await index();
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, bubbles: true })); 1`); await settle(300);
    const moved = await index();
    check(moved !== at && await evaluate(`history.length`) > before, 'phone hash: Next after a load at #name did not add a history entry (' + before + ' to ' + await evaluate(`history.length`) + ')');
    await tap(10, 100);
    await waitFor(`${JSON.stringify(moved)} !== [...document.querySelectorAll('#stage > section.scene')].indexOf(document.querySelector('#stage > section.scene.is-active'))`, 6000);   // (a tap under load needs a moment; the full run's four parallel browsers can take more than 3 s)
    check(await index() !== moved, 'phone edge: a tap within 24 px of the left edge did not go back ' + await evaluate(`JSON.stringify({ deck: document.getElementById('deck').className.slice(0, 160), at: document.elementFromPoint(10, 100) && document.elementFromPoint(10, 100).className, w: innerWidth, view: !!document.querySelector('.psv-layer:not([hidden])'), leaving: document.querySelectorAll('.scene.is-leaving').length })`));
  }
  });

  await part('first-load', 2, async () => {
  // ---- 10. Round 209: first load without a layout shift (en, nl, fr), poll fields named by their answer, Settings tab row fade at 683x384, an opaque toast on the phone
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  const fileUrl = pathToFileURL(page).href;
  await call('Page.addScriptToEvaluateOnNewDocument', { source: `window.__cls = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) if (!e.hadRecentInput && e.startTime > 300) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true });` });
  for (const lang of ['', '?lang=nl', '?lang=fr']) {
    await call('Page.navigate', { url: fileUrl + lang });
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 60000)) { problems.push('first load ' + (lang || 'en') + ': the presentation did not start'); continue; }
    await sleep(3500);
    const shift = await evaluate('window.__cls');
    check(shift < 0.05, `first load ${lang || 'en'} 1366x768: the title slide shifted by ${Number(shift).toFixed(3)} (under 0.05 wanted: the title is fitted before it shows)`);
  }
  await call('Page.navigate', { url: fileUrl }); await waitFor(`!!document.querySelector('#stage > section.scene.is-active')`, 60000); await sleep(1200);
  await evaluate(`location.hash = 'poll'; 1`); await sleep(1800);
  const voteNames = await evaluate(`[...document.querySelectorAll('section.scene.is-active .fx-poll .fx-adjust input')].map(i => i.getAttribute('aria-label'))`);
  check(voteNames.length > 1 && new Set(voteNames).size === voteNames.length, 'poll: the vote fields are not named by their answer (' + JSON.stringify(voteNames) + ')');
  await call('Emulation.setDeviceMetricsOverride', { width: 683, height: 384, deviceScaleFactor: 1, mobile: false });
  await sleep(500);
  await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
  const fade = await evaluate(`(n => { const first = n.classList.contains('has-more') && getComputedStyle(n).maskImage.includes('gradient'); n.scrollLeft = n.scrollWidth; n.dispatchEvent(new Event('scroll')); return { first, end: n.classList.contains('has-less') && !n.classList.contains('has-more') && getComputedStyle(n).maskImage.includes('gradient'), scrolls: n.scrollWidth > n.clientWidth }; })(document.getElementById('settingsNav'))`);
  check(fade.scrolls && fade.first && fade.end, 'settings 683x384: the tab row that scrolls has no edge fade (' + JSON.stringify(fade) + ')');
  await evaluate(`document.getElementById('btnCloseSettings').click(); 1`);
  if (await device(390, 844)) {
    const alpha = await evaluate(`(() => { const t = document.createElement('div'); t.className = 'toast'; document.getElementById('deck').appendChild(t); const c = getComputedStyle(t).backgroundColor; t.remove(); return c; })()`);
    check(!/rgba\(.*,\s*0?\.\d+\)$/.test(alpha) && !/ \/ /.test(alpha), 'phone: a message over the tiles is see-through (' + alpha + ')');
  }
  });

  await part('myth', 2, async () => {
  // ---- 11. Round 210: a phone's myth-fact words show the struck myths and the fact tags (4th time asked), the quiz's right-answer mark waits for its click, the counter names the click
  if (await device(390, 844)) {
    const right = () => evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', code: 'ArrowRight', keyCode: 39, bubbles: true })); 1`);
    await evaluate(`location.hash = 'quiz'; 1`); await sleep(1800);
    check(!/Correct/i.test(await evaluate(`document.querySelector('.phone-text')?.innerText || ''`)), 'phone quiz: the words show the right answer before its click');
    await right(); await sleep(1200);
    check(/Correct/i.test(await evaluate(`document.querySelector('.phone-text')?.innerText || ''`)), 'phone quiz: the words do not show the right answer after its click');
    await evaluate(`location.hash = 'myth-fact'; 1`); await sleep(1800);
    for (let i = 0; i < 4; i++) { await right(); await sleep(700); }
    await sleep(600);
    const myth = await evaluate(`(() => { const list = [...document.querySelectorAll('.phone-text li')]; const tag = li => li.querySelector('.phone-tag'); const struck = li => { const w = li.querySelector('.phone-struck'); return !!w && getComputedStyle(w).textDecorationLine.includes('line-through'); };
      const m = list.filter(li => li.classList.contains('phone-myth')), f = list.filter(li => li.classList.contains('phone-fact'));
      return { m: m.length, f: f.length, tags: [...m, ...f].every(li => tag(li) && tag(li).getClientRects().length > 0), struck: m.every(struck), factsPlain: f.every(li => !struck(li)), counter: document.querySelector('#slideCounter').textContent }; })()`);
    check(myth.m === 2 && myth.f === 2 && myth.tags && myth.struck && myth.factsPlain, 'phone myth-fact: the words do not show the myths struck through with a Myth tag and the facts with a Fact tag (' + JSON.stringify(myth) + ')');
    check(/part\s+5\s+of\s+5/.test(myth.counter), 'phone: the counter does not name the click (' + myth.counter + ')');   // (round 243: "part N of M", the start counted as part 1, as the full-screen slide says it; 4 clicks done = part 5 of 5)
  }
  });

  await part('steps', 2, async () => {
  // ---- 14. Round 211: a step slide on a phone lists the steps to come under its words (headings only, greyed); a slide with a Turn-your-screen chip gets no turn tip as well
  if (await device(390, 844, '#process')) {
    await sleep(1500);
    const up = await evaluate(`[...document.querySelectorAll('.phone-text .phone-upcoming li')].map(li => li.textContent)`);
    check(up.length === 4, 'phone steps: the words do not list the four steps to come (' + JSON.stringify(up) + ' on ' + await evaluate(`JSON.stringify([document.querySelector('.scene.is-active')?.dataset.name, document.querySelector('.phone-text')?.innerText.slice(0, 80), document.getElementById('deck').className, innerWidth + 'x' + innerHeight])`) + ')');
    await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(700);
    check((await evaluate(`document.querySelectorAll('.phone-text .phone-upcoming li').length`)) === 3, 'phone steps: a click does not take the shown step off the list');
    check((await evaluate(`document.querySelector('.phone-text .phone-upcoming li')?.dataset.step`)) === '02', 'phone steps: the first step to come is not numbered 02 as the slide numbers it');
  }
  if (await device(390, 844, '?templates=1')) {   // round 219: Coming up names the nodes of a diagram only; a plain list of points or a result line is the content itself
    const coming = async name => { await evaluate(`location.hash = '#${name}'; 1`); await sleep(1500); return evaluate(`[...document.querySelectorAll('.phone-text .phone-upcoming li')].map(li => li.textContent)`); };
    const bullets = await coming('template-bullets');
    check(bullets.length === 0, 'phone Coming up: the bullets layout lists its points before their click (' + JSON.stringify(bullets) + ')');
    const pins = await coming('template-map-pins');
    check(pins.length >= 5 && pins.includes('Brussels'), 'phone Coming up: the map pins layout does not name its pins (' + JSON.stringify(pins) + ')');
    const tree = await coming('template-org-tree');
    check(tree.includes('Engineering') && !tree.some(name => /people/.test(name)), 'phone Coming up: the org tree names its nodes with the small line (' + JSON.stringify(tree) + ')');
  }
  // (the turn tip comes after three swipes, never in the first 10 s: the clock is moved on; it waits on a slide that has the chip)
  const turnTip = async (start, swipes) => {
    if (!await device(390, 844, '#' + start)) return null;
    await evaluate(`localStorage.clear(); Object.defineProperty(performance, 'now', { value: () => 60000, configurable: true }); document.querySelectorAll('.toast').forEach(t => t.remove()); 1`); await sleep(300);
    for (const dx of swipes) { await swipe(dx > 0 ? 80 : 300, 150, dx > 0 ? 300 : 80, 150); await sleep(500); }
    return await evaluate(`[...document.querySelectorAll('.toast')].some(t => /sideways/i.test(t.textContent) && t.getClientRects().length > 0 && getComputedStyle(t).opacity > 0.1)`);
  };
  const tipOnPlain = await turnTip('title', [-1, -1, -1]);
  if (tipOnPlain === null) problems.push('phone turn tip: the presentation did not start');
  else {
    check(tipOnPlain, 'phone turn tip: the tip to turn the phone did not show after three swipes (the check cannot tell a hidden tip from none)');
    const tipOnPlay = await turnTip('every-word', [-1, -1, 1]);   // (lands on the what-if: round 242 plays it in the words, so it has no chip: its controls are the hint)
    const whatIf = await evaluate(`({ controls: !!document.querySelector('.phone-text .phone-whatif'), chip: !!document.querySelector('.phone-text .phone-rotate') })`);
    check(whatIf.controls ? !whatIf.chip : whatIf.chip, 'phone play slide: the what-if has ' + (whatIf.controls ? 'its controls in the words and still' : 'no controls in the words and no') + ' Turn your screen sideways chip');
    if (whatIf.chip) check(!tipOnPlay, 'phone play slide: the turn tip shows over a slide that has the Turn your screen chip');
    if (await device(390, 844, '?templates=1')) {   // (a slide still played sideways, a wheel: the chip stays)
      await evaluate(`location.hash = '#template-wheel'; 1`); await sleep(1200);
      check(await evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name === 'template-wheel' && !!document.querySelector('.phone-text .phone-rotate')`), 'phone play slide: the wheel (played sideways) has no Turn your screen sideways chip');
    } else problems.push('phone play slide: the templates did not start');
  }
  });

  await part('presenter-phone', 3, async () => {
  // ---- 12. Round 210: the presenter view on a phone: the captions row sits above the tools, the preview shows one caption line and no size chips; the More sheet's last row ends above the Back / Next bar
  //          (390x844 and 683x384); lying down (844x390) Back / Next and the tools share one row, every tool has its frame, and the More list holds Find, White screen and Zoom without key hints
  const openPresenter = async (w, h) => {
    if (!await device(w, h)) return false;
    await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
    return await evaluate(`!!document.querySelector('.presenter-tools') && document.querySelector('.presenter-tools').getClientRects().length > 0`);
  };
  const lastMoreRow = () => evaluate(`(p => { if (!p || p.hidden) return null; p.scrollTop = p.scrollHeight; const rows = [...p.querySelectorAll('button')].filter(b => b.getClientRects().length && !b.classList.contains('presenter-more-close')), last = rows[rows.length - 1].getBoundingClientRect(), nav = document.querySelector('.presenter-phone-nav'), n = nav && nav.getClientRects().length ? nav.getBoundingClientRect() : null; return { bottom: last.bottom, navTop: n ? n.top : null, kbd: [...p.querySelectorAll('kbd')].filter(k => k.getClientRects().length).length, names: rows.map(b => b.textContent.trim()) }; })(document.getElementById('presenterMorePanel'))`);
  if (!await device(390, 844)) problems.push('phone presenter captions: the presentation did not start');
  else {
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`(() => { for (const id of ['captionsShow', 'captionsOn']) { const e = document.getElementById(id); if (e && !e.checked) e.click(); } return 1; })()`); await sleep(500);
    await tapOn(CLOSE); await sleep(500);
    await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
    await evaluate(`window.__say('Today we want to talk about how the numbers changed over the last quarter and what that means for the team going forward'); 1`); await sleep(1500);
    const geo = await evaluate(`(r => { const row = document.querySelector('.presenter-captions-row'), bar = document.querySelector('.presenter-controls'), tools = document.querySelector('.presenter-cap-tools, .presenter-main .live-captions .cap-tools'), text = document.querySelector('.presenter-main .live-captions .cap-text'); return row && bar ? { rowBottom: row.getBoundingClientRect().bottom, barTop: bar.getBoundingClientRect().top, chips: tools ? getComputedStyle(tools).display : 'none', textHeight: text ? text.getBoundingClientRect().height : 0, font: text ? parseFloat(getComputedStyle(text).fontSize) : 0 } : null; })()`);
    if (!geo) problems.push('phone presenter captions: no captions row');
    else {
      check(geo.rowBottom <= geo.barTop + 1, 'phone presenter captions: the captions row (ends ' + Math.round(geo.rowBottom) + ') runs under the tools (start ' + Math.round(geo.barTop) + ')');
      check(geo.chips === 'none', 'phone presenter captions: the A- / A+ chips cover the small preview');
      check(geo.textHeight <= geo.font * 1.5, 'phone presenter captions: more than one caption line in the preview (' + Math.round(geo.textHeight) + ' px for ' + Math.round(geo.font) + ' px type)');
    }
    // (round 211: Hold with live captions running moves nothing; the chips sit side by side inside the screen; no clipped Set up sliver)
    const slot = () => evaluate(`(() => { const y = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }, chips = [...document.querySelectorAll('.presenter-states .presenter-state')].filter(e => e.getClientRects().length).map(e => e.getBoundingClientRect()), set = y('.presenter-setup'), bar = y('.presenter-captions-row');
      return { speaker: y('.presenter-speaker') ? Math.round(y('.presenter-speaker').top) : null, notes: Math.round(y('.presenter-notes').top), chips: chips.map(r => [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)]), setupVisible: !!set, setupHeight: set ? Math.round(set.height) : 0, barTop: bar ? bar.top : 0 }; })()`);
    const chipOn = name => `(e => !!e && e.getClientRects().length > 0)(document.querySelector('.presenter-states .presenter-state[data-state="${name}"]'))`;   // (round 251: a loaded run showed one chip only: wait for each state itself, not a fixed time)
    check(await waitFor(chipOn('captions'), 8000), 'phone presenter hold: no Live captions chip while the captions run');
    const before = await slot();
    const holdAt = await evaluate(`(e => { const r = e && e.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })(document.querySelector('.presenter-hold'))`);   // (no scrollIntoView: it would scroll the column and move the rows itself)
    check(!!holdAt, 'phone presenter hold: no Hold button'); if (holdAt) await tap(holdAt[0], holdAt[1]);
    check(await waitFor(chipOn('hold'), 8000), 'phone presenter hold: a tap on Hold did not show the Hold chip'); await sleep(400);
    await evaluate(`window.__say('Another line of words while the audience is on hold'); 1`); await sleep(700);
    const during = await slot();
    const tall = await evaluate(`innerHeight >= 700`);   // (a tall phone reserves the Hold line: nothing below it moves)
    if (tall) check(before.speaker === null || Math.abs(before.speaker - during.speaker) <= 2, 'phone presenter hold: the speaker row jumps on Hold (' + before.speaker + ' to ' + during.speaker + ')');
    if (tall) check(Math.abs(before.notes - during.notes) <= 2, 'phone presenter hold: the notes jump on Hold (' + before.notes + ' to ' + during.notes + ')');
    check(during.chips.length === 2 && during.chips.every(c => c[0] >= 0 && c[1] <= 390) && during.chips[0][3] <= during.chips[1][2] + 60 && Math.abs(during.chips[0][2] - during.chips[1][2]) < 30, 'phone presenter hold: the Hold and Live captions chips are not side by side inside the screen (' + JSON.stringify(during.chips) + ')');
    check(!during.setupVisible || during.setupHeight >= 40, 'phone presenter hold: the Set up card shows as a clipped sliver (' + during.setupHeight + ' px)');
    if (holdAt) await tap(holdAt[0], holdAt[1]); await sleep(500);
    await evaluate(`document.querySelector('.presenter-more').click(); 1`); await sleep(700);
    const more = await lastMoreRow();
    check(more && more.navTop && more.bottom <= more.navTop + 1, 'phone presenter 390x844: the last More row (' + (more && Math.round(more.bottom)) + ') is under the Back / Next bar (' + (more && more.navTop) + ')');
  }
  if (!await openPresenter(683, 384)) problems.push('phone presenter 683x384: the presenter view did not open');
  else {
    await evaluate(`document.querySelector('.presenter-more').click(); 1`); await sleep(700);
    const more = await lastMoreRow();
    check(more && more.navTop && more.bottom <= more.navTop + 1, 'phone presenter 683x384: the last More row (' + (more && Math.round(more.bottom)) + ') is under the Back / Next bar (' + (more && more.navTop) + ')');
  }
  if (!await openPresenter(844, 390)) problems.push('landscape presenter: the presenter view did not open');
  else {
    const row = await evaluate(`(c => { const n = c.querySelector('.presenter-nav').getBoundingClientRect(), t = c.querySelector('.presenter-tools').getBoundingClientRect(), side = document.querySelector('.presenter-side'); return { dy: Math.abs(n.top - t.top), right: t.right, sideRight: side.getBoundingClientRect().right, framed: [...c.querySelectorAll('.presenter-tools > button')].every(b => parseFloat(getComputedStyle(b).borderTopWidth) > 0), scrolls: side.scrollHeight > side.clientHeight + 1, sizes: [side.scrollHeight, side.clientHeight], tall: [...side.children].filter(e => e.getClientRects().length).map(e => (e.className || e.tagName).toString().split(' ')[0] + ':' + Math.round(e.getBoundingClientRect().top) + '+' + Math.round(e.getBoundingClientRect().height)) }; })(document.querySelector('.presenter-controls'))`);
    check(row.dy < 12 && row.right <= row.sideRight + 1, 'landscape presenter: the tools do not share the Back / Next row (' + JSON.stringify(row) + ')');
    check(row.framed, 'landscape presenter: the tool buttons have no frame');
    check(!row.scrolls, 'landscape presenter: the right column scrolls ' + JSON.stringify({ sizes: row.sizes, parts: row.tall }));
    await evaluate(`document.querySelector('.presenter-more').click(); 1`); await sleep(700);
    const more = await lastMoreRow();
    check(more && ['Find', 'White screen', 'Zoom'].every(n => more.names.some(x => x.startsWith(n))), 'landscape presenter: the More list lacks Find, White screen or Zoom (' + (more && more.names.join(', ')) + ')');
    check(more && more.kbd === 0, 'landscape presenter: key hints show in the More list on a touch screen');
  }
  });

  await part('reading', 3, async () => {
  // ---- 13. Round 211: the reading view on a phone reads no "Swipe left to start" line and keeps its status line small
  await call('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844 });
  await call('Page.navigate', { url: pathToFileURL(page).href + '?view=reading' });
  if (!await waitFor(`!!document.querySelector('.rv-page') && document.querySelector('.rv-page').innerText.length > 10`, 15000)) problems.push('phone reading view: the page did not open');
  else {
    const rv = await evaluate(`JSON.stringify({ text: document.querySelector('.rv-page').innerText, state: parseFloat(getComputedStyle(document.querySelector('.rv-state')).fontSize), body: parseFloat(getComputedStyle(document.querySelector('.rv-page')).fontSize), bar: document.querySelector('.rv-bar').getBoundingClientRect().height })`).then(JSON.parse);
    check(!/swipe|press\s*[→e]|druk op|veeg|balayez/i.test(rv.text), 'phone reading view: a hint line for the touch or the keys is read (' + rv.text.slice(0, 120).replace(/\s+/g, ' ') + ')');
    check(rv.state < rv.body * 0.8, 'phone reading view: the "Not linked to a talk" line is as large as the page text (' + rv.state + ' px)');
    check(rv.bar < 844 * 0.2, 'phone reading view: the header takes ' + Math.round(rv.bar) + ' px of 844');
  }
  });

  await part('lying-rows', 2, async () => {
  // ---- 15. Round 211 final: a lying phone keeps the rows still on Hold with captions (683x384, 844x390), a tap on the empty part of a poll turns the slide, Settings: search order, header and keyboard, toast and Close, tab centring by a real tap
  for (const [w, h] of [[683, 384], [844, 390]]) {
    if (!await device(w, h)) { problems.push(`lying presenter ${w}x${h}: the presentation did not start`); continue; }
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`(() => { for (const id of ['captionsShow', 'captionsOn']) { const e = document.getElementById(id); if (e && !e.checked) e.click(); } return 1; })()`); await sleep(500);
    await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);
    await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
    await evaluate(`window.__say('Hello everyone, today the numbers'); 1`); await sleep(800);
    const rows = () => evaluate(`(() => { const y = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? Math.round(e.getBoundingClientRect().top) : null; }; return { setup: y('.presenter-setup'), speaker: y('.presenter-speaker'), caprow: y('.presenter-captions-row'), notes: y('.presenter-notes'), chips: [...document.querySelectorAll('.presenter-states .presenter-state')].filter(e => e.getClientRects().length).map(e => Math.round(e.getBoundingClientRect().right)) }; })()`);
    const was = await rows();
    const at = await evaluate(`(e => { const r = e && e.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })(document.querySelector('.presenter-hold'))`);
    if (!at) { problems.push(`lying presenter ${w}x${h}: no Hold button`); continue; }
    await tap(at[0], at[1]); await sleep(800);
    await evaluate(`window.__say('More words while on hold'); 1`); await sleep(600);
    const now = await rows();
    check(was.setup === null && now.setup === null, `lying presenter ${w}x${h}: the Set up card shows while captions run (${was.setup}, ${now.setup})`);
    check(was.speaker === now.speaker && was.caprow === now.caprow && was.notes === now.notes, `lying presenter ${w}x${h}: Hold moves the rows (${JSON.stringify(was)} to ${JSON.stringify(now)})`);
    check(now.chips.length === 2 && now.chips.every(r => r <= w), `lying presenter ${w}x${h}: the Hold and Live captions chips run off the screen (${JSON.stringify(now.chips)})`);
    await tap(at[0], at[1]); await sleep(400);
  }
  if (await device(844, 390, '#what-if')) {
    await evaluate(`location.hash = 'what-if'; 1`); await sleep(2200);
    const empty = await evaluate(`(() => { const fx = document.querySelector('#stage > section.scene.is-active .fx-what-if'); if (!fx) return null; const r = fx.getBoundingClientRect(); for (let y = r.top + 4; y < r.bottom; y += 6) for (let x = r.left + 4; x < r.right; x += 6) { const t = document.elementFromPoint(x, y); if (t && fx.contains(t) && !t.closest('button, input, li, [role=button], label, select')) return [x, y]; } return null; })()`);
    if (!empty) problems.push('landscape what-if: no empty part of the effect to tap');
    else {
      const slide = () => evaluate(`document.querySelector('#stage > section.scene.is-active')?.dataset.name`);
      const was = await slide(); await tap(empty[0], empty[1]); await sleep(500);
      check(await slide() !== was || await evaluate(`getComputedStyle(document.querySelector('.controls')).opacity > 0.5`), 'landscape what-if: a tap on an empty part of the effect neither turned the slide nor woke the bar');
    }
  }
  if (await device(390, 844)) {
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    // search "captions": the page name comes first on every page, the cards follow in the order seen
    await evaluate(`(f => { f.focus(); f.value = 'captions'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(600);
    const order = await evaluate(`(() => { const out = []; for (const page of document.querySelectorAll('.settings-page')) { if (!page.getClientRects().length) continue; const tops = [...page.children].filter(c => c.matches('section') && c.getClientRects().length).map(c => c.getBoundingClientRect().top); out.push({ page: page.dataset.page, sorted: tops.every((t, i) => !i || t >= tops[i - 1]), first: tops.length ? tops[0] - page.getBoundingClientRect().top : 99 }); } return out; })()`);
    check(order.length > 0, 'settings search: no page shows for "captions"');
    for (const o of order) check(o.sorted && o.first > 10, 'settings search: on the ' + o.page + ' page a card stands over its page name or out of order (' + JSON.stringify(o) + ')');
    await evaluate(`(f => { f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(400);
    // the search has the focus while the list scrolls: the header stays, the field stays focused
    await evaluate(`(f => { f.focus(); document.getElementById('settingsSections').scrollTop = 500; })(document.getElementById('settingsSearch')); 1`); await sleep(600);
    check(await evaluate(`document.activeElement === document.getElementById('settingsSearch') && !document.querySelector('.settings-card').classList.contains('is-compact')`), 'settings search: scrolling with the search in use folds the header away and drops the focus');
    await evaluate(`document.activeElement.blur(); document.getElementById('settingsSections').scrollTop = 0; 1`); await sleep(300);
    // a toast raised in Settings never covers Close, and Close stays tappable
    await evaluate(`document.querySelector('#settingsNav [data-page="look"]').click(); 1`); await sleep(400);
    await evaluate(`(x => { x.focus(); x.click(); })(document.getElementById('presenterMatchLook')); 1`); await sleep(600);
    const toast = await evaluate(`(t => { if (!t) return null; const c = document.getElementById('btnCloseSettings').getBoundingClientRect(), hit = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2); return { shown: t.getClientRects().length > 0, closeFree: !!hit && !!hit.closest('#btnCloseSettings') }; })([...document.querySelectorAll('.toast')].pop())`);
    if (!toast) problems.push('settings toast: no toast came up to measure');
    else check(!toast.shown || toast.closeFree, 'settings toast: a toast covers the Close button at 390x844');
    // a real tap on a tab centres it clear of the fade (the scroll snap must not undo it)
    await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
    for (const page of ['voice', 'files']) {
      await tapOn(`#settingsNav [data-page="${page}"]`); await sleep(700);
      const fit = await evaluate(`(n => { const c = n.querySelector('.is-current').getBoundingClientRect(), r = n.getBoundingClientRect(), more = n.classList.contains('has-more'), less = n.classList.contains('has-less'); return { ok: (!more || c.right <= r.right - 60) && (!less || c.left >= r.left + 60), c: [Math.round(c.left), Math.round(c.right)], r: [Math.round(r.left), Math.round(r.right)] }; })(document.getElementById('settingsNav'))`);
      check(fit.ok, 'settings tabs: after a tap the ' + page + ' tab lies in the fade of the strip ' + JSON.stringify(fit));
    }
  }
  });

  await part('round-213', 3, async () => {
  // ---- 16. Round 213: phone and tablet presenter, phone view, forced colours, Settings
  for (const [w, h] of [[1024, 768], [1180, 820]]) {   // the tablet lying down: a tap on Next is Next, not the Black tool that used to lie under it
    if (!await device(w, h)) { problems.push(`tablet presenter ${w}x${h}: the presentation did not start`); continue; }
    await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
    const hit = await evaluate(`(n => { if (!n) return null; const r = n.getBoundingClientRect(), top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return !!top && !!top.closest('.presenter-nav-next'); })(document.querySelector('.presenter-nav-next'))`);
    check(hit === true, `tablet presenter ${w}x${h}: the middle of the Next button is not Next (a tool lies over it)`);
    const slide0 = await index(); await tapOn('.presenter-nav-next'); await sleep(500);
    check(!await evaluate(`document.getElementById('deck').classList.contains('is-blank')`), `tablet presenter ${w}x${h}: a tap on Next blanked the screen`);
    check(await index() !== slide0 || await evaluate(`document.querySelectorAll('#stage .is-revealed').length`) > 0, `tablet presenter ${w}x${h}: a tap on Next did not move the talk`);
    const cut = await evaluate(`[...document.querySelectorAll('.presenter-tools > button .presenter-tool-label')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)`);
    check(cut.length === 0, `tablet presenter ${w}x${h}: tool labels are cut: ${cut.join(', ')}`);
  }
  for (const lang of ['nl', 'fr']) {   // the tablet's tool words in Dutch and French (Pauze, Spotlight) are not cut either
    if (!await device(1024, 768, '?lang=' + lang)) { problems.push(`tablet presenter ${lang}: the presentation did not start`); continue; }
    await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
    const cut = await evaluate(`[...document.querySelectorAll('.presenter-tools > button .presenter-tool-label')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent)`);
    check(cut.length === 0, `tablet presenter 1024x768 ${lang}: tool labels are cut: ${cut.join(', ')}`);
  }
  for (const lang of ['en', 'nl', 'fr']) {   // the phone presenter: the Set up row stays clear of the pinned tools, no tool word is cut
    if (!await device(390, 844, '?lang=' + lang)) { problems.push(`phone presenter ${lang}: the presentation did not start`); continue; }
    await tapOn('#btnPhoneMore'); await tapOn('.phone-menu [data-opens="btnPresenter"]'); await sleep(1500);
    const rows = await evaluate(`(() => { const r = s => { const e = document.querySelector(s); return e && e.getClientRects().length ? e.getBoundingClientRect() : null; }; const setup = r('.presenter-setup'), tools = r('.presenter-controls'), notes = r('.presenter-notes'), nav = r('.presenter-phone-nav');
      return { setup: setup && [setup.top, setup.bottom, setup.height], tools: tools && tools.top, notes: notes && [notes.height, notes.bottom], nav: nav && nav.top, cut: [...document.querySelectorAll('.presenter-tools > button .presenter-tool-label')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent) }; })()`);
    if (lang === 'en') {   // round 226: the notes of the first slide show the line for a finger ("Swipe left to start"), not "Press →"
      const said = await evaluate(`(n => n ? n.innerText : '')(document.querySelector('.presenter-notes'))`);
      check(/Swipe left/.test(said) && !/Press →/.test(said), 'phone presenter notes: on a touch screen the notes say "' + said.slice(-60).replace(/\n/g, ' ') + '", not the finger line');
    }
    check(rows.setup && rows.tools && rows.setup[1] <= rows.tools + 1 && rows.setup[2] >= 40, `phone presenter ${lang}: the Set up row is squeezed or hidden under the tools ${JSON.stringify(rows)}`);
    check(rows.notes && rows.notes[0] >= 70 && rows.notes[1] <= rows.nav + 4, `phone presenter ${lang}: the notes are under 70 px or run under the Back / Next bar ${JSON.stringify(rows.notes)}`);
    check(rows.cut.length === 0, `phone presenter ${lang}: tool words are cut: ${rows.cut.join(', ')}`);
    if (lang === 'en') {   // Find takes the whole screen on a phone
      await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: '/', bubbles: true })); 1`); await sleep(900);
      const find = await evaluate(`(e => e && e.getBoundingClientRect().height)(document.querySelector('.qa-search:not([hidden])'))`);
      check(find >= 800, `phone presenter: Find is only ${find} px tall (the whole screen wanted)`);
    }
  }
  await evaluate(`document.querySelector('.presenter-exit')?.click(); 1`); await sleep(800);   // (a presenter view left open is open again after a reload: close it, so the phone view starts)
  if (await device(390, 844, '?lang=en')) {   // the progress bar: a drag shows a bubble and goes at the lift, a tap goes to the tapped slide, Back to the slide before
    const bar = await evaluate(`(r => [r.left, r.top + r.height / 2, r.width])(document.querySelector('.chapter-bar').getBoundingClientRect())`);
    await touch('touchStart', [[bar[0] + 5, bar[1]]]);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', [[bar[0] + 5 + (bar[2] - 10) * 0.6 * i / 8, bar[1]]]); await sleep(20); }
    const mid = { counter: await counter(), bubble: await evaluate(`document.querySelector('.chapter-scrub')?.textContent || ''`) };
    check(/^1 \//.test(mid.counter) && /^\d+\S/.test(mid.bubble), 'phone progress bar: a drag changed the slide before the finger lifted or showed no bubble ' + JSON.stringify(mid));
    await touch('touchEnd', []); await sleep(600);
    check(!/^1 \//.test(await counter()), 'phone progress bar: the slide did not change when the finger lifted');
    check(await evaluate(`!document.querySelector('.chapter-scrub')`), 'phone progress bar: the bubble stays after the finger lifted');
    check(await tapOn('.toast button'), 'phone progress bar: a jump of several slides offers no Back to');
    await sleep(500); check(/^1 \//.test(await counter()), 'phone progress bar: Back to did not return to slide 1');
    await tap(bar[0] + bar[2] * 0.8, bar[1]); await sleep(300);
    check(!/^1 \//.test(await counter()), 'phone progress bar: a tap on the bar did not go to that place');
    await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true })); 1`); await sleep(700);
    await touch('touchStart', [[bar[0] + bar[2] * 0.7, bar[1]]]);   // a swipe up from the bar is not a tap
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [[bar[0] + bar[2] * 0.7, bar[1] - 12 * i]]); await sleep(20); }
    await touch('touchEnd', []); await sleep(500);
    check(/^1 \//.test(await counter()), 'phone progress bar: a vertical swipe starting on the bar changed the slide');
  }
  if (await device(390, 844, '#three-in-one')) {   // a name stands over its words, not run together
    for (let i = 0; i < 6 && !await evaluate(`!!document.querySelector('.phone-text p.rv-pair')`); i++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(400); }   // (the names of the cards appear by click)
    await sleep(500);
    const pair = await evaluate(`(b => b ? getComputedStyle(b).display : null)(document.querySelector('.phone-text p.rv-pair > b'))`);
    check(pair === 'block', 'phone words: the name of a pair runs into its words (display ' + pair + ')');
  }
  if (await device(390, 844)) {   // a tap on the words of the first slide starts the talk
    check(await index() === 0, 'phone: not on slide 1 at the start');
    const at = await middle(`document.querySelector('.phone-text p')`);
    if (at) { await tap(at[0], at[1]); await sleep(500); }
    check(await index() === 1, 'phone: a tap on the words of slide 1 did not go to slide 2');
  }
  if (await device(844, 390)) {   // lying down the slide is narrower than the screen: its edges fade
    const mask = await evaluate(`(s => getComputedStyle(s).maskImage || getComputedStyle(s).webkitMaskImage)(document.getElementById('stage'))`);
    check(/gradient/.test(mask || ''), 'phone lying down: the stage edge is a hard line (no fade): ' + mask);
  }
  if (await device(390, 844)) {   // Settings: a pull on the handle closes it past a threshold and springs back under it; searching "caption" puts the card named for it first; no key hint for a finger
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    const grip = await evaluate(`(r => [r.x + r.width / 2, r.y + 12])(document.querySelector('#settingsPanel .sheet-handle').getBoundingClientRect())`);
    await touch('touchStart', [[grip[0], grip[1]]]); for (let i = 1; i <= 6; i++) { await touch('touchMove', [[grip[0], grip[1] + 8 * i]]); await sleep(16); } await touch('touchEnd', []); await sleep(600);
    check(await evaluate(`!document.getElementById('settingsPanel').hidden`), 'settings sheet: a short pull on the handle closed it');
    await touch('touchStart', [[grip[0], grip[1]]]); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[grip[0], grip[1] + 25 * i]]); await sleep(16); } await touch('touchEnd', []); await sleep(900);
    check(await evaluate(`document.getElementById('settingsPanel').hidden`), 'settings sheet: a long pull on the handle did not close it');
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    await evaluate(`(f => { f.value = 'caption'; f.dispatchEvent(new Event('input', { bubbles: true })); })(document.getElementById('settingsSearch')); 1`); await sleep(700);
    const first = await evaluate(`(() => { const card = [...document.querySelectorAll('#settingsSections section')].find(c => c.getClientRects().length); return { title: card ? (card.querySelector('h3')?.textContent || '') : '', status: document.getElementById('settingsSearchStatus').textContent }; })()`);
    check(/caption/i.test(first.title), 'settings search "caption": the first card is not named for it: ' + first.title);
    check(!/arrow|Enter/i.test(first.status), 'settings search: a touch screen is told about arrows and Enter: ' + first.status);
  }
  if (await device(390, 844)) {   // round 215 final: the title slide says nothing twice; a poll tap shows its vote at once; a short toast goes soon; a toast stands above "Up next"
    const first = await evaluate(`[...document.querySelectorAll('.phone-text p:not(.phone-next)')].map(p => p.className + '|' + p.textContent.trim())`);
    check(first.length === 1 && /^phone-start\|\S/.test(first[0]), 'phone title slide: the words repeat the slide or lack "Tap to start": ' + JSON.stringify(first));
    await evaluate(`location.hash = 'poll'; 1`); await sleep(1300);
    for (let i = 0; i < 4 && !await evaluate(`!!document.querySelector('.phone-vote')`); i++) { await evaluate(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })); 1`); await sleep(500); }
    if (await tapOn('.phone-vote')) {
      const vote = await evaluate(`(b => ({ chip: b.querySelector('b')?.textContent || '', label: b.getAttribute('aria-label'), pressed: b.getAttribute('aria-pressed'), answer: b.dataset.label }))(document.querySelector('.phone-vote'))`);
      check(/\u2713/.test(vote.chip) && vote.pressed === 'true' && vote.label === vote.answer, 'phone poll: a tap did not mark this answer as the vote at once (round 247: aria-pressed says it, the name is the answer alone): ' + JSON.stringify(vote));
      const sum = () => evaluate(`[...document.querySelectorAll('section.scene.is-active .fx-poll .fx-adjust input')].reduce((t, i) => t + Number(i.value), 0)`);
      const total = await sum();
      await tapOn('.phone-vote');
      check(await sum() === total, 'phone poll: a second tap on the same answer added another vote');
      await tapOn('.phone-vote:nth-of-type(2)');
      check(await sum() === total && await evaluate(`document.querySelectorAll('.phone-vote b').length`) === 1, 'phone poll: a tap on another answer did not move the one vote');
    } else problems.push('phone poll: no answer button on the poll slide');
    await evaluate(`location.hash = 'what-if'; 1`); await sleep(1300);
    if (await tapOn('.phone-rotate')) {   // the headless browser cannot turn the screen: a plain toast with the long words of phone.turnByHand
      await sleep(700);
      const toast = await evaluate(`(t => { const n = document.querySelector('.phone-text .phone-next'), r = t && t.getBoundingClientRect(), q = n && n.getBoundingClientRect(); return { on: !!t, over: !!(r && q && q.height && r.bottom > q.top + 1 && r.top < q.bottom) }; })(document.querySelector('#deck > .toast'))`);
      check(!toast.on || !toast.over, 'phone toast: it stands over the Up next line');
      await sleep(2400);
      check(await evaluate(`!!document.querySelector('#deck > .toast')`), 'phone toast: a long message left after 3 s (60 ms a character wanted)');
    }
  }
  if (await device(844, 390)) {   // the orb of the title slide is cut by the slide's edge: it fades out (no vertical edge)
    const orb = await evaluate(`(s => s ? getComputedStyle(s).maskImage || getComputedStyle(s).webkitMaskImage : 'none')(document.querySelector('#stage > .scene.hero-art.is-active'))`);
    check(/gradient/.test(orb || ''), 'phone lying down: the title slide\'s orb stops at a hard edge: ' + orb);
  }
  if (await device(1366, 768)) {   // forced colours: no glow or grid behind the words, so no black plates under them
    await call('Emulation.setTouchEmulationEnabled', { enabled: false });
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] }); await sleep(500);
    const glow = await evaluate(`[...document.querySelectorAll('.glow')].every(e => getComputedStyle(e).display === 'none')`);
    check(glow, 'forced colours: the soft glow stays behind the slide (the words get black plates)');
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }] });
  }
  });

  await part('round-222', 3, async () => {
  // ---- 17. Round 222: Settings on a phone (390x844 en / nl / fr): the tab you are on is fully in view after a tap, a tab cut at an edge fades out; every switch is a 44 px row; the review copy's dots are one scrub strip
  for (const lang of ['', 'nl', 'fr']) {
    if (!await device(390, 844, lang ? '?lang=' + lang : '')) { problems.push('settings 222: the phone did not start (' + lang + ')'); continue; }
    if (lang) {   // round 231: the interface is English whatever language the slides show: the phone menu words are English, the slide words are not
      await tapOn('#btnPhoneMore'); await sleep(600);
      const menuWords = await evaluate(`[...document.querySelectorAll('.phone-menu button')].map(b => (b.getAttribute('aria-label') || b.textContent).trim()).join(' | ')`);
      check(menuWords && !/\b(Param[eè]tres|R[eé]glages|Pr[eé]sentateur|Instellingen|Presentatormodus|Sluiten|Fermer)\b/.test(menuWords) && /Settings/.test(menuWords), 'english 231 ' + lang + ': the phone menu is not English (' + menuWords + ')');
      check(await evaluate(`document.documentElement.getAttribute('lang') === ${JSON.stringify(lang)} && document.querySelector('.phone-menu').closest('[lang]').getAttribute('lang') === 'en'`), 'english 231 ' + lang + ': the phone menu says lang="en" while the slides are in ' + lang);
      await tapOn('#btnPhoneMore'); await sleep(400);
    }
    await evaluate(`document.getElementById('btnSettings').click(); 1`); await sleep(900);
    for (const pageName of ['devices', 'voice', 'look', 'files', 'advanced', 'talk']) {
      const ok = await tapOn(`#settingsNav button[data-page="${pageName}"]`); await sleep(700);
      const fit = await evaluate(`(() => { const nav = document.getElementById('settingsNav'), b = nav.querySelector('.is-current'), r = b && b.getBoundingClientRect(), n = nav.getBoundingClientRect(); return b ? { page: b.dataset.page, l: Math.round(r.left - n.left), r: Math.round(n.right - r.right), more: nav.classList.contains('has-more'), less: nav.classList.contains('has-less'), mask: getComputedStyle(nav).maskImage } : null; })()`);
      check(ok && fit && fit.page === pageName && fit.l >= 0 && fit.r >= 0, 'settings 222 ' + lang + ': the tab "' + pageName + '" is not fully in view after a tap ' + JSON.stringify(fit));
      check(!fit || fit.mask === 'none' || /gradient/.test(fit.mask) === (fit.more || fit.less), 'settings 222 ' + lang + ': a tab strip cut at an edge has no fade (' + pageName + ')');
    }
    // every switch is inside a label row at least 44 px high, and a tap on the words toggles it
    for (const pageName of ['talk', 'voice', 'look']) {
      await tapOn(`#settingsNav button[data-page="${pageName}"]`); await sleep(500);
      const rows = await evaluate(`[...document.querySelectorAll('.settings-page:not([hidden]) input[type="checkbox"]')].filter(i => i.getClientRects().length).map(i => { const row = i.closest('label'), r = row && row.getBoundingClientRect(); return { label: !!row, h: r ? Math.round(r.height) : 0, id: i.id }; })`);
      for (const row of rows) check(row.label && row.h >= 44, 'settings 222 ' + lang + ': a switch (' + row.id + ') is not a 44 px row (' + JSON.stringify(row) + ')');
    }
  }
  // the dots of the progress bar: one scrub strip under a finger (lying phone: the bar is dense), a drag shows the bubble and the slide changes at the lift
  if (await device(844, 390)) {
    await evaluate(`${DECK}.classList.remove('is-idle'); 1`); await tap(420, 200); await sleep(500);
    const box = await evaluate(`(r => r ? [r.left, r.top, r.width, r.height, document.querySelector('.controls .chapter-bar').classList.contains('is-dense')] : null)(document.querySelector('.controls .chapter-bar')?.getBoundingClientRect())`);
    if (!box || !box[4]) warnings.set('round 222: the lying phone bar is not dense: the scrub check was skipped', 1);
    else {
      const y = box[1] + box[3] / 2, before = await index();
      await touch('touchStart', [[box[0] + 20, y]]);
      for (let i = 1; i <= 10; i++) { await touch('touchMove', [[box[0] + 20 + (box[2] - 40) * i / 10, y]]); await sleep(20); }
      const bubble = await evaluate(`!!document.querySelector('.chapter-scrub')`), during = await index();
      await touch('touchEnd', []); await sleep(900);
      check(bubble, 'dense progress bar under a finger: a drag shows no bubble');
      check(during === before && await index() > before, 'dense progress bar under a finger: the slide must change at the lift, not during the drag (' + before + ' ' + during + ' ' + await index() + ')');
    }
  }
  });

  // round 222: in the phone view the words panel is the one reading: no text of the stage is left for a screen reader, no control of it is a Tab stop; nothing scrolls for the swipe pill; numbers keep their unit; a tap on the slide goes on
  await part('phone-aria', 5, async () => {
    if (!await device(390, 844)) { problems.push('phone-aria: the page did not open'); return; }
    const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].filter(s => !/template/i.test(s.className) && !s.closest('[hidden]')).map(s => s.dataset.name)`);
    const WALK = `(() => { const scene = document.querySelector('#stage > .scene.is-active'); if (!scene) return { text: ['no active slide'], stops: [] };
      const hidden = e => { for (let n = e; n && n !== document; n = n.parentElement) { if (n.getAttribute && (n.getAttribute('aria-hidden') === 'true' || n.hasAttribute('inert') || n.hidden)) return true; const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return true; } return false; };
      const text = [], walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) { const words = node.textContent.replace(/\\s+/g, ' ').trim(); if (words && !node.parentElement.closest('.speaker-notes, .sr-only, script, style, [data-goto], a[href], video[controls]') && !hidden(node.parentElement)) text.push(words.slice(0, 30)); }
      const stops = [...scene.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]')].filter(e => e.tabIndex >= 0 && !e.closest('[inert], [data-goto], a[href], video[controls]') && e.getClientRects().length).map(e => (e.className || e.tagName).toString().slice(0, 24));
      return { text, stops }; })()`;
    for (const name of names) {
      await evaluate(`location.hash = ${JSON.stringify(name)}; 1`); await sleep(950);
      const seen = await evaluate(WALK);
      check(!seen.text.length, 'phone ' + name + ': the stage text is still read twice by a screen reader: ' + seen.text.slice(0, 3).join(' | '));
      check(!seen.stops.length, 'phone ' + name + ': a control of the stage is a Tab stop: ' + seen.stops.slice(0, 3).join(', '));
      const next = await evaluate(`(n => n ? n.textContent : '')(document.querySelector('.phone-text .phone-next'))`);
      check(!/\d[ \t]+[\p{L}%]/u.test(next), 'phone ' + name + ': a number is parted from its unit in the Up next line: ' + next);
    }
    await evaluate(`location.hash = 'agenda'; 1`); await sleep(1100);
    const chapters = await evaluate(`({ stage: [...document.querySelectorAll('#stage > .scene.is-active [data-goto]')].filter(e => e.tabIndex >= 0 && !e.closest('[aria-hidden="true"], [inert]')).length, words: [...document.querySelectorAll('.phone-text .phone-goto')].filter(e => e.tabIndex >= 0 && !e.closest('[aria-hidden="true"], [inert]')).length })`);
    check(chapters.stage + chapters.words === 3 && chapters.words === 3, 'phone agenda: the chapter buttons must stay reachable for a screen reader and the keyboard, once, as buttons in the words (round 250) ' + JSON.stringify(chapters));
    await evaluate(`location.hash = 'title'; 1`); await sleep(1200);
    const scroll = await evaluate(`(t => ({ sh: t.scrollHeight, ch: t.clientHeight }))(document.querySelector('.phone-text'))`);
    check(scroll.sh <= scroll.ch + 1, 'phone title slide: the words box scrolls (' + scroll.sh + ' over ' + scroll.ch + ')');
    check(await evaluate(`document.querySelector('.phone-text').nextElementSibling === document.querySelector('.controls') || [...document.getElementById('deck').children].indexOf(document.querySelector('.phone-text')) < [...document.getElementById('deck').children].indexOf(document.querySelector('.controls'))`), 'phone: the words come after the bar in Tab order');
    await evaluate(`location.hash = 'numbers'; 1`); await sleep(1100);
    const before = await evaluate(`location.hash`);
    await tap(195, 120); await sleep(500);
    check(await evaluate(`location.hash`) === before && await evaluate(`!!document.querySelector('.phone-slide-view')`), 'phone: a tap on the slide picture moved the talk or did not open it full screen (round 234)');
    await swipe(195, 300, 195, 520);
  });

  // round 222 final: a phone lying down marks the row it tapped (the mark survives the effect's restart) and says a vote was added; a tablet adds votes and says nothing
  await part('poll-vote-mark', 1, async () => {
    const rows = `[...document.querySelectorAll('section.is-active .fx-poll')]`;
    const read = () => evaluate(`({ mine: ${rows}.map(p => p.classList.contains('is-mine') ? 1 : 0).join(''), votes: ${rows}.map(p => p.querySelector('.fx-adjust input').value).join(','), toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join('|') })`);
    const place = at => evaluate(`(r => { const b = r.getBoundingClientRect(); return [b.x + b.width * .3, b.y + b.height / 2]; })(${rows}[${at}])`);
    for (const [w, h, lying] of [[844, 390, true], [1024, 768, false]]) {
      if (!await device(w, h, '#poll')) { problems.push(`poll vote ${w}x${h}: the page did not open`); continue; }
      await key('ArrowRight', 'ArrowRight', 39); await sleep(2500);
      const first = await read(), a = await place(0);
      await tap(a[0], a[1]);
      const one = await read();
      check(Number(one.votes.split(',')[0]) === Number(first.votes.split(',')[0]) + 1, `poll vote ${w}x${h}: a tap did not add a vote (${first.votes} to ${one.votes})`);
      if (lying) {
        check(one.mine === '10000', `poll vote ${w}x${h}: the tapped row has no vote mark (${one.mine})`);
        check(/added/i.test(one.toast), `poll vote ${w}x${h}: no line says a vote was added (${one.toast})`);
        check(await evaluate(`getComputedStyle(${rows}[0].querySelector('.poll-label'), '::after').content === '"Your vote"'`), `poll vote ${w}x${h}: the tapped row does not say "Your vote"`);
        const b = await place(1); await tap(b[0], b[1]);
        const two = await read();
        check(two.mine === '01000', `poll vote ${w}x${h}: the mark did not move to the row tapped last (${two.mine})`);
      } else check(one.mine === '00000' && !one.toast, `poll vote ${w}x${h}: a tablet marks a vote or says a word (${one.mine} ${one.toast})`);
    }
  });

  await part('phone-words-224', 1, async () => {   // round 224: a card's number leads its title on one line; no key hints in the words; the last click says what a swipe does
    if (!await device(390, 844, '#agenda')) { problems.push('phone words 224: the page did not open'); return; }
    await sleep(2500);
    const numbered = await evaluate(`(() => { const line = document.querySelector('.phone-text p.phone-numbered'), p = line && (line.querySelector(':scope > .phone-goto') || line); if (!p) return null; const a = p.firstElementChild.getBoundingClientRect(), b = p.children[1].getBoundingClientRect(); return Math.abs(a.top - b.top) < 6; })()`);
    check(numbered === true, 'phone words 224: a card number does not share a line with its title (round 250: inside the agenda\'s chapter button too) (' + numbered + ')');
    await evaluate(`location.hash = '#in-the-room'`); await sleep(1800);
    const room = await evaluate(`document.querySelector('.phone-text')?.innerText || ''`);
    check(room.includes('Laser pointer') && !/Hold Ctrl|Press D or H|Press L or Z/.test(room), 'phone words 224: the in-the-room words still name keys (' + room.slice(0, 120).replace(/\s+/g, ' ') + ')');
    await evaluate(`location.hash = '#numbers'`); await sleep(2200);   // round 233: a counting number has no invalid role; the final figure is read, the counter is hidden
    const stat = await evaluate(`(() => { const bs = [...document.querySelectorAll('.phone-text .phone-stat > b:first-child')]; return { n: bs.length, role: bs.filter(b => b.hasAttribute('role')).length, ok: bs.filter(b => b.querySelector(':scope > [aria-hidden="true"]') && b.querySelector(':scope > .sr-only')).length }; })()`);
    check(stat.n > 0 && stat.role === 0 && stat.ok === stat.n, 'phone stat a11y: a counting number keeps a role or lacks its hidden counter and final figure (' + JSON.stringify(stat) + ')');
  });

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
    check(await evaluate(`getComputedStyle(document.querySelector('.phone-quiz .phone-vote-hint')).display !== 'none' || !!document.querySelector('.phone-choice.is-picked')`), 'quiz 225: the hint stays');
    if (await device(390, 844, '?templates=1')) { await evaluate(`location.hash = 'template-plans'; 1`); await sleep(1500); await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(1200); check(await evaluate(`/Team, best choice/.test(document.querySelector('.phone-text')?.textContent || '')`), 'plans 225: the ribbon is not joined to the plan name ' + JSON.stringify(await evaluate(`(document.querySelector('.phone-text')||{textContent:''}).textContent.slice(0,400)`))); }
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
          await evaluate(`document.getElementById('btnNext').click(); 1`); await sleep(900);
          check(await evaluate(`document.querySelector('.phone-choice[data-index="1"]')?.classList.contains('is-right')`), 'quiz 224 (no mark): Next did not mark the right answer');
        }
      } finally { rmSync(folder, { recursive: true, force: true }); }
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
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(400);
    check(await evaluate(`!!document.querySelector('.phone-menu [data-do="notes"]') && !!document.querySelector('.phone-menu [data-do="bookmark"]')`), 'viewer 224: the menu has no My notes or Bookmark this slide');
    await tapOn('.phone-menu [data-do="notes"]'); await sleep(600);
    const book = await evaluate(`({ title: document.querySelector('.notebook-here-title').textContent, resize: getComputedStyle(document.querySelector('.notebook-text')).resize, small: [...document.querySelectorAll('.notebook button')].filter(b => b.getClientRects().length && b.getBoundingClientRect().height < 43.5).length })`);
    check(/^This slide: 5\.[ \u00a0]The numbers$/.test(book.title), 'viewer 224: the notebook names the chapter, not the slide: ' + book.title);
    check(book.resize === 'none' && book.small === 0, 'viewer 224: the notebook has a resize grip or buttons under 44 px: ' + JSON.stringify(book));
    dropViewer();
  });

  await part('editor225', 1, async () => {
    // ---- 18. Round 225: a tablet lying down starts with no strip (the slide gets the room) and an open slide list never shows the strip beside it; a tap on the lower line of a two-line heading selects it
    const openEditor = async (w, h) => {
      if (!await device(w, h)) { problems.push(`editor 225 ${w}: the presentation did not start`); return false; }
      await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push(`editor 225 ${w}: the editor did not open`); return false; }
      await sleep(1500);
      await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
      return true;
    };
    if (await openEditor(1024, 768)) {
      const room = await evaluate(`({ strip: !!document.querySelector('.editor.has-bottom'), can: !!document.querySelector('.editor.can-bottom') })`);
      check(room.can && !room.strip, 'editor 225: a tablet lying down starts with the slide strip on: ' + JSON.stringify(room));
      await tapOn('.editor-strip-toggle'); await sleep(600);
      await tapOn('.editor-compact-slides'); await sleep(700);
      const both = await evaluate(`(b => !!b && getComputedStyle(b).visibility !== 'hidden' && b.getClientRects().length > 0)(document.querySelector('.editor-bottom'))`);
      check(!both, 'editor 225: the slide strip shows beside the open slide list (the slides twice)');
    }
    if (await openEditor(768, 1024)) {
      const lines = await evaluate(`(h => { if (!h) return null; const r = h.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height * 0.85 }; })(document.querySelector('.editor-canvas section.scene h1'))`);
      if (!lines) problems.push('editor 225: no heading on the first slide');
      else {
        await tap(lines.x, lines.y); await sleep(600);
        check(await evaluate(`!!document.querySelector('.editor-canvas h1.is-editor-selected')`), 'editor 225: a tap on the lower line of the heading did not select it');
      }
    }
  });

  await part('swipe-hint', 3, async () => {
  // ---- round 226: a viewer who swipes before the swipe hint is due never sees the hint pop up afterwards
  if (!await device(390, 844)) { problems.push('swipe hint: the presentation did not start'); return; }
  await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);
  await call('Page.reload', {});
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 30000);
  await sleep(500);
  await swipe(300, 400, 80, 400);
  await sleep(1600);   // (the hint is due 1.8 s after the load and stays 3 s)
  check(!await evaluate(`!!document.querySelector('.fullscreen-hint')`), 'swipe hint 226: the swipe hint showed after the viewer had already swiped');
  });

  await part('editor226', 1, async () => {
    // ---- 19. Round 226: closing the touch editor ends its toast room and the history step of an open sheet (the Back button then leaves the page's own history alone)
    if (!await device(390, 844)) { problems.push('editor 226: the presentation did not start'); return; }
    await evaluate(`document.getElementById('btnEditor').click(); 1`);
    if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push('editor 226: the editor did not open'); return; }
    await sleep(1500);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    await evaluate(`document.querySelector('.editor-more-button')?.click(); 1`); await sleep(700);
    const open = await evaluate(`({ sheet: !!(history.state && history.state.sheet) })`);
    check(open.sheet, 'editor 226: an open More sheet did not take its own history step: ' + JSON.stringify(open));
    await evaluate(`document.getElementById('deck').style.setProperty('--toast-room', '60px'); document.querySelector('.editor-more-menu [data-more="close"]')?.click(); 1`); await sleep(1500);
    const after = await evaluate(`({ editor: !!document.querySelector('.editor') && !document.querySelector('.editor').hidden, room: document.getElementById('deck').style.getPropertyValue('--toast-room'), sheet: !!(history.state && history.state.sheet) })`);
    check(!after.editor && !after.room && !after.sheet, 'editor 226: closing the touch editor left its toast room or its sheet history step behind: ' + JSON.stringify(after));
  });

  await part('keys226', 1, async () => {
    // ---- 20. Round 226: on a phone, Enter or Space on a focused control acts on it and never moves the slide; the ⋯ menu takes ArrowUp and ArrowDown; a quiz question held back for a click stays hidden
    if (!await device(390, 844)) { problems.push('keys 226: the phone did not start'); return; }
    await goTo('title', 300);
    const where226 = () => evaluate(`JSON.stringify([...document.querySelectorAll('#stage > section.scene')].indexOf(document.querySelector('#stage > section.scene.is-active')), document.querySelectorAll('#stage > section.scene.is-active .is-revealed').length)`);
    const before = await where226();
    await evaluate(`document.getElementById('btnPhoneMore').click(); 1`); await sleep(500);
    check(await evaluate(`!!document.querySelector('.phone-menu') && !document.querySelector('.phone-menu').hidden && document.activeElement.closest('.phone-menu') !== null`), 'keys 226: the ⋯ menu did not open with its first item focused');
    await key('ArrowDown', 'ArrowDown', 40); await sleep(150);
    const second = await evaluate(`[...document.querySelectorAll('.phone-menu button')].indexOf(document.activeElement)`);
    check(second === 1, 'keys 226: ArrowDown in the ⋯ menu did not move to the second item (' + second + ')');
    await key('ArrowUp', 'ArrowUp', 38); await sleep(150);
    check(await evaluate(`[...document.querySelectorAll('.phone-menu button')].indexOf(document.activeElement)`) === 0, 'keys 226: ArrowUp in the ⋯ menu did not go back to the first item');
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(900);
    check(await where226() === before, 'keys 226: Enter on a ⋯ menu item also moved the slide on (' + before + ' to ' + await where226() + ')');
    await evaluate(`document.querySelectorAll('.editor-close, #btnCloseSettings, .settings-close').forEach(b => b.click()); 1`); await sleep(500);
    if (!await device(390, 844, '#quiz')) { problems.push('keys 226: the phone did not restart'); return; }
    const picked = () => evaluate(`document.querySelectorAll('.phone-choice.is-picked').length`);
    const stepped = () => evaluate(`!!document.querySelector('#stage > section.scene.is-active .is-revealed')`);
    await evaluate(`document.querySelector('.phone-choice[data-index="2"]').focus(); 1`);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(500);   // (with its text, as a real keyboard: the button's own press)
    check(await picked() === 1 && !await stepped(), 'keys 226: Enter on the third quiz answer did not pick it, or moved the slide on (picked ' + await picked() + ')');
    // a question held back for its click is not in the words before that click
    if (!await device(390, 844)) { problems.push('keys 226: the phone did not restart for the question'); return; }
    await evaluate(`(() => { const h = document.querySelector('[data-name="quiz"] h2'); h.classList.remove('reveal'); h.removeAttribute('style'); h.setAttribute('data-reveal-step', '1'); })(); location.hash = 'quiz'; 1`); await sleep(1800);
    const heading = await evaluate(`document.querySelector('[data-name="quiz"] h2').textContent.trim().slice(0, 12)`);
    const leaked = await evaluate(`[...document.querySelectorAll('.phone-quiz-question, .phone-text')].some(e => e.textContent.includes(${JSON.stringify(heading)}))`);
    check(!leaked, 'keys 226: the phone quiz showed its question before the click that shows it');
  });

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

  await part('title-one-hint', 3, async () => {
  // ---- round 226: the phone's title slide tells "Swipe left to start" once (in its words, large); the first-visit swipe pill stays away
  if (!await device(390, 844)) { problems.push('title hint: the presentation did not start'); return; }
  await evaluate(`localStorage.clear(); sessionStorage.clear(); 1`);
  await call('Page.reload', {});
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 30000);
  await sleep(3200);   // (the pill is due 1.8 s after the load)
  const seen = await evaluate(`(() => { const start = document.querySelector('.phone-text .phone-start'); return { pill: !!document.querySelector('.fullscreen-hint'), start: !!start, size: start ? parseFloat(getComputedStyle(start).fontSize) : 0 }; })()`);
  check(seen.start && !seen.pill, 'title hint 226: the title slide shows two swipe hints (the words and the pill): ' + JSON.stringify(seen));
  check(seen.size >= 24, 'title hint 226: the start words are small in the free room (' + seen.size + ' px)');
  });


  await part('editor228', 1, async () => {
    // ---- round 228 editor on tablets: the slide number is never cut by the warning, a side drawer ends above the status bar and its tabs show no half letters, the move grip of a card in a grid covers no words, a finger's free drop stays on the slide
    const openEditor = async (w, h) => {
      if (!await device(w, h)) { problems.push(`editor 228 ${w}: the presentation did not start`); return false; }
      await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
      if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push(`editor 228 ${w}: the editor did not open`); return false; }
      await sleep(1500);
      await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
      return true;
    };
    if (await openEditor(1024, 768)) {
      await tapOn('.editor-compact-panel'); await sleep(900);
      const dock = await evaluate(`(() => { const d = document.querySelector('.editor-panel'), b = document.querySelector('.editor-statusbar'); const clipped = [...document.querySelectorAll('.editor-tabs button')].filter(x => x.getClientRects().length).filter(x => { const l = x.querySelector('.tab-label'); return l && parseFloat(getComputedStyle(l).opacity) > 0.5 && (x.scrollWidth > x.clientWidth + 1 || l.scrollWidth > l.clientWidth + 1 || x.getBoundingClientRect().width < l.scrollWidth + 20); }).map(x => x.textContent.trim()); return { open: d.classList.contains('is-open'), gap: Math.round(b.getBoundingClientRect().top - d.getBoundingClientRect().bottom), clipped }; })()`);
      check(dock.open, 'editor 228: the Properties drawer did not open on the landscape tablet');
      check(dock.gap >= -1, 'editor 228: the Properties drawer covers the status bar by ' + (-dock.gap) + ' px');
      check(!dock.clipped.length, 'editor 228: Properties tabs with their name cut: ' + JSON.stringify(dock.clipped));
    }
    if (await openEditor(768, 1024)) {
      await evaluate(`(f => { f.hidden = false; f.textContent = '⚠ Content runs off the slide'; })(document.querySelector('.status-overflow')); 1`); await sleep(300);
      const cut = await evaluate(`(s => ({ cut: s.scrollWidth > s.clientWidth + 1, text: s.textContent }))(document.querySelector('.status-slide'))`);
      check(!cut.cut, 'editor 228: the slide number in the status bar is cut by the warning beside it: ' + JSON.stringify(cut));
      const boxes = await evaluate(`[...document.querySelector('.editor-statusbar').children].filter(c => c.getClientRects().length).map(c => { const r = c.getBoundingClientRect(); return [c.className.toString().slice(0, 24), Math.round(r.left), Math.round(r.right)]; })`);
      check(boxes.every((b, i) => !i || b[1] >= boxes[i - 1][2] - 1), 'editor 228: status bar parts overlap on a tablet: ' + JSON.stringify(boxes));
      // a card of the numbers slide: its grip lies over no words, and a finger's drop outside the slide stays on the slide
      await evaluate(`document.querySelectorAll('.film-item')[4]?.click(); 1`); await sleep(900);
      const card = await middle(`[...document.querySelectorAll('.editor-canvas section.scene *')].find(e => e.children.length === 0 && /file to share/.test(e.textContent))`);
      if (!card) problems.push('editor 228: no card text on the numbers slide');
      else {
        await tap(card[0], card[1]); await sleep(500);
        await tap(card[0], card[1] + 60); await sleep(500);   // (the card itself: a press beside its words)
        const geo = await evaluate(`(() => { const m = document.querySelector('.editor-selection .editor-move'); if (!m || !m.getClientRects().length) return null; const M = m.getBoundingClientRect();
          const words = [...document.querySelectorAll('.editor-canvas section.scene *')].filter(e => e.children.length === 0 && e.textContent.trim() && e.getClientRects().length).filter(e => { const r = e.getBoundingClientRect(); return M.left < r.right - 1 && M.right > r.left + 1 && M.top < r.bottom - 1 && M.bottom > r.top + 1; }).map(e => e.textContent.trim().slice(0, 20));
          return { words, at: [M.x + M.width / 2, M.y + M.height / 2] }; })()`);
        if (geo) {
          check(!geo.words.length, 'editor 228: the move grip of a card in a grid covers words: ' + JSON.stringify(geo.words));
          const target = await evaluate(`(() => { const e = document.querySelector('.editor-selection'); const s = document.querySelector('.editor-canvas section.scene'); return e && s ? { selected: !!document.querySelector('.is-editor-selected'), stageBottom: Math.round(s.getBoundingClientRect().bottom) } : null; })()`);
          await touch('touchStart', [geo.at]);
          for (let i = 1; i <= 12; i++) { await touch('touchMove', [[geo.at[0], geo.at[1] + i * 40]]); await sleep(20); }
          await touch('touchEnd', []); await sleep(700);
          const after = await evaluate(`(() => { const s = document.querySelector('.editor-canvas section.scene').getBoundingClientRect(); const f = [...document.querySelectorAll('.editor-canvas section.scene .is-free')].map(e => e.getBoundingClientRect()).filter(r => r.width); return { overshoot: Math.max(0, ...f.map(r => Math.round(r.bottom - s.bottom))), free: f.length }; })()`);
          check(after.overshoot <= 1, 'editor 228: a card dragged by its grip off the bottom hangs off the slide by ' + after.overshoot + ' px (' + JSON.stringify(target) + ')');
        }
      }
    }
  });

  await part('editor229', 3, async () => {
    // ---- round 229 editor on a phone: + New slide shows ▶ Preview only on a layout that moves or clicks, the star is a small badge, and a tile keeps no strip under its name
    if (!await device(390, 844)) { problems.push('editor 229: the presentation did not start on a phone'); return; }
    await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
    await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-canvas, .editor')`, 10000);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(600);   // (a draft an earlier part left behind: discarded)
    if (!await waitFor(`!!document.querySelector('.editor-canvas, .editor')`, 10000)) { problems.push('editor 229: the editor did not open on a phone'); return; }
    await sleep(1500);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    await evaluate(`(b => b && b.click())(document.querySelector('[data-action="add-slide"]')); 1`);
    if (!await waitFor(`document.querySelectorAll('.layout-tile').length > 4`, 15000)) { problems.push('editor 229: + New slide did not show its layouts on a phone'); return; }
    await sleep(800);
    const tiles = await evaluate(`(() => { const visible = [...document.querySelectorAll('.layout-tile')].filter(t => t.getClientRects().length);
      const shown = (tile, selector) => { const e = tile.querySelector(selector); return !!e && getComputedStyle(e).display !== 'none'; };
      const still = visible.filter(t => !t.classList.contains('is-animated')), moving = visible.filter(t => t.classList.contains('is-animated'));
      const star = visible[0].querySelector('.layout-fav').getBoundingClientRect();
      return { still: still.length, moving: moving.length, stillWithPlay: still.filter(t => shown(t, '.layout-preview-pill')).length, movingWithoutPlay: moving.filter(t => !shown(t, '.layout-preview-pill')).length,
        strip: parseFloat(getComputedStyle(visible[0].querySelector(':scope > button')).paddingBottom), star: Math.round(star.width) }; })()`);
    check(tiles.still > 0 && tiles.stillWithPlay === 0, 'editor 229: ' + tiles.stillWithPlay + ' of ' + tiles.still + ' still layouts show ▶ Preview on a phone');
    check(tiles.movingWithoutPlay === 0, 'editor 229: ' + tiles.movingWithoutPlay + ' layouts that move show no ▶ Preview on a phone');
    check(tiles.strip <= 12, 'editor 229: a phone tile keeps ' + tiles.strip + ' px under its name');
    check(tiles.star <= 32, 'editor 229: the star badge on a phone tile is ' + tiles.star + ' px wide');
  });


  await part('presenter229', 3, async () => {
  // ---- round 229: the phone presenter's More sheet in Dutch keeps each label whole (the status word sits on a second line); the notes row's size button shows an icon, not a bare rectangle
  if (!await device(390, 844, '?lang=nl')) { problems.push('phone presenter 229: the presentation did not start'); return; }
  await evaluate(`document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
  const icon = await evaluate(`!!document.querySelector('.presenter-notes-label .presenter-preview-size svg')`);
  check(icon, 'phone presenter 229: the notes row size button has no icon');
  await evaluate(`document.querySelector('.presenter-tools button[aria-controls="presenterMorePanel"]')?.click(); 1`); await sleep(700);
  const rows = await evaluate(`[...document.querySelectorAll('.presenter-more-status')].filter(n => n.getClientRects().length).map(n => { const b = n.closest('button'), label = b.querySelector(':scope > span'), a = label.getBoundingClientRect(), c = n.getBoundingClientRect(); return { name: label.textContent.trim(), cut: label.scrollWidth > label.clientWidth + 1, below: c.top >= a.bottom - 1 }; })`);
  check(rows.length >= 3, 'phone presenter 229: the More sheet shows ' + rows.length + ' status words (3 expected: White screen, Connect, Voice)');
  check(rows.every(row => !row.cut && row.below), 'phone presenter 229: a status word squeezes its label: ' + JSON.stringify(rows.filter(row => row.cut || !row.below)));
  });

  await part('final229', 1, async () => {
  // ---- Round 229 final: a part held back for its click stays out of the phone words (the stage is aria-hidden there), and shows once its click has come
  if (!await device(390, 844, '#captions')) { problems.push('phone final 229: the presentation did not start'); return; }
  await sleep(1500);
  const stageHidden = await evaluate(`document.getElementById('stage').getAttribute('aria-hidden') === 'true' || !!document.querySelector('#stage > section.scene.is-active [data-phone-aria]')`);
  const before = await evaluate(`(document.querySelector('.phone-text') || { innerText: '' }).innerText`);
  check(stageHidden && /Live captions|speak/i.test(before), 'phone final 229: no words, or the stage is not hidden from a screen reader: ' + before.slice(0, 80));
  check(!/Bienvenue|Welkom/.test(before), 'phone final 229: a chat bubble held back for click 3 is already in the phone words');
  });

  await part('presenter230', 5, async () => {
  // ---- Round 230 deferred: on a phone (390x844, 844x390) and a tablet (768x1024) a tap on Next, Start and opening an extra window move and resize nothing in the presenter view;
  //      the Extra windows chip is in the kept row and its Controls panel opens inside the screen over the column
  const frameNames = ['.presenter-view', '.presenter-main', '.presenter-notes-pane', '.presenter-notes', '.presenter-side', '.presenter-head', '.presenter-next-row', '.presenter-next-head', '.presenter-top', '.presenter-setup-slot', '.presenter-speaker', '.presenter-controls', '.presenter-tools'];
  const frame = () => evaluate(`JSON.stringify(${JSON.stringify(frameNames)}.map(s => { const e = document.querySelector(s); if (!e || !e.getClientRects().length) return s + ' none'; const r = e.getBoundingClientRect(); return [s, Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height)].join(' '); }))`).then(JSON.parse);
  const moves = (a, b) => a.map((line, i) => line === b[i] ? '' : line + ' -> ' + b[i].split(' ').slice(1).join(' ')).filter(Boolean);
  for (const [w, h] of [[390, 844], [844, 390], [768, 1024]]) {
    if (!await device(w, h)) { problems.push(`phone presenter 230 ${w}x${h}: the presentation did not start`); continue; }
    await evaluate(`try { localStorage.clear(); } catch (e) {} document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
    if (!await evaluate(`!!document.querySelector('.presenter-tools') && document.querySelector('.presenter-tools').getClientRects().length > 0`)) { problems.push(`phone presenter 230 ${w}x${h}: the presenter view did not open`); continue; }
    const resting = await frame();
    const next = await evaluate(`(e => { const r = e && e.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })(document.querySelector('.presenter-phone-next, .presenter-nav-next'))`);
    if (next) await tap(next[0], next[1]);
    await sleep(700);
    const afterSlide = await frame();
    check(!moves(resting, afterSlide).length, `phone presenter 230 ${w}x${h}: a tap on Next moved or resized ` + moves(resting, afterSlide).slice(0, 3).join(' | '));
    await evaluate(`document.querySelector('.presenter-pause')?.click(); 1`); await sleep(900);
    const afterStart = await frame();
    check(!moves(afterSlide, afterStart).length, `phone presenter 230 ${w}x${h}: Start moved or resized ` + moves(afterSlide, afterStart).slice(0, 3).join(' | '));
    const known = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
    await evaluate(`document.querySelector('.presenter-more, .presenter-tools button[aria-controls="presenterMorePanel"]')?.click(); 1`); await sleep(500);
    await evaluate(`[...document.querySelectorAll('#presenterMorePanel button')].find(b => /Connect/.test(b.textContent))?.click(); 1`); await sleep(800);
    await call('Runtime.evaluate', { userGesture: true, expression: `(b => { if (!b) return; const d = b.closest('details'); if (d) d.open = true; b.click(); })(document.querySelector('[data-connect-run="prompter"]')); 1` }); await sleep(2500);
    await evaluate(`document.querySelector('.connect-hub .close-x')?.click(); 1`); await sleep(700);
    const afterWindow = await frame();
    check(!moves(afterStart, afterWindow).length, `phone presenter 230 ${w}x${h}: opening the teleprompter window moved or resized ` + moves(afterStart, afterWindow).slice(0, 3).join(' | '));
    const chip = await evaluate(`(c => { const b = c && c.querySelector('.presenter-windows-toggle'), r = b && b.getBoundingClientRect(); return { shown: !!c && c.getClientRects().length > 0, tall: !!r && r.height >= 30, inside: !!r && r.right <= innerWidth && r.bottom <= innerHeight }; })(document.querySelector('.presenter-state[data-state="windows"]'))`);
    check(chip.shown && chip.tall && chip.inside, `phone presenter 230 ${w}x${h}: the Extra windows chip is not on screen with a finger-size Controls button ` + JSON.stringify(chip));
    const at = await evaluate(`(b => { const r = b && b.getBoundingClientRect(); return r && r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; })(document.querySelector('.presenter-windows-toggle'))`);
    if (at) {
      await tap(at[0], at[1]); await sleep(500);
      const pop = await evaluate(`(p => { const r = p.getBoundingClientRect(); return { open: !p.hidden && r.width > 0, inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 }; })(document.querySelector('.presenter-window-pop'))`);
      check(pop.open && pop.inside, `phone presenter 230 ${w}x${h}: the Controls panel of the extra windows does not open inside the screen ` + JSON.stringify(pop));
    }
    for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !known.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {});
  }
  });

  await part('phone230', 1, async () => {
  // ---- Round 230: the swipe hint stays off a lying phone's answer strip; a tap on a quiz card of a tablet does nothing; Bookmark names the slide's heading; the reading view swipes; My notes buttons keep one row
  if (!await device(844, 390, '#quiz')) { problems.push('phone 230: the lying phone did not start'); return; }
  await evaluate(`localStorage.clear(); sessionStorage.clear(); addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);   // (a part before may have presented in this tab, and a reloaded presenting window opens its presenter view again on purpose: the place it keeps on the way out is dropped too)
  await call('Page.reload', {});
  await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active')`, 30000);
  await sleep(2800);   // (the hint is due 1.8 s after the load)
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

  await part('layout233', 1, async () => {
  // ---- Round 233: no sideways scroll at 320 and 390 px (WCAG 1.4.10): the editor's top bar, status bar and Properties sheet fit the screen; the presenter view at 320 px keeps a focused control clear of the sticky tools (2.4.11),
  //      the notes box is named by an English element (also in a Dutch deck), and the audience-window button is 24 px high (2.5.8)
  for (const [w, h] of [[390, 844], [320, 640]]) {
    if (!await device(w, h)) { problems.push(`layout 233 ${w}x${h}: the presentation did not start`); continue; }
    await evaluate(`try { localStorage.clear(); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
    await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-canvas')`, 10000);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(600);   // (a draft the part before left behind: discarded)
    if (!await waitFor(`!!document.querySelector('.editor-canvas')`, 10000)) { problems.push(`layout 233 ${w}x${h}: the editor did not open: ` + await evaluate(`JSON.stringify({ url: location.href.slice(-60), btn: !!document.getElementById('btnEditor'), dialogs: [...document.querySelectorAll('dialog[open], [role=dialog]')].filter(d => d.getClientRects().length).map(d => d.className).slice(0, 3), presenter: !!document.querySelector('.presenter-view:not([hidden])'), body: document.body.className.slice(0, 120), deck: document.querySelector('#deck').className.slice(0, 160) })`)); continue; }
    await sleep(1500);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    const fit = () => evaluate(`(() => { const vw = innerWidth, out = [...document.querySelectorAll('.editor-bar *, .editor-statusbar *, .editor-panel.is-open *')].filter(e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && !e.closest('.gallery-demo, .editor-thumb')).filter(e => { const r = e.getBoundingClientRect(); return r.right > vw + 0.5 || r.left < -0.5; }).map(e => (e.className.baseVal === undefined ? e.className : e.tagName) + ' ' + Math.round(e.getBoundingClientRect().left) + '-' + Math.round(e.getBoundingClientRect().right)).slice(0, 5);
      const box = s => { const e = document.querySelector(s); return e && e.scrollWidth > e.clientWidth + 1 ? s + ' ' + e.scrollWidth + '>' + e.clientWidth : ''; };
      return { out, scrolls: [box('.editor-bar'), box('.editor-statusbar'), box('.editor-panel.is-open .editor-tabs')].filter(Boolean), page: document.documentElement.scrollWidth > vw }; })()`);
    let seen = await fit();
    check(!seen.out.length && !seen.scrolls.length && !seen.page, `layout 233 ${w}x${h}: the editor runs past the screen edge ` + JSON.stringify(seen));
    check(await evaluate(`![...document.querySelectorAll('.editor-statusbar .editor-zoom > .status-group')].some(g => g.getClientRects().length)`), `layout 233 ${w}x${h}: the zoom buttons still take room on a phone (it pinches)`);
    await tapOn('.editor-compact-panel'); await sleep(1000);
    seen = await fit();
    check(!seen.out.length && !seen.scrolls.length && !seen.page, `layout 233 ${w}x${h}: the Properties sheet runs past the screen edge ` + JSON.stringify(seen));
    await tapOn('.editor-compact-panel'); await sleep(500);
    await tapOn('.editor-form-switch'); await sleep(700);   // (the slide view too: the Pan button joins the status bar)
    seen = await fit();
    check(!seen.out.length && !seen.scrolls.length && !seen.page, `layout 233 ${w}x${h}: the editor's slide view runs past the screen edge ` + JSON.stringify(seen));
  }
  for (const lang of ['', '?lang=nl']) {
    if (!await device(320, 640, lang)) { problems.push(`layout 233 presenter ${lang}: the presentation did not start`); continue; }
    await evaluate(`try { localStorage.clear(); } catch (e) {} document.getElementById('btnPresenter')?.click(); 1`); await sleep(1500);
    if (!await evaluate(`!!document.querySelector('.presenter-tools') && document.querySelector('.presenter-tools').getClientRects().length > 0`)) { problems.push(`layout 233 presenter ${lang}: the presenter view did not open`); continue; }
    const notes = await evaluate(`(n => { const l = n && n.getAttribute('aria-labelledby'), t = l && document.getElementById(l); return { own: n && n.hasAttribute('aria-label'), name: t ? t.textContent : '', lang: t && t.closest('[lang]') ? t.closest('[lang]').getAttribute('lang') : '' }; })(document.querySelector('.presenter-notes'))`);
    check(notes.name === 'Notes text' && notes.lang === 'en', `layout 233 presenter ${lang}: the notes box is not named by an English element ` + JSON.stringify(notes));
    if (lang) continue;
    await evaluate(`(slot => { const line = document.createElement('div'); line.className = 'presenter-solo-hint'; line.innerHTML = '<span>x</span><button type="button">Open audience window</button>'; slot.appendChild(line); })(document.querySelector('.presenter-setup-slot'))`); await sleep(200);
    const height = await evaluate(`document.querySelector('.presenter-solo-hint > button').getBoundingClientRect().height`);
    check(height >= 24, `layout 233 presenter: the Open audience window button is ${height} px high (24 needed)`);
    await evaluate(`document.querySelector('.presenter-solo-hint')?.remove(); 1`);
    // Tab brings the focus to the Set up button: it must not lie under the sticky tools
    await evaluate(`window.scrollTo(0, 0); for (const e of document.querySelectorAll('.deck, .presenter-view, .presenter-main, .presenter-side, .presenter-notes')) e.scrollTop = 0; document.querySelector('.presenter-setup-open')?.focus(); 1`); await sleep(500);
    const at = await evaluate(`(() => { const n = document.querySelector('.presenter-setup-open'); if (!n || !n.getClientRects().length) return null; const r = n.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return { rect: [r.x, r.y, r.width, r.height].map(Math.round), covered: !(hit === n || n.contains(hit)) && (hit && (hit.closest('button') ? hit.closest('button').className : hit.className)) }; })()`);
    check(at && !at.covered, `layout 233 presenter: the focused Set up button lies under another control ` + JSON.stringify(at));
  }
  });

  await part('phone234', 1, async () => {
  // ---- Round 234: a tap on the slide picture of a phone never moves the talk (it opens the slide full screen: pinch zooms, a swipe down closes); the words panel is a keyboard stop and its tables never send the browser back;
  //      the lying remote fits its screen in two columns; the remote's pair screen leads with the laptop step; its English lines say lang="en" in a French deck; the reading view's menu button is 44 px and its page a keyboard stop
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);   // (a part before may have left the presenter view open in this tab, and the presenting page writes its place again as it leaves: ours clears after it)
  if (!await device(390, 844, '#quiz')) { problems.push('phone 234: the phone did not start'); return; }
  const slideAt = async () => (await index()) + ':' + await evaluate(`document.getElementById('slideCounter').textContent`);
  const wasAt = await slideAt();
  for (const where of ['.quiz-answers > *', '.hero, .content, .scene.is-active']) {   // (a quiz card, then the picture's own edge)
    const at = await middle(`document.querySelector('#stage .scene.is-active ${where.includes('quiz') ? where : ''}') || document.querySelector('#stage .scene.is-active')`);
    if (!at) continue;
    await tap(at[0], at[1]); await sleep(500);
    check(await slideAt() === wasAt, 'phone 234: a tap on the slide picture moved the slide (' + wasAt + ' to ' + await slideAt() + ')');
    const opened = await waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000);   // (the view builds a moment after the tap)
    check(opened, 'phone 234: a tap on the slide picture did not open it full screen');
    if (!opened) continue;
    if (where.includes('quiz')) {
      const pinchFrom = () => evaluate(`document.querySelector('.psv-stage').style.transform`);
      const before = await pinchFrom();
      await touch('touchStart', [[150, 420], [240, 420]]);
      for (let i = 1; i <= 8; i++) { await touch('touchMove', [[150 - i * 10, 420], [240 + i * 10, 420]]); await sleep(16); }
      await touch('touchEnd', []); await sleep(300);
      check(await pinchFrom() !== before && await evaluate(`document.querySelector('.phone-slide-view').classList.contains('is-zoomed')`), 'phone 234: a pinch does not zoom the full-screen slide');
      await touch('touchStart', [[195, 700]]); await touch('touchEnd', []); await sleep(80); await touch('touchStart', [[195, 700]]); await touch('touchEnd', []); await sleep(500);   // (a double tap fits it again)
      check(await evaluate(`!document.querySelector('.phone-slide-view').classList.contains('is-zoomed')`), 'phone 234: a double tap does not fit the full-screen slide');
    }
    if (where.includes('quiz')) {   // (round 242: upright, a swipe down closes; turned, swipes go along the slide and the Close button closes)
      if (await evaluate(`document.querySelector('.phone-slide-view').classList.contains('is-turned')`)) { const turn = await middle(`document.querySelector('.psv-turn')`); await tap(turn[0], turn[1]); await sleep(300); }
      check(await evaluate(`!document.querySelector('.phone-slide-view').classList.contains('is-turned')`), 'phone 234: the Turn button does not put the full-screen slide upright');
      await swipe(195, 300, 195, 520); await sleep(300);
      check(await evaluate(`!document.querySelector('.phone-slide-view')`), 'phone 234: a swipe down does not close the upright full-screen slide');
    } else {
      const close = await middle(`document.querySelector('.psv-close')`); await tap(close[0], close[1]); await sleep(300);
      check(await evaluate(`!document.querySelector('.phone-slide-view')`), 'phone 234: the Close button does not close the full-screen slide');
    }
    check(await slideAt() === wasAt, 'phone 234: closing the full-screen slide moved the talk');
  }
  { const box = await evaluate(`(b => ({ tab: b.tabIndex, label: b.getAttribute('aria-label') }))(document.querySelector('.phone-text'))`);
    check(box.tab === 0 && box.label, 'phone 234: the words panel is no keyboard stop ' + JSON.stringify(box));
    const contain = await evaluate(`(() => { const w = document.createElement('div'); w.className = 'rv-table'; document.querySelector('.phone-text').appendChild(w); const v = getComputedStyle(w).overscrollBehaviorX; w.remove(); return v; })()`);
    check(contain === 'contain', 'phone 234: a table of the words panel lets a back swipe leave the page (' + contain + ')'); }
  // the lying remote: every button inside the screen, with the pointer on
  if (await device(844, 390, '?view=remote&lang=fr')) {
    const pair = await evaluate(`(() => { const e = document.querySelector('.remote-page'); const order = [...e.querySelectorAll('[data-screen="pair"] > *')].map(n => n.className || n.tagName); return { order, resize: getComputedStyle(e.querySelector('textarea')).resize, summary: e.querySelector('.remote-paste summary').textContent }; })()`);
    check(pair.order.indexOf('remote-note remote-laptop-step') > -1 && pair.order.indexOf('remote-note remote-laptop-step') < pair.order.indexOf('remote-scan remote-big'), 'phone 234: the remote pair screen does not lead with the laptop step ' + JSON.stringify(pair.order));
    check(pair.resize === 'none', 'phone 234: the pair screen textarea can be resized'); check(/^Type or paste the laptop/.test(pair.summary), 'phone 234: the pair screen summary says ' + pair.summary);
    const langs = await evaluate(`['.remote-steps', '.remote-status', '.remote-count'].map(s => (n => n && n.closest('[lang]') ? n.closest('[lang]').lang : 'none')(document.querySelector(s)))`);
    check(langs.every(l => l === 'en'), 'phone 234: the remote\'s English lines carry lang ' + JSON.stringify(langs));
    await evaluate(`document.querySelectorAll('.remote-page section').forEach(s => { s.hidden = s.dataset.screen !== 'pad'; }); document.querySelector('.remote-pointer').hidden = false; 1`); await sleep(400);
    const out = await evaluate(`[...document.querySelectorAll('.remote-page [data-screen="pad"] :is(button, select, .remote-pointer, .remote-notes)')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return { n: e.className || e.tagName, r: Math.round(r.right), b: Math.round(r.bottom), t: Math.round(r.top), l: Math.round(r.left) }; }).filter(r => r.r > innerWidth || r.b > innerHeight || r.t < 0 || r.l < 0)`);
    check(!out.length, 'phone 234: the lying remote runs past the screen ' + JSON.stringify(out));
    const spill = await evaluate(`document.querySelector('.remote-page').scrollHeight > document.querySelector('.remote-page').clientHeight + 1`);
    check(!spill, 'phone 234: the lying remote scrolls');
    const notes = await middle(`document.querySelector('.remote-notes')`);
    if (notes) await swipe(notes[0] + 100, notes[1], notes[0] - 100, notes[1]);   // (no channel here: the swipe asks nothing and breaks nothing)
  } else problems.push('phone 234: the remote page did not start');
  // the reading view
  if (await device(390, 844, '?view=reading#numbers')) {
    await waitFor(`!!document.querySelector('.rv-page') && !!document.querySelector('.rv-look > summary') && !!document.querySelector('.rv-pill')`, 10000);   // (the reading view draws a moment after the page starts)
    const rv = await evaluate(`({ summary: document.querySelector('.rv-look > summary').getBoundingClientRect().height, tab: document.querySelector('.rv-page').tabIndex })`);
    check(rv.summary >= 44, 'phone 234: the reading view menu button is ' + rv.summary + ' px high');
    check(rv.tab === 0, 'phone 234: the reading view page is no keyboard stop');
    check(await evaluate(`(p => !!p && p.hidden && getComputedStyle(p).display === 'none')(document.querySelector('.rv-pill'))`), 'phone 234: the reading view\'s live pill is missing or shows without a talk behind it');   // (the pill's own states: tests/phone234.test.mjs)
  } else problems.push('phone 234: the reading view did not start');
  });

  await part('phone237', 1, async () => {
  // ---- Round 237: one edge rule for the picture and the words; the full-screen slide: edges, Esc after a tap, no ring after a touch, no keyboard hint, a text equivalent, lang; the paused reading view follows its talk version
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const stepAt = () => evaluate(`document.getElementById('slideCounter').textContent`);
  if (!await device(390, 844, '#numbers')) { problems.push('phone 237: the phone did not start'); return; }
  // D2: a tap 8 px from the left edge goes the same way on the picture and on the words
  { const start = await index();
    await tap(8, 120); const onPicture = await index();
    await goTo('numbers', 300);
    const words = await evaluate(`(r => r ? Math.round(r.top + 40) : 0)(document.querySelector('.phone-text') && document.querySelector('.phone-text').getBoundingClientRect())`);
    await tap(8, words || 500); const onWords = await index();
    check(onPicture === start - 1 && onWords === start - 1, 'phone 237: edge taps differ: picture ' + (onPicture - start) + ', words ' + (onWords - start) + ' (both should be -1)'); }
  // D3: the full-screen slide
  await goTo('title', 300);
  await tap(195, 120); await sleep(500);
  const opened = await waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000);
  check(opened, 'phone 237: a tap on the picture did not open the full-screen slide');
  if (opened) {
    const info = await evaluate(`(v => { const close = v.querySelector('.psv-close'), cs = getComputedStyle(close), words = v.querySelector('#psvWords'); return { ring: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0, keys: [...v.querySelectorAll('.on-keys')].filter(e => getComputedStyle(e).display !== 'none').length, words: words ? words.textContent.length : 0, lang: v.querySelector('.psv-stage').lang, wordsLang: words ? words.lang : '', root: document.documentElement.lang, turned: v.classList.contains('is-turned'), described: v.getAttribute('aria-describedby') }; })(document.querySelector('.phone-slide-view'))`);
    check(!info.ring, 'phone 237: the Close button shows a focus ring after a touch open');
    check(info.keys === 0, 'phone 237: a keyboard hint shows in the full-screen slide (' + info.keys + ')');
    check(info.words > 5 && info.described === 'psvWords', 'phone 237: the full-screen slide has no text equivalent ' + JSON.stringify(info));
    check(info.lang && info.lang === info.root && info.wordsLang === info.root, 'phone 237: the still has no lang ' + JSON.stringify(info));
    check(info.turned, 'phone 237: the slide did not open turned to fill the upright screen');
    const size = await evaluate(`(r => ({ w: Math.round(r.width), h: Math.round(r.height) }))(document.querySelector('.psv-stage').getBoundingClientRect())`);
    check(size.w <= 390 && size.h > 600 && size.h <= 844, 'phone 237: the turned slide does not fill the screen ' + JSON.stringify(size));
    await tap(195, 422); await sleep(300);   // (a tap on the slide moves the focus off the Close button)
    await key('Escape', 'Escape', 27); await sleep(400);
    check(await evaluate(`!document.querySelector('.phone-slide-view')`), 'phone 237: Esc after a tap on the slide does not close it');
  }
  await goTo('numbers', 300);
  await tap(195, 120); await sleep(500);
  if (await waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000)) {
    const before = await index(), nameIn = () => evaluate(`document.querySelector('.psv-stage .scene') ? document.querySelector('.psv-stage .scene').dataset.name : ''`), live = () => evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
    await tap(195, 740); await sleep(500);   // (the turned slide's right end is the screen's foot: on; round 241: the outer 24 px are the system's, the zone is a quarter of the slide)
    check(await index() === before + 1 && await evaluate(`!!document.querySelector('.phone-slide-view')`) && await nameIn() === await live(), 'phone 237: an edge tap in the full-screen slide does not go on and show the new slide');
    await tap(195, 50); await sleep(500);   // (the left end, the screen's head, in the margin above the slide: back)
    check(await index() === before && await evaluate(`!!document.querySelector('.phone-slide-view')`) && await nameIn() === await live(), 'phone 237: an edge tap in the full-screen slide does not go back and show the slide');
    await swipe(195, 520, 195, 300); await sleep(500);   // (round 242: on the turned slide the screen's up is the slide's left-to-right: on, and the view stays)
    check(await index() === before + 1 && await evaluate(`!!document.querySelector('.phone-slide-view')`) && await nameIn() === await live(), 'phone 237: a swipe up on the turned slide does not go on and show the new slide');
    check(await evaluate(`/Close/.test(document.querySelector('.psv-hint').textContent)`), 'phone 237: the turned slide\'s hint does not say how to close it');
    const close = await middle(`document.querySelector('.psv-close')`); await tap(close[0], close[1]); await sleep(300);
    check(await evaluate(`!document.querySelector('.phone-slide-view')`) && await index() === before + 1, 'phone 237: the Close button does not close the turned slide, or closing moved the talk');
  } else problems.push('phone 237: the full-screen slide did not open on the numbers slide');
  // D4: the reading view, paused, steps through the talk version (title, what-if, cockpit, ...), not the file order
  if (await device(390, 844, '?view=reading&route=v-5min#title')) {
    await waitFor(`!!document.querySelector('.rv-page') && !!document.querySelector('.rv-next')`, 10000);
    const shown = () => evaluate(`document.querySelector('.rv-page').getAttribute('data-slide')`);
    const route = ['title', 'what-if', 'cockpit', 'captions'];
    const seen = [await shown()];
    for (let i = 0; i < 3; i++) { await evaluate(`document.querySelector('.rv-next').click()`); await sleep(500); seen.push(await shown()); }
    check(JSON.stringify(seen) === JSON.stringify(route), 'phone 237: the reading view\'s Next left the talk version ' + JSON.stringify(seen));
    const back = [];
    for (let i = 0; i < 3; i++) { await evaluate(`document.querySelector('.rv-previous').click()`); await sleep(500); back.push(await shown()); }
    check(JSON.stringify(back) === JSON.stringify(['cockpit', 'what-if', 'title']), 'phone 237: the reading view\'s Previous left the talk version ' + JSON.stringify(back));
  } else problems.push('phone 237: the reading view did not start');
  });

  await part('phone241', 5, async () => {
  // ---- Round 241 (SH1): the full-screen slide of a phone and a tablet: end zones of a quarter of the visible slide (at least 64 px) through the margins, never the outer 24 px,
  //      a chevron in each zone clear of the hint, a swipe sideways on the screen goes on or back, a click step says its new words in the slides' language, Esc closes
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const viewOpen = () => evaluate(`!!document.querySelector('.phone-slide-view')`);
  const shownIn = () => evaluate(`(s => s ? s.dataset.name : '')(document.querySelector('.psv-stage .scene'))`);
  const live = () => evaluate(`document.querySelector('#stage > section.scene.is-active').dataset.name`);
  const stepNow = () => evaluate(`(document.getElementById('slideCounter')?.textContent || '').trim()`);
  const ends = () => evaluate(`(v => { if (!v) return null; const t = v.classList.contains('is-turned'), L = t ? v.clientHeight : v.clientWidth, A = t ? v.clientWidth : v.clientHeight, size = 1600 * Math.min(L / 1600, A / 900), from = (L - size) / 2; return { turned: t, L, A, from, to: from + size, zone: Math.max(64, size / 4) }; })(document.querySelector('.phone-slide-view'))`);   // (the slide's own left-to-right line on the screen)
  /** A screen point at `along` px on the slide's own left-to-right line, in the middle across it. */
  const pointAt = (e, along) => e.turned ? [e.A / 2, along] : [along, e.A / 2];
  const openView = async () => { const at = await middle(`document.querySelector('#stage .scene.is-active')`); if (at) await tap(at[0], Math.min(at[1], 140)); return waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000); };
  for (const [w, h] of [[390, 844], [768, 1024]]) {
    const label = 'phone 241 ' + w + 'x' + h;
    if (!await device(w, h, '?lang=nl#process')) { problems.push(label + ': the page did not start'); continue; }
    if (!await openView()) { problems.push(label + ': the full-screen slide did not open'); continue; }
    const e = await ends();
    check(e && e.turned, label + ': the slide did not open turned ' + JSON.stringify(e));
    // the chevrons: two, each in its zone, never in the outer 24 px, never on the hint
    const marks = await evaluate(`(() => { const v = document.querySelector('.phone-slide-view'), hint = v.querySelector('.psv-hint').getBoundingClientRect(); return [...v.querySelectorAll('.psv-chevron')].map(c => { const r = c.getBoundingClientRect(); return { back: c.classList.contains('is-back'), label: c.getAttribute('aria-label'), x: r.x + r.width / 2, y: r.y + r.height / 2, r: [r.left, r.top, r.right, r.bottom], onHint: !(r.right < hint.left || r.left > hint.right || r.bottom < hint.top || r.top > hint.bottom), shown: getComputedStyle(c).display !== 'none' && r.width > 0 }; }); })()`);
    check(marks.length === 2 && marks.every(m => m.shown && m.label && !m.onHint), label + ': the chevrons are missing or lie on the hint ' + JSON.stringify(marks));
    for (const m of marks) {
      const along = e.turned ? m.y : m.x;
      const inZone = m.back ? along >= 24 && along <= e.from + e.zone : along >= e.to - e.zone && along <= e.L - 24;
      check(inZone && m.r.every((v, i) => (i % 2 ? v >= 0 && v <= h : v >= 0 && v <= w)), label + ': a chevron is outside its end zone or the screen ' + JSON.stringify({ m, e }));
    }
    const hintPad = await evaluate(`parseFloat(getComputedStyle(document.querySelector('.psv-hint')).paddingLeft)`);
    check(hintPad >= 16, label + ': the hint has no side padding (' + hintPad + ')');
    // a tap on the visible slide inside the on zone: on, and the view shows the new place; its words are said in Dutch
    const start = await stepNow();
    await tap(...pointAt(e, e.to - e.zone * 0.5)); await sleep(500);
    check(await stepNow() !== start && await viewOpen() && await shownIn() === await live(), label + ': a tap in the on zone of the slide did not go on ' + JSON.stringify([start, await stepNow()]));
    await sleep(300);
    const said = await evaluate(`(r => r ? { text: r.textContent, lang: (r.closest('[lang]') || document.documentElement).lang, english: [...r.querySelectorAll('[lang="en"]')].map(s => s.textContent) } : null)(document.getElementById('srAnnouncer'))`);
    check(said && /Druk|Tik|Kies|Typ/.test(said.text) && said.lang === 'nl', label + ': a click step in the full-screen slide did not say its new words in Dutch ' + JSON.stringify(said));
    // a tap in the back zone: back
    const atStep = await stepNow();
    await tap(...pointAt(e, Math.max(30, e.from + e.zone * 0.5))); await sleep(500);
    check(await stepNow() !== atStep && await viewOpen(), label + ': a tap in the back zone of the slide did not go back');
    // the margin beyond the slide's end counts (a phone: the turned slide leaves a margin at the head and foot), the outer 24 px never do
    if (e.from > 40) {
      const before = await stepNow();
      await tap(...pointAt(e, e.L - (24 + e.from) / 2)); await sleep(500);
      check(await stepNow() !== before, label + ': a tap in the margin beyond the slide\'s right end did not go on');
      const after = await stepNow();
      await tap(...pointAt(e, (24 + e.from) / 2)); await sleep(500);
      check(await stepNow() !== after, label + ': a tap in the margin beyond the slide\'s left end did not go back');
    }
    { const before = await stepNow();
      await tap(...pointAt(e, 10)); await sleep(500);
      await tap(...pointAt(e, e.L - 10)); await sleep(500);
      check(await stepNow() === before && await viewOpen(), label + ': a tap in the outer 24 px (the system\'s gesture strip) moved the talk'); }
    { const before = await stepNow();
      await tap(...pointAt(e, e.L / 2)); await sleep(500);
      check(await stepNow() === before, label + ': a tap in the middle of the slide moved the talk'); }
    // a swipe sideways on the screen: to the left goes on, to the right goes back (whichever way the slide is turned)
    { const before = await stepNow();
      await (e.turned ? swipe(w / 2, h * 0.75, w / 2, h * 0.25) : swipe(w * 0.75, h / 2, w * 0.25, h / 2)); await sleep(400);   // (r242: a turned slide reads the swipe along its own line, which runs down the screen)
      const on = await stepNow();
      check(on !== before && await viewOpen() && await shownIn() === await live(), label + ': a swipe to the left did not go on ' + JSON.stringify([before, on]));
      await (e.turned ? swipe(w / 2, h * 0.25, w / 2, h * 0.75) : swipe(w * 0.25, h / 2, w * 0.75, h / 2)); await sleep(400);
      check(await stepNow() === before && await viewOpen(), label + ': a swipe to the right did not go back ' + JSON.stringify([before, await stepNow()])); }
    // a chevron press goes on
    { const before = await stepNow();
      await tapOn('.phone-slide-view .psv-chevron.is-on'); await sleep(400);
      check(await stepNow() !== before && await viewOpen(), label + ': the on chevron did not go on'); }
    // Esc closes
    await tap(...pointAt(e, e.L / 2)); await sleep(300);
    await key('Escape', 'Escape', 27); await sleep(400);
    check(!await viewOpen(), label + ': Esc does not close the full-screen slide');
  }
  });

  await part('whatif241', 1, async () => {
  // ---- Round 241 final (PR11): a what-if on a phone held upright plays in the words: its slider and presets there move the slide's own, and no "turn your screen" for it
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  if (!await device(390, 844, '#what-if')) { problems.push('what-if 241: the page did not start'); return; }
  await settle(800);
  const parts = await evaluate(`(b => b && { range: !!b.querySelector('.phone-whatif input[type=range]'), chips: b.querySelectorAll('.phone-whatif-chips button').length, rotate: !!b.querySelector('.phone-rotate'), high: Math.round((b.querySelector('.phone-whatif input') || { getBoundingClientRect: () => ({ height: 0 }) }).getBoundingClientRect().height) })(document.querySelector('.phone-text'))`);
  check(parts && parts.range && parts.chips > 0 && parts.high >= 44, 'what-if 241: the words of an upright phone have no finger-sized slider and presets ' + JSON.stringify(parts));
  const slideValue = () => evaluate(`document.querySelector('#stage .scene.is-active .fx-what-if .wi-controls input[type=range]').value`);
  const before = await slideValue();
  await evaluate(`(i => { i.value = String(Number(i.max)); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); })(document.querySelector('.phone-whatif input')); 1`); await sleep(600);
  const moved = await slideValue();
  check(moved !== before && moved === await evaluate(`document.querySelector('#stage .scene.is-active .fx-what-if .wi-controls input[type=range]').max`), 'what-if 241: the slider in the words did not move the slide\'s (' + before + ' -> ' + moved + ')');
  check(await evaluate(`(i => !!i && i.value === document.querySelector('#stage .scene.is-active .fx-what-if .wi-controls input[type=range]').value)(document.querySelector('.phone-whatif input'))`), 'what-if 241: the words\' slider does not show the slide\'s place after the redraw');
  const chipAt = await evaluate(`[...document.querySelectorAll('.phone-whatif-chips button')].findIndex(b => b.getAttribute('aria-pressed') !== 'true')`);
  if (chipAt >= 0) {
    const at = await middle(`document.querySelectorAll('.phone-whatif-chips button')[${chipAt}]`);
    await tap(at[0], at[1]); await sleep(600);
    const after = await evaluate(`({ pressed: document.querySelectorAll('.phone-whatif-chips button')[${chipAt}]?.getAttribute('aria-pressed'), slide: [...document.querySelectorAll('#stage .scene.is-active .fx-what-if .wi-chips button')].filter(b => b.getAttribute('aria-pressed') === 'true').length, live: (document.querySelector('#stage .scene.is-active') || {}).dataset?.name })`);
    check(after.pressed === 'true' && after.slide === 1 && after.live === 'what-if', 'what-if 241: a tap on a preset in the words did not set the slide\'s preset (or moved on) ' + JSON.stringify(after));
  } else problems.push('what-if 241: no preset to tap');
  });

  await part('phone242', 5, async () => {
  // ---- Round 242 (phone): the what-if in the words keeps its arrow keys and says things once; the full-screen slide reads swipes along its own line, keeps its chevrons off the words, gives the focus back,
  //      keeps its arrow keys; the miniature's what-if controls are out of reach; a tap on the rest of a touch-played slide opens it
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const stepNow = () => evaluate(`(document.getElementById('slideCounter')?.textContent || '').trim()`);
  const viewOpen = () => evaluate(`!!document.querySelector('.phone-slide-view')`);
  for (const [w, h] of [[390, 844], [320, 640], [768, 1024]]) {
    const label = 'phone 242 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(800);
    const words = await evaluate(`(b => b && { range: !!b.querySelector('.phone-whatif input[type=range]'), rotate: !!b.querySelector('.phone-rotate'), more: !!b.querySelector('.phone-more'), valueLines: [...b.querySelectorAll('.rv-table tbody tr')].filter(r => r.firstElementChild && r.firstElementChild.textContent.trim() === b.querySelector('.phone-whatif input')?.getAttribute('aria-label')).length + 1, label: b.querySelector('.phone-whatif input')?.getAttribute('aria-label') })(document.querySelector('.phone-text'))`);
    const tablet = w >= 600;   // (round 244 P10: a tablet upright plays the what-if on its miniature: no copy of its controls in the words, and the miniature's stay live)
    const slider = tablet ? '#stage .scene.is-active .fx-what-if input[type=range]' : '.phone-whatif input';
    if (!words || (tablet ? words.range : !words.range)) { problems.push(label + (tablet ? ': the tablet still copies the what-if\'s slider into the words ' : ': the what-if has no slider in the words ') + JSON.stringify(words)); continue; }
    // P7: no "turn your screen" and no "Tap or swipe for more" beside a working slider; the slider's value once
    check(!words.rotate && !words.more, label + ': the words still say turn the screen or tap for more beside the working slider ' + JSON.stringify(words));
    if (!tablet) check(words.valueLines === 1, label + ': the slider\'s name and value stand in the words more than once ' + JSON.stringify(words));
    // P11: the miniature's controls are out of reach of Tab (round 244: on a tablet they are the ones to use, so every one is a Tab stop, read by a screen reader)
    const stops = await evaluate(`[...document.querySelectorAll('#stage .scene.is-active .fx-what-if :is(button, input)')].filter(e => !e.closest('[inert], [aria-hidden="true"]') && e.tabIndex >= 0).length`);
    const all = await evaluate(`document.querySelectorAll('#stage .scene.is-active .fx-what-if :is(.wi-controls, .wi-chips) :is(button, input)').length`);
    if (tablet) check(all >= 4 && stops === all, label + ': the tablet\'s miniature what-if controls are not all Tab stops (' + stops + ' of ' + all + ')');
    else check(stops === 0, label + ': the miniature\'s what-if controls are still Tab stops (' + stops + ')');
    // P1: arrow keys on the slider in the words move the slider, never the talk; the focus stays on it
    const slideBefore = await stepNow(), tableBefore = await evaluate(`document.querySelector('.phone-text .rv-table')?.textContent || ''`);
    const valueBefore = await evaluate(`(i => { i.focus(); return i.getAttribute('aria-valuetext') + '|' + i.value; })(document.querySelector(${JSON.stringify(slider)}))`);
    await key('ArrowLeft', 'ArrowLeft', 37); await sleep(500);
    await key('ArrowLeft', 'ArrowLeft', 37); await sleep(500);
    const afterKeys = await evaluate(`(i => ({ value: i && i.getAttribute('aria-valuetext') + '|' + i.value, focused: !!i && document.activeElement === i, slide: document.querySelector('#stage > section.scene.is-active').dataset.name }))(document.querySelector(${JSON.stringify(slider)}))`);
    check(afterKeys.slide === 'what-if' && await stepNow() === slideBefore, label + ': an arrow key on the words\' slider moved the talk ' + JSON.stringify([slideBefore, await stepNow()]));
    check(afterKeys.value && afterKeys.value !== valueBefore && afterKeys.focused, label + ': an arrow key on the words\' slider did not move it, or took its focus ' + JSON.stringify([valueBefore, afterKeys]));
    if (!tablet) check(await evaluate(`document.querySelector('.phone-whatif-value')?.textContent.includes(document.querySelector('.phone-whatif input').getAttribute('aria-valuetext'))`), label + ': the words do not show the slider\'s new value');
    else check(await evaluate(`document.querySelector('.phone-text .rv-table')?.textContent || ''`) !== tableBefore, label + ': the words\' table does not follow the miniature\'s slider');
    // P12: a tap on an empty part of the what-if (outside its controls) opens the slide full screen
    const empty = await evaluate(`(() => { const fx = document.querySelector('#stage > section.scene.is-active .fx-what-if'); if (!fx) return null; const r = fx.getBoundingClientRect(); for (let y = r.top + 4; y < r.bottom; y += 6) for (let x = r.left + 4; x < r.right; x += 6) { const t = document.elementFromPoint(x, y); if (t && fx.contains(t) && !t.closest('button, input, li, [role=button], label, select')) return [x, y]; } const stage = document.querySelector('#stage').getBoundingClientRect(); return [stage.left + stage.width / 2, stage.top + 20]; })()`);
    if (empty) await tap(empty[0], empty[1]);
    if (!await waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000)) { problems.push(label + ': a tap on the rest of the what-if slide did not open it full screen'); continue; }
    const e = await evaluate(`(v => { const t = v.classList.contains('is-turned'); return { turned: t }; })(document.querySelector('.phone-slide-view'))`);
    // P6/P2: the chevrons are solid on a dark disc, then fade after 2 s, and a touch brings them back; P13: Close has its own name
    const look = await evaluate(`(() => { const c = getComputedStyle(document.querySelector('.psv-chevron')); return { opacity: c.opacity, bg: c.backgroundColor, close: document.querySelector('.psv-close').getAttribute('aria-label') }; })()`);
    check(look.opacity === '1' && /0\.6\)?$|\/ 0\.6/.test(look.bg), label + ': the chevron is not solid on a 60% black disc ' + JSON.stringify(look));
    check(/full-screen slide/i.test(look.close), label + ': the full-screen Close button is named "' + look.close + '"');
    await sleep(2800);
    check(await evaluate(`Number(getComputedStyle(document.querySelector('.psv-chevron')).opacity) < 0.1`), label + ': the chevrons stay over the slide\'s words after 2 s');
    // P5: arrow keys 2.5 s after opening move the talk and keep the view open
    const before = await stepNow();
    await key('ArrowRight', 'ArrowRight', 39); await sleep(600);
    check(await viewOpen() && await stepNow() !== before, label + ': ArrowRight in the full-screen slide closed it or did not go on ' + JSON.stringify([before, await stepNow(), await viewOpen()]));
    await key('ArrowLeft', 'ArrowLeft', 37); await sleep(600);
    check(await viewOpen() && await stepNow() === before, label + ': ArrowLeft in the full-screen slide closed it or did not go back');
    // a touch brings the chevrons back
    await tap(w / 2, h / 2); await sleep(300);
    check(await evaluate(`Number(getComputedStyle(document.querySelector('.psv-chevron')).opacity) > 0.9`), label + ': a touch did not bring the chevrons back');
    // P3: a swipe is read along the slide's own line when it is turned: along it goes on and back; round 242 final: a swipe across the turned slide never closes it (Close, Esc or turning the phone do)
    if (e.turned) {
      const start = await stepNow();
      await swipe(w / 2, h * 0.75, w / 2, h * 0.25); await sleep(300);
      const on = await stepNow();
      check(on !== start && await viewOpen(), label + ': a swipe up the screen (left on the turned slide) did not go on ' + JSON.stringify([start, on]));
      await swipe(w / 2, h * 0.25, w / 2, h * 0.75); await sleep(300);
      check(await stepNow() === start && await viewOpen(), label + ': a swipe down the screen (right on the turned slide) did not go back or closed it');
      await swipe(w * 0.75, h / 2, w * 0.25, h / 2); await sleep(400);
      check(await stepNow() === start && await viewOpen(), label + ': a swipe across the turned slide (left on the screen) closed it or moved the talk');
      await tapOn('.psv-close'); await sleep(400);
    } else {
      await tapOn('.psv-close'); await sleep(400);
    }
    // P4: the focus goes to the words (never the page behind it)
    check(await evaluate(`!document.querySelector('.phone-slide-view')`), label + ': the full-screen slide did not close');
    const focus = await evaluate(`(a => ({ tag: a.tagName, cls: String(a.className).slice(0, 40), body: a === document.body }))(document.activeElement)`);
    check(!focus.body, label + ': the focus is lost after closing the full-screen slide ' + JSON.stringify(focus));
  }
  });

  await part('phone243', 4, async () => {
  // ---- Round 243 (phone): a what-if, poll or wheel opens LIVE in the full-screen slide (a finger drags the slider and taps a poll row on the big slide; the click state is the talk's),
  //      chevrons in the margin beyond the turned slide (P1), the hint a dark pill that fits (P2), the focus after a turn of the phone (P3) and after a finger's Close (P4),
  //      the ⋯ item and Enter on the picture (P5), one counter wording (P6), Turn before Close (P7), the live region after Close (P8)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const viewOpen = () => evaluate(`!!document.querySelector('.phone-slide-view')`);
  const rectOf = css => evaluate(`(e => e && (r => ({ l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }))(e.getBoundingClientRect()))(document.querySelector(${JSON.stringify(css)}))`);
  const overlaps = (a, b) => !!a && !!b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;
  const openByMenu = async label => {
    await tapOn('#btnPhoneMore'); await sleep(300);
    const item = await evaluate(`[...document.querySelectorAll('.phone-menu [data-do="fullScreen"]')].length`);
    if (!item) { problems.push(label + ': the ⋯ menu has no "Open the slide full screen" item'); return false; }
    await tapOn('.phone-menu [data-do="fullScreen"]');
    return waitFor(`!!document.querySelector('.phone-slide-view .psv-stage')`, 3000);
  };
  for (const [w, h] of [[390, 844], [320, 640], [768, 1024]]) {
    const label = 'phone 243 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(800);
    // P6: the bar counts the slide's parts
    const counted = await counter();
    check(/part 1 of \d/.test(counted) || w < 260, label + ': the bar does not say "part 1 of N" on the what-if ' + counted);
    if (!await openByMenu(label)) { problems.push(label + ': the ⋯ item did not open the slide full screen'); continue; }
    const live = await evaluate(`(v => ({ live: v.classList.contains('is-live'), still: v.classList.contains('still-slide'), lifted: v.querySelector('.psv-stage > section.scene')?.dataset.name || '', inStage: !!document.querySelector('#stage > section.scene[data-name="what-if"]'),
      turned: v.classList.contains('is-turned'), order: [...v.children].filter(e => e.matches('button')).map(e => e.className.split(' ')[0]).slice(0, 2), focus: document.activeElement.className }))(document.querySelector('.phone-slide-view'))`);
    check(live.live && !live.still && live.lifted === 'what-if' && !live.inStage, label + ': the what-if does not open live in the full-screen slide ' + JSON.stringify(live));
    check(live.order[0] === 'psv-turn' && live.order[1] === 'psv-close' && live.focus === 'psv-close', label + ': Turn is not before Close in the Tab order, or the first focus is not on Close ' + JSON.stringify(live));
    // P1: turned with a margin of 48 px or more, the chevrons sit in the margin, off the slide; P2: the hint is a dark pill, on one line when the full words do not fit below the slide
    const slideBox = await rectOf('.psv-stage > section.scene');
    const chevrons = [await rectOf('.psv-chevron.is-back'), await rectOf('.psv-chevron.is-on')], hint = await rectOf('.psv-hint');
    const hintLook = await evaluate(`(h => ({ bg: getComputedStyle(h).backgroundColor, short: h.classList.contains('is-short'), lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)) }))(document.querySelector('.psv-hint'))`);
    const margin = live.turned ? (h - slideBox.h) / 2 : 0;
    if (live.turned && margin >= 48) check(!overlaps(chevrons[0], slideBox) && !overlaps(chevrons[1], slideBox), label + ': the chevrons sit on the turned slide although its margins are ' + Math.round(margin) + ' px ' + JSON.stringify({ chevrons, slideBox }));
    check(!overlaps(chevrons[1], hint), label + ': the on chevron sits on the hint ' + JSON.stringify({ chevron: chevrons[1], hint }));
    check(/rgba?\(0, 0, 0, 0\.[5-9]/.test(hintLook.bg), label + ': the hint has no dark pill ' + JSON.stringify(hintLook));
    check(!overlaps(hint, slideBox) || hintLook.lines <= 1, label + ': the hint lies over the slide on more than one line ' + JSON.stringify({ hint, slideBox, hintLook }));
    // the live slider: a finger drags it on the big slide; the talk stays where it is
    const before = await evaluate(`JSON.stringify([${'location.hash'}, document.getElementById('slideCounter').textContent, document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value])`);
    const range = await rectOf('.psv-stage .fx-what-if input[type=range]');
    if (!range) problems.push(label + ': the live what-if has no slider');
    else {
      const vertical = range.h > range.w, at = f => vertical ? [range.l + range.w / 2, range.t + range.h * f] : [range.l + range.w * f, range.t + range.h / 2];
      const [x1, y1] = at(0.2), [x2, y2] = at(0.85);
      await swipe(x1, y1, x2, y2, 10); await sleep(400);
      const after = await evaluate(`JSON.stringify([${'location.hash'}, document.getElementById('slideCounter').textContent, document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value])`);
      const [b, a] = [JSON.parse(before), JSON.parse(after)];
      check(a[2] !== b[2] && a[0] === b[0] && a[1] === b[1] && await viewOpen(), label + ': a finger on the live slider did not move it, or moved the talk or closed the view ' + JSON.stringify({ b, a }));
      check(await evaluate(`(i => i && (document.querySelector('.phone-whatif input')?.value === i.value))(document.querySelector('.psv-stage .fx-what-if input[type=range]'))`) || !await evaluate(`!!document.querySelector('.phone-whatif input')`), label + ': the words\' slider does not follow the live one');      // round 243 final: the words' redraw after the first change never makes the lifted slide's controls inert: a second drag moves the slider again, not the talk
      await sleep(500);
      const inertAfter = await evaluate(`[...document.querySelectorAll('.psv-stage .fx-what-if .wi-controls, .psv-stage .fx-what-if .wi-chips')].filter(box => box.inert).length`);
      check(!inertAfter, label + ': after the first change the live what-if\'s controls are inert (' + inertAfter + ')');
      const [x3, y3] = at(0.85), [x4, y4] = at(0.15);
      await swipe(x3, y3, x4, y4, 10); await sleep(400);
      const second = JSON.parse(await evaluate(`JSON.stringify([${'location.hash'}, document.getElementById('slideCounter').textContent, document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value])`));
      check(second[2] !== a[2] && second[0] === a[0] && second[1] === a[1] && await viewOpen(), label + ': a second drag of the live slider did not move it, or moved the talk ' + JSON.stringify({ a, second }));
      const stepped = await evaluate(`(b => { if (!b) return null; b.click(); return true; })(document.querySelector('.psv-stage .fx-what-if .wi-chips button, .psv-stage .fx-what-if .wi-controls button'))`); await sleep(500);
      if (stepped) {
        const range3 = await rectOf('.psv-stage .fx-what-if input[type=range]'), third0 = await evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value`);
        const at3 = f => vertical ? [range3.l + range3.w / 2, range3.t + range3.h * f] : [range3.l + range3.w * f, range3.t + range3.h / 2];
        const [x5, y5] = at3(third0 > 50 ? 0.1 : 0.9), [x6, y6] = at3(0.5);
        await swipe(x5, y5, x6, y6, 10); await sleep(400);
        const third = JSON.parse(await evaluate(`JSON.stringify([${'location.hash'}, document.getElementById('slideCounter').textContent, document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value])`));
        check(third[0] === a[0] && third[1] === a[1] && await viewOpen() && !await evaluate(`[...document.querySelectorAll('.psv-stage .fx-what-if .wi-controls, .psv-stage .fx-what-if .wi-chips')].some(box => box.inert)`), label + ': after a preset the live slider moved the talk or its controls went inert ' + JSON.stringify({ a, third }));
      }
    }
    // an end tap goes on with the click state in step; leaving the slide puts the what-if back in the stage, the next slide shows as a still copy
    for (let i = 0; i < 8 && await evaluate(`document.querySelector('.psv-stage > section.scene')?.dataset.name === 'what-if' && !!document.querySelector('.psv-stage > section.scene.is-active')`); i++) {
      const on = await rectOf('.psv-chevron.is-on');
      await tap(on.l + on.w / 2, on.t + on.h / 2); await sleep(350);
    }
    const left = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), home: document.querySelector('#stage > section.scene[data-name="what-if"]') ? 'stage' : 'gone', active: document.querySelectorAll('#stage > section.scene.is-active').length,
      shown: document.querySelector('.psv-stage > section.scene')?.dataset.name, live: document.querySelector('#stage > section.scene.is-active')?.dataset.name, still: document.querySelector('.phone-slide-view')?.classList.contains('still-slide') })`);
    check(left.open && left.home === 'stage' && left.active === 1 && left.shown === left.live && left.live !== 'what-if' && left.still, label + ': leaving the live what-if by an end tap did not put it back or show the next slide ' + JSON.stringify(left));
    // P4: Close by a finger: no focus ring left; P8: the live region says it closed
    await tapOn('.psv-close'); await sleep(300);
    const closed = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), ring: document.activeElement.matches(':focus-visible'), body: document.activeElement === document.body, said: document.getElementById('srAnnouncer')?.textContent || '' })`);
    check(!closed.open && !closed.body && !closed.ring, label + ': Close by a finger leaves no focus or a focus ring ' + JSON.stringify(closed));
    check(!/is open full screen/.test(closed.said), label + ': the live region still says the slide is open full screen ' + JSON.stringify(closed));
    // P5: Enter on the slide's picture opens it full screen, the talk stays
    await goTo('what-if', 300);
    const hashBefore = await evaluate(`location.hash + document.getElementById('slideCounter').textContent`);
    await evaluate(`document.querySelector('.phone-open-slide').focus(); 1`);
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, text: '\r' }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }); await sleep(500);
    check(await viewOpen() && await evaluate(`location.hash + document.getElementById('slideCounter').textContent`) === hashBefore, label + ': Enter on the slide picture did not open it full screen, or moved the talk');
    // P3: turning the phone closes it and the focus goes to a part that is seen
    await call('Emulation.setDeviceMetricsOverride', { width: h, height: w, deviceScaleFactor: 2, mobile: true, screenWidth: h, screenHeight: w }); await sleep(700);
    const turnedAway = await evaluate(`(a => ({ open: !!document.querySelector('.phone-slide-view'), body: a === document.body, seen: a.getClientRects().length > 0, name: a.id || String(a.className).slice(0, 30), lifted: !document.querySelector('#stage > section.scene[data-name="what-if"]')}))(document.activeElement)`);
    check(!turnedAway.open && !turnedAway.body && turnedAway.seen && !turnedAway.lifted, label + ': turning the phone did not close the full-screen slide, put the slide back, or give the focus to a part that is seen ' + JSON.stringify(turnedAway));
    const landscapeInert = await evaluate(`({ phone: document.getElementById('deck').classList.contains('is-phone-view'), inert: [...document.querySelectorAll('#stage .fx-what-if .wi-controls, #stage .fx-what-if .wi-chips')].filter(box => box.inert).length })`);
    check(landscapeInert.phone || !landscapeInert.inert, label + ': turned to lie down with the live what-if open, its controls stay inert ' + JSON.stringify(landscapeInert));   // (round 243 final)
    // the poll: a tap on a row of the big slide is this device's one vote
    if (!await device(w, h, '#poll')) { problems.push(label + ': the poll did not open'); continue; }
    await settle(600);
    if (!await openByMenu(label + ' poll')) continue;
    const rowsBefore = await evaluate(`[...document.querySelectorAll('.psv-stage .fx-poll .poll-votes')].map(b => b.textContent.trim()).join(',')`);
    await tapOn('.psv-stage .fx-poll:nth-child(2) .poll-label'); await sleep(400);
    const vote = await evaluate(`({ rows: [...document.querySelectorAll('.psv-stage .fx-poll .poll-votes')].map(b => b.textContent.trim()).join(','), mine: document.querySelector('.psv-stage .fx-poll.is-mine .poll-label')?.textContent, open: !!document.querySelector('.phone-slide-view'), name: document.querySelector('#stage > section.scene.is-active, .psv-stage > section.scene.is-active')?.dataset.name })`);
    check(vote.open && vote.rows !== rowsBefore && vote.mine === 'Google Slides' && vote.name === 'poll', label + ': a tap on a poll row of the live slide is no vote, or it moved or closed the view ' + JSON.stringify({ rowsBefore, vote }));
    await tapOn('.psv-stage .fx-poll:nth-child(3) .poll-label'); await sleep(400);
    const moved = await evaluate(`({ rows: [...document.querySelectorAll('.psv-stage .fx-poll .poll-votes')].map(b => b.textContent.trim()).join(','), mine: document.querySelector('.psv-stage .fx-poll.is-mine .poll-label')?.textContent })`);
    const sum = text => text.split(',').reduce((s, n) => s + (Number(n) || 0), 0);
    check(moved.mine === 'Keynote' && sum(moved.rows) === sum(vote.rows), label + ': a tap on another row does not move the one vote ' + JSON.stringify({ vote, moved }));
    await tapOn('.psv-close'); await sleep(300);
    check(await evaluate(`!!document.querySelector('#stage > section.scene[data-name="poll"]') && [...document.querySelectorAll('.phone-text .phone-vote[aria-pressed="true"]')].map(b => b.dataset.label).join() === 'Keynote'`), label + ': after Close the poll is not back in the stage, or the words do not show the vote');
  }
  });

  await part('phone244', 4, async () => {
  // ---- Round 244 (phone): PageUp/PageDown on the live slider stay its own (P1), a keyboard open shows the focus ring (P2), Tab reaches the live slide's controls (P3),
  //      a tap on a poll row of the picture votes at once with a ripple and a tick, other taps open the slide (P4), 44 px finger pads and a tall slider on the full-screen slide (P5),
  //      a preset chip keeps the focus (P6), a tap on a live poll row keeps the focus in the view (P7), Esc on All slides from ⋯ goes back to ⋯ (P8), no 15 px strip at 320 px (P9),
  //      a tablet plays the what-if on its miniature (P10), the reading view follows a link to a slide (P11)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const press = async (k, code, kc) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: kc, text: k === 'Enter' ? '\r' : k.length === 1 ? k : undefined }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: kc }); await sleep(250); };
  const place = () => evaluate(`location.hash + '|' + (document.getElementById('slideCounter')?.textContent || '').trim() + '|' + !!document.querySelector('.phone-slide-view')`);
  const rangeValue = () => evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]')?.value`);
  const votes = () => evaluate(`[...document.querySelectorAll('#stage .fx-poll .poll-votes, .psv-stage .fx-poll .poll-votes')].map(b => b.textContent.trim()).join()`);
  const ring = `(a => ({ name: String(a.className || a.id || a.tagName).slice(0, 30), seen: a.matches(':focus-visible') && getComputedStyle(a).outlineStyle !== 'none', inView: !!a.closest('.phone-slide-view') }))(document.activeElement)`;
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 244 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    // P2: Enter on the picture button opens the view with a seen focus ring on Close
    await evaluate(`document.querySelector('.phone-open-slide').focus(); 1`);
    await press('Enter', 'Enter', 13); await sleep(500);
    const opened = await evaluate(ring);
    check(await evaluate(`!!document.querySelector('.phone-slide-view') && !document.querySelector('.phone-slide-view').classList.contains('is-touch-opened')`) && opened.name === 'psv-close' && opened.seen, label + ': Enter on the picture opened the view without a seen focus ring on Close (WCAG 2.4.7) ' + JSON.stringify(opened));
    // P3: Tab goes round the live slide's own controls too, never out of the view
    const stops = [];
    for (let i = 0; i < 16; i++) { await press('Tab', 'Tab', 9); stops.push(await evaluate(`(a => (a.closest('.phone-slide-view') ? '' : 'OUT:') + (a.matches('input[type=range]') ? 'range' : String(a.className).split(' ')[0] || a.tagName))(document.activeElement)`)); }
    check(!stops.some(s => s.startsWith('OUT:')) && ['wi-step', 'range', 'psv-close', 'psv-turn'].every(s => stops.includes(s)) && (stops.includes('wi-reset') || await evaluate(`document.querySelector('.psv-stage .wi-reset').disabled`)) && stops.filter(s => s === 'BUTTON' || s === 'is-on').length >= 2, label + ': Tab does not reach every control of the live slide inside the view (WCAG 2.1.1) ' + stops.join(','));
    check(await evaluate(`document.querySelectorAll('.psv-stage [data-phone-aria], .psv-stage [data-phone-tab], .psv-stage [aria-hidden="true"] :is(button, input)').length === 0`), label + ': the live slide in the view is still hidden from screen readers or Tab');
    // P1: PageDown and PageUp on the focused live slider move the slider only
    await evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]').focus(); 1`);
    const before = await place(), v0 = await rangeValue();
    await press('PageDown', 'PageDown', 34); await sleep(300);
    const v1 = await rangeValue(), after1 = await place();
    await press('PageUp', 'PageUp', 33); await sleep(300);
    check(v1 !== v0 && after1 === before && await place() === before && await rangeValue() === v0, label + ': PageDown / PageUp on the live slider moved the talk or closed the view, or did not move the slider ' + JSON.stringify({ before, after1, v0, v1 }));
    // P6: Space and Enter on a preset chip press it, keep the focus on it and never move the talk
    await evaluate(`window.__chip = [...document.querySelectorAll('.psv-stage .fx-what-if .wi-chips button')].find(b => b.getAttribute('aria-pressed') !== 'true'); window.__chip.focus(); 1`);
    await press(' ', 'Space', 32); await sleep(400);
    const chip1 = await evaluate(`({ same: document.activeElement === window.__chip, pressed: window.__chip.getAttribute('aria-pressed') })`);
    await press('Enter', 'Enter', 13); await sleep(400);
    check(chip1.same && chip1.pressed === 'true' && await evaluate(`document.activeElement === window.__chip`) && await place() === before, label + ': Space or Enter on a preset chip lost its focus or moved the talk ' + JSON.stringify({ chip1, now: await place() }));
    await press('Escape', 'Escape', 27); await sleep(300);
    // P2: a finger opens it without a ring; P5: every live control has a 44 px hit area that really catches a finger, the slider a 44 px strip
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 30])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(500);
    check(await evaluate(`!!document.querySelector('.phone-slide-view.is-touch-opened')`), label + ': a finger opened the view but it is not marked as opened by touch');
    const small = await evaluate(`(() => { const sc = Number(document.querySelector('.psv-stage').style.getPropertyValue('--stage-scale')) || 1;
      return [...document.querySelectorAll('.psv-stage :is(.wi-step, .wi-reset, .wi-chips button)')].map(e => { const a = getComputedStyle(e, '::after'), pad = a.content !== 'none' && a.position === 'absolute'; const r = e.getBoundingClientRect();
        const along = Math.max(e.offsetWidth * sc, pad ? parseFloat(a.width) * sc : 0), across = Math.max(e.offsetHeight * sc, pad ? parseFloat(a.height) * sc : 0); return { name: e.className + ' ' + e.textContent.trim().slice(0, 10), w: Math.round(along), h: Math.round(across) }; }).filter(s => s.w < 44 || s.h < 44); })()`);
    for (const s of small) check(false, label + `: the live ${s.name} has a ${s.w}x${s.h} hit area on the full-screen slide (44x44 wanted)`);
    const reach = await evaluate(`[...document.querySelectorAll('.psv-stage :is(.wi-step, .wi-reset, .wi-chips button)')].map(e => { const r = e.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; let ok = 0; for (const [dx, dy] of [[0, 0], [-18, 0], [18, 0], [0, -18], [0, 18]]) { const t = document.elementFromPoint(cx + dx, cy + dy); if (t && (t === e || e.contains(t))) ok++; } return { name: e.className + ' ' + e.textContent.trim().slice(0, 10), ok }; }).filter(s => s.ok < 4)`);
    for (const s of reach) check(false, label + `: the live ${s.name} catches a finger at ${s.ok} of 5 points 18 px around its middle`);
    const strip = await evaluate(`(i => { const sc = Number(document.querySelector('.psv-stage').style.getPropertyValue('--stage-scale')) || 1; return Math.round(i.offsetHeight * sc); })(document.querySelector('.psv-stage .fx-what-if input[type=range]'))`);
    check(strip >= 44, label + ': the live slider\'s strip is ' + strip + ' px across (44 wanted)');
    const look = await evaluate(`(c => { const r = c.getBoundingClientRect(); return Math.round(Math.min(r.width, r.height)); })(document.querySelector('.psv-stage .wi-controls'))`);
    const lookStage = await evaluate(`(c => Math.round(c.offsetHeight))(document.querySelector('.psv-stage .wi-controls'))`);
    check(lookStage <= 60, label + ': the live controls row grew on the slide (' + lookStage + ' slide px): the pads must not change the look ' + look);
    // a finger 16 px beside the slider's line still drags it (the strip is the finger's)
    const r = await evaluate(`(e => (b => ({ l: b.left, t: b.top, w: b.width, h: b.height }))(e.getBoundingClientRect()))(document.querySelector('.psv-stage .fx-what-if input[type=range]'))`);
    const vertical = r.h > r.w, at = f => vertical ? [r.l + r.w / 2 + 16, r.t + r.h * f] : [r.l + r.w * f, r.t + r.h / 2 + 16];
    const d0 = await rangeValue(), pl = await place(); const [x1, y1] = at(0.15), [x2, y2] = at(0.85);
    await swipe(x1, y1, x2, y2, 10); await sleep(300);
    check(await rangeValue() !== d0 && await place() === pl, label + ': a finger 16 px beside the live slider\'s line did not drag it, or moved the talk ' + JSON.stringify({ d0, now: await rangeValue() }));
    await tapOn('.psv-close'); await sleep(300);
    // P8: ⋯ › All slides by keyboard, then Esc: the keyboard goes back to ⋯
    await evaluate(`document.getElementById('btnPhoneMore').focus(); 1`); await press('Enter', 'Enter', 13); await sleep(400);
    for (let i = 0; i < 6 && !await evaluate(`document.activeElement.dataset.opens === 'slideCounter'`); i++) await press('ArrowDown', 'ArrowDown', 40);
    await press('Enter', 'Enter', 13); await sleep(500);
    const listOpen = await evaluate(`!!document.querySelector('.slide-jump:not([hidden])')`);
    await press('Escape', 'Escape', 27); await sleep(400);
    const back = await evaluate(`({ id: document.activeElement.id, seen: document.activeElement.matches(':focus-visible') })`);
    check(listOpen && back.id === 'btnPhoneMore' && back.seen, label + ': Esc on All slides opened from ⋯ by keyboard does not give the focus back to ⋯ ' + JSON.stringify({ listOpen, back }));
    // P9: the progress strip is gone under 360 px, kept from 360 px on with room for a finger
    const bar = await evaluate(`(b => ({ shown: getComputedStyle(b).display !== 'none', w: Math.round(b.getBoundingClientRect().width) }))(document.getElementById('chapterBar'))`);
    if (w < 360) check(!bar.shown, label + ': the phone bar still shows a ' + bar.w + ' px progress strip');
    else check(bar.shown && bar.w >= 44, label + ': the phone bar\'s progress strip is gone or under 44 px ' + JSON.stringify(bar));
    // P4 (round 257): a tap on a poll row of the picture only opens the live slide full screen: no vote, no tick, the talk stays; the votes are the answer buttons below
    if (!await device(w, h, '#poll')) { problems.push(label + ': the poll did not start'); continue; }
    await settle(600);
    await evaluate(`window.__ticks = 0; navigator.vibrate = () => { window.__ticks++; return true; }; 1`);
    const votes0 = await votes(), row = await middle(`document.querySelector('#stage .fx-poll:nth-child(3) .poll-track')`), pollAt = (await place()).split('|').slice(0, 2).join();
    await touch('touchStart', [row], 0); await sleep(40); await touch('touchEnd', [], 0.05); await sleep(500);
    check(await evaluate(`!!document.querySelector('.phone-slide-view')`) && await votes() === votes0 && (await place()).split('|').slice(0, 2).join() === pollAt && await evaluate(`window.__ticks`) === 0, label + ': a tap on a poll row of the picture did not open the slide full screen, or voted, or moved the talk');
    await tapOn('.psv-close'); await sleep(400);
    const gap = await evaluate(`(a => (b => [a.left + a.width / 2, (a.bottom + b.top) / 2])(document.querySelector('#stage .fx-poll:nth-child(2)').getBoundingClientRect()))(document.querySelector('#stage .fx-poll:nth-child(1)').getBoundingClientRect())`);
    await tap(gap[0], gap[1]); await sleep(500);
    check(await evaluate(`!!document.querySelector('.phone-slide-view')`) && await votes() === votes0, label + ': a tap between two poll rows of the picture did not open the slide, or voted');
    await tapOn('.psv-close'); await sleep(400);
    // a tap on the title opens the live slide full screen; P7: a tap on a live row there keeps the focus inside the view
    const title = await middle(`document.querySelector('#stage > section.scene.is-active h2')`);
    await tap(title[0], title[1]); await sleep(500);
    check(await evaluate(`!!document.querySelector('.phone-slide-view.is-live')`), label + ': a tap on the poll\'s title did not open the live slide full screen');
    await tapOn('.psv-stage .fx-poll:nth-child(4) .poll-label'); await sleep(400);
    const inView = await evaluate(ring);
    check(inView.inView && !inView.seen && await evaluate(`document.querySelector('.psv-stage .fx-poll.is-mine .poll-label')?.textContent === 'A PDF'`), label + ': after a tap on a live poll row the focus left the view, shows a ring, or no vote moved ' + JSON.stringify(inView));
  }
  // P10: a tablet upright plays the what-if on its miniature: its controls are live and finger-sized there, and the words hold no copy of them
  if (await device(768, 1024, '#what-if')) {
    await settle(800);
    const t = await evaluate(`({ copy: !!document.querySelector('.phone-text .phone-whatif'), inert: [...document.querySelectorAll('#stage .fx-what-if :is(.wi-controls, .wi-chips)')].some(b => b.inert), hidden: !!document.querySelector('#stage .fx-what-if .wi-controls')?.closest('[aria-hidden="true"]'), rotate: !!document.querySelector('.phone-text .phone-rotate') })`);
    check(!t.copy && !t.inert && !t.hidden && !t.rotate, 'tablet 244: the what-if is not played on the miniature (inert or hidden controls, or a copy in the words) ' + JSON.stringify(t));
    const less = await middle(`document.querySelector('#stage .scene.is-active .fx-what-if .wi-step')`), v0 = await evaluate(`document.querySelector('#stage .fx-what-if input[type=range]').value`), pl = await place();
    await tap(less[0], less[1]); await sleep(400);
    check(await evaluate(`document.querySelector('#stage .fx-what-if input[type=range]').value`) !== v0 && await place() === pl, 'tablet 244: a tap on the miniature\'s − did not change the what-if, or moved the talk or opened the view');
  } else problems.push('tablet 244: the page did not start');
  // P11: the reading view on its own follows a link to a slide made after it opened
  if (await device(390, 844, '?view=reading')) {
    await waitFor(`!!document.querySelector('.rv-page h1, .rv-page h2')`, 8000); await sleep(600);
    const first = await evaluate(`document.querySelector('.rv-page h1, .rv-page h2')?.textContent`);
    await evaluate(`location.hash = 'what-if'; 1`); await sleep(1200);
    const now = await evaluate(`document.querySelector('.rv-page h1, .rv-page h2')?.textContent`);
    check(now !== first && /how long is your talk/i.test(now || ''), 'reading 244: the reading view did not follow a change of the address to #what-if ' + JSON.stringify({ first, now }));
  } else problems.push('reading 244: the page did not start');
  });

  await part('phone245', 0, async () => {
  // ---- Round 245 (phone): PageDown from a live what-if button keeps the focus in the full-screen view (P1), a tablet's miniature what-if has 44 px pads (P2),
  //      a live poll's rows catch a finger 44 px across at 320 px (P3), the chevrons are 44 px (P4), the reading view's own Next and Previous write the address (P5),
  //      a kanban and an applause meter open live, a webcam stays a still copy (P6), a turn after a finger's open leaves no focus ring (P7), reduced motion keeps the tick (P8),
  //      a finger's what-if slider ticks and pops the preset it lands on, the keys do not (feature)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const press = async (k, code, kc) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: kc, text: k === 'Enter' ? '\r' : k.length === 1 ? k : undefined }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: kc }); await sleep(250); };
  const spy = `window.__ticks = 0; navigator.vibrate = () => { window.__ticks++; return true; }; window.__pops = 0; new MutationObserver(list => list.forEach(m => { if (m.target.classList && m.target.classList.contains('is-snap')) window.__pops++; })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); 1`;
  const counts = () => evaluate(`({ ticks: window.__ticks, pops: window.__pops })`);
  /** A finger drags the slider `css` from where its thumb is to its far end (the track's line, a turned slide's runs down the screen). */
  const dragToEnd = async css => {
    const r = await evaluate(`(e => (b => ({ l: b.left, t: b.top, w: b.width, h: b.height, f: (e.value - e.min) / (e.max - e.min), turned: !!e.closest('.phone-slide-view.is-turned') }))(e.getBoundingClientRect()))(document.querySelector(${JSON.stringify(css)}))`);
    const vertical = r.h > r.w, at = f => vertical ? [r.l + r.w / 2, r.t + r.h * f] : [r.l + r.w * f, r.t + r.h / 2];
    const [x1, y1] = at(Math.min(0.98, 0.02 + r.f * 0.96)), [x2, y2] = at(0.995);
    await swipe(x1, y1, x2, y2, 14); await sleep(300);
  };
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 245 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    // P1: a keyboard open, the focus on a live − button, then PageDown and PageUp move the talk's click: the focus stays in the view, never on the page behind
    await evaluate(`document.querySelector('.phone-open-slide').focus(); 1`);
    await press('Enter', 'Enter', 13); await sleep(500);
    await evaluate(`document.querySelector('.psv-stage .fx-what-if .wi-step').focus(); 1`);
    const c0 = await counter();
    await press('PageDown', 'PageDown', 34); await sleep(400);
    const down = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), inView: !!document.activeElement.closest('.phone-slide-view'), tag: document.activeElement.tagName })`);
    check(await counter() !== c0 && down.open && down.inView, label + ': PageDown from a live what-if button left the focus outside the full-screen view (WCAG 2.4.3) ' + JSON.stringify({ c0, now: await counter(), down }));
    await press('PageUp', 'PageUp', 33); await sleep(400);
    check(await counter() === c0 && await evaluate(`!!document.activeElement.closest('.phone-slide-view')`), label + ': PageUp in the view left the focus outside it');
    // P4: the chevrons are 44 px, as Turn and Close
    const chevrons = await evaluate(`[...document.querySelectorAll('.psv-chevron')].map(c => [Math.round(c.offsetWidth), Math.round(c.offsetHeight)])`);
    check(chevrons.length === 2 && chevrons.every(([cw, ch]) => cw >= 44 && ch >= 44), label + ': the full-screen chevrons are under 44 px ' + JSON.stringify(chevrons));
    // feature: a finger dragging the live slider ticks and pops the preset it lands on; the keys step place by place, with no tick and no pop
    await evaluate(spy); await sleep(200);
    await dragToEnd('.psv-stage .fx-what-if input[type=range]');
    const dragged = await counts(), end = await evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]').value`);
    // (round 286: the slider runs 20..42 s, 22 places, so the drag to the end lands on place 22, the last preset (42 s); it was 24 for 20..44 s)
    check(end === '22' && dragged.ticks >= 1 && dragged.pops >= 1, label + ': a finger\'s drag onto a preset did not tick and pop it ' + JSON.stringify({ end, dragged }));
    await evaluate(`(i => { i.value = 15; i.dispatchEvent(new Event('input', { bubbles: true })); i.focus(); })(document.querySelector('.psv-stage .fx-what-if input[type=range]')); 1`); await sleep(200);
    const before = await counts();
    for (let i = 0; i < 5; i++) await press('ArrowRight', 'ArrowRight', 39);
    const keyed = await counts(), keyValue = await evaluate(`document.querySelector('.psv-stage .fx-what-if input[type=range]').value`);
    check(keyValue === '20' && keyed.ticks === before.ticks && keyed.pops === before.pops, label + ': the keys on the live slider did not step place by place, or ticked or popped ' + JSON.stringify({ keyValue, before, keyed }));
    await press('Escape', 'Escape', 27); await sleep(300);
    // P7: a finger opens the view, the phone turns: the view closes and the focus moves without a ring
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 30])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(500);
    const touchOpened = await evaluate(`!!document.querySelector('.phone-slide-view.is-touch-opened')`);
    await call('Emulation.setDeviceMetricsOverride', { width: h, height: w, deviceScaleFactor: 2, mobile: true, screenWidth: h, screenHeight: w }); await sleep(900);
    const turned = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), seen: document.activeElement.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none', on: String(document.activeElement.id || document.activeElement.className).slice(0, 30) })`);
    check(touchOpened && !turned.open && !turned.seen, label + ': a turn of the phone after a finger opened the view left a focus ring ' + JSON.stringify({ touchOpened, turned }));
    // P3: the live poll's rows each catch a finger across 44 px (two points 20 px either side of a row's middle land on it)
    if (!await device(w, h, '#poll')) { problems.push(label + ': the poll did not start'); continue; }
    await settle(600);
    const title = await middle(`document.querySelector('#stage > section.scene.is-active h2')`);
    await tap(title[0], title[1]); await sleep(600);
    const rows = await evaluate(`[...document.querySelectorAll('.psv-stage .fx-poll')].map(row => { const r = row.getBoundingClientRect(), across = r.height > r.width ? 'x' : 'y', cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const hits = [-20, 20].map(d => { const t = document.elementFromPoint(across === 'x' ? cx + d : cx, across === 'y' ? cy + d : cy); return !!t && t.closest('.fx-poll') === row; }); return { name: row.querySelector('.poll-label').textContent, hits }; }).filter(s => s.hits.includes(false))`);
    check(await evaluate(`!!document.querySelector('.phone-slide-view.is-live')`) && rows.length === 0, label + ': a live poll row does not catch a finger 20 px either side of its middle ' + JSON.stringify(rows));
  }
  // P8: under reduced motion a tap vote still ticks; the drag still ticks but nothing pops
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  if (await device(390, 844, '#poll')) {
    await settle(600);
    await evaluate(spy);
    const row = await middle(`document.querySelector('#stage .fx-poll:nth-child(3) .poll-track')`);
    await touch('touchStart', [row], 0); await sleep(40); await touch('touchEnd', [], 0.05); await sleep(400);
    check((await counts()).ticks === 0 && await evaluate(`!!document.querySelector('.phone-slide-view')`), 'reduced motion 245: a tap on the poll picture voted (round 257: it only opens the slide)');
    await evaluate(`document.querySelector('.psv-close')?.click(); 1`); await sleep(300);
    if (await device(390, 844, '#what-if')) {
      await settle(600);
      await evaluate(spy); await sleep(200);
      await dragToEnd('.phone-text .phone-whatif input[type=range]');
      const quiet = await counts();
      check(quiet.ticks >= 1 && quiet.pops === 0, 'reduced motion 245: the words\' what-if slider should tick on a preset with no pop ' + JSON.stringify(quiet));
    } else problems.push('reduced motion 245: the what-if did not start');
  } else problems.push('reduced motion 245: the page did not start');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  // feature, upright: the words' own slider pops the words' preset it lands on
  if (await device(390, 844, '#what-if')) {
    await settle(600);
    await evaluate(spy); await sleep(200);
    await dragToEnd('.phone-text .phone-whatif input[type=range]');
    const words = await counts();
    check(words.ticks >= 1 && words.pops >= 1, 'phone 245: the words\' what-if slider did not tick and pop the preset it landed on ' + JSON.stringify(words));
  } else problems.push('phone 245: the what-if did not start');
  // P2: a tablet upright: the miniature's −, +, Reset and preset chips catch a finger 44 screen px across
  if (await device(768, 1024, '#what-if')) {
    await settle(800);
    const pads = await evaluate(`(() => { const s = getComputedStyle(document.getElementById('stage')), sc = (Number(s.getPropertyValue('--stage-scale')) || 1) * (Number(s.getPropertyValue('--bar-shrink')) || 1);
      return [...document.querySelectorAll('#stage .scene.is-active .fx-what-if :is(.wi-step, .wi-reset, .wi-chips button)')].map(e => { const a = getComputedStyle(e, '::after'), pad = a.content !== 'none' && a.position === 'absolute';
        const w = Math.max(e.offsetWidth, pad ? parseFloat(a.width) : 0) * sc, h = Math.max(e.offsetHeight, pad ? parseFloat(a.height) : 0) * sc, r = e.getBoundingClientRect(), cx = r.x + r.width / 2, cy = r.y + r.height / 2;
        let ok = 0; for (const [dx, dy] of [[0, 0], [-18, 0], [18, 0], [0, -18], [0, 18]]) { const t = document.elementFromPoint(cx + dx, cy + dy); if (t && (t === e || e.contains(t))) ok++; }
        return { name: e.className + ' ' + e.textContent.trim().slice(0, 10), w: Math.round(w), h: Math.round(h), ok }; }).filter(p => p.w < 44 || p.h < 44 || p.ok < 4); })()`);
    check(pads.length === 0, 'tablet 245: the miniature what-if has controls under a 44 px finger pad ' + JSON.stringify(pads));
  } else problems.push('tablet 245: the page did not start');
  // P6: a kanban and an applause meter open live in the full-screen view; a webcam stays a still copy
  if (await device(390, 844, '?templates=1')) {
    for (const [name, live] of [['template-kanban', true], ['template-applause', true], ['template-camera', false]]) {
      await goTo(name, 400);
      const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 12])(document.getElementById('stage').getBoundingClientRect())`);
      await tap(st[0], st[1]); await sleep(600);
      const got = await evaluate(`({ open: !!document.querySelector('.phone-slide-view'), live: !!document.querySelector('.phone-slide-view.is-live'), lifted: !document.querySelector('#stage > section.scene[data-name=${JSON.stringify(name)}]') })`);   // (lifted: the slide itself left the stage for the view; a still copy leaves it there)
      check(got.open && got.live === live && got.lifted === live, `phone 245: the full-screen view of ${name} should ${live ? '' : 'not '}be live ` + JSON.stringify(got));
      if (name === 'template-applause') {
        const retry = await evaluate(`(e => { if (!e || !e.getClientRects().length) return null; const sc = Number(document.querySelector('.psv-stage').style.getPropertyValue('--stage-scale')) || 1, a = getComputedStyle(e, '::after'); return [Math.round(Math.max(e.offsetWidth, parseFloat(a.width) || 0) * sc), Math.round(Math.max(e.offsetHeight, parseFloat(a.height) || 0) * sc)]; })(document.querySelector('.psv-stage .applause-retry'))`);
        check(!retry || (retry[0] >= 44 && retry[1] >= 44), 'phone 245: the live applause meter\'s microphone button is under 44 px ' + JSON.stringify(retry));
      }
      await press('Escape', 'Escape', 27); await sleep(400);
      check(await evaluate(`!document.querySelector('.phone-slide-view') && !!document.querySelector('#stage > section.scene[data-name=${JSON.stringify(name)}]')`), `phone 245: ${name} did not go back into the stage when the view closed`);
    }
  } else problems.push('phone 245: the layouts did not start');
  // P5: the reading view's own Next and Previous write the slide's name in the address
  if (await device(390, 844, '?view=reading')) {
    await waitFor(`!!document.querySelector('.rv-page h1, .rv-page h2')`, 8000); await sleep(600);
    const names = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].slice(0, 2).map(s => s.dataset.name)`);
    await evaluate(`document.querySelector('.rv-pause').click(); 1`); await sleep(300);
    await evaluate(`document.querySelector('.rv-next').click(); 1`); await sleep(500);
    const next = await evaluate(`location.hash`);
    await evaluate(`document.querySelector('.rv-previous').click(); 1`); await sleep(500);
    const back = await evaluate(`location.hash`);
    check(next === '#' + names[1] && back === '#' + names[0], 'reading 245: the reading view\'s Next and Previous do not write the slide in the address ' + JSON.stringify({ names, next, back }));
  } else problems.push('reading 245: the page did not start');
  });

  await part('phone246', 2, async () => {
  // ---- Round 246 (phone): the live slider's very ends are the slider's, not the − and + pads (P1), a tap outside the ⋯ menu only closes it (P2), a second finger leaves the
  //      slider to the first (P3), the slider's magnet holds a preset with its name in a bubble (P4), the ⋯ menu has a name, roving items and closes on Tab (P5),
  //      a tap vote on the picture is said (P6), a tap in the gap between two poll rows of the picture votes for one of them (P7)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const press = async (k, code, kc, shift) => { await call('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: kc, modifiers: shift ? 8 : 0 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: kc, modifiers: shift ? 8 : 0 }); await sleep(250); };
  const RANGE = `document.querySelector('.psv-stage .fx-what-if input[type=range]')`;
  /** The live slider's line: a function from a slider place (0 to count, not rounded) to the screen point a finger puts the knob's middle there, and the slider's facts. */
  const line = async () => {
    const r = await evaluate(`(e => { const b = e.getBoundingClientRect(), down = b.height > b.width, length = down ? b.height : b.width; return { l: b.left, t: b.top, w: b.width, h: b.height, down, length, thumb: Math.max(length * 30 / e.offsetWidth, 28), count: +e.max,
      presets: e.closest('.fx-what-if')._wi.chips.filter(c => c.button).map(c => ({ index: c.index, name: c.button.querySelector('b').textContent.trim() })) }; })(${RANGE})`);
    r.at = place => { const along = r.thumb / 2 + (place / r.count) * (r.length - r.thumb); return r.down ? [r.l + r.w / 2, r.t + along] : [r.l + along, r.t + r.h / 2]; };
    r.share = share => r.down ? [r.l + r.w / 2, r.t + r.h * share] : [r.l + r.w * share, r.t + r.h / 2];
    return r;
  };
  const setValue = value => evaluate(`(e => { e.value = ${value}; e.dispatchEvent(new Event('input', { bubbles: true })); })(${RANGE}); 1`);
  const value = async () => Number(await evaluate(`(${RANGE} || { value: NaN }).value`));   // (NaN: the view closed)
  const viewOpen = () => evaluate(`!!document.querySelector('.phone-slide-view')`);
  for (const [w, h] of [[390, 844], [360, 740], [320, 640]]) {
    const label = 'phone 246 ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 20])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(600);
    if (!await evaluate(`!!document.querySelector('.phone-slide-view.is-live') && !!${RANGE}`)) { problems.push(label + ': the live full-screen what-if did not open'); continue; }
    // P1: at both ends (3% and 97% of the slider's box, where the knob sits at its first and last place) a finger takes the slider: it moves, the talk stays, the view stays open
    let r = await line();
    const ends = await evaluate(`[0.03, 0.97].map(f => (e => { const b = e.getBoundingClientRect(), t = document.elementFromPoint(b.height > b.width ? b.left + b.width / 2 : b.left + b.width * f, b.height > b.width ? b.top + b.height * f : b.top + b.height / 2); return t === e; })(${RANGE}))`);
    check(ends.every(Boolean), label + ': a − or + pad covers the slider\'s end (WCAG 2.5.8: the knob at its first or last place is out of a finger\'s reach) ' + JSON.stringify(ends));
    for (const [from, start, to] of [[0.03, 0, 0.5], [0.97, r.count, 0.5]]) {
      await setValue(start); await sleep(150);
      const c0 = await counter(), [x1, y1] = r.share(from), [x2, y2] = r.share(to);
      await swipe(x1, y1, x2, y2, 10); await sleep(300);
      const v = await value();
      const ok = await counter() === c0 && await viewOpen() && Math.abs(v - r.count / 2) <= r.count / 4;
      check(ok, label + `: a drag from ${from * 100}% of the slider did not move the slider (or moved the talk) ` + JSON.stringify({ c0, now: await counter(), v, open: await viewOpen() }));
      if (!ok) break;
    }
    if (!await evaluate(`!!${RANGE}`)) continue;   // (the talk moved away: nothing more to test here)
    // P4: the magnet: a finger 0.8 of a place from a preset (plain rounding: the place beside it) holds the slider there and shows the preset's name over the finger; two places off it lets go; the lift hides the bubble
    r = await line();
    const preset = r.presets.find(p => p.index >= 3 && p.index <= r.count - 3 && !r.presets.some(o => o !== p && Math.abs(o.index - p.index) <= 3));
    if (preset) {
      await setValue(0); await sleep(150);
      const [ax, ay] = r.at(preset.index - 4), [bx, by] = r.at(preset.index - 0.8), [cx, cy] = r.at(preset.index - 2.2);   // (final review F3: the magnet reaches one place at most)
      await touch('touchStart', [[ax, ay]], 0); await sleep(60);
      for (let i = 1; i <= 6; i++) { await touch('touchMove', [[ax + (bx - ax) * i / 6, ay + (by - ay) * i / 6]], 0.03 * i); await sleep(30); }
      await sleep(150);
      const held = { v: await value(), bubble: await evaluate(`(b => b && !b.hidden && b.getClientRects().length ? { text: b.textContent, aria: b.getAttribute('aria-hidden'), in: !!b.closest('.phone-slide-view'), box: (r => [r.left, r.top, r.right, r.bottom].map(Math.round))(b.getBoundingClientRect()) } : null)(document.querySelector('.wi-bubble'))`) };
      check(held.v === preset.index && held.bubble && held.bubble.text === preset.name && held.bubble.aria === 'true' && held.bubble.in && held.bubble.box[0] >= 0 && held.bubble.box[2] <= w && held.bubble.box[1] >= 0 && held.bubble.box[3] <= h,
        label + ': a finger 0.8 of a place from a preset is not held there with the preset\'s name over it ' + JSON.stringify({ preset, held }));
      await touch('touchMove', [[cx, cy]], 0.3); await sleep(150);
      const off = { v: await value(), bubble: await evaluate(`(b => !!b && !b.hidden)(document.querySelector('.wi-bubble'))`) };
      check(off.v === preset.index - 2 && !off.bubble, label + ': two places off a preset the magnet still holds the slider (or its bubble stays) ' + JSON.stringify({ preset, off }));
      // P3: a second finger on the slide while the first drags: no pinch, and the first finger still moves the slider
      await touch('touchMove', [[bx, by]], 0.4); await sleep(100);
      const other = [st[0] < w / 2 ? w * 0.25 : w * 0.75, h * 0.5];
      await touch('touchMove', [[bx, by], other], 0.5); await sleep(60);
      await touch('touchMove', [[bx, by], [other[0] + 40, other[1] + 60]], 0.55); await sleep(60);
      const [dx, dy] = r.at(Math.max(0, preset.index - 4));
      for (let i = 1; i <= 4; i++) { await touch('touchMove', [[bx + (dx - bx) * i / 4, by + (dy - by) * i / 4], [other[0] + 40 + i * 10, other[1] + 60 + i * 10]], 0.55 + 0.03 * i); await sleep(40); }
      const two = { v: await value(), zoomed: await evaluate(`!!document.querySelector('.phone-slide-view.is-zoomed')`) };
      await touch('touchEnd', [], 0.8); await sleep(400);
      check(two.v === Math.max(0, preset.index - 4) && !two.zoomed && await viewOpen(), label + ': a second finger during a slider drag zoomed the view or took the slider from the first ' + JSON.stringify({ two, want: preset.index - 4 }));
      check(await evaluate(`(b => !b || b.hidden)(document.querySelector('.wi-bubble'))`), label + ': the preset bubble stays after the finger lifted');
    } else problems.push(label + ': no preset to test the magnet on');
    await press('Escape', 'Escape', 27); await sleep(300);
  }
  // P2 and P5: the ⋯ menu: a name, items out of the Tab order (the arrows move), Tab closes it; a tap outside only closes it
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 246 menu ' + w + 'x' + h;
    if (!await device(w, h, '#numbers')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    await tapOn('#btnPhoneMore'); await sleep(400);
    const menu = await evaluate(`(m => m && !m.hidden ? { by: m.getAttribute('aria-labelledby'), name: (document.getElementById(m.getAttribute('aria-labelledby') || '') || {}).getAttribute?.('aria-label'), tabs: [...m.querySelectorAll('[role^=menuitem]')].map(b => b.tabIndex), focus: document.activeElement.getAttribute('role') } : null)(document.querySelector('.phone-menu'))`);
    check(menu && menu.by === 'btnPhoneMore' && menu.name === 'More' && menu.tabs.length > 2 && menu.tabs.every(t => t === -1) && /^menuitem(radio)?$/.test(menu.focus), label + ': the ⋯ menu has no name, or its items are Tab stops (WCAG 4.1.2) ' + JSON.stringify(menu));
    await press('ArrowDown', 'ArrowDown', 40);
    const second = await evaluate(`[...document.querySelectorAll('.phone-menu [role^=menuitem]')].indexOf(document.activeElement)`);   // (round 249: the Reading comfort row's radios are items too)
    await press('Tab', 'Tab', 9);
    const tabbed = await evaluate(`({ open: !document.querySelector('.phone-menu').hidden, inMenu: !!document.activeElement.closest('.phone-menu'), expanded: document.getElementById('btnPhoneMore').getAttribute('aria-expanded') })`);
    check(second === 1 && !tabbed.open && !tabbed.inMenu && tabbed.expanded === 'false', label + ': ArrowDown or Tab in the ⋯ menu does not work as a menu (Tab must close it) ' + JSON.stringify({ second, tabbed }));
    await tapOn('#btnPhoneMore'); await sleep(400);
    const c0 = await counter(), st = await evaluate(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(600);
    const after = { open: await evaluate(`!document.querySelector('.phone-menu').hidden`), view: await viewOpen(), counter: await counter(), focus: await evaluate(`document.activeElement.id`) };
    check(!after.open && !after.view && after.counter === c0 && after.focus === 'btnPhoneMore', label + ': a tap outside the ⋯ menu did more than close it ' + JSON.stringify({ c0, after }));
    await tap(st[0], st[1]); await sleep(600);
    check(await viewOpen(), label + ': the next tap on the picture after the menu closed did not open the slide full screen');
    await press('Escape', 'Escape', 27); await sleep(300);
    // F1 (final review): a tap on the progress bar while the ⋯ menu is open only closes the menu: its press starts no scrub, the slide stays
    await tapOn('#btnPhoneMore'); await sleep(400);
    const bar = await evaluate(`(b => { const r = b.getBoundingClientRect(); return r.width && r.height ? [r.left + r.width * 0.85, r.top + r.height / 2] : null; })(document.getElementById('chapterBar'))`);
    const i0 = await index(), c1 = await counter();
    if (!bar && w < 360) { await tapOn('#btnPhoneMore'); await sleep(400); continue; }   // (the smallest phone shows no progress bar: nothing to tap)
    if (bar) await tap(bar[0], bar[1]); await sleep(600);
    const barAfter = { open: await evaluate(`!document.querySelector('.phone-menu').hidden`), index: await index(), counter: await counter(), view: await viewOpen() };
    check(bar && !barAfter.open && barAfter.index === i0 && barAfter.counter === c1 && !barAfter.view, label + ': a tap on the progress bar while the ⋯ menu was open moved the talk (or left the menu open) ' + JSON.stringify({ bar, i0, c1, barAfter }));
  }
  // P6 and P7 (round 257): a tap in the gap between two rows of the picture opens the view and votes for none (the answer buttons vote)
  if (await device(390, 844, '#poll')) {
    await settle(600);
    const rows = `[...document.querySelectorAll('#stage > section.scene.is-active .fx-poll')]`;
    const gap = await evaluate(`(rows => { const a = rows[1].getBoundingClientRect(), b = rows[2].getBoundingClientRect(); return { x: a.left + a.width * 0.3, y: (a.bottom + b.top) / 2, gap: b.top - a.bottom, names: [rows[1], rows[2]].map(r => r.querySelector('.poll-label').textContent.trim()) }; })(${rows})`);
    await tap(gap.x, gap.y); await sleep(500);
    const voted = await evaluate(`${rows}.map((p, i) => p.classList.contains('is-mine') ? i : -1).filter(i => i >= 0)`);
    check(gap.gap > 2 && voted.length === 0 && await viewOpen(), 'phone 246 poll: a tap in the gap between two rows of the picture voted, or did not open the slide ' + JSON.stringify({ gap, voted, open: await viewOpen() }));
  } else problems.push('phone 246 poll: the page did not start');
  });

  await part('phone247-menu', 3, async () => {
  // ---- Round 247 (phone): the scrim under the ⋯ menu takes a drag on the progress bar (P1) and a swipe beside or across the menu (P4) and only closes the menu; the talk moving
  //      closes it (P4); the full-screen poll's "Your vote" tag moves no row (P6); the words' vote button says its vote once, by aria-pressed (P9)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} addEventListener('pagehide', () => { try { sessionStorage.clear(); localStorage.clear(); } catch (e) {} }); 1`);   // (presenter229 before it presents in this tab: without the pagehide clear, the reload takes the kept place back into the presenter view (talkResume) and ⋯ is not there)
  const menuOpen = () => evaluate(`!!document.querySelector('.phone-menu') && !document.querySelector('.phone-menu').hidden`);
  const drag = async (x1, y1, x2, y2) => { await touch('touchStart', [[x1, y1]], 0); await sleep(50); for (let i = 1; i <= 8; i++) { await touch('touchMove', [[x1 + (x2 - x1) * i / 8, y1 + (y2 - y1) * i / 8]], 0.03 * i); await sleep(30); } await touch('touchEnd', [], 0.3); await sleep(700); };
  for (const [w, h] of [[390, 844], [360, 740]]) {
    const label = 'phone 247 menu ' + w + 'x' + h;
    if (!await device(w, h, '#numbers')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    // P1: a drag along the progress bar with the menu open: the scrim takes it, the menu closes, the talk stays
    await tapOn('#btnPhoneMore'); await sleep(400);
    const bar = await evaluate(`(r => [r.left, r.top + r.height / 2, r.width])(document.getElementById('chapterBar').getBoundingClientRect())`);
    const cover = await evaluate(`(t => t ? t.className : null)(document.elementFromPoint(${bar[0] + bar[2] * 0.5}, ${bar[1]}))`);
    check(cover === 'phone-scrim', label + ': the progress bar is not under a scrim while the ⋯ menu is open ' + JSON.stringify(cover));
    let c0 = await counter();
    await drag(bar[0] + bar[2] * 0.2, bar[1], bar[0] + bar[2] * 0.8, bar[1]);
    const p1 = { open: await menuOpen(), counter: await counter(), focus: await evaluate(`document.activeElement.id`) };
    check(!p1.open && p1.counter === c0 && p1.focus === 'btnPhoneMore', label + ': a drag on the progress bar with the ⋯ menu open moved the talk (or left the menu open) ' + JSON.stringify({ c0, p1 }));
    await drag(bar[0] + bar[2] * 0.2, bar[1], bar[0] + bar[2] * 0.8, bar[1]);
    check(await counter() !== c0, label + ': with the menu closed, a drag on the progress bar no longer scrubs');
    await goTo('numbers', 300); c0 = await counter();
    // P4: a sideways swipe across the menu's items, then one beside the menu: no slide moves; the swipe beside it closes the menu
    await tapOn('#btnPhoneMore'); await sleep(400);
    const top = await evaluate(`Math.round(document.querySelector('.phone-menu').getBoundingClientRect().top)`);
    await drag(w * 0.85, top + 30, w * 0.15, top + 30);
    const across = { open: await menuOpen(), counter: await counter() };
    check(across.counter === c0, label + ': a swipe across the ⋯ menu\'s items moved the talk ' + JSON.stringify({ c0, across }));
    if (!across.open) { await tapOn('#btnPhoneMore'); await sleep(400); }
    await drag(w * 0.85, 200, w * 0.15, 200);
    const beside = { open: await menuOpen(), counter: await counter() };
    check(!beside.open && beside.counter === c0, label + ': a swipe beside the ⋯ menu moved the talk (or left the menu open) ' + JSON.stringify({ c0, beside }));
    // P4: the talk moves while the menu is open (the other window, a key): the menu closes
    await tapOn('#btnPhoneMore'); await sleep(400);
    await goTo('every-word', 300);
    check(!await menuOpen() && await evaluate(`document.getElementById('btnPhoneMore').getAttribute('aria-expanded')`) === 'false', label + ': the ⋯ menu stays open after the talk moved on');
    // a tap on the scrim still only closes the menu, and the next tap works
    await tapOn('#btnPhoneMore'); await sleep(400);
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + r.height / 2])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(500);
    check(!await menuOpen() && !await evaluate(`!!document.querySelector('.phone-slide-view')`), label + ': a tap on the scrim did more than close the ⋯ menu');
    await tap(st[0], st[1]); await sleep(600);
    check(await evaluate(`!!document.querySelector('.phone-slide-view')`), label + ': after the scrim closed the menu, a tap on the picture does not open the slide full screen');
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300);
  }
  // P6: the full-screen poll: a vote's tag moves no row; a quick second tap where the next row was votes for that row
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 247 poll ' + w + 'x' + h;
    if (!await device(w, h, '#poll')) { problems.push(label + ': the page did not start'); continue; }
    await settle(600);
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 20])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(700);
    const rows = `[...document.querySelectorAll('.phone-slide-view .fx-poll')]`;
    const boxes = () => evaluate(`${rows}.map(p => (r => [r.left, r.top, r.right, r.bottom].map(n => Math.round(n * 10) / 10))(p.getBoundingClientRect()))`);
    const before = await boxes();
    if (before.length < 3) { problems.push(label + ': the full-screen poll did not open live'); continue; }
    const mid = b => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const [x1, y1] = mid(before[1]); await tap(x1, y1); await sleep(400);
    const after = await boxes();
    const moved = after.map((b, i) => Math.max(...b.map((n, k) => Math.abs(n - before[i][k])))).filter(d => d > 0.5);
    check(!moved.length && await evaluate(`${rows}[1].classList.contains('is-mine')`), label + ': the "Your vote" tag moved or grew a row ' + JSON.stringify({ before, after }));
    const [x2, y2] = mid(before[2]); await tap(x2, y2); await sleep(400);
    check(await evaluate(`${rows}.findIndex(p => p.classList.contains('is-mine'))`) === 2, label + ': a second tap where the next row was did not vote for it');
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(400);
    // P9: the words' vote button: pressed, named by its answer only (no ", Your vote" in English inside the slides' words)
    if (w === 390) {
      const vote = await evaluate(`(b => b ? { pressed: b.getAttribute('aria-pressed'), name: b.getAttribute('aria-label'), answer: b.dataset.label } : null)(document.querySelector('.phone-text .phone-vote[aria-pressed="true"]'))`);
      check(vote && vote.pressed === 'true' && vote.name === vote.answer, label + ': the words\' vote button says its vote twice (aria-pressed and the name) ' + JSON.stringify(vote));
    }
  }
  });
  await part('phone247-slider', 4, async () => {
  // ---- Round 247 (phone and tablet): one finger mode for every slider: the tablet's miniature slider is above its − and + pads (P2); every slider's knob is 28 screen px
  //      or more, pulls to a preset with its name and a tick (P3); a pinch with a finger on the full-screen slider leaves it (P5); a second finger on the words' slider leaves it (P7)
  await evaluate(`try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} 1`);
  const SLIDE = `[...document.querySelectorAll('#stage .fx-what-if input[type=range]')].find(e => e.getClientRects().length)`;
  /** The knob of slider `expr` in screen px (a box of its CSS size beside it, drawn at the same scale). */
  const knob = expr => evaluate(`(e => { const v = getComputedStyle(e).getPropertyValue('--wi-thumb').trim() || '0px', d = document.createElement('div'); d.style.width = v; d.style.position = 'absolute'; e.parentElement.appendChild(d); const px = d.getBoundingClientRect().width; d.remove(); return Math.round(px * 10) / 10; })(${expr})`);
  const VIBRATE = `navigator.vibrate = () => { window.__ticks = (window.__ticks || 0) + 1; return true; }; window.__ticks = 0; 1`;
  for (const [w, h] of [[768, 1024], [1024, 768]]) {
    const label = 'phone 247 tablet ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(800);
    const r = await evaluate(`(e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, count: +e.max, presets: e.closest('.fx-what-if')._wi.chips.filter(c => c.button).map(c => c.index), ends: [0.02, 0.98].map(f => document.elementFromPoint(b.left + b.width * f, b.top + b.height / 2) === e) }; })(${SLIDE})`);
    check(r.ends.every(Boolean), label + ': a − or + pad covers an end of the slider ' + JSON.stringify(r.ends));
    const size = await knob(SLIDE);
    check(size >= 28, label + ': the slider\'s knob is ' + size + ' screen px (28 at the least)');
    const c0 = await counter();
    await evaluate(`(e => e.closest('.fx-what-if')._wi.set(0, true))(${SLIDE}); 1`); await sleep(150);
    await evaluate(VIBRATE);
    const y = r.t + r.h / 2, bubbles = new Set();
    await touch('touchStart', [[r.l + r.w * 0.02, y]], 0); await sleep(40);
    for (let i = 1; i <= 30; i++) { await touch('touchMove', [[r.l + r.w * (0.02 + 0.96 * i / 30), y]], 0.03 * i); await sleep(25); const bt = await evaluate(`(b => b && !b.hidden ? b.textContent : '')(document.querySelector('.wi-bubble'))`); if (bt) bubbles.add(bt); }
    const end = Number(await evaluate(`${SLIDE}.value`));
    await touch('touchEnd', [], 1); await sleep(400);
    const ticks = await evaluate(`window.__ticks`);
    check(await counter() === c0 && end === r.count && bubbles.size >= 1 && ticks >= 1, label + ': a drag from the slider\'s left end did not take it to its end with a preset\'s bubble and a tick (or moved the talk) ' + JSON.stringify({ c0, now: await counter(), end, count: r.count, bubbles: [...bubbles], ticks }));
  }
  // the phone: the words' slider (P3, P7) and the full-screen slider (P5)
  for (const [w, h] of [[390, 844], [320, 640]]) {
    const label = 'phone 247 slider ' + w + 'x' + h;
    if (!await device(w, h, '#what-if')) { problems.push(label + ': the page did not start'); continue; }
    await settle(800);
    const WORDS = `document.querySelector('.phone-text .phone-whatif input[type=range]')`;
    await evaluate(`(e => e.closest('.fx-what-if')._wi.set(0, true))(${SLIDE}); 1`); await sleep(400);   // (the words are drawn again after a change: measured after it)
    const at = await middle(WORDS);
    if (!at) { problems.push(label + ': the words have no slider'); continue; }
    await sleep(300);
    const r = await evaluate(`(e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, count: +e.max }; })(${WORDS})`);
    const size = await knob(WORDS);
    check(size >= 28, label + ': the words\' slider knob is ' + size + ' screen px (28 at the least, as on the slide)');
    const fill = await evaluate(`${WORDS}.style.getPropertyValue('--wi-fill')`);
    check(/%$/.test(fill), label + ': the words\' slider does not fill its track to the value ' + JSON.stringify(fill));
    // P7: a first finger drags to 30%; a second finger lands at 90% and moves: the slider stays where the first finger is
    const y = r.t + r.h / 2, A = [r.l + r.w * 0.08, y];
    await touch('touchStart', [A], 0); await sleep(40);
    for (let i = 1; i <= 6; i++) { await touch('touchMove', [[A[0] + r.w * 0.22 * i / 6, y]], 0.03 * i); await sleep(30); }
    const v1 = Number(await evaluate(`${WORDS}.value`)), B = [r.l + r.w * 0.3, y];
    await touch('touchMove', [B, [r.l + r.w * 0.9, y]], 0.25); await sleep(60);
    for (let i = 1; i <= 4; i++) { await touch('touchMove', [B, [r.l + r.w * (0.9 + 0.02 * i), y]], 0.25 + 0.03 * i); await sleep(40); }
    const v2 = Number(await evaluate(`${WORDS}.value`));
    await touch('touchEnd', [], 0.6); await sleep(500);
    check(v1 > 0 && v1 < r.count * 0.6 && Math.abs(v2 - v1) <= 1, label + ': a second finger on the words\' slider took it from the first ' + JSON.stringify({ v1, v2, count: r.count }));
    // P5: the full-screen view: one finger on the layer, a second lands on the slider and moves (a pinch): the slider stays
    await evaluate(`window.scrollTo(0, 0); 1`); await sleep(200);
    const st = await evaluate(`(r => [r.left + r.width / 2, r.top + 20])(document.getElementById('stage').getBoundingClientRect())`);
    await tap(st[0], st[1]); await sleep(700);
    const LIVE = `document.querySelector('.psv-stage .fx-what-if input[type=range]')`;
    if (!await evaluate(`!!${LIVE}`)) { problems.push(label + ': the live full-screen what-if did not open'); continue; }
    const b = await evaluate(`(e => { const b = e.getBoundingClientRect(); return { l: b.left, t: b.top, w: b.width, h: b.height, v: +e.value }; })(${LIVE})`);
    const down = b.h > b.w, px = down ? b.l + b.w / 2 : b.l + b.w * 0.3, py = down ? b.t + b.h * 0.3 : b.t + b.h / 2;
    await touch('touchStart', [[w * 0.5, 40]], 0); await sleep(60);
    await touch('touchMove', [[w * 0.5, 40], [px, py]], 0.1); await sleep(60);
    for (let i = 1; i <= 4; i++) { await touch('touchMove', [[w * 0.5, 40], [down ? px : px + 12 * i, down ? py + 12 * i : py]], 0.1 + 0.03 * i); await sleep(40); }
    await touch('touchEnd', [], 0.4); await sleep(400);
    const v = Number(await evaluate(`(${LIVE} || { value: NaN }).value`));
    check(v === b.v, label + ': a pinch with one finger on the full-screen slider moved the slider ' + JSON.stringify({ before: b.v, after: v }));
    await call('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 }); await sleep(300);
  }
  });

  await part('editor234', 3, async () => {
    // ---- round 234 editor on a phone and an upright tablet: ✓ Done clears the Form button, the More sheet's menu holds only items, picture buttons hide their mini slide's words, a long-press menu shows no focus ring, the Slide strip button keeps a gap
    const open = async (w, h, label) => {
      if (!await device(w, h)) { problems.push(`editor 234 ${label}: the presentation did not start`); return false; }
      await evaluate(`try { localStorage.removeItem('presentation-editor.strip'); } catch (e) {} document.getElementById('btnEditor').click(); 1`);
      await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-canvas, .editor')`, 10000);
      await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(600);
      if (!await waitFor(`!!document.querySelector('.editor-canvas, .editor')`, 10000)) { problems.push(`editor 234 ${label}: the editor did not open`); return false; }
      await sleep(1500);
      await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
      return true;
    };
    if (!await open(390, 844, 'phone')) return;
    const formView = async on => { if (await evaluate(`document.querySelector('.editor').classList.contains('is-form-view')`) !== on) { await tapOn('.editor-form-switch'); await sleep(1200); } };
    await formView(false);
    // ✓ Done while typing (no keyboard): it lies above the status bar, never over the Form button
    const done = await evaluate(`(() => { const editor = document.querySelector('.editor'); editor.classList.add('is-typing'); const d = document.querySelector('.editor-typing-done').getBoundingClientRect(), f = document.querySelector('.editor-form-switch').getBoundingClientRect(); editor.classList.remove('is-typing');
      return { overlap: d.left < f.right && d.right > f.left && d.top < f.bottom && d.bottom > f.top, doneBottom: Math.round(d.bottom), formTop: Math.round(f.top) }; })()`);
    check(done && !done.overlap, 'editor 234 phone: ✓ Done lies over the Form button ' + JSON.stringify(done));
    // the More sheet: a language row beside the menu, the menu holds only items
    await tapOn('[data-action="touch-more"]'); await sleep(600);
    const more = await evaluate(`(() => { const box = document.querySelector('.editor-more-menu'); if (!box) return null; const menu = box.querySelector('[role="menu"]'); return { items: menu ? menu.querySelectorAll('[role="menuitem"]').length : 0, strays: menu ? [...menu.children].filter(c => c.tagName !== 'BUTTON' && c.tagName !== 'HR').length : -1, selectInMenu: !!(menu && menu.querySelector('select')), selects: box.querySelectorAll('select').length, boxRole: box.getAttribute('role') }; })()`);
    check(more && more.items >= 2 && more.strays === 0 && !more.selectInMenu && !more.boxRole, 'editor 234 phone: the More sheet is not a menu of items only ' + JSON.stringify(more));
    await tapOn('[data-action="touch-more"]'); await sleep(400);
    // Form view: the picture's mini slide is hidden from a screen reader
    await formView(true);
    const form = await evaluate(`(() => { const t = [...document.querySelectorAll('.editor-form-thumb')].filter(e => e.getClientRects().length); return { n: t.length, hidden: t.filter(e => e.getAttribute('aria-hidden') === 'true' && !e.hasAttribute('role') && !e.hasAttribute('tabindex')).length }; })()`);
    check(form.n > 0 && form.hidden === form.n, 'editor 234 phone: Form view pictures that show their words to a screen reader: ' + JSON.stringify(form));
    await formView(false);
    // a long press on a text opens the editor's menu; the finger leaves no focus ring on its first row
    const at = await middle(`document.querySelector('.editor-stage h1, .editor-stage h2, .editor-stage p')`);
    if (at) {
      await hold(at[0], at[1], 900); await sleep(400);
      const ring = await evaluate(`(() => { const m = document.querySelector('.editor-menu[role="menu"], .editor-context-menu'); const a = document.activeElement; return m && a && m.contains(a) ? a.matches(':focus-visible') : null; })()`);
      check(ring !== true, 'editor 234 phone: the long-press menu shows the focus ring on a row after a finger');
    }
    if (!await open(768, 1024, 'tablet')) return;
    const toggle = await evaluate(`(b => { if (!b || !b.getClientRects().length) return null; const s = getComputedStyle(b); return { align: s.alignItems, gap: s.columnGap }; })(document.querySelector('.editor-strip-toggle'))`);
    check(!toggle || (toggle.align === 'center' && toggle.gap === '6px'), 'editor 234 tablet: the Slide strip button has no gap between icon and label ' + JSON.stringify(toggle));
    const film = await evaluate(`(items => ({ n: items.length, hidden: items.filter(b => !b.querySelector('button .editor-thumb') && b.querySelector('button.film-hit')?.getAttribute('aria-label')).length, thumbs: items.filter(b => b.querySelector('.editor-thumb[aria-hidden="true"]')).length, add: (a => a && [a.getAttribute('aria-label'), a.textContent.trim()])(document.querySelector('.film-add')) }))([...document.querySelectorAll('.film-item')])`);
    check(film.n === 0 || film.hidden === film.n, 'editor 234 tablet: a slide strip button holds its mini slide (its words are in the name check) ' + JSON.stringify(film));
    check(film.thumbs === film.n, 'editor 234 tablet: a slide strip picture is hidden from the screen reader (aria-hidden) ' + JSON.stringify(film));
    check(!film.add || film.add[0] === null, 'editor 234 tablet: the Add slide button has a name apart from its visible words ' + JSON.stringify(film.add));
  });

  await part('editor241-touch', 3, async () => {
    // ---- round 241: a finger keeps its own rules: a drag that starts on the number of the selected card moves nothing (tap first, then drag), as before the mouse's drag-the-selection
    if (!await device(1024, 768, '#numbers')) { problems.push('editor 241 touch: the presentation did not start'); return; }
    await evaluate(`document.getElementById('btnEditor').click(); 1`);
    await waitFor(`!!document.querySelector('.draft-ask') || !!document.querySelector('.editor-canvas')`, 10000);
    await evaluate(`(b => b && b.click())(document.querySelector('.draft-ask .draft-ask-buttons button:last-child')); 1`); await sleep(600);
    if (!await waitFor(`!!document.querySelector('.editor-canvas .stats > .stat')`, 10000)) { problems.push('editor 241 touch: the editor did not open on the numbers slide'); return; }
    await sleep(1500);
    await evaluate(`document.querySelector('[class*=welcome] [aria-label*=lose]')?.click(); document.querySelector('.coach-hide')?.click(); 1`); await sleep(800);
    const labels = () => evaluate(`[...document.querySelectorAll('.editor-canvas .stats > .stat .stat-label')].map(e => e.textContent.trim())`);
    const before = await labels();
    const label = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .stat-label')`);
    if (!label) { problems.push('editor 241 touch: no card to tap'); return; }
    await tap(label[0], label[1]); await sleep(400);
    const card = await evaluate(`!!document.querySelector('.editor-canvas .stats > .stat.is-editor-selected')`);
    const number = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(1) .count-up')`), third = await middle(`document.querySelector('.editor-canvas .stats > .stat:nth-child(3)')`);
    await swipe(number[0], number[1], third[0] + 40, third[1], 12); await sleep(600);
    const after = await labels(), home = await evaluate(`[...document.querySelectorAll('.editor-canvas .stats > .stat')].every(s => s.querySelectorAll('.stat-value .count-up').length === 1)`);
    check(card && JSON.stringify(after) === JSON.stringify(before) && home, 'editor 241 touch: a finger drag from the number of the selected card moved something ' + JSON.stringify({ card, before, after, home }));
  });

  await part('goto234-touch', 1, async () => {
  // ---- Round 234: a phone has no Ctrl+K: the All slides sheet has a 44 px magnifier before Close that opens the Go to… box; the box fits, a result taps, Close works
  for (const [w, h] of [[390, 844], [320, 568]]) {
    const tag = `goto 234 (${w}x${h})`;
    if (!await device(w, h, '#quiz')) { problems.push(tag + ': the phone did not start'); continue; }
    const wasAt = await index();
    if (!await tapOn('#slideCounter')) { problems.push(tag + ': no slide counter'); continue; }
    await sleep(500);
    const btn = await evaluate(`(b => { if (!b) return null; const r = b.getBoundingClientRect(), c = b.parentNode.querySelector('.sheet-close').getBoundingClientRect(); return { w: r.width, h: r.height, before: r.right <= c.left + 1, name: b.getAttribute('aria-label'), shown: r.width > 0 && r.left >= 0 && r.right <= innerWidth }; })(document.querySelector('.slide-jump .sheet-search'))`);
    check(btn && btn.w === 44 && btn.h === 44 && btn.before && btn.shown && /^Search slides/.test(btn.name), tag + ': the sheet search button is missing or wrong ' + JSON.stringify(btn));
    if (!btn) continue;
    await tapOn('.slide-jump .sheet-search'); await sleep(600);
    const box = await evaluate(`(() => { const c = document.querySelector('.goto-card'); if (!c || c.closest('[hidden]')) return null; const r = c.getBoundingClientRect(); return { fits: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, scrollX: document.scrollingElement.scrollWidth <= innerWidth, sheet: !document.querySelector('.slide-jump:not([hidden])'), focus: document.activeElement === document.querySelector('.goto-input'), options: document.querySelectorAll('.goto-option').length }; })()`);
    check(box && box.fits && box.scrollX && box.sheet && box.focus && box.options > 0, tag + ': the Go to box did not open well from the sheet ' + JSON.stringify(box));
    if (!box) continue;
    await evaluate(`(i => { i.value = 'a'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.goto-input'))`); await sleep(200);
    const target = await evaluate(`(() => { const o = [...document.querySelectorAll('.goto-option')].find(e => e.getAttribute('aria-selected') !== 'true') || document.querySelector('.goto-option'); const r = o.getBoundingClientRect(); return { ok: r.height >= 44 && r.right <= innerWidth && r.left >= 0, x: r.left + r.width / 2, y: r.top + r.height / 2, slide: /slide/i.test(o.className + o.id) }; })()`);
    check(target.ok, tag + ': a result is smaller than 44 px or off screen');
    await evaluate(`document.querySelector('.goto-close').click()`); await sleep(300);
    check(await evaluate(`document.querySelector('.goto-box').hidden`), tag + ': Close does not close the Go to box');
    check(await evaluate(`(a => !!a && a.getBoundingClientRect().width > 0)(document.activeElement.closest('.controls') || document.activeElement)`), tag + ': the keyboard did not return to something visible');
    // a tap on a result goes (open again, tap the first result)
    await evaluate(`document.getElementById('slideCounter').click()`); await sleep(400);
    await tapOn('.slide-jump .sheet-search'); await sleep(500);
    await evaluate(`(i => { i.value = '1'; i.dispatchEvent(new Event('input', { bubbles: true })); })(document.querySelector('.goto-input'))`); await sleep(200);
    const first = await middle(`document.querySelector('.goto-option')`);
    if (first) { await tap(first[0], first[1]); await sleep(600); }
    check(first && await evaluate(`document.querySelector('.goto-box').hidden`), tag + ': a tap on a result did not close the box and go');
    // Esc closes
    await evaluate(`document.getElementById('slideCounter').click()`); await sleep(400);
    await tapOn('.slide-jump .sheet-search'); await sleep(500);
    await evaluate(`document.querySelector('.goto-input').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`); await sleep(300);
    check(await evaluate(`document.querySelector('.goto-box').hidden`), tag + ': Esc does not close the Go to box');
  }
  });

  await part('phone249', 5, async () => {
  // ---- Round 249 (phone): the ⋯ sheet's Reading comfort row (Auto / Light / Dark, A− / A+): 44 px targets, roving focus, Auto follows the device, Light or Dark stays,
  //      the size of the words survives a reload; the lying phone's first slide shows no second "swipe" pill and the pill clears the bar; French "label : value" in the what-if's words
  const scheme = value => call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
  const shown = () => evaluate(`document.documentElement.style.colorScheme`);
  const checked = () => evaluate(`[...document.querySelectorAll('.phone-menu [data-comfort][aria-checked="true"]')].map(b => b.dataset.comfort).join()`);
  const wordsSize = () => evaluate(`parseFloat(getComputedStyle(document.querySelector('.phone-text')).fontSize)`);
  const menuOpen = () => evaluate(`!!document.querySelector('.phone-menu') && !document.querySelector('.phone-menu').hidden`);
  await scheme('light');
  if (!await device(390, 844, '#numbers')) { problems.push('phone 249: the page did not start'); return; }
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  if (!await device(390, 844, '#numbers')) { problems.push('phone 249: the page did not restart'); return; }
  await settle(600);
  await tapOn('#btnPhoneMore'); await sleep(500);
  const row = await evaluate(`(m => m ? { radios: m.querySelectorAll('.phone-comfort [role=menuitemradio]').length, sizes: m.querySelectorAll('.phone-comfort [data-comfort-size]').length, first: m.firstElementChild.className, focus: document.activeElement.dataset.comfort || null, groups: [...m.querySelectorAll('.phone-comfort [role=group]')].map(g => g.getAttribute('aria-label')) } : null)(document.querySelector('.phone-menu'))`);
  check(row && row.radios === 3 && row.sizes === 2 && row.first === 'phone-comfort' && row.focus === 'auto' && row.groups.every(Boolean), 'phone 249: the ⋯ sheet has no Reading comfort row on top (3 colour choices, A− and A+, named groups, the first item focused) ' + JSON.stringify(row));
  const small = await tooSmall('.phone-menu .phone-comfort button');
  check(!small.length, 'phone 249: a Reading comfort target is under 44 px ' + JSON.stringify(small));
  // roving focus: → goes along the row, ↓ from its last item reaches the first menu item, ← wraps round the row
  await key('ArrowRight', 'ArrowRight', 39); await sleep(120);
  const right = await evaluate(`document.activeElement.dataset.comfort`);
  await key('ArrowLeft', 'ArrowLeft', 37); await key('ArrowLeft', 'ArrowLeft', 37); await sleep(120);
  const wrapped = await evaluate(`document.activeElement.dataset.comfortSize || null`);
  await key('ArrowDown', 'ArrowDown', 40); await sleep(120);
  const down = await evaluate(`document.activeElement.dataset.opens || null`);
  check(right === 'light' && wrapped === '1' && down === 'btnSettings', 'phone 249: the arrows do not rove through the comfort row and on into the menu ' + JSON.stringify({ right, wrapped, down }));
  // Auto: the sheet stays open, the colours follow an emulated switch of the device to dark and back
  await tapOn('.phone-menu [data-comfort="auto"]'); await sleep(700);
  check(await menuOpen() && await checked() === 'auto' && await shown() === 'light', 'phone 249: Auto did not stay on in the open sheet, in light colours on a light device ' + JSON.stringify({ open: await menuOpen(), checked: await checked(), shown: await shown() }));
  await scheme('dark'); await waitFor(`document.documentElement.style.colorScheme === 'dark'`, 8000);
  check(await shown() === 'dark' && await checked() === 'auto', 'phone 249: Auto did not follow the device to dark ' + JSON.stringify({ shown: await shown(), checked: await checked() }));
  await scheme('light'); await waitFor(`document.documentElement.style.colorScheme === 'light'`, 8000);
  check(await shown() === 'light', 'phone 249: Auto did not follow the device back to light');
  // Dark: one dark theme, which stays when the device turns light
  await tapOn('.phone-menu [data-comfort="dark"]'); await sleep(800);
  await scheme('light'); await sleep(400);
  check(await shown() === 'dark' && await checked() === 'dark', 'phone 249: Dark did not stay dark on a light device ' + JSON.stringify({ shown: await shown(), checked: await checked() }));
  // A+ twice: the words grow; A+ to the end turns it off; the size and Dark survive a reload
  const before = await wordsSize();
  await tapOn('.phone-menu [data-comfort-size="1"]'); await tapOn('.phone-menu [data-comfort-size="1"]'); await sleep(300);
  const grown = await wordsSize();
  check(await menuOpen() && grown > before * 1.25, 'phone 249: A+ twice did not make the words larger (or closed the sheet) ' + JSON.stringify({ before, grown }));
  for (let i = 0; i < 6; i++) await tapOn('.phone-menu [data-comfort-size="1"]');
  check(await evaluate(`document.querySelector('.phone-menu [data-comfort-size="1"]').getAttribute('aria-disabled')`) === 'true', 'phone 249: A+ is not off at the largest size');
  const largest = await wordsSize();
  if (!await device(390, 844, '#numbers')) { problems.push('phone 249: the page did not reload'); return; }
  await settle(600);
  const kept = { size: await wordsSize(), shown: await shown() };
  check(Math.abs(kept.size - largest) < 0.5 && kept.shown === 'dark', 'phone 249: the size of the words or Dark did not survive a reload ' + JSON.stringify({ largest, kept }));
  // reduced motion: Light changes at once, with no circle
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'reduce' }] }); await sleep(300);
  await tapOn('#btnPhoneMore'); await sleep(500);
  await tapOn('.phone-menu [data-comfort="light"]');
  check(await shown() === 'light' && await checked() === 'light', 'phone 249: Light under reduced motion did not change the colours at once');
  await tapOn('.phone-menu [data-comfort-size="-1"]'); await sleep(200);
  check(await evaluate(`document.querySelector('.phone-menu [data-comfort-size="1"]').hasAttribute('aria-disabled')`) === false, 'phone 249: A+ stays off after A−');
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  await scheme('');
  // P1: a phone lying down on the title slide: its own "Swipe left to start" line, no second pill; on the next slide the pill shows and clears the bar
  if (!await device(844, 390, '#title')) { problems.push('phone 249 lying: the page did not start'); return; }
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  if (!await device(844, 390, '#title')) { problems.push('phone 249 lying: the page did not restart'); return; }
  await sleep(2600);
  const title = await evaluate(`({ own: [...document.querySelectorAll('#stage > section.scene.is-active .hero .on-touch')].some(e => e.getClientRects().length), pill: !!document.querySelector('.fullscreen-hint.is-keys') })`);
  check(!(title.own && title.pill), 'phone 249 lying: the title slide shows its own "Swipe left to start" and the pill too ' + JSON.stringify(title));
  await evaluate(`document.getElementById('btnNext').click(); 1`); await settle(400); await sleep(1500);
  const pill = await evaluate(`(h => h ? Math.round(h.getBoundingClientRect().bottom) : null)(document.querySelector('.fullscreen-hint.is-keys'))`);
  const bar = await evaluate(`(c => Math.round(document.getElementById('deck').getBoundingClientRect().top + c.offsetTop + Math.min(...[...c.children].filter(e => e.getClientRects().length).map(e => e.offsetTop))))(document.querySelector('.controls'))`);   // (the bar's place when it shows, whatever its hiding transform: offsets ignore transforms)
  check(pill !== null && pill <= bar, 'phone 249 lying: the hint pill did not show on the next slide, or it overlaps the bar ' + JSON.stringify({ pill, bar }));
  // P2: the what-if's words in French put a no-break space before the colon
  if (!await device(390, 844, '?lang=fr')) { problems.push('phone 249 fr: the page did not start'); return; }
  await goTo('what-if', 600); await sleep(300);
  const value = await evaluate(`document.querySelector('.phone-whatif-value')?.textContent || ''`);
  check(/\S : \S/.test(value), 'phone 249 fr: the what-if\'s words are not written "label : value" in French ' + JSON.stringify(value));
  });

  await part('phone250', 4, async () => {
  // ---- Round 250 (phone): P5 the agenda is said once (its chapters are buttons in the words, the slide's own hidden from a screen reader; a tap goes to the chapter);
  //      P2 the ⋯ sheet's Light after Dark comes back to the light theme used before (Editorial), not the built-in Light; P6 a phone lying down has a Colours button with Auto / Light / Dark
  const theme = () => evaluate(`document.documentElement.dataset.theme || ''`);
  if (!await device(390, 844, '#agenda')) { problems.push('phone 250: the page did not start'); return; }
  await evaluate(`try { localStorage.clear(); localStorage.setItem('presentation-deck.theme', JSON.stringify('Editorial')); } catch (e) {} 1`);
  if (!await device(390, 844, '#agenda')) { problems.push('phone 250: the page did not restart'); return; }
  await sleep(900);
  const said = await evaluate(`(() => { const scene = document.querySelector('#stage > .scene.is-active'), out = [];
    const hidden = e => { for (let n = e; n && n !== document; n = n.parentElement) { if (n.getAttribute && (n.getAttribute('aria-hidden') === 'true' || n.hasAttribute('inert') || n.hidden)) return true; const cs = getComputedStyle(n); if (cs.display === 'none' || cs.visibility === 'hidden') return true; } return false; };
    const walker = document.createTreeWalker(scene, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) { const words = node.textContent.replace(/\s+/g, ' ').trim(); if (words && !node.parentElement.closest('.speaker-notes, .sr-only, script, style') && !hidden(node.parentElement)) out.push(words); }
    return { stage: out, stops: [...scene.querySelectorAll('button, a[href], [tabindex]')].filter(e => e.tabIndex >= 0).length, words: [...document.querySelectorAll('.phone-text .phone-goto')].map(b => b.textContent.replace(/\s+/g, ' ').trim()) }; })()`);
  check(!said.stage.length && !said.stops && said.words.length === 3 && said.words.every(w => /^0\d \S/.test(w)), 'phone 250 P5: the agenda is said twice (the slide and the words), or its chapters are not buttons in the words ' + JSON.stringify(said));
  const small = await tooSmall('.phone-text .phone-goto');
  check(!small.length, 'phone 250 P5: a chapter button in the words is under 44 px ' + JSON.stringify(small));
  const goal = await evaluate(`document.querySelectorAll('#stage > .scene.is-active .agenda-item[data-goto]')[1].dataset.goto`);
  const second = await middle(`document.querySelectorAll('.phone-text .phone-goto')[1]`);
  if (second) await tap(second[0], second[1]);
  await settle(600);
  check(!!second && await evaluate(`document.querySelector('#stage > .scene.is-active').dataset.name`) === goal, 'phone 250 P5: a tap on the second chapter in the words did not go to that chapter: ' + await evaluate(`location.hash`));
  // P2: Editorial, then Dark, then Light: Editorial again
  check(await theme() === 'Editorial', 'phone 250 P2: the page did not start in Editorial: ' + await theme());
  await tapOn('#btnPhoneMore'); await sleep(500);
  await tapOn('.phone-menu [data-comfort="dark"]'); await sleep(900);
  const dark = await theme();
  await tapOn('.phone-menu [data-comfort="light"]'); await sleep(900);
  check(dark === 'Dark' && await theme() === 'Editorial', 'phone 250 P2: Light after Dark did not come back to Editorial ' + JSON.stringify({ dark, light: await theme() }));
  await tapOn('.phone-menu [data-comfort="dark"]'); await sleep(900);
  await tapOn('.phone-menu [data-comfort="light"]'); await sleep(900);
  check(await theme() === 'Editorial', 'phone 250 P2: a second Dark and Light did not keep Editorial: ' + await theme());
  // P6: lying down, a Colours button in the bar (44 px), a menu with the three colour choices only; Dark changes the colours; Esc gives the focus back
  if (!await device(844, 390, '#numbers')) { problems.push('phone 250 lying: the page did not start'); return; }
  await settle(400);
  const button = await evaluate(`(b => b && b.getClientRects().length ? { w: Math.round(b.getBoundingClientRect().width), h: Math.round(b.getBoundingClientRect().height), name: b.getAttribute('aria-label') } : null)(document.getElementById('btnComfort'))`);
  check(button && button.w >= 44 && button.h >= 44 && button.name === 'Colours', 'phone 250 P6: a phone lying down has no Colours button of 44 px in its bar ' + JSON.stringify(button));
  if (await evaluate(`document.getElementById('deck').classList.contains('is-idle')`)) { await tap(422, 360); await sleep(500); }   // (the bar at rest: a first tap at its place brings it up)
  await tapOn('#btnComfort'); await sleep(600);
  const menu = await evaluate(`(m => m && !m.hidden ? { radios: m.querySelectorAll('[data-comfort]').length, sizes: m.querySelectorAll('[data-comfort-size]').length, items: m.querySelectorAll('[data-opens], [data-do]').length, label: m.getAttribute('aria-labelledby'), inView: (r => r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth)(m.getBoundingClientRect()), expanded: document.getElementById('btnComfort').getAttribute('aria-expanded') } : null)(document.querySelector('.phone-menu'))`);
  check(menu && menu.radios === 3 && !menu.sizes && !menu.items && menu.label === 'btnComfort' && menu.inView && menu.expanded === 'true', 'phone 250 P6: the Colours menu of a lying phone is not Auto / Light / Dark only, in view ' + JSON.stringify(menu));
  const smallLying = await tooSmall('.phone-menu [data-comfort]');
  check(!smallLying.length, 'phone 250 P6: a colour choice of the lying menu is under 44 px ' + JSON.stringify(smallLying));
  await tapOn('.phone-menu [data-comfort="light"]'); await sleep(900);
  check(await evaluate(`document.querySelector('.phone-menu [data-comfort="light"]')?.getAttribute('aria-checked')`) === 'true' && await evaluate(`document.documentElement.style.colorScheme`) === 'light', 'phone 250 P6: Light in the lying menu did not change the colours');
  await evaluate(`document.querySelector('.phone-menu [data-comfort="light"]')?.focus(); 1`); await key('Escape', 'Escape', 27); await sleep(400);
  await waitFor(`!!document.querySelector('.phone-menu')`, 8000);
  check(await evaluate(`document.querySelector('.phone-menu').hidden && document.activeElement === document.getElementById('btnComfort') && document.getElementById('btnComfort').getAttribute('aria-expanded') === 'false'`), 'phone 250 P6: Esc did not close the Colours menu and give the focus back to its button');
  // upright again: no Colours button (the ⋯ sheet has the row)
  if (!await device(390, 844, '#numbers')) { problems.push('phone 250 upright: the page did not start'); return; }
  check(await evaluate(`!document.getElementById('btnComfort').getClientRects().length`), 'phone 250 P6: the Colours button shows on a phone held upright');
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  });
  await part('phone251', 2, async () => {
  // ---- Round 251 (phone): the feature Read aloud of the words, from the ⋯ sheet, with a stand-in voice (speechSynthesis replaced: no sound in a test)
  if (!await device(390, 844)) { problems.push('phone 251: the page did not start'); return; }
  check(/^Swipe left to start$/.test(await evaluate(`(document.querySelector('.phone-text .phone-start') || {}).textContent || ''`)), 'phone 251 P5: the first slide on a phone does not say "Swipe left to start" any more');
  const stepped = await evaluate(`[...document.querySelectorAll('#stage > section.scene')].find(s => s.querySelectorAll('li[data-reveal-step]').length >= 2 && !s.querySelector('.fx-quiz, .fx-poll'))?.dataset.name || ''`);
  await goTo(stepped, 600);
  await evaluate(`(() => { window.__spoken = []; window.__cancels = 0;
    const fake = { speak(u) { __spoken.push({ text: u.text, lang: u.lang, rate: u.rate }); window.__u = u; }, cancel() { __cancels++; }, pause() {}, resume() {}, getVoices() { return []; }, addEventListener() {}, removeEventListener() {} };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: fake }); window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } }; })(); 1`);
  check(!await evaluate(`!!document.querySelector('.phone-text .phone-read')`), 'phone 251: the Read aloud row shows on a phone before Read aloud is on');
  await tapOn('#btnPhoneMore'); await sleep(500);
  const item = await evaluate(`(b => b ? [b.textContent.trim(), Math.round(b.getBoundingClientRect().height)] : null)(document.querySelector('.phone-menu [data-do="readAloud"]'))`);
  check(item && item[0] === 'Read aloud' && item[1] >= 44, 'phone 251: the ⋯ sheet has no Read aloud item of 44 px ' + JSON.stringify(item));
  await tapOn('.phone-menu [data-do="readAloud"]'); await sleep(400);
  const reading = await evaluate(`(() => { const u = window.__u; if (!u) return null; u.onstart(); const word = u.text.split(/\\s/)[0]; u.onboundary({ name: 'word', charIndex: 0, charLength: word.length }); const s = document.querySelector('.phone-text .is-spoken'), row = document.querySelector('.phone-text > .phone-read');
    return { word, spoken: s ? s.textContent : '', row: row ? [row === row.parentElement.firstElementChild, ...[...row.querySelectorAll('button')].map(b => b.hidden ? 'hidden' : b.textContent.trim() + ':' + Math.round(b.getBoundingClientRect().height))] : null }; })()`);
  check(reading && reading.spoken === reading.word && reading.row && reading.row[0] && /^Stop reading:(4[4-9]|[5-9]\d)$/.test(reading.row[1]) && /^1×:(4[4-9]|[5-9]\d)$/.test(reading.row[2]), 'phone 251: ⋯ › Read aloud does not read with the word underlined, or its row (Stop, speed, 44 px) is not on top of the words ' + JSON.stringify(reading));
  const small = await tooSmall('.phone-text .phone-read button');
  check(!small.length, 'phone 251: a button of the Read aloud row is under 44 px ' + JSON.stringify(small));
  await evaluate(`__spoken = []; 1`);
  await swipe(300, 120, 80, 120); await settle(700);
  const next = await evaluate(`(() => { const now = [...document.querySelectorAll('.phone-text .phone-now')].map(e => e.textContent.replace(/\\s+/g, ' ').trim()), said = __spoken.map(u => u.text.replace(/\\s+/g, ' ').trim()); return { now, said: said.slice(0, 2) }; })()`);
  check(next.now.length && next.said.length && next.now.some(line => line.includes(next.said[0].slice(0, 12))), 'phone 251: a swipe while reading does not read the new click\'s lines ' + JSON.stringify(next));
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }); await sleep(200);
  await evaluate(`(() => { const u = window.__u; u.onstart(); u.onboundary({ name: 'word', charIndex: 0, charLength: 2 }); })(); 1`);
  check(await evaluate(`(s => !!s && getComputedStyle(s).transitionProperty === 'none')(document.querySelector('.phone-text .is-spoken'))`), 'phone 251: the word mark still moves with reduced motion');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await tapOn('#btnPhoneMore'); await sleep(500);
  check(await evaluate(`(document.querySelector('.phone-menu [data-do="readAloud"]') || {}).textContent?.trim()`) === 'Stop reading', 'phone 251: the ⋯ sheet does not offer Stop reading while it reads');
  await tapOn('.phone-menu [data-do="readAloud"]'); await sleep(400);
  check(await evaluate(`!document.querySelector('.phone-text .phone-read') && !document.querySelector('.phone-text .is-spoken') && __cancels > 0`), 'phone 251: Stop reading did not stop, or left its row or mark');
  await evaluate(`try { localStorage.clear(); } catch (e) {} 1`);
  });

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
    await tapOn('.narrated-start button'); await sleep(1600);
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
    rmSync(folder, { recursive: true, force: true });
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
    rmSync(folder, { recursive: true, force: true });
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
    rmSync(folder, { recursive: true, force: true });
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
    rmSync(folder, { recursive: true, force: true });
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

  if (errors.length) problems.push('script errors: ' + errors.slice(0, 3).join(' | '));
} finally {
  await close();
}
console.log(`touch_flows: ${partsRun} flows, ${problems.length} problems, ${warnings.size} warnings`);
problems.forEach(p => console.log('  ' + p));
[...warnings.keys()].forEach(w => console.log('  WARN ' + w));
if (problems.length) process.exitCode = 1;
