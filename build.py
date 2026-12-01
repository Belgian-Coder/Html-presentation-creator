#!/usr/bin/env python3
"""Builds Presentation.html from src/ (Python standard library only).

  python build.py                 write Presentation.html
  python build.py --check         exit 1 when Presentation.html is not what a fresh build gives
  python build.py --extract FILE [PREFIX ...]
                                  take a Presentation.html saved by the editor back into src/
                                  (only the parts whose path starts with a PREFIX, e.g. slides data)
  python build.py --index         write src/INDEX.md (one line per part: size, summary, names it defines); a plain build writes it too
  python build.py --index --check exit 1 when src/INDEX.md is out of date or a part's header says another "where:" than the marks

src/manifest.txt lists the parts in order, one path per line (# starts a comment). The line @slides stands for
the slides in src/slides/order.txt: each slide is one file holding its <section>; the numbered banner comment
in front of it is made here. The build only joins bytes, so the parts hold the file exactly as it is written
(the EDITOR-ONLY and PRESENTER-ONLY marks are in the parts).

A part may start with header lines for readers (`//@ ...` in JS, `/*@ ... */` in CSS, `<!--@ ... -->` in HTML): what it
holds, what it uses, where it sits. The build drops them, so Presentation.html does not grow.
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUTPUT = os.path.join(ROOT, 'Presentation.html')
INDEX = os.path.join(SRC, 'INDEX.md')
HEADER = re.compile(rb'\A(?:(?://@|/\*@|<!--@)[^\n]*\n)+')
SLIDE_BANNER = '  <!-- ==================== TEMPLATE SLIDE %02d · %s ==================== -->\n'


def read(path):
    with open(path, 'rb') as handle:
        return handle.read()


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as handle:
        handle.write(data)


def split_header(data):
    """(the header lines at the start of a part, the rest): the header is for readers, the build leaves it out."""
    found = HEADER.match(data)
    return (data[:found.end()], data[found.end():]) if found else (b'', data)


def read_part(path):
    return split_header(read(path))[1]


def manifest_items():
    """The manifest as a list: a part's path, or '@slides'."""
    lines = read(os.path.join(SRC, 'manifest.txt')).decode('utf-8').splitlines()
    return [line.strip() for line in lines if line.strip() and not line.startswith('#')]


def slide_files():
    return [line.strip() for line in read(os.path.join(SRC, 'slides', 'order.txt')).decode('utf-8').splitlines() if line.strip()]


def slide_name(section):
    return re.search(r'data-name="([^"]+)"', section).group(1)


def build():
    """The whole file as bytes."""
    parts = []
    for item in manifest_items():
        if item != '@slides':
            parts.append(read_part(os.path.join(SRC, item)))
            continue
        for number, name in enumerate(slide_files(), 1):
            section = read_part(os.path.join(SRC, 'slides', name))
            parts.append((SLIDE_BANNER % (number, slide_name(section.decode('utf-8')))).encode('utf-8'))
            parts.append(section)
    return b''.join(parts)


# ---- extract: a file saved by the editor back into src/ ----

VOID = 'area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr'
SLIDE_START = re.compile(r'^  (?:<!-- =+ (?:TEMPLATE )?SLIDE \d+ · |<section class="scene[ "])')


def canon(text):
    """The text with what the editor's own writing changes left out: a part that is the same after this is not rewritten."""
    text = text.replace('\\u003c', '<').replace('\\u003e', '>').replace('\\u0026', '&').replace('&gt;', '>')
    text = re.sub(r'<(?!(?:%s)\b)([A-Za-z][\w:-]*)((?:\s[^<>]*?)?)\s*/>' % VOID, r'<\1\2></\1>', text)   # <path/> -> <path></path>
    text = re.sub(r' ([\w-]+)=""', r' \1', text)   # hidden="" -> hidden
    return re.sub(r'</?tbody>', '', text)


def clean_saved(text):
    """The saved text without the editor's formatting of the file and the settings it bakes in."""
    text = text.replace('<!doctype html>\n<html', '<!doctype html><html', 1)
    text = text.replace('</script></body></html>', '</script>\n</body></html>')
    return re.sub(r' data-(?:saved-at|spotlight)="[^"]*"', '', text)


def find_part(lines, first, at):
    """The first line from `at` where a part starts. A part is known by its first line (cut short) with its second line
    within the next three lines; when the editor changed those lines, by its banner (the first `====` line of the part)."""
    key = lambda text: text[:30]
    for k in range(at, len(lines) - 1):
        if lines[k].startswith(key(first[0])) and any(line.startswith(key(first[1])) for line in lines[k + 1:k + 4]):
            return k
    for offset, line in enumerate(first[:6]):
        if '====' in line:
            for k in range(at + offset, len(lines)):
                if lines[k].startswith(line[:60]):
                    return k - offset
    raise SystemExit('extract: the part that starts with "%s" is not in the file' % first[0].strip()[:60])


