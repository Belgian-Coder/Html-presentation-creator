#!/usr/bin/env python3
"""All checks, side by side; prints the time of each step and the output of any step that fails.

  python test.py            unit tests (node and python), build --check, src/INDEX.md and part headers current, unused check, deck.py validate,
                            Ruff and Biome (scripts/check.py; a warning is an error),
                            render_check --fast (every slide, split over SHARDS browsers), calm_loops (Calm motion stops the endless loops)
  python test.py --quick    all but the browser steps
  python test.py --full     the default steps plus cue_parity --fast (every slide, live against still copies) and every part of ui_flows and touch_flows

The quick steps run at the same time; then the browser work runs in one pool of TEST_WORKERS places (default 12; round 311
measured 8, 10 and 12). Its jobs: the steps of render_check, cue_parity (each split into SHARDS parts, --shard i/n;
TEST_SHARDS changes it) and calm_loops, and every part of ui_flows and touch_flows by name. A place keeps one ui_flows or
touch_flows worker (`--worker`: one browser, part names on stdin) and takes the longest job left, by the times of the last
run (.work/laps.json; a part not timed yet counts as 120 s), a part of its own worker's kind when one is nearly as long.
A part that takes more than max(300 s, 4 times its last lap) is stopped (its worker starts again). The browser work runs on
a copy of Presentation.html made at the start (.work/suite/Presentation.html), so a build during the run cannot change what
it tests. A step or part that fails is run once more after the others (TEST_RETRY_WORKERS places, default 4): when it passes
then, it is reported as FLAKY (failed under load) with its first output, and does not fail the run; when it fails again,
it fails. A part whose browser crashed, closed or disconnected fails the run at once, without another try.
Every lap (seconds; for a part also its page loads, sleeps and waits) goes to .work/laps.json. Standard library only.
To run some parts yourself: UI_FLOWS_ONLY=a,b node tests/ui_flows.mjs (TOUCH_FLOWS_ONLY for touch_flows; TEST_LAPS=1 prints the laps).
"""
import contextlib
import json
import os
import queue
import re
import shutil
import subprocess
import sys
import threading
import time
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts')
PAGE = os.path.join(ROOT, 'Presentation.html')
SHARDS = int(os.environ.get('TEST_SHARDS', '4'))
FLOWS = {'ui_flows': ('ui_flows.mjs', 'UI_FLOWS_ONLY'), 'touch_flows': ('touch_flows.mjs', 'TOUCH_FLOWS_ONLY')}   # the scripts whose parts the pool hands out one by one (round 311: before, ui_flows ran in 21 groups and touch_flows in 8, fixed by hand)
SNAPSHOT = os.path.join(ROOT, '.work', 'suite', 'Presentation.html')   # the copy the browser steps test (made at the start of the browser steps)
STAGGER = float(os.environ.get('TEST_STAGGER', '1.5'))   # seconds between the starts of a check's browsers
WORKERS = int(os.environ.get('TEST_WORKERS', '12'))   # places in the browser pool (round 311 on 16 processors: 8 places 1137 s, 12 places 803 s; the laps are mostly sleeps, so more places win; round 310: all 38 steps at once took ~630 s each, many hit their 10-minute limit)
LAPS = os.path.join(ROOT, '.work', 'laps.json')   # the seconds of each job in the last run: the pool starts the longest first
UNKNOWN_LAP = 120   # the seconds a job counts for before it was timed
RETRY_WORKERS = int(os.environ.get('TEST_RETRY_WORKERS', '4'))   # failed browser steps retried this many at a time (they ran one at a time before round 310)


def run(step):
    """(name, exit code, seconds, output) of one step; `delay` seconds first (browsers started a moment apart load faster)."""
    name, command, delay = step if len(step) == 3 else step + (0,)
    time.sleep(delay)
    began = time.time()
    result = subprocess.run(command, cwd=ROOT, check=False, capture_output=True, text=True, encoding='utf-8', errors='replace')
    return name, result.returncode, time.time() - began, (result.stdout + '\n' + result.stderr).strip()


