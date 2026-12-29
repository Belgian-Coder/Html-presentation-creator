"""Fails when a line added or changed in tests/ since the merge base with origin/main brings a NEW fixed sleep over 300 ms.

A fixed pause makes the browser tests slow (round 311: ~6,200 of ~8,800 s of part time were sleeps). Wait for what you
check instead (`waitFor`, or `quiet` from tests/quiet.mjs). A pause that must stay (a debounce or hold window, a clock, a
"nothing happens" check) carries `// (fixed: why)` on its line. Old lines stay as they are; a sleep that only moved (the
same `sleep(N)` removed from the same file) is not new. Run: python tools/lint_test_sleeps.py
"""
import os
import re
import subprocess
import sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LIMIT_MS = 300
SLEEP = re.compile(r'(?<![\w.])sleep\(\s*(\d+)\s*(?:,[^()]*)?\)')   # (also sleep(ms, true))
FIXED = re.compile(r'//.*\(fixed: [^)]+\)')
TESTS = ('tests/',)


def long_sleeps(text):
    """The `sleep(N)` tokens of a line with N over the limit (a line marked `// (fixed: why)` has none)."""
    if FIXED.search(text):
        return []
    return ['sleep(%s)' % n for n in SLEEP.findall(text) if int(n) > LIMIT_MS]


def changes(diff):
    """{file: (removed Counter of long sleep tokens, [(line number, text)] added)} of the test scripts a unified diff changes."""
    files, path, number, in_hunk = {}, '', 0, False
    for line in diff.split('\n'):
        if line.startswith('diff --git '):
            in_hunk = False
        elif line.startswith('@@'):
            in_hunk = True
            match = re.search(r'\+(\d+)', line)
            number = int(match.group(1)) - 1 if match else 0
        elif not in_hunk:
            if line.startswith('+++ '):
                path = line[6:] if line.startswith('+++ b/') else ''
        elif line.startswith('-'):
            files.setdefault(path, (Counter(), []))[0].update('sleep(%s)' % n for n in SLEEP.findall(line[1:]) if int(n) > LIMIT_MS)
        elif line.startswith('+'):
            number += 1
            files.setdefault(path, (Counter(), []))[1].append((number, line[1:]))
        elif not line.startswith('\\'):
            number += 1
    return {path: change for path, change in files.items() if path.startswith(TESTS) and path.endswith(('.mjs', '.js'))}


def lint(diff):
    """The messages (file:line: sleep(N)) for every new fixed sleep over the limit without a `// (fixed: why)` mark."""
    messages = []
    for path, (removed, added) in changes(diff).items():
        left = Counter(removed)
        for number, text in added:
            for token in long_sleeps(text):
                if left[token]:
                    left[token] -= 1   # (the same pause, moved or on an edited line)
                else:
                    messages.append('%s:%d: %s' % (path, number, token))
    return messages


def git(*args):
    """Output of a git command in the repository, or None when it fails."""
    result = subprocess.run(['git', '-C', ROOT] + list(args), check=False, capture_output=True, text=True, encoding='utf-8', errors='replace')
    return result.stdout if result.returncode == 0 else None


def new_files(*folders):
    """The files Git does not know yet, as a diff that adds every line (a plain git diff leaves them out)."""
    names = git('ls-files', '--others', '--exclude-standard', '--', *folders)
    if names is None:
        return None
    parts = []
    for name in names.splitlines():
        try:
            with open(os.path.join(ROOT, name), encoding='utf-8', errors='replace') as handle:
                lines = handle.read().splitlines()
        except OSError:
            continue
        parts.append('diff --git a/%s b/%s\n--- /dev/null\n+++ b/%s\n@@ -0,0 +1,%d @@\n%s\n' % (name, name, name, len(lines), '\n'.join('+' + line for line in lines)))
    return ''.join(parts)


def main():
    """Checks the lines changed against the merge base with origin/main (else the local main); passes when there is no git or no base."""
    base = (git('merge-base', 'HEAD', 'origin/main') or git('merge-base', 'HEAD', 'main') or '').strip()
    if not base:
        print('lint_test_sleeps: skipped here, there is no Git history (as in the full check\'s copy of the commit): `python test.py --quick` in the clone checks it')
        return 0
    diff, added = git('diff', '-U0', '--no-color', base, '--', 'tests'), new_files('tests')
    if diff is None or added is None:
        print('lint_test_sleeps: git could not say what changed since %s' % base[:8])
        return 1
    messages = lint(diff + ('' if not diff or diff.endswith('\n') else '\n') + added)
    for message in messages:
        print(message)
    if messages:
        print('lint_test_sleeps: %d new fixed sleep(s) over %d ms in tests/: wait for what you check (waitFor, quiet in tests/quiet.mjs),'
              ' or mark a pause that must stay with // (fixed: why) on its line' % (len(messages), LIMIT_MS))
        return 1
    print('lint_test_sleeps: no new fixed sleep over %d ms in tests/ (since %s)' % (LIMIT_MS, base[:8]))
    return 0


if __name__ == '__main__':
    sys.exit(main())
