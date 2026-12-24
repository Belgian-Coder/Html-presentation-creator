// ui_flows part present252 (round 252, presenting): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=present252 node tests/ui_flows.mjs).
//   A copy of the sample deck whose "5 min" version has times of its own (data-routes "times", 4:00 in all, the title 0:20):
//   the pace line before the start says "Planned total 4:00 · the clock starts when you go to slide 2" (S4), the countdown 3:40, the chapter headings count only the version's slides (S3),
//   the cue sheet follows the version; a rehearsal of the version shows the version's thin Run of show bar and "Use as the times of 5 min", which writes the version's
//   browser key (estimates:v-5min), never the full talk's plan (S1 and the feature); the kept run names the version; Settings › Talk versions has the bar with the run as a ghost,
//   Settings › Rehearsals lists only the version's 7 slides; the full talk's cue sheet keeps its plan. In the editor, Rehearsals… › Use my average times writes the version's
//   times in data-routes (ONE undo step) and leaves every data-estimate alone. Also S2: the French process slide fits on a touch screen and no step title breaks inside a word.
import { opened } from './helpers.mjs';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { quiet, presenterReady } from './quiet.mjs';

const TIMES = { title: 20, 'what-if': 40, cockpit: 40, captions: 40, share: 40, next: 40, thanks: 20 };   // (4:00; the countdown starts after the title: 3:40)
const KEY = 'presentation-deck.estimates';

/** The deck: the sample deck, its "5 min" version with times of its own. Null when the sample's version is not where it was. */
function fixtureOf(page, folder) {
  const html = readFileSync(page, 'utf8'), from = '"minutes":5}]';
  if (!html.includes(from)) return null;
  const file = join(folder, 'times252.html');
  writeFileSync(file, html.replace(from, '"minutes":5,"times":' + JSON.stringify(TIMES) + '}]'));
  return file;
}
/** "m:ss" to seconds (NaN when it is not one). */
const secondsOf = text => { const m = /(\d+):(\d\d)/.exec(text || ''); return m ? Number(m[1]) * 60 + Number(m[2]) : NaN; };