def shorten(name, output, limit=6000):
    """A failed step's output as it is printed: whole when short; else its list of failing tests (node --test) or its end,
    with the whole text in .work/failed-<step>.log (a failing unit-test step printed every test: hundreds of KB for a chat or a log)."""
    if len(output) <= limit:
        return output
    path = os.path.join(ROOT, '.work', 'failed-%s.log' % re.sub(r'[^A-Za-z0-9]+', '-', name).strip('-'))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w', encoding='utf-8') as file:
        file.write(output)
    at = output.rfind('failing tests:')
    part = output[at:at + limit] if at >= 0 else output[-limit:]
    return '... shortened; the whole output: %s\n%s' % (path, part)


def run_all(steps, workers=None, stagger=STAGGER):
    """Runs `steps` side by side, at most `workers` at a time (the first ones started a moment apart); prints each result in order. True when all passed."""
    count = min(len(steps), workers or len(steps))
    steps = [step[:2] + ((index * stagger if index < count else 0),) for index, step in enumerate(steps)]
    with ThreadPoolExecutor(max_workers=count) as pool:
        results = list(pool.map(run, steps))
    passed = True
    for name, code, seconds, output in results:
        # (a warning is an error. The unit tests print what the code under test says, so their lines are only shown.
        # 'warn ' of tools/find_unused.py stays a notice: it guesses, and cannot follow an object under another name.)
        warned = not name.startswith(('unit tests', 'python unit tests')) and re.search(r'^(WARN\b|warning )', output, re.M)
        bad = code != 0 or bool(warned)
        passed = passed and not bad
        print('--- %s: %s in %.1f s' % (name, 'FAILED (exit %d%s)' % (code, ', a warning' if warned else '') if bad else 'ok', seconds), flush=True)
        if bad or output.startswith('Older,'):   # (scripts/check.py: what stands in the files you changed)
            # (scripts/check.py is short already, and no finding of a changed file may be cut off)
            print(output if name.startswith('analyzers') else shorten(name, output), flush=True)
        else:
            for line in output.splitlines():
                if 'WARN' in line:
                    print(line, flush=True)
    return passed


@contextlib.contextmanager
def keep_base():
    """scripts/checks.json compares with origin/main, which the copy that a build computer tests does not have (scripts/check.py
    is then red). Names HEAD so for this run only: a build computer uses its copy again, and a local main in it can be old."""
    def git(*args):
        command = ['git', '-c', 'safe.directory=%s' % ROOT.replace(os.sep, '/'), *args]
        try:
            return subprocess.run(command, cwd=ROOT, check=False, capture_output=True, text=True)
        except OSError as error:   # (no git here: scripts/check.py says so, and the other checks still run)
            return subprocess.CompletedProcess(command, 127, '', str(error))

    ref = 'refs/remotes/origin/main'
    head = git('rev-parse', 'HEAD').stdout.strip()   # (the commit itself: HEAD can move during the run)
    named = git('rev-parse', '-q', '--verify', ref).returncode and not git('update-ref', ref, head, '').returncode   # ('': only when there is still none)
    try:
        yield
    finally:
        if named:
            removed = git('update-ref', '-d', ref, head)   # (kept when a fetch moved it)
            if removed.returncode and git('rev-parse', '-q', '--verify', ref).stdout.strip() == head:
                raise SystemExit('Cannot remove the temporary origin/main: ' + removed.stderr.strip())


def flow_parts(kind):
    """The part names of ui_flows or touch_flows, in their order (from the `part('name', group, ...)` lines)."""
    with open(os.path.join(ROOT, 'tests', FLOWS[kind][0]), encoding='utf-8') as source:
        return list(dict.fromkeys(re.findall(r"^\s*await part\('([^']+)', \d+,", source.read(), re.M)))


def read_laps():
    """The laps of the last run ({} when there are none)."""
    try:
        with open(LAPS, encoding='utf-8') as file:
            return json.load(file)
    except (OSError, ValueError):
        return {}


