// flow_runner.mjs: the parts of ui_flows.mjs and touch_flows.mjs and how they run (round 311).
//   A script registers its parts with `part(name, group, body)`, then calls `run()`:
//   - normally it runs them in order (`--shard i/n`: the parts of group g go to shard g % n; ONLY_ENV=a,b: only those);
//   - with `--worker` it waits for part names on stdin, one a line, runs each and answers `@@DONE {json}` on stdout
//     (test.py keeps a few such workers, one browser each, and hands out the parts longest first).
//   A part that throws is recorded as a problem and the next part still runs. Each part starts from the browser's
//   first state (size, touch, media; scripts a part added for new pages are removed after it), so no part leans on
//   the one before. Each lap says where its time went: page loads, sleeps, waits (TEST_LAPS=1 prints it).
//   Short pauses (round 317): a `sleep` of 250 to 1500 ms ends when the page is quiet, after a third of its time at the
//   earliest; a longer one that pace hands over (up to 4000 ms), after half of it. The parts in tests/full-sleeps.txt, a part run again after a failure (test.py sends "NAME full") and
//   TEST_SLEEPS=full keep every pause whole.
import { createInterface } from 'node:readline';
import { readFileSync } from 'node:fs';
import { pace, timing } from '../.claude/skills/animated-presentation/scripts/browser.mjs';
import { quietExpression } from './quiet.mjs';