/** The part (round 252, presenting), with the helpers of ui_flows.mjs. */
export async function present252({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, send, startEditor, folder, page }) {
  const file = fixtureOf(page, folder);
  if (!file) { problems.push('present252: the sample deck has no "5 min" version to give times'); return; }
  const url = pathToFileURL(file).href;
  const openAt = opened(problems, 'ui_present252 openAt', async (width, height, query = '', hash = '', touch = false) => {
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: touch && width < 800 });
    await touchScreen(touch);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'pointer', value: touch ? 'coarse' : 'fine' }, { name: 'hover', value: touch ? 'none' : 'hover' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
    await leavePage(url + query + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await quiet(evaluate, 1500); await evaluate(`document.body.focus(); 1`);
    return true;
  });
  const own = new Set((await send('Target.getTargets')).result.targetInfos.map(t => t.targetId));
  const closeOthers = async () => { for (const t of (await send('Target.getTargets')).result.targetInfos) if (t.type === 'page' && !own.has(t.targetId)) await send('Target.closeTarget', { targetId: t.targetId }).catch(() => {}); };
  /** The cue sheet's summary line and its time column, through Settings › Print a cue sheet (the print dialog stubbed); Settings closes again. */
  const cueSheet = async () => {
    await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); window.print = () => { const s = document.querySelector('.cue-sheet'); window.__cue252 = s && { head: s.querySelector('.cue-head p').textContent, rows: s.querySelectorAll('tbody tr').length }; }; window.__cue252 = null; document.getElementById('btnSettings').click(); 1`); await sleep(1200);
    await evaluate(`document.getElementById('btnPrintCues')?.click(); 1`); await sleep(800);
    const sheet = await evaluate(`window.__cue252`);
    await press('Escape'); await sleep(600);
    return sheet;
  };

  // 1. the full talk's cue sheet: its planned total is the one the full talk must keep
  let fullBefore = null;
  if (await openAt(1280, 720)) fullBefore = await cueSheet();
  check(fullBefore && /^All slides/.test(fullBefore.head), 'present252: the full talk\'s cue sheet did not print ' + JSON.stringify(fullBefore));

  // 2. the "5 min" version in the presenter view: S4 words before the start, the countdown 3:40, the chapter headings plan only its slides (S3), its cue sheet 4:00
  if (await openAt(1280, 720, '?route=v-5min')) {
    const sheet = await cueSheet();
    check(sheet && /^5 min · 7 slides · planned 4:00/.test(sheet.head) && sheet.rows === 7, 'present252: the cue sheet of "5 min" does not plan its own times (7 slides, 4:00) ' + JSON.stringify(sheet));
    await press('p'); await presenterReady(evaluate);
    if (await evaluate(`!!document.querySelector('.presenter-tools')`)) {
      const start = await evaluate(`({ pace: document.querySelector('.presenter-pace').title, countdown: document.querySelector('.presenter-countdown').textContent,
        heads: [...document.querySelectorAll('.presenter-chapter-head')].map(h => ({ hidden: h.hidden, sum: h.querySelector('.chapter-sum').textContent })) })`);
      check(start.pace === 'Planned total 4:00 · the clock starts when you go to slide 2', 'present252 S4: before the start the pace line does not say "Planned total 4:00 · the clock starts when you go to slide 2" ' + JSON.stringify(start.pace));
      check(/3:40/.test(start.countdown), 'present252 S4: the countdown before the start is not 3:40 (4:00 without the title slide) ' + JSON.stringify(start.countdown));
      const planned = start.heads.reduce((sum, head) => sum + secondsOf(head.sum), 0);
      check(start.heads.length > 3 && start.heads.every(head => head.hidden) && planned === 240, 'present252 S3: the chapter headings of a version show, or plan slides the version leaves out (expected 4:00 in all) ' + JSON.stringify({ planned, heads: start.heads }));
      // 3. a rehearsal of the version: four visits of 3.6 s; the sheet shows the version's bar and "Use as the times of 5 min"
      await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(400);
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); 1`);
      for (let i = 0; i < 3; i++) { await sleep(3600); await press('ArrowRight'); }
      await sleep(3600);
      await evaluate(`document.querySelector('.presenter-rehearse').click(); 1`); await sleep(1500);
      const shown = await evaluate(`(s => s && { bar: (b => b && { route: b.dataset.route, role: b.getAttribute('role'), label: b.getAttribute('aria-label'), plan: b.querySelectorAll('.is-plan .version-runshow-seg').length, ghost: b.querySelectorAll('.is-ghost .version-runshow-seg').length, h: Math.round(b.getBoundingClientRect().height) })(s.querySelector('.version-runshow')),
        use: [...s.querySelectorAll('button')].map(b => b.textContent).find(t => /^Use /.test(t)) })(document.querySelector('.rehearsal-sheet'))`);
      check(shown && shown.bar && shown.bar.route === 'v-5min' && shown.bar.role === 'img' && /^Run of show of 5 min: planned 4:00, last rehearsal \d+:\d\d\.$/.test(shown.bar.label) && shown.bar.plan >= 3 && shown.bar.ghost === shown.bar.plan && shown.bar.h <= 40,
        'present252 feature: the sheet after a rehearsal of "5 min" has no thin Run of show bar of the version (plan and the run as a ghost) ' + JSON.stringify(shown));
      check(shown && /^Use as the times of 5 min for the \d+ furthest slides$|^Use as the time of 5 min for the furthest slide$/.test(shown.use || ''), 'present252 S1: the sheet does not offer "Use as the times of 5 min" ' + JSON.stringify(shown && shown.use));
      await evaluate(`[...document.querySelectorAll('.rehearsal-sheet button')].find(b => /^Use /.test(b.textContent))?.click(); 1`); await sleep(900);
      const used = await evaluate(`({ version: JSON.parse(localStorage.getItem('${KEY}:v-5min') || 'null'), base: localStorage.getItem('${KEY}'), toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' '),
        kept: (list => list && list.length ? list[list.length - 1].route : null)(JSON.parse(localStorage.getItem('presentation-deck.rehearsals') || 'null')), pace: document.querySelector('.presenter-pace').title })`);
      const names = Object.keys(used.version || {}), expected = Object.entries(TIMES).reduce((sum, [name, seconds]) => sum + (used.version && name in used.version ? used.version[name] : seconds), 0);
      check(names.length >= 1 && names.every(name => name in TIMES && used.version[name] >= 3 && used.version[name] <= 20) && used.base === null, 'present252 S1: "Use as the times" did not write the version\'s browser key only (estimates:v-5min, the full talk\'s untouched) ' + JSON.stringify(used));
      check(/5 min now follows this rehearsal for \d+ slides?\. All slides keeps its plan\./.test(used.toast) && used.kept === 'v-5min', 'present252 S1: the toast does not name the version, or the kept run does not name it ' + JSON.stringify(used));
      check(secondsOf((/planned total (\d+:\d\d)/i.exec(used.pace) || [])[1]) === expected, 'present252 S1: the pace line does not follow the version\'s new times ' + JSON.stringify({ pace: used.pace, expected }));
      await press('Escape'); await sleep(300); await press('Escape'); await sleep(800); await closeOthers();
      // 4. Settings: the version's cue sheet follows; Talk versions has its bar with the run as a ghost; Rehearsals lists only its 7 slides; the full talk keeps its plan
      const after = await cueSheet();
      check(after && secondsOf((/planned (\d+:\d\d)/.exec(after.head) || [])[1]) === expected, 'present252 S1: the cue sheet of "5 min" does not follow its new times ' + JSON.stringify({ after, expected }));
      await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); document.getElementById('btnSettings').click(); 1`); await sleep(1200);
      await evaluate(`document.querySelector('#settingsNav [data-page="talk"]').click(); 1`); await sleep(400);   // (round 253: Settings opens on Quick; versions and rehearsals are on Talk)
      const settings = await evaluate(`({ bar: (b => b && { ghost: b.querySelectorAll('.is-ghost .version-runshow-seg').length, inside: b.getBoundingClientRect().right <= b.parentElement.getBoundingClientRect().right + 1 })(document.querySelector('#routeSection .version-runshow[data-route="v-5min"]')),
        slides: [...document.querySelectorAll('#rehearsalView .rehearsal-slide')].map(s => s.dataset.name), note: document.querySelector('#rehearsalView .settings-note')?.textContent || '' })`);
      check(settings.bar && settings.bar.ghost > 0 && settings.bar.inside, 'present252 feature: Settings › Talk versions has no bar of "5 min" with its last rehearsal as a ghost ' + JSON.stringify(settings.bar));
      check(settings.slides.length === 7 && settings.slides.every(name => name in TIMES) && /^Your last runs of 5 min/.test(settings.note), 'present252 feature: Settings › Rehearsals does not list only the 7 slides of "5 min" ' + JSON.stringify(settings));
      await evaluate(`(s => { s.value = ''; s.dispatchEvent(new Event('change', { bubbles: true })); })(document.getElementById('routeSelect')); 1`); await sleep(800);
      await press('Escape'); await sleep(600);
      const full = await cueSheet();
      check(full && fullBefore && full.head === fullBefore.head, 'present252 S1: the full talk\'s plan changed after a rehearsal of "5 min" was used ' + JSON.stringify({ before: fullBefore && fullBefore.head, after: full && full.head }));
    } else problems.push('present252: the presenter view did not open on "5 min"');
  } else problems.push('present252: the deck with the version\'s times did not open');
  await closeOthers();

  // 5. the editor: Rehearsals… › Use my average times, with "5 min" presented: the version's times in data-routes, ONE undo step; no data-estimate changes
  const { result: { identifier: hooks } } = await call('Page.addScriptToEvaluateOnNewDocument', { source: 'window.__deckTestHooks = true;' });   // (round 252: the page installs window.__deckCopyReceipt only when a test set this before it started)
  try {
  if (await startEditor(1366, 768, false, file, '', '?route=v-5min')) {
    await evaluate(`localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 60000, kind: 'rehearsal', totalMs: 94000, route: 'v-5min', slides: { 'what-if': { ms: 61000, steps: [61000], early: [], visits: [61000] }, cockpit: { ms: 33000, steps: [33000], early: [], visits: [33000] } } }])); 1`);
    const model = `(d => ({ routes: d.getElementById('deck').getAttribute('data-routes'), estimates: [...d.querySelectorAll('#stage > section.scene')].map(s => s.getAttribute('data-name') + ':' + s.getAttribute('data-estimate')).join(' ') }))(new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'))`;
    const before = await evaluate(model), steps = () => evaluate(`Number(document.querySelector('.editor').dataset.undoSteps || 0)`), stepsBefore = await steps();
    await evaluate(`document.querySelector('[data-menu-id="slide"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="rehearsals"]').click(); 1`); await sleep(900);
    const list = await evaluate(`[...document.querySelectorAll('.editor-dialog .rehearsal-slide')].map(s => s.dataset.name)`);
    check(list.length === 7 && list.every(name => name in TIMES), 'present252 feature: the editor\'s Rehearsals… with "5 min" presented does not list only its 7 slides ' + JSON.stringify(list));
    await evaluate(`document.querySelector('.editor-dialog [data-rehearsal="plan"]').click(); 1`); await sleep(500);
    await evaluate(`document.querySelectorAll('.toast').forEach(t => t.remove()); document.querySelector('.editor-dialog [data-rehearsal="write"]').click(); 1`); await sleep(900);
    const written = await evaluate(model), toast = await evaluate(`[...document.querySelectorAll('.toast')].map(t => t.textContent).join(' ')`), stepsAfter = await steps();
    const version = (JSON.parse(written.routes || '[]').find(route => route.id === 'v-5min') || {}).times || {};
    check(version['what-if'] === 60 && version.cockpit === 35 && version.title === 20 && written.estimates === before.estimates && stepsAfter === stepsBefore + 1,
      'present252 S1 editor: Use my average times with "5 min" presented does not write its times in data-routes as ONE undo step, or changed a slide\'s data-estimate ' + JSON.stringify({ version, steps: [stepsBefore, stepsAfter], same: written.estimates === before.estimates }));
    check(/in 5 min now follows your rehearsals\. All slides keeps its plan\./.test(toast), 'present252 S1 editor: the message does not name the version ' + JSON.stringify(toast));
    await press('Escape'); await sleep(500);
    await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(800);
    const back = await evaluate(model);
    check(back.routes === before.routes && back.estimates === before.estimates, 'present252 S1 editor: one Ctrl+Z does not take the version\'s times back ' + JSON.stringify({ before: before.routes, back: back.routes }));
  } else problems.push('present252: the editor did not open on the deck with the version\'s times');

  // 5b. final review 2: times of "5 min" this browser kept (a rehearsal used as its times before the editor opened) go into the file once; with the editor open the file is the
  //     source: Use my average times writes data-routes and drops the browser's older times of those slides (no stale copy with my settings), Undo shows the file's times again
  const kept = (await call('Page.addScriptToEvaluateOnNewDocument', { source: `try { localStorage.setItem('${KEY}:v-5min', JSON.stringify({ 'what-if': 45, cockpit: 50 })); } catch (e) {}` })).result.identifier;
  let opened = false;
  try { opened = await startEditor(1366, 768, false, file, '', '?route=v-5min'); } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: kept }).catch(() => {}); }
  if (opened) {
    const times = () => evaluate(`(d => (JSON.parse(d.getElementById('deck').getAttribute('data-routes') || '[]').find(r => r.id === 'v-5min') || {}).times || {})(new DOMParser().parseFromString(window.__deckCopyReceipt({}).own, 'text/html'))`);
    const browser = () => evaluate(`JSON.parse(localStorage.getItem('${KEY}:v-5min') || 'null')`);
    const taken = await times();
    check(taken['what-if'] === 45 && taken.cockpit === 50 && taken.captions === 40, 'present252 final review 2: the times of "5 min" this browser kept do not go into the editor\'s file at the start ' + JSON.stringify(taken));
    await evaluate(`localStorage.setItem('presentation-deck.rehearsals', JSON.stringify([{ at: Date.now() - 60000, kind: 'rehearsal', totalMs: 94000, route: 'v-5min', slides: { 'what-if': { ms: 61000, steps: [61000], early: [], visits: [61000] }, cockpit: { ms: 33000, steps: [33000], early: [], visits: [33000] } } }])); 1`);
    await evaluate(`document.querySelector('[data-menu-id="slide"]').click(); 1`); await sleep(400);
    await evaluate(`document.querySelector('.editor-menubar-menu [data-command="rehearsals"]').click(); 1`); await sleep(900);
    const listed = await evaluate(`[...document.querySelectorAll('.editor-dialog .rehearsal-slide')].map(s => s.textContent.replace(/\s+/g, ' ')).join(' / ')`);
    await evaluate(`document.querySelector('.editor-dialog [data-rehearsal="plan"]').click(); 1`); await sleep(500);
    await evaluate(`document.querySelector('.editor-dialog [data-rehearsal="write"]').click(); 1`); await sleep(900);
    const written = await times(), left = await browser();
    check(written['what-if'] === 60 && written.cockpit === 35 && !(left && ('what-if' in left || 'cockpit' in left)), 'present252 final review 2: Use my average times in the editor does not write the file\'s times or leaves this browser\'s older ones (a copy with my settings would carry them) ' + JSON.stringify({ written, left, listed }));
    await press('Escape'); await sleep(500);
    await evaluate(`document.activeElement && document.activeElement.blur(); 1`);
    await call('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await call('Input.dispatchKeyEvent', { type: 'keyUp', key: 'z', code: 'KeyZ', windowsVirtualKeyCode: 90, modifiers: 2 }); await sleep(800);
    const back = await times(), leftAfter = await browser();
    check(back['what-if'] === 45 && back.cockpit === 50 && !(leftAfter && ('what-if' in leftAfter || 'cockpit' in leftAfter)), 'present252 final review 2: Undo does not bring back the file\'s times of "5 min", or this browser\'s key came back ' + JSON.stringify({ back, leftAfter }));
  } else problems.push('present252: the editor did not open with the times this browser kept');
  } finally { await call('Page.removeScriptToEvaluateOnNewDocument', { identifier: hooks }).catch(() => {}); }

  // 6. S2: the French process slide on a touch screen fits the slide at three sizes; no step title breaks inside a word (nl and en too, mouse and touch)
  for (const [width, height] of [[1280, 720], [768, 1024], [390, 844]]) for (const touch of [true, false]) for (const lang of ['fr', 'nl', 'en']) {
    if (!touch && width !== 1280) continue;
    if (!await openAt(width, height, '?lang=' + lang, '#process', touch)) { problems.push(`present252 S2: the process slide did not open ${width}x${height}`); continue; }
    const seen = await evaluate(`(s => { const lis = [...s.querySelectorAll('.process-steps > li')], room = s.offsetHeight;
      const broken = [...s.querySelectorAll('.process-steps b')].filter(b => { const words = [...b.childNodes].filter(n => n.nodeType === 3 || getComputedStyle(n).display !== 'none').map(n => n.textContent).join('').trim().split(/\\s+/); const r = document.createRange(); r.selectNodeContents(b); const lines = new Set([...r.getClientRects()].map(x => Math.round(x.top))).size; return lines > words.length; }).map(b => b.textContent);
      return { coarse: matchMedia('(pointer: coarse)').matches, below: Math.max(...lis.map(li => li.offsetTop + li.offsetHeight)) - room, broken, first: (b => [...b.childNodes].filter(n => n.nodeType === 3 || getComputedStyle(n).display !== 'none').map(n => n.textContent).join(''))(s.querySelector('.process-steps b')) }; })(document.querySelector('#stage > section.scene[data-name="process"]'))`);
    check(seen.coarse === touch && seen.below <= 0 && !seen.broken.length, `present252 S2 ${lang} ${width}x${height} ${touch ? 'touch' : 'mouse'}: the process cards run below the slide or a step title breaks inside a word ` + JSON.stringify(seen));
    if (lang === 'fr' && touch) check(seen.first === 'Touchez ⋯ › Modifier', 'present252 S2: the French touch line of step 1 is not the short one ' + JSON.stringify(seen.first));
  }
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: '' }, { name: 'prefers-reduced-motion', value: 'no-preference' }] });
  await touchScreen(false);
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
}
