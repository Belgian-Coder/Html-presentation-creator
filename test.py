#!/usr/bin/env python3
"""All checks, side by side; prints the time of each step and the output of any step that fails.

  python test.py            unit tests (node and python), build --check, src/INDEX.md and part headers current, unused check, deck.py validate,
                            render_check --fast (every slide, split over SHARDS browsers), calm_loops (Calm motion stops the endless loops)
  python test.py --quick    all but the browser steps
  python test.py --full     the default steps plus cue_parity --fast (every slide, live against still copies), ui_flows and touch_flows
                            (subtitles zip download, grid window Esc, animation row reorder)

The quick steps run at the same time; then the browser steps run at the same time, each split into SHARDS parts
(--shard i/n; set TEST_SHARDS to change it). Standard library only.
"""
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts')
PAGE = os.path.join(ROOT, 'Presentation.html')
SHARDS = int(os.environ.get('TEST_SHARDS', '4'))
STAGGER = float(os.environ.get('TEST_STAGGER', '1.5'))   # seconds between the starts of a check's browsers


def run(step):
    """(name, exit code, seconds, output) of one step; `delay` seconds first (browsers started a moment apart load faster)."""
    name, command, delay = step if len(step) == 3 else step + (0,)
    time.sleep(delay)
    began = time.time()
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace')
    return name, result.returncode, time.time() - began, (result.stdout + result.stderr).strip()


def run_all(steps):
    """Runs `steps` side by side; prints each result in order. True when all passed."""
    with ThreadPoolExecutor(max_workers=len(steps)) as pool:
        results = list(pool.map(run, steps))
    for name, code, seconds, output in results:
        print('--- %s: %s in %.1f s' % (name, 'ok' if code == 0 else 'FAILED (exit %d)' % code, seconds), flush=True)
        if code:
            print(output, flush=True)
    return all(code == 0 for _, code, _, _ in results)


def browser(script, label):
    """The steps of one browser check: `script` on Presentation.html --fast, split over SHARDS browsers started a moment apart."""
    return [('%s --fast %d/%d' % (label, i + 1, SHARDS), ['node', os.path.join(SKILL, script), PAGE, '--fast', '--shard', '%d/%d' % (i, SHARDS)], i * STAGGER) for i in range(SHARDS)]


def main():
    """Runs the quick checks, then the browser checks (unless --quick; --full adds cue_parity); returns the exit code."""
    start = time.time()
    quick = [
        ('unit tests', ['node', '--test', 'tests/*.test.mjs']),
        ('python unit tests', [sys.executable, '-m', 'unittest', 'discover', '-s', 'tests', '-p', 'test_*.py']),
        ('build --check', [sys.executable, os.path.join(ROOT, 'build.py'), '--check']),
        ('index and headers current', [sys.executable, os.path.join(ROOT, 'build.py'), '--index', '--check']),
        ('unused texts, pictures, code (tools/find_unused.py)', [sys.executable, os.path.join(ROOT, 'tools', 'find_unused.py')]),
        ('deck.py validate', [sys.executable, os.path.join(SKILL, 'deck.py'), 'validate', PAGE]),
    ]
    steps = len(quick)
    if not run_all(quick):
        return 1
    slow = []
    if '--quick' not in sys.argv:
        slow += browser('render_check.mjs', 'render_check')
        slow.append(('calm_loops (tests/calm_loops.mjs)', ['node', os.path.join(ROOT, 'tests', 'calm_loops.mjs'), PAGE]))
    if '--full' in sys.argv:
        slow += browser('cue_parity.mjs', 'cue_parity')
        slow.append(('ui_flows (tests/ui_flows.mjs)', ['node', os.path.join(ROOT, 'tests', 'ui_flows.mjs'), PAGE]))
        slow.append(('touch_flows (tests/touch_flows.mjs)', ['node', os.path.join(ROOT, 'tests', 'touch_flows.mjs'), PAGE]))
    if slow:
        steps += len(slow)
        if not run_all(slow):
            return 1
    print('\nAll %d steps passed in %.1f s' % (steps, time.time() - start))
    return 0


if __name__ == '__main__':
    sys.exit(main())
