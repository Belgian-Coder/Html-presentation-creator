#!/usr/bin/env python3
"""Runs one analyzer of the project at its pinned version, fetching it into the project when it is not there.

  python scripts/lint.py ruff    Ruff on the Python files (rules: ruff.toml); installed in .work/tools
  python scripts/lint.py biome   Biome on the JavaScript (rules: biome.jsonc); installed in node_modules (package-lock.json)

The parts in src/js/ are pieces of one script, so Biome reads them joined (.checks/main.js); a finding is printed with
the part and the line it is in. Standard library only. scripts/check.py runs both (scripts/checks.json)."""
import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
from build import manifest_items  # noqa: E402  (the order of the parts: one list, in build.py)

RUFF = '0.17.8'
JOINED = '.checks/main.js'
BIOME = os.path.join('node_modules', '@biomejs', 'biome', 'bin', 'biome')


def done(command, **options):
    """Runs a command in the project; stops with its output when it fails."""
    result = subprocess.run(command, cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace', check=False, **options)
    if result.returncode:
        raise SystemExit('lint: %s failed: %s' % (' '.join(command[:4]), (result.stdout + result.stderr).strip()[-400:]))


def ruff_program():
    """The pinned Ruff in .work/tools, installed there with pip when missing."""
    folder = os.path.join(ROOT, '.work', 'tools', 'ruff-' + RUFF)
    program = os.path.join(folder, 'Scripts' if os.name == 'nt' else 'bin', 'ruff.exe' if os.name == 'nt' else 'ruff')
    if not os.path.exists(program):
        done([sys.executable, '-m', 'venv', folder])
        python = os.path.join(os.path.dirname(program), 'python')
        done([python, '-m', 'pip', 'install', '-q', '--disable-pip-version-check', 'ruff==' + RUFF])
    return program


def join_script():
    """Writes the MAIN SCRIPT of src/ as one file; returns [(first line in it, last line, part)]."""
    items = manifest_items()
    lines, places = [], []
    for part in items[items.index('shell/script-open.html'):items.index('shell/end.html') + 1]:
        with open(os.path.join(ROOT, 'src', part), encoding='utf-8') as file:
            text = [line.removesuffix('\n') for line in file]
        if part.endswith('.html'):   # (only the script between the tags; the other lines stay empty, so the numbers hold)
            first = text.index('<script>') + 1 if '<script>' in text else 0
            last = text.index('</script>') if '</script>' in text else len(text)
            text = [line if first <= number < last and not line.startswith('<!--') else '' for number, line in enumerate(text)]
        places.append((len(lines) + 1, len(lines) + len(text), 'src/' + part))
        lines += text
    os.makedirs(os.path.join(ROOT, os.path.dirname(JOINED)), exist_ok=True)
    with open(os.path.join(ROOT, JOINED), 'w', encoding='utf-8', newline='\n') as file:
        file.write('\n'.join(lines) + '\n')
    return places


def placed(output, places):
    """Biome's lines with forward slashes, a place in the joined script as its part and line, and a warning named so."""
    def part_of(found):
        number = int(found.group(1))
        first, _, part = next((place for place in places if number <= place[1]), places[-1])   # (the end of the file counts for the last part)
        return '%s:%d:' % (part, number - first + 1)

    lines = []
    for line in output.splitlines():
        line = re.sub(r'^[^\w\s./\\:]+ (?=.+:\d+:\d+: )', lambda mark: 'warning: ' if mark.group().startswith('!') else '', line)
        level = line.startswith('warning: ')
        line = line.removeprefix('warning: ').replace('\\', '/')
        line = re.sub(r'^(?:.*?/)?\.checks/main\.js:(\d+):', part_of, line)
        if level:
            line = re.sub(r'^(.+?:\d+:\d+:) ', r'\1 warning ', line)
        lines.append(line)
    return '\n'.join(lines)


def biome_is_pinned():
    """True when node_modules holds Biome, whole, in the version that package.json names."""
    program = glob.glob(os.path.join(glob.escape(ROOT), 'node_modules', '@biomejs', 'cli-*', 'biome*'))
    if not program or not os.path.isfile(os.path.join(ROOT, BIOME)):   # (an install that was stopped halfway)
        return False
    try:
        with open(os.path.join(ROOT, 'node_modules', '@biomejs', 'biome', 'package.json'), encoding='utf-8') as file:
            installed = json.load(file)['version']
    except (FileNotFoundError, ValueError):
        return False
    with open(os.path.join(ROOT, 'package.json'), encoding='utf-8') as file:
        return installed == json.load(file)['devDependencies']['@biomejs/biome']


def biome():
    """Biome on the joined script and the other JavaScript files; its exit code."""
    if not biome_is_pinned():
        npm = shutil.which('npm')
        if not npm:
            raise SystemExit('lint: npm is not on PATH (Node 22 or later is needed)')
        done([npm, 'ci', '--include=dev', '--include=optional', '--silent', '--no-audit', '--no-fund'])
    places = join_script()
    result = subprocess.run(['node', BIOME, 'lint', '--reporter=concise', 
                             '--max-diagnostics=none', '.']   # (biome.jsonc names the files)
                            , cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace', check=False)
    print(readable(placed(result.stdout + result.stderr, places)))
    return result.returncode


def readable(said):
    """Names the syntax errors of Ruff and Biome with a slash: scripts/check.py reads no other label."""
    return re.sub(r'^(.+?:\d+:\d+:? )(invalid-syntax|parse)\b', r'\1syntax/\2', said, flags=re.M)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('tool', choices=['ruff', 'biome'])
    tool = parser.parse_args().tool
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # (a redirected Windows stream is cp1252)
    if tool == 'biome':
        return biome()
    result = subprocess.run([ruff_program(), 'check', '-q', '--output-format', 'concise'], cwd=ROOT, check=False,
                            stdout=subprocess.PIPE, encoding='utf-8', errors='replace')
    print(readable(result.stdout), end='')
    return result.returncode


if __name__ == '__main__':
    sys.exit(main())