/** The parts that need their whole pauses ("ui_flows:NAME" a line, # a comment): what they wait for is not seen by `quiet` (a second window, a timer, a "nothing happens" check). */
const FULL_SLEEPS = new Set(readFileSync(new URL('./full-sleeps.txt', import.meta.url), 'utf8').split('\n').map(line => line.replace(/#.*/, '').trim()).filter(Boolean));

/** The parts runner of one script: `label` (ui_flows), `onlyEnv` (UI_FLOWS_ONLY), the shared `problems`, `errors` and
    `warnings` (a Map, or null), and `browser` (the launched browser's `call`) to put the first state back; `freshStart`
    (optional) opens the presentation fresh before the first part of each group and before a part that finds no page
    (about:blank): those parts ran right after the script opened the presentation, when each group was one process. Returns
    { part, run, call } where `call` is `browser` that remembers the new-page scripts a part adds. */
export function flowRunner({ label, onlyEnv, problems, errors, warnings = null, browser, width = 1366, height = 768, beforePart = null, freshStart = null, evaluate = null }) {
  const parts = [], added = new Set();
  let running = false;   // (only a part's own scripts are removed after it, not the script's own for every page)
  /** `browser` that notes the scripts a part adds for new pages (removed when the part ends). */
  const call = async (method, params) => {
    const answer = await browser(method, params);
    if (running && method === 'Page.addScriptToEvaluateOnNewDocument' && answer?.result?.identifier) added.add(answer.result.identifier);
    if (method === 'Page.removeScriptToEvaluateOnNewDocument') added.delete(params?.identifier);
    return answer;
  };
  /** A pause of `ms` that ends when the page is quiet, after a third of the time (over 1500 ms: half) at the earliest; whole when the page cannot say (it loads, a question is open). */
  async function settle(ms) {
    const began = Date.now(), rest = () => ms - (Date.now() - began), pause = time => new Promise(done => setTimeout(done, Math.max(0, time)));
    await pause(ms > 1500 ? ms / 2 : ms / 3);
    timing.sleeps += Date.now() - began;
    const asked = Date.now();
    let late;
    const calm = await Promise.race([evaluate(quietExpression(Math.max(1, rest()), 1)).catch(() => false), new Promise(done => { late = setTimeout(() => done(true), Math.max(0, rest())); })]);
    clearTimeout(late);
    timing.waits += Date.now() - asked;
    if (!calm) { const more = Date.now(); await pause(rest()); timing.sleeps += Date.now() - more; }
  }
  /** The first part of each group (by name). */
  const firstOfGroup = () => new Set([...new Map(parts.slice().reverse().map(p => [p.group, p.name])).values()]);
  /** Registers one part (they run in the order they are registered). */
  const part = (name, group, body) => { parts.push({ name, group, body }); };
  /** The browser's first state for the next part: the launch size, no touch, animations on, no scripts left for new pages. */
  async function firstState() {
    for (const identifier of added) await browser('Page.removeScriptToEvaluateOnNewDocument', { identifier });
    added.clear();
    await browser('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await browser('Emulation.setTouchEmulationEnabled', { enabled: false });
    await browser('Emulation.setEmitTouchEventsForMouse', { enabled: false });
    await browser('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  }
  /** Runs one part: its lap { name, ok, secs, loads, sleeps, waits, problems, warnings }. */
  async function runOne({ name, body }, full = false) {
    const problemsBefore = problems.length, errorsBefore = errors.length, warningsBefore = warnings ? new Set(warnings.keys()) : null;
    const before = { ...timing }, began = Date.now();
    running = true;
    pace.settle = evaluate && !full && process.env.TEST_SLEEPS !== 'full' && !FULL_SLEEPS.has(label + ':' + name) ? settle : null;
    try {
      if (beforePart) await beforePart();
      if (freshStart && (firstOfGroup().has(name) || await evaluate(`location.href === 'about:blank'`).catch(() => true))) await freshStart();
      await body();
    } catch (error) {
      problems.push(`${name}: stopped by an error: ${String(error && error.stack || error).split('\n').slice(0, 3).join(' | ')}`);
    }
    running = false;
    pace.settle = null;
    try { await firstState(); } catch { /* the next part opens its own page */ }
    if (browser.gone && !problems.slice(problemsBefore).some(p => p.includes(browser.gone)))
      problems.push(`${name}: ${browser.gone}`);
    if (errors.length > errorsBefore) problems.push('script errors: ' + errors.slice(errorsBefore, errorsBefore + 3).join(' | '));
    const secs = (Date.now() - began) / 1000, spent = kind => (timing[kind] - before[kind]) / 1000;
    const lap = { name, ok: problems.length === problemsBefore, secs, loads: spent('loads'), sleeps: spent('sleeps'), waits: spent('waits'),
      problems: problems.slice(problemsBefore), warnings: warnings ? [...warnings.keys()].filter(key => !warningsBefore.has(key)) : [] };
    if (browser.gone) lap.browserGone = true;
    return lap;
  }
  const lapLine = lap => `LAP ${lap.name}: ${lap.secs.toFixed(0)} s (loads ${lap.loads.toFixed(0)} s, sleeps ${lap.sleeps.toFixed(0)} s, waits ${lap.waits.toFixed(0)} s, other ${Math.max(0, lap.secs - lap.loads - lap.sleeps - lap.waits).toFixed(0)} s)${lap.ok ? '' : ' FAILED'}`;
  /** Runs the parts (see the top of this file); prints the summary; sets the exit code. */
  async function run() {
    let count = 0;
    if (process.argv.includes('--worker')) {
      const byName = new Map(parts.map(p => [p.name, p]));
      console.log('@@READY');
      for await (const line of createInterface({ input: process.stdin })) {
        const [name, how] = line.trim().split(' ');
        if (!name) continue;
        const found = byName.get(name);
        const lap = found ? await runOne(found, how === 'full') : { name, ok: false, secs: 0, loads: 0, sleeps: 0, waits: 0, problems: [`${label}: no part named ${name}`], warnings: [] };
        console.log('@@DONE ' + JSON.stringify(lap));
      }
      return;
    }
    const shardAt = process.argv.indexOf('--shard'), shard = shardAt > 0 ? (([index, total]) => ({ index, total }))(process.argv[shardAt + 1].split('/').map(Number)) : null;
    const only = process.env[onlyEnv] ? process.env[onlyEnv].split(',') : null;
    if (only) only.filter(name => !parts.some(p => p.name === name)).forEach(name => problems.push(`no part named ${name}`));   // (a typing mistake never passes as "0 problems")
    const failed = [];
    for (const one of parts) {
      if (shard && one.group % shard.total !== shard.index) continue;
      if (only && !only.includes(one.name)) continue;
      count++;
      const lap = await runOne(one);
      if (!lap.ok) failed.push(one.name);
      if (process.env.TEST_LAPS) console.log(lapLine(lap));
      if (lap.browserGone) break;
    }
    const warned = warnings ? `, ${warnings.size} warnings` : '';
    console.log(`${label}: ${count} flows, ${problems.length} problems${warned}`);
    problems.forEach(problem => console.log('  ' + problem));
    if (warnings) [...warnings.keys()].forEach(w => console.log('  WARN ' + w));
    if (failed.length) console.log(`  failed parts (again: ${onlyEnv}=${failed.join(',')}): ${failed.join(', ')}`);
    if (problems.length) process.exitCode = 1;
  }
  return { part, run, runOne, call, names: () => parts.map(p => p.name) };
}
