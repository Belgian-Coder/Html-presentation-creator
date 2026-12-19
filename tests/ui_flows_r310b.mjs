// ui_flows part r310b (round 310, fixer B: a newcomer's first minutes on a computer): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r310b node tests/ui_flows.mjs).
//   N1 a first visit at 1366 x 768: Next on the controls bar carries the accent on the first slide (the one next step); no button of the bar moves when it goes;
//      after the first slide was left it never comes back in this browser.
//   S1 Settings: Find a setting has the keyboard but no accent ring until a key; Advanced does not open with Reset everything kept in this browser (its card is last);
//      the Look card's switch says it is the same choice as Quick's Light or dark; Slide layouts says Browse all slide layouts.
//   W1 the editor's first open shows the welcome (Start a new talk, From my notes, Make it mine, the tour).
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r310b({ call, evaluate, waitFor, sleep, press, check, problems, freshPage, page }) {
  await call('Emulation.setDeviceMetricsOverride', { width: 1366, height: 768, deviceScaleFactor: 1, mobile: false });
  await call('Emulation.setTouchEmulationEnabled', { enabled: false });
  if (!await freshPage(pathToFileURL(page).href)) { problems.push('r310b: the page did not start fresh'); return; }
  await sleep(1500);
  const BAR = `[...document.querySelectorAll('.controls > button')].filter(b => b.getClientRects().length).map(b => b.id + ':' + Math.round(b.getBoundingClientRect().left) + ',' + Math.round(b.getBoundingClientRect().width))`;   // (left and width: the bar's idle lift moves it up and down as a whole, on purpose)
  const NEXT = `(() => { const b = document.getElementById('btnNext'), probe = document.createElement('i'); probe.style.color = 'var(--color-accent)'; document.body.appendChild(probe); const accent = getComputedStyle(probe).color; probe.remove();
    const s = getComputedStyle(b); return { lit: b.classList.contains('is-start-here'), bg: s.backgroundColor, color: s.color, accent }; })()`;

  // ---- N1: Next is the clear next step on a first visit ----
  const first = await evaluate(NEXT), barBefore = await evaluate(BAR);
  check(first.lit && first.bg !== 'rgba(0, 0, 0, 0)' && first.color !== 'rgb(255, 255, 255)', 'r310b N1: a first visit\'s first slide does not light Next on the bar ' + JSON.stringify(first));
  await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(1200);
  const after = await evaluate(NEXT), barAfter = await evaluate(BAR);
  check(!after.lit, 'r310b N1: Next stays lit after the first slide was left ' + JSON.stringify(after));
  check(JSON.stringify(barBefore) === JSON.stringify(barAfter), 'r310b N1: a button of the bar moved when Next lost its light ' + JSON.stringify({ barBefore, barAfter }));
  await evaluate(`location.hash = '#title'; 1`); await sleep(1200);
  check(!(await evaluate(NEXT)).lit, 'r310b N1: back on the first slide in the same browser, Next is lit again');
  for (const key of ['b', 'b', 'w', 'w']) { await press(key); await sleep(300); }   // (Black and White on and off: the bar keeps its places)
  check(JSON.stringify(await evaluate(BAR)) === JSON.stringify(barBefore), 'r310b N1: the bar moved after Black and White ' + JSON.stringify(await evaluate(BAR)));

  // ---- S1: Settings ----
  await evaluate(`document.body.focus(); 1`); await press('s');
  if (!await waitFor(`!!document.getElementById('settingsSearch') && document.getElementById('settingsSearch').getClientRects().length > 0`, 6000)) { problems.push('r310b S1: Settings did not open'); return; }
  await sleep(600);
  const field = await evaluate(`(() => { const s = document.getElementById('settingsSearch'), c = getComputedStyle(s), probe = document.createElement('i'); probe.style.color = 'var(--color-accent)'; s.parentElement.appendChild(probe); const accent = getComputedStyle(probe).color; probe.remove();
    return { focused: document.activeElement === s, fresh: s.classList.contains('is-fresh'), border: c.borderTopColor, outline: c.outlineColor, shadow: c.boxShadow, accent }; })()`);
  check(field.focused && field.border !== field.accent && field.shadow === 'none' && /, 0\)$|transparent/.test(field.outline), 'r310b S1: Find a setting opens with an accent ring before any key ' + JSON.stringify(field));
  await press('Tab'); await sleep(200); await evaluate(`document.getElementById('settingsSearch').focus(); 1`); await sleep(200);
  const ring = await evaluate(`(s => ({ fresh: s.classList.contains('is-fresh'), outline: getComputedStyle(s).outlineStyle }))(document.getElementById('settingsSearch'))`);
  check(!ring.fresh && ring.outline === 'solid', 'r310b S1: Find a setting has no full ring when the keyboard comes back to it ' + JSON.stringify(ring));
  await evaluate(`document.querySelector('#settingsNav [data-page="advanced"]').click(); 1`); await sleep(700);
  const advanced = await evaluate(`[...document.querySelectorAll('.settings-page[data-page="advanced"] > section')].filter(s => !s.hidden && s.getClientRects().length).map(s => s.id || s.dataset.keywords)`);
  check(advanced.length > 1 && advanced[0] !== 'keptSection' && advanced[advanced.length - 1] === 'keptSection', 'r310b S1: Advanced opens with Reset everything kept in this browser, or it is not the last card ' + JSON.stringify(advanced));
  const words = await evaluate(`({ auto: document.querySelector('#themeAuto + span b').textContent, templates: document.getElementById('btnShowTemplates').textContent.trim() })`);
  check(/^Light or dark: Auto/.test(words.auto) && words.templates === 'Browse all slide layouts', 'r310b S1: the Look card\'s light or dark switch or the Slide layouts button has its old name ' + JSON.stringify(words));
  await evaluate(`document.getElementById('btnCloseSettings').click(); 1`); await sleep(500);

  // ---- W1: the welcome at the editor's first open ----
  if (!await freshPage(pathToFileURL(page).href)) { problems.push('r310b W1: the page did not start fresh'); return; }
  await sleep(1000); await evaluate(`document.body.focus(); 1`); await press('e');
  if (!await waitFor(`!!document.querySelector('.welcome-tile')`, 20000)) { problems.push('r310b W1: the editor\'s first open shows no welcome'); return; }
  const tiles = await evaluate(`[...document.querySelectorAll('.editor-welcome [data-welcome], .editor-welcome .welcome-tour')].map(b => b.dataset.welcome || 'tour')`);
  check(['template', 'notes', 'mine', 'tour'].every(id => tiles.includes(id)), 'r310b W1: the welcome misses a way to start ' + JSON.stringify(tiles));
  await press('Escape'); await sleep(600);
}