class Worker:
    """One ui_flows or touch_flows process in worker mode (one browser): it runs the parts it is sent by name."""

    def __init__(self, kind):
        self.kind = kind
        self.process = subprocess.Popen(['node', os.path.join(ROOT, 'tests', FLOWS[kind][0]), SNAPSHOT, '--worker'], cwd=ROOT, stdin=subprocess.PIPE,
                                        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding='utf-8', errors='replace', bufsize=1)
        self.lines = queue.Queue()
        threading.Thread(target=self.read, daemon=True).start()

    def read(self):
        """Passes the worker's output on, line by line (None at its end)."""
        for line in self.process.stdout:
            self.lines.put(line.rstrip('\n'))
        self.lines.put(None)

    def run(self, name, limit):
        """Runs the part `name`, at most `limit` seconds: (ok, seconds, output lines, lap or None, worker still usable)."""
        began = time.time()
        output = []
        try:
            self.process.stdin.write(name + '\n')
            self.process.stdin.flush()
        except OSError:
            return False, 0.0, ['the worker had stopped (exit %s)' % self.process.poll()], None, False
        while True:
            left = began + limit - time.time()
            if left <= 0:
                return False, time.time() - began, output + ['stopped: the part took longer than %d s' % limit], None, False
            try:
                line = self.lines.get(timeout=min(left, 5))
            except queue.Empty:
                continue
            if line is None:
                return False, time.time() - began, output + ['the worker stopped (exit %s)' % self.process.poll()], None, False
            if line.startswith('@@DONE '):
                lap = json.loads(line[7:])
                output += ['  ' + problem for problem in lap['problems']] + ['  WARN ' + warning for warning in lap['warnings']]
                if lap.get('browserGone'):
                    self.close()
                return lap['ok'], lap['secs'], output, lap, not lap.get('browserGone')
            if line != '@@READY':
                output.append(line)

    def stop(self):
        """Ends the worker and its browser at once."""
        if self.process.poll() is None:
            subprocess.run(['taskkill', '/PID', str(self.process.pid), '/T', '/F'], check=False, capture_output=True) if os.name == 'nt' else self.process.kill()

    def close(self):
        """Ends the worker: no more parts (it closes its browser itself)."""
        try:
            self.process.stdin.close()
            self.process.wait(30)
        except (OSError, subprocess.TimeoutExpired):
            self.stop()


def pool(jobs, places, laps, stagger=STAGGER, full=False):
    """Runs `jobs` ((key, kind, name, command) with kind 'step' or a FLOWS key) in `places` places, the longest first; {key: (ok, seconds, output, lap)}. `full`: the parts keep every pause whole."""
    estimate = lambda job: (laps.get(job[0]) or {}).get('secs', UNKNOWN_LAP)
    pending = sorted(jobs, key=estimate, reverse=True)
    results, lock = {}, threading.Lock()

    def take(kind):
        """The next job for a place whose worker is of `kind`: the longest, or one of that kind nearly as long."""
        with lock:
            if not pending:
                return None
            job = pending[0]
            for other in pending:
                if estimate(other) < 0.6 * estimate(pending[0]):
                    break
                if other[1] == kind:
                    job = other
                    break
            pending.remove(job)
            return job

    def place(index):
        time.sleep(index * stagger)   # (browsers started a moment apart load faster)
        worker = None
        while True:
            job = take(worker.kind if worker else None)
            if job is None:
                break
            key, kind, name, command = job
            if kind == 'step':
                _, code, seconds, output = run((name, command))
                results[key] = (code == 0, seconds, output.splitlines(), None)
                continue
            if worker and worker.kind != kind:
                worker.close()
                worker = None
            worker = worker or Worker(kind)
            limit = max(300, 4 * estimate(job)) + 60   # (+ a worker's start)
            ok, seconds, output, lap, usable = worker.run(name + ' full' if full else name, limit)
            if not usable:
                worker.stop()
                worker = None
            results[key] = (ok, seconds, output, lap)
        if worker:
            worker.close()

    threads = [threading.Thread(target=place, args=(index,)) for index in range(min(places, len(jobs)))]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    return results


