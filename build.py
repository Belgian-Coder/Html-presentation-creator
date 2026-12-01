#!/usr/bin/env python3
"""Builds Presentation.html from src/ (Python standard library only).

  python build.py                 write Presentation.html
  python build.py --check         exit 1 when Presentation.html is not what a fresh build gives
  python build.py --extract FILE [PREFIX ...]
                                  take a Presentation.html saved by the editor back into src/
                                  (only the parts whose path starts with a PREFIX, e.g. slides data)

src/manifest.txt lists the parts in order, one path per line (# starts a comment). The line @slides stands for
the slides in src/slides/order.txt: each slide is one file holding its <section>; the numbered banner comment
in front of it is made here. The build only joins bytes, so the parts hold the file exactly as it is written
(the EDITOR-ONLY and PRESENTER-ONLY marks are in the parts).
"""
import os
import re
import sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUTPUT = os.path.join(ROOT, 'Presentation.html')
SLIDE_BANNER = '  <!-- ==================== TEMPLATE SLIDE %02d · %s ==================== -->\n'


def read(path):
    with open(path, 'rb') as handle:
        return handle.read()


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as handle:
        handle.write(data)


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
            parts.append(read(os.path.join(SRC, item)))
            continue
        for number, name in enumerate(slide_files(), 1):
            section = read(os.path.join(SRC, 'slides', name))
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
            first = read(os.path.join(SRC, item)).decode('utf-8').split('\n')
            at = find_part(lines, first, at + 1)
        starts.append((item, at))
    changed = []
    wanted = lambda path: not prefixes or any(path.startswith(prefix) for prefix in prefixes)

    def keep(path, new_text):
        old_path = os.path.join(SRC, path)
        old_text = read(old_path).decode('utf-8') if os.path.exists(old_path) else None
        if old_text is not None and (old_text == new_text or canon(old_text) == canon(new_text)):
            return
        write(old_path, new_text.encode('utf-8'))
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


def main(args):
    if args[:1] == ['--extract'] and len(args) >= 2:
        extract(args[1], args[2:])
    elif args == ['--check']:
        if build() != read(OUTPUT):
            print('Presentation.html is not what build.py makes from src/. Run: python %s' % os.path.join(ROOT, 'build.py'))
            return 1
        print('Presentation.html matches src/')
    elif not args:
        data = build()
        write(OUTPUT, data)
        print('wrote %s (%d bytes)' % (OUTPUT, len(data)))
    else:
        print(__doc__)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
