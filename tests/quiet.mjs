// The browser tests' readiness wait (round 310): instead of a fixed pause, wait until the page is quiet.
import { timed } from '../.claude/skills/animated-presentation/scripts/browser.mjs';

/** A page expression (for an `evaluate` that awaits promises) that waits until the page is quiet, at most `ms`:
    at least `frames` frames painted (a frame that does not come, as in a hidden tab, counts after 100 ms), no finite
    animation or transition running (endless ones do not count) on the surface in front (round 311: Settings, else the
    open editor, else the presenter view, else the whole page: a slide's entrance behind the editor is not waited out), the shown slide settled (`__deckSettled`),
    then one idle moment. Answers true when quiet, false when `ms` ran out first. */
export const quietExpression = (ms, frames = 2) => `(async () => {
  const end = performance.now() + ${Number(ms)};
  const frame = () => new Promise(done => { const late = setTimeout(done, 100); requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); done(); })); });
  const deck = document.getElementById('deck'), open = selector => { const e = document.querySelector(selector); return e && !e.hidden ? e : null; };
  const surface = () => open('#settingsPanel') || (deck && deck.classList.contains('is-editing') && open('.editor')) || (deck && deck.classList.contains('is-presenter') && open('.presenter-view')) || null;
  const inside = (a, root) => { const t = a.effect && a.effect.target; return !root || !t || root.contains(t); };
  const moving = () => { const root = surface(); return document.getAnimations().some(a => a.playState === 'running' && inside(a, root) && Number.isFinite((a.effect && a.effect.getComputedTiming && a.effect.getComputedTiming().endTime) ?? Infinity)); };
  const busy = () => moving() || (typeof window.__deckSettled === 'function' && !window.__deckSettled());
  for (let i = 0; i < ${Number(frames)} && performance.now() < end; i++) await frame();
  while (performance.now() < end && busy()) await frame();
  const left = Math.max(1, end - performance.now());
  await new Promise(done => window.requestIdleCallback ? requestIdleCallback(done, { timeout: Math.min(left, 500) }) : setTimeout(done, 1));
  return !busy();
})()`;

/** Waits until the page of `evaluate` is quiet (see quietExpression), at most `ms`; true when quiet. */
export const quiet = (evaluate, ms, frames) => timed('waits', () => evaluate(quietExpression(ms, frames)).catch(() => false));

/** Waits until the presenter view is ready: its chapter list is filled (`data-filled` on the view), every Coming up picture that has room is made, and the page is quiet; at most `ms`, true when ready. */
export const presenterReady = (evaluate, ms = 8000) => timed('waits', () => evaluate(`(async () => {
  const end = performance.now() + ${Number(ms)}, frame = () => new Promise(done => { const late = setTimeout(done, 100); requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); done(); })); });
  const ready = () => { const p = document.querySelector('.presenter-view'); return !!p && p.hasAttribute('data-filled') && !p.querySelector('.presenter-upnext.has-room .presenter-upnext-picture:empty'); };
  while (performance.now() < end) {
    if (ready() && await ${quietExpression(1500)} && ready()) return true;   // (quiet: the strip is fitted after a frame, so ready is asked again)
    await frame();
  }
  return false;
})()`).catch(() => false));