def extract(saved_path, prefixes):
    lines = clean_saved(read(saved_path).decode('utf-8')).split('\n')
    items = manifest_items()
    starts = []   # (item, first line); the slides start at their first banner or section
    at = 0
    for index, item in enumerate(items):
        if item == '@slides':
            at = next(k for k in range(at, len(lines)) if SLIDE_START.match(lines[k]))
        elif index == 0:
            at = 0
        else:
            first = read_part(os.path.join(SRC, item)).decode('utf-8').split('\n')
            at = find_part(lines, first, at + 1)
        starts.append((item, at))
    changed = []
    wanted = lambda path: not prefixes or any(path.startswith(prefix) for prefix in prefixes)

    def keep(path, new_text):
        old_path = os.path.join(SRC, path)
        header, old_body = split_header(read(old_path)) if os.path.exists(old_path) else (b'', None)
        old_text = old_body.decode('utf-8') if old_body is not None else None
        if old_text is not None and (old_text == new_text or canon(old_text) == canon(new_text)):
            return
        write(old_path, header + new_text.encode('utf-8'))
        changed.append(path)

    for index, (item, first) in enumerate(starts):
        last = starts[index + 1][1] if index + 1 < len(starts) else len(lines)
        text = '\n'.join(lines[first:last]) + ('\n' if index + 1 < len(starts) else '')
        if item != '@slides':
            if wanted(item):
                keep(item, text)
            continue
        if not wanted('slides/'):
            continue
        text = re.sub(r'(?m)^  <!-- =+ (?:TEMPLATE )?SLIDE .*-->\n', '', text)
        sections = [part.rstrip() + '\n' for part in re.split(r'(?m)^(?=  <section class="scene[ "])', text) if part.strip()]
        names = []
        for section in sections:
            names.append(slide_name(section) + '.html')
            keep('slides/' + names[-1], section)
        for gone in set(slide_files()) - set(names):
            os.remove(os.path.join(SRC, 'slides', gone))
            changed.append('slides/' + gone + ' (removed)')
        keep('slides/order.txt', '\n'.join(names) + '\n')
    print('extract: %d part(s) changed%s' % (len(changed), ''.join('\n  ' + path for path in changed)))


# ---- INDEX.md: one line per part, made from the parts' headers and their top-level names ----

MARK = re.compile(r'(?:/\*|<!--)\s*(EDITOR|PRESENTER)-ONLY-(START|END)\b')
DATA_BLOBS = ('data/fonts.html', 'data/assets.html', 'data/icon-library.html')
BIG_BYTES = 100 * 1024
JS_DEF = re.compile(r'^  (?:async\s+)?(?:function\*?\s+([A-Za-z_$][\w$]*)|(?:const|let|var|class)\s+([A-Za-z_$][\w$]*))')
JS_MEMBER = re.compile(r'^    (?:async\s+)?([A-Za-z_$][\w$]*)\([^)]*\)\s*\{')
EFFECT_NAME = re.compile(r"effects\.push\(\{\s*name: '([\w-]+)'")
CSS_TITLE = re.compile(r'^(?:/\* (?:-{3,}|={3,}) ([^(:=-][^(:]*?)(?: *(?:-{3,}|={3,}|\*/|\(|:).*)?$|   (\d+[a-z]?\. [^(:]+?) *(?:\(.*|:.*)?$)')


def header_lines(data):
    """The text of a part's header lines, without their comment marks."""
    head = split_header(data)[0].decode('utf-8')
    return [re.sub(r'^(?://@|/\*@|<!--@)\s*|\s*(?:\*/|-->)\s*$', '', line) for line in head.splitlines()]


def part_paths():
    """Every part in build order; the slides are one entry."""
    return ['slides/' if item == '@slides' else item for item in manifest_items()]


def part_info():
    """For each part: path, lines, bytes, header lines, and where it sits (shared, editor-only, presenter-only or mixed)."""
    state = {'EDITOR': False, 'PRESENTER': False}
    infos = []
    for path in part_paths():
        if path == 'slides/':
            infos.append({'path': path, 'files': slide_files(), 'where': 'shared'})
            continue
        raw = read(os.path.join(SRC, path))
        body = split_header(raw)[1].decode('utf-8')
        inside = {'EDITOR': 0, 'PRESENTER': 0}
        lines = [line for line in body.split('\n') if line.strip()]
        for line in lines:
            found = [(m.group(1), m.group(2)) for m in MARK.finditer(line)]
            for kind, edge in found:
                if edge == 'START':
                    state[kind] = True
            for kind in state:
                inside[kind] += state[kind]
            for kind, edge in found:
                if edge == 'END':
                    state[kind] = False
        where = 'shared'
        for kind in ('EDITOR', 'PRESENTER'):
            if inside[kind] == len(lines) and lines:
                where = kind.lower() + '-only'
            elif inside[kind]:
                where = 'mixed'
        infos.append({'path': path, 'raw': raw, 'body': body, 'where': where, 'size': len(raw),
                      'lines': raw.count(b'\n') + (not raw.endswith(b'\n')), 'header': header_lines(raw)})
    return infos


