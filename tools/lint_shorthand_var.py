"""Fails when a CSS line added or changed since the merge base with origin/main puts var() inside a shorthand property.

Old lines stay as they are. Run: python tools/lint_shorthand_var.py  (a whole-value var(), such as `transition: var(--x)`, is fine).
"""
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHORTHANDS = (r'border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?|border-(?:width|style|color|radius|image)|'
              r'border-(?:block|inline)(?:-(?:start|end))?-(?:width|style|color)|background|'
              r'(?:margin|padding|inset|scroll-margin|scroll-padding)(?:-(?:block|inline))?|font|'
              r'transition|animation|outline|gap|flex|grid|grid-(?:template|area|row|column|gap)|place-(?:items|content|self)|overflow|list-style|'
              r'text-decoration|columns|column-rule|mask')
DECLARATION = re.compile(r'(?<![\w-])(' + SHORTHANDS + r')\s*:\s*([^;{}"\'`]*)', re.I)
SHORTHAND_NAME = re.compile(r'^(?:' + SHORTHANDS + r')$', re.I)
WHOLE_VAR = re.compile(r'^var\((?:[^()]|\([^()]*\))*\)$')
SOURCES = ('src/css/', 'src/js/')
# JS: el.style.marginInline = '...', and object keys ({margin: '...'}, {'padding-block': '...'}) in a line that writes style
STYLE_ASSIGN = re.compile(r'\.style\.([A-Za-z]+)\s*=\s*([\'"`])(.*?)\2')
OBJECT_KEY = re.compile(r'(?<![\w.-])([A-Za-z]+|[\'"][a-z-]+[\'"])\s*:\s*([\'"`])(.*?)\2')


def kebab(name):
    """A JS style name in CSS spelling (marginInline -> margin-inline)."""
    return re.sub(r'[A-Z]', lambda m: '-' + m.group(0).lower(), name.strip('\'"'))


def holds_var(value):
    """True when a value uses var() among other words (a whole-value var() is fine)."""
    value = re.sub(r'\s*!important\s*$', '', value.strip(), flags=re.I)
    return 'var(' in value and not WHOLE_VAR.match(value)


def problems_in(line, is_js):
    """The shorthand declarations of one line that hold var() among other words (a JS line counts when it writes style text)."""
    if is_js and 'cssText' not in line and 'setProperty' not in line and 'style' not in line:
        return []
    if is_js:
        line = re.sub(r'\$\{[^{}]*\}', 'X', line)   # a template literal's ${...} is one word of the value
    found = []
    for name, value in DECLARATION.findall(line):
        if holds_var(value):
            found.append('%s: %s' % (name, value.strip()))
    if is_js:
        for name, value in re.findall(r'setProperty\(\s*[\'"](' + SHORTHANDS + r')[\'"]\s*,\s*((?:[^()]|\((?:[^()]|\([^()]*\))*\))*)', line):   # (up to setProperty's own ")")
            if holds_var(value.strip().rstrip(';').strip().strip('\'"`')):
                found.append('%s: %s' % (name, value.strip()))
        pairs = [(name, value) for name, _, value in STYLE_ASSIGN.findall(line)]
        if 'style' in line:
            pairs += [(name, value) for name, _, value in OBJECT_KEY.findall(line)]
        for name, value in pairs:
            name = kebab(name)
            if SHORTHAND_NAME.match(name) and holds_var(value) and '%s: %s' % (name, value.strip()) not in found:
                found.append('%s: %s' % (name, value.strip()))
    return found


def added_lines(diff):
    """[(file, line number, text)] of the lines a unified diff adds in the CSS and JS sources; a line that only moved to another place or file is not new.
    Only the file headers before the first hunk of a file are skipped: inside a hunk a removed "--x" line ("---x") and an added "++x" line ("+++x") are lines too."""
    removed, added, path, number, in_hunk = set(), [], '', 0, False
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
            removed.add(line[1:].strip())
        elif line.startswith('+'):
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
    """Checks the lines changed against the merge base with origin/main (else the local main); says so and passes when there is no git or no base."""
    base = (git('merge-base', 'HEAD', 'origin/main') or git('merge-base', 'HEAD', 'main') or '').strip()   # (no origin/main, as in a clone without the remote: the local main)
    if not base:
        print('lint_shorthand_var: skipped here, there is no Git history (as in the full check\'s copy of the commit): `python test.py --quick` in the clone checks it')
        return 0
    diff, added = git('diff', '-U0', '--no-color', base, '--', 'src/css', 'src/js'), new_files('src/css', 'src/js')
    if diff is None or added is None:
        print('lint_shorthand_var: git could not say what changed since %s' % base[:8])
        return 1
    messages = lint(diff + ('' if not diff or diff.endswith('\n') else '\n') + added)
    for message in messages:
        print(message)
    if messages:
        print('lint_shorthand_var: %d new or changed shorthand line(s) use var(): write the longhand properties instead' % len(messages))
        return 1
    print('lint_shorthand_var: no new var() in a shorthand (since %s)' % base[:8])
    return 0


if __name__ == '__main__':
    sys.exit(main())
