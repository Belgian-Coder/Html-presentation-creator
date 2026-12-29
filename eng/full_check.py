#!/usr/bin/env python3
"""The validate step of eng/release-targets.json: runs `python test.py --full` with --workers browsers and writes its output to OUTPUT/full-check.log.

On a failure the names of the failed steps go to the file named in BUILD_RELEASE_FAILED_TESTS (eng/build.py prints them). Standard library only."""
import argparse
import contextlib
import glob
import os
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def failed_names(log):
    """The names of the steps, parts and unit tests that failed for good (a FLAKY one passed again and is left out)."""
    again = re.findall(r'^--- (.+?): FAILED again alone', log, re.M)
    quick = re.findall(r'^--- (.+?): FAILED \(exit', log, re.M)
    tests = re.findall(r'^\s*\u2716 (.+?)(?: \([\d.]+ms\))?$', log, re.M)
    names = list(dict.fromkeys(again + quick + [name for name in tests if not name.startswith('failing tests')]))
    return names + failed_problems(log)


def failed_problems(log):
    """The first 3 problem lines of each part that failed again, as 'name: problem': the log of another computer is often unreadable."""
    found = []
    for name, body in re.findall(r'^--- (.+?): FAILED again alone.*\n((?:(?!--- ).*\n?)*)', log, re.M):
        lines = [line.strip() for line in body.splitlines() if line.startswith('  ') and not line.startswith('  WARN')]
        found += ['%s: %s' % (name, line) for line in lines[:3]]
    return found


def node_folder():
    """The folder of node when it is not on PATH but in this user's shared toolchains, else ''."""
    if shutil.which('node'):
        return ''
    found = sorted(glob.glob(os.path.join(os.environ.get('LOCALAPPDATA', ''), 'Infrastructure', 'toolchains', 'node-*', 'node.exe')))
    return os.path.dirname(found[-1]) if found else ''


@contextlib.contextmanager
def keep_base():
    """The builder's clone has no origin/main, which scripts/checks.json compares with: name it for this run only (the clone is used again for later commits)."""
    git = ['git', '-c', 'safe.directory=%s' % ROOT.replace(os.sep, '/')]
    ref = 'refs/remotes/origin/main'
    missing = subprocess.run(git + ['rev-parse', '-q', '--verify', ref], cwd=ROOT, check=False, capture_output=True).returncode
    if missing:
        subprocess.run(git + ['update-ref', ref, 'HEAD', ''], cwd=ROOT, check=True)   # ('': only when there is still none)
    try:
        yield
    finally:
        if missing:
            subprocess.run(git + ['update-ref', '-d', ref, 'HEAD'], cwd=ROOT, check=False)   # (kept when a fetch moved it)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--workers', type=int, required=True)
    parser.add_argument('--output', required=True)
    args = parser.parse_args()
    env = dict(os.environ, TEST_WORKERS=str(args.workers), PYTHONIOENCODING='utf-8')
    env['GIT_CEILING_DIRECTORIES'] = tempfile.gettempdir()   # (the builder's temporary folder is inside this clone: a test's own folder there is no part of it)
    folder = node_folder()
    if folder:
        env['PATH'] = folder + os.pathsep + env.get('PATH', '')
    os.makedirs(args.output, exist_ok=True)
    path = os.path.join(args.output, 'full-check.log')
    with keep_base(), open(path, 'w', encoding='utf-8') as log:
        code = subprocess.run([sys.executable, '-B', 'test.py', '--full'], cwd=ROOT, env=env, check=False, stdout=log, stderr=subprocess.STDOUT).returncode
    names = os.environ.get('BUILD_RELEASE_FAILED_TESTS')
    if code and names:
        with open(path, encoding='utf-8', errors='replace') as log, open(names, 'w', encoding='utf-8') as file:
            file.write('\n'.join(failed_names(log.read())[:50]))
    return code


if __name__ == '__main__':
    sys.exit(main())
