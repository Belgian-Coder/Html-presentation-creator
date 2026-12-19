// The browser tests' readiness wait (round 310): instead of a fixed pause, wait until the page is quiet.

/** A page expression (for an `evaluate` that awaits promises) that waits until the page is quiet, at most `ms`:
    at least `frames` frames painted (a frame that does not come, as in a hidden tab, counts after 100 ms), no finite
    animation or transition running anywhere (endless ones do not count), the shown slide settled (`__deckSettled`),
    then one idle moment. Answers true when quiet, false when `ms` ran out first. */
export const quietExpression = (ms, frames = 2) => `(async () => {
  const end = performance.now() + ${Number(ms)};
  const frame = () => new Promise(done => { const late = setTimeout(done, 100); requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); done(); })); });
  const moving = () => document.getAnimations().some(a => a.playState === 'running' && Number.isFinite((a.effect && a.effect.getComputedTiming && a.effect.getComputedTiming().endTime) ?? Infinity));
  const busy = () => moving() || (typeof window.__deckSettled === 'function' && !window.__deckSettled());
  for (let i = 0; i < ${Number(frames)} && performance.now() < end; i++) await frame();
  while (performance.now() < end && busy()) await frame();
  const left = Math.max(1, end - performance.now());
  await new Promise(done => window.requestIdleCallback ? requestIdleCallback(done, { timeout: Math.min(left, 500) }) : setTimeout(done, 1));
  return !busy();
})()`;

/** Waits until the page of `evaluate` is quiet (see quietExpression), at most `ms`; true when quiet. */
export const quiet = (evaluate, ms, frames) => evaluate(quietExpression(ms, frames)).catch(() => false);
