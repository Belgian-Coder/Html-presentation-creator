"""Lists the slide text that a style sheet sets under 20 px (design size; 24 px on a 1920x1080 projector, the stage is 1600 wide) and fails for one that is new.

Slide text is read from the back of a room: the floor for audience-read text is 24 px at 1920x1080 (20 px design). This static twin of tools/slide_text_sizes.mjs reads the
slide style sheets (components, effects, slides, transitions, base: not the editor, the presenter view, the phone view, Settings or the reading view) and finds every
`font-size` in px or rem under 20 px. tools/slide_text_floor.allow lists the ones that stay small on purpose (mock-up screens, small print, drawn keys, dense tiers of a list
that shrinks to fit): one line each, `file :: selector :: size`. A new one fails: raise it, or add it to the allow list with the reason after `#`.
Run: python tools/lint_slide_text_floor.py   (--list prints every one found, --write rewrites the allow list from what is found, keeping the reasons).
"""
import glob
import os
import pathlib
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ALLOW = os.path.join(ROOT, 'tools', 'slide_text_floor.allow')
FLOOR_PX = 20.0   # design px (the stage is 1600 px wide: 1.2 times that, 24 px, on a 1920 screen)
FILES = re.compile(r'^(components|effects-|slides|transitions|base)')
SKIP_FILES = re.compile(r'^effects-live-camera')
SKIP_SELECTOR = re.compile(r'editor|presenter|phone|rehearsal|settings|palette|\.rv-|reading|operator|overlay|narrated|lesson|cap-|net-badge|control-tip|tour|gallery|share-|kiosk|review|talk-end|zoom-reading|hid-|device-keys|^body\b|^html\b')


def found():
    """Every (file, selector, px) of a slide style sheet with a font-size under the floor."""
    rows = []
    for path in sorted(glob.glob(os.path.join(ROOT, 'src', 'css', '*.css'))):
        name = os.path.basename(path)
        if not FILES.match(name) or SKIP_FILES.match(name):
            continue
        css = re.sub(r'/\*.*?\*/', '', pathlib.Path(path).read_text(encoding='utf-8'), flags=re.S)
        for match in re.finditer(r'([^{}]+)\{([^{}]*)\}', css):
            selector, body = ' '.join(match.group(1).split()), match.group(2)
            if selector.startswith('@') or SKIP_SELECTOR.search(selector):
                continue
            for size in re.finditer(r'(?<![-\w])font-size:\s*([\d.]+)(px|rem)\b', body):
                px = float(size.group(1)) * (16 if size.group(2) == 'rem' else 1)
                if px < FLOOR_PX:
                    rows.append((name, selector, '%g%s' % (float(size.group(1)), size.group(2))))
    return rows


def allowed():
    """The allow list: key -> reason."""
    table = {}
    if os.path.exists(ALLOW):
        for line in pathlib.Path(ALLOW).read_text(encoding='utf-8').split('\n'):
            line = line.rstrip('\n')
            if not line.strip() or line.startswith('#'):
                continue
            key, _, reason = line.partition(' #')
            table[key.strip()] = reason.strip()
    return table


def main():
    """Prints the new ones (exit 1) or, with --list / --write, everything found."""
    rows = found()
    keys = ['%s :: %s :: %s' % row for row in rows]
    if '--list' in sys.argv:
        print('\n'.join(keys))
        return 0
    if '--write' in sys.argv:
        old = allowed()
        with open(ALLOW, 'w', encoding='utf-8', newline='\n') as out:
            out.write('# Slide text under %g design px (%g px on a 1920x1080 screen) that stays small on purpose; see tools/lint_slide_text_floor.py.\n' % (FLOOR_PX, FLOOR_PX * 1.2))
            for key in keys:
                out.write(key + ' # ' + (old.get(key) or 'small print, a mock-up screen, a drawn mark or a dense tier of a list that shrinks to fit') + '\n')
        print('wrote %d lines to %s' % (len(keys), ALLOW))
        return 0
    table = allowed()
    new = [key for key in keys if key not in table]
    if new:
        print('Slide text under %g design px (%g px at 1920x1080) that is not on tools/slide_text_floor.allow:' % (FLOOR_PX, FLOOR_PX * 1.2))
        print('\n'.join('  ' + key for key in new))
        print('Raise it to at least 1.25rem, or add the line to the allow list with the reason after " #" (python tools/lint_slide_text_floor.py --write keeps the reasons).')
        return 1
    stale = [key for key in table if key not in keys]
    for key in stale:
        print('WARN: on the allow list but no longer found (remove it): ' + key)
    print('slide text floor: %d small texts, all on the allow list' % len(keys))
    return 0


if __name__ == '__main__':
    sys.exit(main())
