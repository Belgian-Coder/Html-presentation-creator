"""Fails when a CSS line added or changed since the merge base with origin/main puts var() inside a shorthand property.

Old lines stay as they are. Run: python tools/lint_shorthand_var.py  (a whole-value var(), such as `transition: var(--x)`, is fine).
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHORTHANDS = (r'border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?|border-(?:width|style|color|radius|image)|background|margin|padding|inset|font|'
              r'transition|animation|outline|gap|flex|grid|grid-(?:template|area|row|column|gap)|place-(?:items|content|self)|overflow|list-style')
DECLARATION = re.compile(r'(?<![\w-])(' + SHORTHANDS + r')\s*:\s*([^;{}"\'`]*)', re.I)
WHOLE_VAR = re.compile(r'^var\((?:[^()]|\([^()]*\))*\)$')
SOURCES = ('src/css/', 'src/js/')


def problems_in(line, is_js):
    """The shorthand declarations of one line that hold var() among other words (a JS line counts when it writes style text)."""
    if is_js and 'cssText' not in line and 'setProperty' not in line and 'style' not in line:
        return []
    found = []
    for name, value in DECLARATION.findall(line):
        value = re.sub(r'\s*!important\s*$', '', value.strip(), flags=re.I)
        if 'var(' in value and not WHOLE_VAR.match(value):
            found.append('%s: %s' % (name, value))
    if is_js:
        for name, value in re.findall(r'setProperty\(\s*[\'"](' + SHORTHANDS + r')[\'"]\s*,\s*(.*)\)', line):
            if 'var(' in value and not WHOLE_VAR.match(value.strip().rstrip(';').strip().strip('\'"`')):
                found.append('%s: %s' % (name, value.strip()))
    return found


def added_lines(diff):
    """[(file, line number, text)] of the lines a unified diff adds in the CSS and JS sources; a line that only moved to another place or file is not new."""
    removed, added, path, number = set(), [], '', 0
    for line in diff.split('\n'):
        if line.startswith('+++ '):
            path = line[6:] if line.startswith('+++ b/') else ''
        elif line.startswith('@@'):
            match = re.search(r'\+(\d+)', line)
            number = int(match.group(1)) - 1 if match else 0
        elif line.startswith('-') and not line.startswith('---'):
            removed.add(line[1:].strip())
        elif line.startswith('+') and not line.startswith('+++'):
            number += 1
            if path.startswith(SOURCES):
                added.append((path, number, line[1:]))
        elif not line.startswith('\\'):
            number += 1
    return [item for item in added if item[2].strip() not in removed]


def lint(diff):
    """The messages (file:line: declaration) for every new or changed shorthand that holds var()."""
    messages = []
    for path, number, text in added_lines(diff):
        for found in problems_in(text, path.endswith('.js')):
            messages.append('%s:%d: %s' % (path, number, found))
    return messages


def git(*args):
    """Output of a git command in the repository, or None when it fails."""
    result = subprocess.run(['git', '-C', ROOT] + list(args), capture_output=True, text=True, encoding='utf-8', errors='replace')
    return result.stdout if result.returncode == 0 else None


def main():
    """Checks the lines changed against the merge base with origin/main; says so and passes when there is no git or no base."""
    base = (git('merge-base', 'HEAD', 'origin/main') or '').strip()
    branch = (git('rev-parse', '--abbrev-ref', 'HEAD') or '').strip()
    if not base or branch == 'main':
        print('lint_shorthand_var: no Git history to compare with (or on main): nothing checked')
        return 0
    diff = git('diff', '-U0', '--no-color', base, '--', 'src/css', 'src/js') or ''
    messages = lint(diff)
    for message in messages:
        print(message)
    if messages:
        print('lint_shorthand_var: %d new or changed shorthand line(s) use var(): write the longhand properties instead' % len(messages))
        return 1
    print('lint_shorthand_var: no new var() in a shorthand (since %s)' % base[:8])
    return 0


if __name__ == '__main__':
    sys.exit(main())
