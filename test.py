#!/usr/bin/env python3
"""All checks in order; stops at the first failure and prints the time of each step.

  python test.py            unit tests, build --check, src/INDEX.md and part headers current, deck.py validate, render_check --fast (every slide)
  python test.py --quick    all but the browser step (unit tests, build check, index check, unused check, validate)
  python test.py --full     the default steps plus cue_parity --fast (every slide, live against still copies; a minute or two more)

The browser step runs through the shared browser lock when .work/tools/locked-render.mjs exists (set LOCKED_RENDER to
another path to use that), else render_check.mjs directly. Standard library only.
"""
import os
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.join(ROOT, '.claude', 'skills', 'animated-presentation', 'scripts')
LOCKED = os.environ.get('LOCKED_RENDER', r'D:\Projects\Html-presentation-creator\.work\tools\locked-render.mjs')
PAGE = os.path.join(ROOT, 'Presentation.html')


def render_command():
    if os.path.exists(LOCKED):
        return ['node', LOCKED, ROOT, '--fast']
    return ['node', os.path.join(SKILL, 'render_check.mjs'), PAGE, '--fast']


def run(name, command):
    """The exit code of a step; cue_parity prints only its summary line (all of it when it fails)."""
    if not name.startswith('cue_parity'):
        return subprocess.call(command, cwd=ROOT)
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding='utf-8')
    lines = result.stdout.splitlines()
    print('\n'.join(lines if result.returncode else lines[:1]), result.stderr, flush=True)
    return result.returncode


def main():
    steps = [
        ('unit tests', ['node', '--test', 'tests/*.test.mjs']),
        ('build --check', [sys.executable, os.path.join(ROOT, 'build.py'), '--check']),
        ('index and headers current', [sys.executable, os.path.join(ROOT, 'build.py'), '--index', '--check']),
        ('unused texts, pictures, code (tools/find_unused.py)', [sys.executable, os.path.join(ROOT, 'tools', 'find_unused.py')]),
        ('deck.py validate', [sys.executable, os.path.join(SKILL, 'deck.py'), 'validate', PAGE]),
    ]
    if '--quick' not in sys.argv:
        steps.append(('render_check --fast', render_command()))
    if '--full' in sys.argv:
        steps.append(('cue_parity --fast', ['node', os.path.join(SKILL, 'cue_parity.mjs'), PAGE, '--fast']))
    start = time.time()
    for name, command in steps:
        print('\n=== %s' % name, flush=True)
        began = time.time()
        code = run(name, command)
        print('--- %s: %s in %.1f s' % (name, 'ok' if code == 0 else 'FAILED (exit %d)' % code, time.time() - began), flush=True)
        if code:
            return 1
    print('\nAll %d steps passed in %.1f s' % (len(steps), time.time() - start))
    return 0


if __name__ == '__main__':
    sys.exit(main())
