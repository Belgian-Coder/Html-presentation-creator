#!/usr/bin/env python3
"""All checks, side by side; prints the time of each step and the output of any step that fails.

  python test.py            unit tests (node and python), build --check, src/INDEX.md and part headers current, unused check, deck.py validate,
                            render_check --fast (every slide, split over SHARDS browsers), calm_loops (Calm motion stops the endless loops)
  python test.py --quick    all but the browser steps
  python test.py --full     the default steps plus cue_parity --fast (every slide, live against still copies), ui_flows and touch_flows (split over UI_FLOW_SHARDS and TOUCH_FLOW_SHARDS browsers)
                            (subtitles zip download, grid window Esc, animation row reorder)

The quick steps run at the same time; then the browser steps run side by side, at most TEST_WORKERS at once (default: the
number of processors less 4), the longest first, each split into SHARDS parts (--shard i/n; set TEST_SHARDS to change it). The browser steps run on a copy of Presentation.html made at the start
(.work/suite/Presentation.html), so a build during the run cannot change what they test. A browser step that fails is run
once more after the others (TEST_RETRY_WORKERS at a time, default 4): when it passes then, it is reported as FLAKY (failed under load) with its first output,
and does not fail the run; when it fails again, it fails. Standard library only.
"""
import os
import shutil
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts')
PAGE = os.path.join(ROOT, 'Presentation.html')
SHARDS = int(os.environ.get('TEST_SHARDS', '4'))
UI_FLOW_SHARDS = 21   # ui_flows has twenty-one groups of parts (see `part`; round 308: r308a and r308b start group 20; round 304: r304a, r304b and r304c start group 19; round 302: r302a and r302b start group 18; round 295: groups 0-15 were full, so the new parts start group 16; round 300: group 16 took 468 s, so r298a, r298b and r300 start group 17), balanced by measured part times (TEST_LAPS=1) to at most 395 s of parts each (round 292: twelve groups had grown to 461-599 s of laps and five stopped at the 10-minute limit; a group runs about 10 s more than its laps; round 261: ten groups of 464-467 s of laps still ran 540-600 s on this machine, so twelve groups of about 391 s; round 251: seven groups took 450-630 s, four stopped at the 10-minute limit)
TOUCH_FLOW_SHARDS = 8   # touch_flows has eight groups of parts (round 294: group 2 held 25 parts and stopped at the 10-minute limit even alone, so its last 14 went to groups 6 and 7; round 244: group 1 alone took 10 minutes, so its longest parts went to groups 4 and 5)
SNAPSHOT = os.path.join(ROOT, '.work', 'suite', 'Presentation.html')   # the copy the browser steps test (made at the start of the browser steps)
STAGGER = float(os.environ.get('TEST_STAGGER', '1.5'))   # seconds between the starts of a check's browsers
WORKERS = int(os.environ.get('TEST_WORKERS', str(max(4, (os.cpu_count() or 8) - 4))))   # browser steps running at once (round 310: all 38 at once on 16 cores took ~630 s each, many hit their 10-minute limit and were retried one by one for ~1.5 h)
RETRY_WORKERS = int(os.environ.get('TEST_RETRY_WORKERS', '4'))   # failed browser steps retried this many at a time (they ran one at a time before round 310)


def run(step):
    """(name, exit code, seconds, output) of one step; `delay` seconds first (browsers started a moment apart load faster)."""
    name, command, delay = step if len(step) == 3 else step + (0,)
    time.sleep(delay)
    began = time.time()
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace')
    return name, result.returncode, time.time() - began, (result.stdout + result.stderr).strip()


def run_all(steps, retry=False, workers=None, stagger=STAGGER):
    """Runs `steps` side by side, at most `workers` at a time (the first ones started a moment apart); prints each result in order. True when all passed (with `retry`, a failed step may pass when run again with less load)."""
    count = min(len(steps), workers or len(steps))
    steps = [step[:2] + ((index * stagger if index < count else 0),) for index, step in enumerate(steps)]
    with ThreadPoolExecutor(max_workers=count) as pool:
        results = list(pool.map(run, steps))
    for name, code, seconds, output in results:
        print('--- %s: %s in %.1f s' % (name, 'ok' if code == 0 else 'FAILED (exit %d)' % code, seconds), flush=True)
        if code:
            print(output, flush=True)
        else:
            for line in output.splitlines():   # (a passing step still shows its WARN lines: a warning is never hidden)
                if 'WARN' in line:
                    print(line, flush=True)
    if retry and any(code for _, code, _, _ in results):
        return retry_alone(steps, results)
    return all(code == 0 for _, code, _, _ in results)