def run_browser(jobs):
    """Runs the browser jobs in the pool, then the failed ones once more (see the top); prints the results; keeps the laps. True when none failed twice."""
    laps = read_laps()
    began = time.time()
    results = pool(jobs, WORKERS, laps)
    wall = time.time() - began
    warned = set()
    for key, kind, _name, _ in jobs:
        ok, seconds, output, lap = results[key]
        if kind == 'step' or not ok:
            print('--- %s: %s in %.1f s' % (key, 'ok' if ok else 'FAILED', seconds), flush=True)
        if not ok:
            print('\n'.join(output), flush=True)
        for line in output:
            if ok and 'WARN' in line and line not in warned:   # (a passing step or part still shows its WARN lines: a warning is never hidden)
                warned.add(line)
                print(line, flush=True)
        if ok:
            laps[key] = {'secs': round(seconds, 1)} if lap is None else {kind: round(lap[kind], 1) for kind in ('secs', 'loads', 'sleeps', 'waits')}
    for kind in FLOWS:
        mine = [results[key] for key, k, _, _ in jobs if k == kind]
        if mine:
            total = lambda field, mine=mine: sum(lap[field] for _, _, _, lap in mine if lap)
            print('--- %s: %d parts, %d failed; laps %.0f s (page loads %.0f s, sleeps %.0f s, waits %.0f s)' % (kind, len(mine), sum(1 for ok, _, _, _ in mine if not ok),
                  total('secs'), total('loads'), total('sleeps'), total('waits')), flush=True)
    print('--- browser pool: %d places, %d jobs in %.1f s' % (WORKERS, len(jobs), wall), flush=True)
    os.makedirs(os.path.dirname(LAPS), exist_ok=True)
    with open(LAPS, 'w', encoding='utf-8') as file:
        json.dump(laps, file, indent=0, sort_keys=True)
    failed = [job for job in jobs if not results[job[0]][0]]
    lost = {job[0] for job in failed if (results[job[0]][3] or {}).get('browserGone')}
    failed = [job for job in failed if job[0] not in lost]
    if not failed:
        return not lost
    again = pool(failed, RETRY_WORKERS, laps, full=True)
    ok = not lost
    for key, kind, _, _ in failed:
        passed, seconds, output, _ = again[key]
        if passed:
            print('--- %s: FLAKY: failed in the full run, passed again in %.1f s (the first output is above)%s' % (key, seconds, '' if kind == 'step' else '; each time? add it to tests/full-sleeps.txt'), flush=True)
        else:
            ok = False
            print('--- %s: FAILED again alone in %.1f s' % (key, seconds), flush=True)
            print('\n'.join(output), flush=True)
    return ok


def browser(script, label, fast=True, shards=None):
    """The steps of one browser check: `script` on Presentation.html (with --fast unless `fast` is False), split over `shards` (SHARDS) browsers started a moment apart."""
    count = shards or SHARDS
    flag = ['--fast'] if fast else []
    return [('%s%s %d/%d' % (label, ' --fast' if fast else '', i + 1, count), ['node', os.path.join(SKILL if fast else os.path.join(ROOT, 'tests'), script), SNAPSHOT] + flag + ['--shard', '%d/%d' % (i, count)], i * STAGGER) for i in range(count)]


def give_tests_python():
    """The tests call 'python': makes it this interpreter where the computer has none, or another one."""
    if os.name == 'nt' and 'WindowsApps' in (shutil.which('python') or 'WindowsApps'):   # (an SSH session may have no real "python" on its PATH: give the tests this one)
        os.environ['PATH'] = os.path.dirname(getattr(sys, '_base_executable', sys.executable)) + os.pathsep + os.environ.get('PATH', '')
    if os.name != 'nt':   # (a Mac or Linux may lack 'python' or keep an older one)
        shim = os.path.join(ROOT, '.work', 'bin')
        os.makedirs(shim, exist_ok=True)
        link = os.path.join(shim, 'python')
        if os.path.lexists(link):
            os.remove(link)
        os.symlink(sys.executable, link)
        os.environ['PATH'] = shim + os.pathsep + os.environ.get('PATH', '')