def names_of(info):
    """What a part defines: its top-level names (and the methods of an object that fills most of it), effect names, banner titles."""
    path, body = info['path'], info['body']
    lines = body.split('\n')
    if path.endswith('.js'):
        marks = []
        for number, line in enumerate(lines):
            found = JS_DEF.match(line)
            if found:
                marks.append((number, found.group(1) or found.group(2)))
        names = [name for _, name in marks]
        effects = EFFECT_NAME.findall(body)
        starts = [number for number, _ in marks] + [len(lines)]
        inside = any(end - start >= 300 for start, end in zip(starts, starts[1:])) or not marks or any(line.startswith('inside:') for line in info['header'])
        members = [m.group(1) for m in map(JS_MEMBER.match, lines) if m] if inside else []
        found = [', '.join(cap(names, 14))] if names else []
        if effects:
            found.append('Effects: ' + ', '.join(effects))
        if members:
            found.append('Methods: ' + ', '.join(cap(members, 18)))
        return '. '.join(found)
    if path.endswith('.css'):
        titles = [(m.group(1) or m.group(2))[:36] for m in map(CSS_TITLE.match, lines) if m]
        fx = [t for t in titles if t.startswith('fx-')]
        return ', '.join(cap(fx if len(fx) > 3 else titles, 12))
    return ', '.join(cap(re.findall(r'<script[^>]* id="(\w+)"', body), 8))


def cap(items, limit):
    return items[:limit] + (['+%d more' % (len(items) - limit)] if len(items) > limit else [])


def size_text(size):
    return '%.1f MB' % (size / 1048576) if size >= 1048576 else '%d KB' % round(size / 1024)


def index_text(infos):
    out = ['# src/INDEX.md', '',
           'Made by `python build.py --index` (a plain build writes it too). Do not edit. Start here, then open only the part you need.', '',
           '- Parts are in build order. All `js/` parts are ONE script: a name defined in an earlier part is visible in every later one.',
           '- Each part starts with header lines (`//@`, `/*@`, `<!--@`): what it holds, what it uses, where it sits. The build drops them.',
           '- Tags: `[editor]` and `[presenter]` are between the EDITOR-ONLY / PRESENTER-ONLY marks (left out of a copy without them).',
           '- A part marked DATA is a big block of encoded data: never read it, search it with grep if you must.', '']
    for info in infos:
        if info['path'] == 'slides/':
            out.append('- slides/ (%d files, one slide each, order in slides/order.txt): %s' % (len(info['files']), ', '.join(f[:-5] for f in info['files'])))
            continue
        path, tag = info['path'], {'editor-only': ' [editor]', 'presenter-only': ' [presenter]', 'mixed': ' [mixed]'}.get(info['where'], '')
        summary = info['header'][0].rstrip('.') if info['header'] else '(no header)'
        if path in DATA_BLOBS:
            out.append('- %s%s, %s, %d lines: DATA, do not read. %s' % (path, tag, size_text(info['size']), info['lines'], summary))
            continue
        big = ', %s, large: grep it, do not read it whole' % size_text(info['size']) if info['size'] >= BIG_BYTES else ''
        names = names_of(info)
        label = '. Methods: ' if names.startswith('Methods: ') else '. Defines: '
        out.append('- %s%s, %d lines%s: %s%s' % (path, tag, info['lines'], big, summary, (label + names.replace('Methods: ', '', 1)) if names else ''))
    return '\n'.join(out) + '\n'


def index_problems(infos):
    """What is wrong with the index or the headers (an empty list when all is well)."""
    problems = []
    if not os.path.exists(INDEX) or read(INDEX).decode('utf-8') != index_text(infos):
        problems.append('src/INDEX.md is out of date: run python %s --index' % os.path.join(ROOT, 'build.py'))
    for info in infos:
        if info['path'] == 'slides/':
            continue
        if not info['header']:
            problems.append('%s has no header (//@ summary, uses, where)' % info['path'])
            continue
        says = [line[6:].strip() for line in info['header'] if line.startswith('where:')]
        if says != [info['where']]:
            problems.append('%s: header says where "%s", the marks say "%s"' % (info['path'], ', '.join(says), info['where']))
    return problems


def main(args):
    if args[:1] == ['--extract'] and len(args) >= 2:
        extract(args[1], args[2:])
    elif args == ['--index', '--check']:
        problems = index_problems(part_info())
        print('\n'.join(problems) or 'src/INDEX.md and the headers are current')
        return 1 if problems else 0
    elif args == ['--index']:
        write(INDEX, index_text(part_info()).encode('utf-8'))
        print('wrote %s' % INDEX)
    elif args == ['--check']:
        if build() != read(OUTPUT):
            print('Presentation.html is not what build.py makes from src/. Run: python %s' % os.path.join(ROOT, 'build.py'))
            return 1
        print('Presentation.html matches src/')
    elif not args:
        data = build()
        write(OUTPUT, data)
        print('wrote %s (%d bytes)' % (OUTPUT, len(data)))
        write(INDEX, index_text(part_info()).encode('utf-8'))
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