def retry_alone(steps, results):
    """Runs each failed browser step once more, RETRY_WORKERS at a time; prints FLAKY (passed with less load) or FAILED again. True when none failed twice."""
    failed = [step[:2] for step, (_, code, _, _) in zip(steps, results) if code]
    ok = True
    with ThreadPoolExecutor(max_workers=max(1, min(RETRY_WORKERS, len(failed)))) as pool:
        again = list(pool.map(run, failed))
    for name, code, seconds, output in again:
        if code == 0:
            print('--- %s: FLAKY: failed in the full run, passed again in %.1f s (the first output is above)' % (name, seconds), flush=True)
        else:
            ok = False
            print('--- %s: FAILED again alone (exit %d) in %.1f s' % (name, code, seconds), flush=True)
            print(output, flush=True)
    return ok


def browser(script, label, fast=True, shards=None):
    """The steps of one browser check: `script` on Presentation.html (with --fast unless `fast` is False), split over `shards` (SHARDS) browsers started a moment apart."""
    count = shards or SHARDS
    flag = ['--fast'] if fast else []
    return [('%s%s %d/%d' % (label, ' --fast' if fast else '', i + 1, count), ['node', os.path.join(SKILL if fast else os.path.join(ROOT, 'tests'), script), SNAPSHOT] + flag + ['--shard', '%d/%d' % (i, count)], i * STAGGER) for i in range(count)]


def main():
    """Runs the quick checks, then the browser checks (unless --quick; --full adds cue_parity); returns the exit code."""
    start = time.time()
    quick = [
        ('unit tests', ['node', '--test', 'tests/*.test.mjs']),
    ] + [('python unit tests: ' + name, [sys.executable, '-m', 'unittest', 'discover', '-s', 'tests', '-p', name])   # (one step for each tests/test_*.py, side by side: the slowest file sets the time, not their sum)
         for name in sorted(os.listdir(os.path.join(ROOT, 'tests'))) if name.startswith('test_') and name.endswith('.py')] + [
        ('build --check', [sys.executable, os.path.join(ROOT, 'build.py'), '--check']),
        ('index and headers current', [sys.executable, os.path.join(ROOT, 'build.py'), '--index', '--check']),
        ('unused texts, pictures, code (tools/find_unused.py)', [sys.executable, os.path.join(ROOT, 'tools', 'find_unused.py')]),
        ('no new var() in a CSS shorthand (tools/lint_shorthand_var.py)', [sys.executable, os.path.join(ROOT, 'tools', 'lint_shorthand_var.py')]),
        ('every CSS property name is a real one (tools/lint_css_props.py)', [sys.executable, os.path.join(ROOT, 'tools', 'lint_css_props.py')]),
        ('no new slide text under the 24 px floor at 1920x1080 (tools/lint_slide_text_floor.py)', [sys.executable, os.path.join(ROOT, 'tools', 'lint_slide_text_floor.py')]),
        ('deck.py validate', [sys.executable, os.path.join(SKILL, 'deck.py'), 'validate', PAGE]),
    ]
    steps = len(quick)
    if not run_all(quick, stagger=0):   # (the quick steps need no stagger: it is for the browsers' start)
        return 1
    slow = []
    if '--quick' not in sys.argv:
        slow += browser('render_check.mjs', 'render_check')
        slow.append(('calm_loops (tests/calm_loops.mjs)', ['node', os.path.join(ROOT, 'tests', 'calm_loops.mjs'), SNAPSHOT]))
    if '--full' in sys.argv:
        slow += browser('cue_parity.mjs', 'cue_parity')
        slow += browser('ui_flows.mjs', 'ui_flows', fast=False, shards=UI_FLOW_SHARDS)
        slow += browser('touch_flows.mjs', 'touch_flows', fast=False, shards=TOUCH_FLOW_SHARDS)
    if slow:
        steps += len(slow)
        os.makedirs(os.path.dirname(SNAPSHOT), exist_ok=True)
        shutil.copyfile(PAGE, SNAPSHOT)
        slow.sort(key=lambda step: 0 if step[0].startswith('ui_flows') else 1 if step[0].startswith('touch_flows') else 2)   # (longest first: the pool's tail stays short)
        if not run_all(slow, retry=True, workers=WORKERS):
            return 1
    print('\nAll %d steps passed in %.1f s' % (steps, time.time() - start))
    return 0


if __name__ == '__main__':
    sys.exit(main())