def main():
    for stream in (sys.stdout, sys.stderr):   # (redirected on Windows they are cp1252, and printing a failed step's '✖' crashed the run)
        if hasattr(stream, 'reconfigure'):
            stream.reconfigure(encoding='utf-8', errors='replace')
    if sys.argv[1:2] == ['--flow'] and len(sys.argv) == 3:   # (one part or a few of ui_flows: python test.py --flow r346,r57)
        return subprocess.run(['node', os.path.join(ROOT, 'tests', 'ui_flows.mjs')], cwd=ROOT, check=False, env=dict(os.environ, UI_FLOWS_ONLY=sys.argv[2])).returncode
    unknown = [word for word in sys.argv[1:] if word not in ('--quick', '--full')]
    if unknown:   # (a mistyped --full must not pass as the short run)
        print('Unknown argument %s: use --quick, --full, --flow <names> or nothing.' % ' '.join(unknown))
        return 2
    """Runs the quick checks, then the browser checks (unless --quick; --full adds cue_parity); returns the exit code."""
    start = time.time()
    if sys.platform == 'darwin':
        os.environ.setdefault('DECK_TEST_AS_WINDOWS', '1')   # (the browser tests are written for Ctrl; browser.mjs does this)
    give_tests_python()
    quick = [
        ('unit tests', ['node', '--test', 'tests/*.test.mjs']),
    ] + [('python unit tests: ' + name, [sys.executable, '-m', 'unittest', 'discover', '-s', 'tests', '-p', name])   # (one step for each tests/test_*.py, side by side: the slowest file sets the time, not their sum)
         for name in sorted(os.listdir(os.path.join(ROOT, 'tests'))) if name.startswith('test_') and name.endswith('.py')] + [
        ('build --check', [sys.executable, os.path.join(ROOT, 'build.py'), '--check']),
        ('index and headers current', [sys.executable, os.path.join(ROOT, 'build.py'), '--index', '--check']),
        ('unused texts, pictures, code (tools/find_unused.py)', [sys.executable, os.path.join(ROOT, 'tools', 'find_unused.py')]),
        ('no new var() in a CSS shorthand (tools/lint_shorthand_var.py)', [sys.executable, os.path.join(ROOT, 'tools', 'lint_shorthand_var.py')]),
        ('no new fixed sleep over 300 ms in tests/ (tools/lint_test_sleeps.py)', [sys.executable, os.path.join(ROOT, 'tools', 'lint_test_sleeps.py')]),
        ('every CSS property name is a real one (tools/lint_css_props.py)', [sys.executable, os.path.join(ROOT, 'tools', 'lint_css_props.py')]),
        ('no new slide text under the 24 px floor at 1920x1080 (tools/lint_slide_text_floor.py)', [sys.executable, os.path.join(ROOT, 'tools', 'lint_slide_text_floor.py')]),
        ('deck.py validate', [sys.executable, os.path.join(SKILL, 'deck.py'), 'validate', PAGE]),
        ('analyzers: Ruff and Biome (scripts/check.py)', [sys.executable, os.path.join(ROOT, 'scripts', 'check.py')]),
    ]
    steps = len(quick)
    with keep_base():
        passed = run_all(quick, stagger=0)   # (the quick steps need no stagger: it is for the browsers' start)
    if not passed and ('--full' not in sys.argv or not os.path.isfile(PAGE)):
        return 1
    slow = []
    if '--quick' not in sys.argv:
        slow += browser('render_check.mjs', 'render_check')
        slow.append(('calm_loops (tests/calm_loops.mjs)', ['node', os.path.join(ROOT, 'tests', 'calm_loops.mjs'), SNAPSHOT]))
    if '--full' in sys.argv:
        slow += browser('cue_parity.mjs', 'cue_parity')
    jobs = [(step[0], 'step', step[0], step[1]) for step in slow]
    if '--full' in sys.argv:
        jobs += [('%s:%s' % (kind, name), kind, name, None) for kind in FLOWS for name in flow_parts(kind)]
    if jobs:
        steps += len(jobs)
        os.makedirs(os.path.dirname(SNAPSHOT), exist_ok=True)
        shutil.copyfile(PAGE, SNAPSHOT)
        if not run_browser(jobs):
            return 1
    if not passed:
        return 1
    print('\nAll %d steps passed in %.1f s' % (steps, time.time() - start))
    return 0


if __name__ == '__main__':
    sys.exit(main())
