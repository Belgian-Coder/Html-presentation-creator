// ui_flows part r280a (round 280, fixer A): run by tests/ui_flows.mjs (UI_FLOWS_ONLY=r280a node tests/ui_flows.mjs).
//   S1/S2/S4 after a click the poll bars, the slope chart's line and the constellation's lines run on the chart / ease tokens' durations and curves;
//   S6 with reduced motion the emoji rain shows its emoji standing still (no running animation).
import { opened } from './helpers.mjs';
import { pathToFileURL } from 'node:url';

/** The part, with the helpers of ui_flows.mjs. */
export async function r280a({ call, evaluate, waitFor, sleep, press, check, problems, leavePage, touchScreen, page }) {
  const url = pathToFileURL(page).href;
  const open = opened(problems, 'ui_r280a open', async (motion, hash) => {
    await call('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
    await touchScreen(false);
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: motion }] });
    await leavePage(url + '?templates=1' + hash);
    if (!await waitFor(`document.readyState === 'complete' && !!document.querySelector('#stage > section.scene.is-active') && !document.documentElement.hasAttribute('aria-busy')`, 60000)) return false;
    await sleep(2500); return true;
  });
  /** In the page: the running animations under the open slide that match `selector` (property, duration in ms, curve), and the token's duration and curve. */
  const probe = (selector, token) => `(() => { const s = document.querySelector('#stage > section.scene.is-active'), p = document.createElement('i');
    p.style.cssText = 'transition-duration: var(--' + ${JSON.stringify(token.time)} + '); transition-timing-function: var(--' + ${JSON.stringify(token.ease)} + ')'; s.appendChild(p);
    const want = { ms: parseFloat(getComputedStyle(p).transitionDuration) * (getComputedStyle(p).transitionDuration.endsWith('ms') ? 1 : 1000), ease: getComputedStyle(p).transitionTimingFunction }; p.remove();
    const got = document.getAnimations().filter(a => a.effect && a.effect.target && a.effect.target.closest && a.effect.target.closest('#stage > section.scene.is-active') && a.effect.target.matches(${JSON.stringify(selector)}))
      .map(a => ({ ms: a.effect.getTiming().duration, ease: a.effect.getTiming().easing, name: a.transitionProperty || a.animationName }));
    return { want, got }; })()`;
  const same = (seen, label) => check(seen && seen.got.length && seen.got.some(a => Math.abs(a.ms - seen.want.ms) < 1 && a.ease === seen.want.ease.replace(/\s+/g, ' ')),
    'r280a ' + label + ': runs ' + JSON.stringify(seen && seen.got.slice(0, 2)) + ', the token says ' + JSON.stringify(seen && seen.want));
  for (const [name, selector, token, label] of [
    ['template-poll', '.poll-fill', { time: 'chart-grow', ease: 'ease-chart' }, 'S1 poll bars'],
    ['template-slope', '.line', { time: 'chart-grow', ease: 'ease-chart' }, 'S2 slope line'],
    ['template-constellation', '.fx-line', { time: 'duration-medium', ease: 'ease-out' }, 'S4 constellation lines'],
  ]) {
    if (!await open('no-preference', '#' + name)) { problems.push('r280a: the page did not open at ' + name); continue; }
    await evaluate(`document.body.focus(); 1`);
    let seen = null;
    if (name === 'template-slope') { await evaluate(`location.hash = '#template-radar'; 1`); await sleep(1200); await evaluate(`location.hash = '#template-slope'; 1`); await sleep(250); seen = await evaluate(probe(selector, token)); }   // (a slope chart draws itself on entering: no click)
    else for (let click = 0; click < 3 && !(seen && seen.got.length); click++) { await press('ArrowRight'); await sleep(120); seen = await evaluate(probe(selector, token)); }   // (the first click may only bring in the heading)
    same(seen, label);
  }
  if (await open('reduce', '#template-emoji-rain')) {
    await evaluate(`document.body.focus(); 1`); await press('ArrowRight'); await sleep(400);
    const rain = await evaluate(`(() => { const l = document.querySelector('#stage > section.scene.is-active .rain-layer'); return l ? { spans: l.children.length, running: l.getAnimations({ subtree: true }).length, shown: [...l.children].every(s => getComputedStyle(s).opacity === '1') } : null; })()`);
    check(rain && rain.spans > 0 && rain.running === 0 && rain.shown, 'r280a S6: emoji rain under reduced motion: ' + JSON.stringify(rain));
  } else problems.push('r280a: the page did not open at template-emoji-rain');
  await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
}
