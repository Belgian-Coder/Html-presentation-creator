#!/usr/bin/env python3
"""deck.py: read, change and check an animated presentation file (one .html) without a browser.

Python 3.8+, no packages. Every change is a precise text splice: the rest of the file stays byte for byte as it was.
Before a write, the old file is kept as <file>.bak (last step) and, once, <file>.orig (before the first change).
The result is validated; a change that would add errors is not written (unless --force).

Usage:  python deck.py <command> <file.html> [arguments] [options]      e.g.  python deck.py show-slide deck.html numbers
Slides are named by their data-name (see `slides`), not by their title.

Read:
  info                         summary: slides, assets, blocks, size
  slides [--json]              the slides in order: number, name, chapter title, "heading", time, clicks, flags
  show-slide NAME              the slide's HTML (its <section>)
  notes NAME                   its speaker notes (HTML)
  texts [--slide NAME] [--json]  every visible text on the slides (and the texts in alt, aria-label, title
                               attributes and slide titles: [attr] rows), with its slide and place
  templates                    the ready-made slide layouts in the file
  assets [--json]              the embedded images/videos/sounds: name, type, size, used where
  block NAME                   a data block: themes, animations, text-styles, tables, blocks, ui-texts, slide-texts, custom-css, custom-js,
                               starters, sample-words, icon-library (packed in the file: read and written as JSON)
  translations LANG [--slide NAME ...] [--missing]   the texts to translate as JSON: id, kind, original, LANG (now)
  validate [--json] [--all]    checks the file; exit code 1 when there are errors (the first 12 warnings unless --all)
Change (in place, <file>.bak kept; --out OTHER.html writes elsewhere; --dry-run shows what would change):
  set-slide NAME attr=value ... [--remove attr ...]   slide settings (data-title, data-estimate, data-skip, ...)
  set-deck attr=value ... [--remove attr ...]         deck settings on <div id="deck"> (data-footer, data-progress-line, ...)
  activate-theme NAME                                 make that theme the active one
  add-chart SLIDE --type bar --data "Q1=12,Q2=20" [--unit %] [--title TEXT] [--table NAME [--column NAME]]   a chart at the end of the slide
  set-title "TEXT"                                    the browser-tab title (<title>)
  set-lang CODE                                       the language the slides are written in (<html lang>), e.g. fr
  export --kind view|no-presenter|slides-only|audience --out COPY.html   a copy to share, as the editor's Share and export makes it (audience: all three)
  replace-slide NAME --file SECTION.html              the whole slide from a file (one <section class="scene">)
  add-slide (--template T | --file F) [--name N] [--title T] [--after S | --before S | --first]
  duplicate-slide NAME [NAME ...] [--count N] [--name N] [--title T]   (N copies of each, one write)
  delete-slide NAME [NAME ...]                       (several in one write: links between them do not count)
  move-slide NAME (--after S | --before S | --first | --last)
  set-notes NAME (--text "..." | --file F)            speaker notes ("2: text" lights up at click 2)
  replace-text OLD NEW [--slide NAME] [--all]         text only (never tags or attributes)
  add-asset NAME PATH [--replace]                     embed a file (image, video, sound) under NAME
  remove-asset NAME [--force]                         (refused while a slide uses it, unless --force)
  extract-asset NAME OUT                              write an embedded file back to disk
  set-block NAME --file F                             replace a data block (JSON is checked and pretty-printed)
  set-translations LANG --file F.json [--name NAME]   write the LANG texts of F (the translations list, filled in, or {id: text})
                                                      as data-tr-LANG; adds LANG to data-languages on #deck
  set-theme-color VAR VALUE [--theme NAME]            one colour of a theme (default: the active one), e.g. color-accent "#e86a92"
  renumber                                            renumber the SLIDE banner comments (done after every change)
"""
import base64
import collections
import gzip
import html
import html.entities
import json
import mimetypes
import os
import re
import shutil
import sys
import tempfile
import time
import unicodedata
import urllib.parse
from html.parser import HTMLParser

VOID = {'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr'}
BLOCKS = {   # short name -> (selector attribute, id, kind)
    'themes': ('deckThemes', 'json'), 'animations': ('deckAnimations', 'json'), 'text-styles': ('deckTextStyles', 'json'),
    'ui-texts': ('deckUiTexts', 'json'), 'slide-texts': ('deckSlideTexts', 'json'), 'assets': ('deckAssets', 'json'), 'custom-css': ('deckCustomCss', 'text'),
    'custom-js': ('deckCustomJs', 'text'), 'tables': ('deckTables', 'json'), 'blocks': ('deckBlocks', 'json'),
    'starters': ('deckStarters', 'json'), 'sample-words': ('deckSampleWords', 'json'), 'icon-library': ('deckIconLibrary', 'json'),
}
EDITOR_BLOCKS = ('starters', 'sample-words', 'icon-library')   # editor only: a copy without the editor has none
PACKED_TYPE = 'application/x-gzip-base64'   # a block the build packed (gzip in base64); read and written here as its JSON


def pack_text(text):
    """A block's JSON text as gzip (no time stamp) in base64, as build.py writes the editor's large blocks."""
    return base64.b64encode(gzip.compress(text.encode('utf-8'), compresslevel=9, mtime=0)).decode('ascii')


def unpack_text(packed):
    """The JSON text of a packed block; plain JSON is returned as it is."""
    stripped = packed.strip()
    if not stripped or stripped[0] in '{[':
        return packed
    try:
        return gzip.decompress(base64.b64decode(stripped)).decode('utf-8')
    except (ValueError, OSError, EOFError):
        return packed   # (damaged: validate reports it as JSON that does not parse)
SLIDE_REFS = ('data-goto', 'data-until', 'data-branch', 'data-rejoin')   # attributes that name a slide (data-branch: a quiz answer's extra help; data-rejoin: where it ends); the page's slideRefs lists the same
NAME_RE = re.compile(r'^[^\W_](?:[^\W_]|-)*$')   # letters and digits of any alphabet, dashes (and lower case: see valid_name)
ALLOWED_MEDIA = re.compile(r'^data:(image/(png|jpeg|gif|webp|svg\+xml|avif)|video/(mp4|webm|ogg)|audio/(mpeg|mp4|wav|ogg|webm|x-m4a|aac)|text/vtt(;charset=[a-z0-9-]+)?|font/[a-z0-9-]+|application/(font-woff2?|x-font-[a-z]+));base64,')


# ---------------------------------------------------------------------------------------------- parsing
class Node:
    __slots__ = ('tag', 'attrs', 'start', 'open_end', 'close_start', 'end', 'parent', 'children', 'in_template')

    def __init__(self, tag, attrs, start, open_end, parent, in_template):
        self.tag, self.attrs, self.start, self.open_end = tag, dict(attrs), start, open_end
        self.close_start = self.end = open_end
        self.parent, self.children, self.in_template = parent, [], in_template

    def get(self, name, default=None):
        value = self.attrs.get(name, default)
        return '' if value is None and name in self.attrs else value

    def classes(self):
        return (self.attrs.get('class') or '').split()


class Locator(HTMLParser):
    """Builds an element tree with exact character offsets into the source text."""

    def __init__(self, text):
        super().__init__(convert_charrefs=False)
        self.text = text
        self.line_starts = [0]
        for match in re.finditer('\n', text):
            self.line_starts.append(match.end())
        self.root = Node('#root', {}, 0, 0, None, False)
        self.stack = [self.root]
        self.texts = []      # (start, end, node, text)
        self._run = None # [start, end, node, raw] contiguous text/entity run
        self.comments = []   # (start, end, data)
        self.feed(text)
        self.close()
        self._flush_text()
        for node in self.stack[1:]:   # never closed: ends at the end of the file
            node.close_start = node.end = len(text)

    def _at(self):
        line, column = self.getpos()
        return self.line_starts[line - 1] + column

    def _flush_text(self):
        if self._run is not None:
            start, end, node, raw = self._run
            self._run = None
            if raw.strip():
                self.texts.append((start, end, node, raw))

    def _add_text(self, raw):
        start = self._at()
        end = start + len(raw)
        node = self.stack[-1]
        if self._run is not None and self._run[1] == start and self._run[2] is node:
            self._run[1] = end
            self._run[3] += raw
        else:
            self._flush_text()
            self._run = [start, end, node, raw]

    def handle_starttag(self, tag, attrs):
        self._flush_text()
        start = self._at()
        raw = self.get_starttag_text() or ''
        parent = self.stack[-1]
        node = Node(tag, attrs, start, start + len(raw), parent, parent.in_template or parent.tag == 'template')
        parent.children.append(node)
        if tag not in VOID and not raw.endswith('/>'):
            self.stack.append(node)

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if self.stack[-1].tag == tag and self.stack[-1].start == self._at():
            self.stack.pop()

    def handle_endtag(self, tag):
        self._flush_text()
        start = self._at()
        end = self.text.index('>', start) + 1
        for index in range(len(self.stack) - 1, 0, -1):
            if self.stack[index].tag == tag:
                for node in self.stack[index:]:
                    node.close_start, node.end = start, end
                del self.stack[index:]
                return

    def handle_data(self, data):
        self._add_text(data)

    def handle_entityref(self, name):
        start = self._at()
        raw = '&' + name
        if self.text.startswith(';', start + len(raw)):
            raw += ';'
        self._add_text(raw)

    def handle_charref(self, name):
        start = self._at()
        raw = '&#' + name
        if self.text.startswith(';', start + len(raw)):
            raw += ';'
        self._add_text(raw)

    def handle_comment(self, data):
        self._flush_text()
        start = self._at()
        end = self.text.find('-->', start)
        self.comments.append((start, len(self.text) if end < 0 else end + 3, data))


def walk(node):
    for child in node.children:
        yield child
        yield from walk(child)


class Deck:
    def __init__(self, path):
        self.path = path
        with open(path, encoding='utf-8', newline='') as handle:
            self.text = handle.read()
        self.parse()

    def parse(self):
        self.nl = '\r\n' if '\r\n' in self.text[:200000] else '\n'   # (the file's own line ends are kept)
        self.tree = Locator(self.text)
        self.nodes = list(walk(self.tree.root))
        self.stage = next((n for n in self.nodes if n.get('id') == 'stage' and not n.in_template), None)

    # -- finding
    def slides(self):
        if not self.stage:
            return []
        return [n for n in self.stage.children if n.tag == 'section' and 'scene' in n.classes()]

    def slide(self, name):
        found = [s for s in self.slides() if s.get('data-name') == name]
        if not found:
            raise SystemExit('No slide named "%s". Slides: %s' % (name, ', '.join(s.get('data-name') or '?' for s in self.slides())))
        return found[0]

    def templates(self):
        template = next((n for n in self.nodes if n.tag == 'template' and n.get('id') == 'slideTemplates'), None)
        return [n for n in walk(template) if n.tag == 'section' and 'scene' in n.classes()] if template else []

    def block(self, short):
        if short not in BLOCKS:
            raise SystemExit('Unknown block "%s". Blocks: %s' % (short, ', '.join(BLOCKS)))
        element_id = BLOCKS[short][0]
        node = next((n for n in self.nodes if n.get('id') == element_id and n.tag in ('script', 'style') and not n.in_template), None)
        if not node:
            raise SystemExit('The file has no %s block (id="%s").' % (short, element_id))
        return node

    def block_text(self, short):
        return self.inner(self.block(short))

    def block_json(self, short):
        """A block's JSON object; SystemExit (a clear message, no traceback) when it is missing, not JSON or not an object."""
        raw = self.inner(self.block(short)).strip() or '{}'
        try:
            value = json.loads(raw)
        except ValueError as error:
            raise SystemExit('The %s block is not valid JSON (%s): fix it first (deck.py set-block FILE %s --file F).' % (short, error, short)) from None
        if not isinstance(value, dict):
            raise SystemExit('The %s block must be a JSON object: fix it first (deck.py set-block FILE %s --file F).' % (short, short))
        return value

    def unreadable(self, short):
        """True when the block is there but holds no JSON object (what it names is then unknown)."""
        element_id = BLOCKS[short][0]
        if not any(n.get('id') == element_id and n.tag == 'script' and not n.in_template for n in self.nodes):
            return False
        try:
            self.block_json(short)
        except SystemExit:
            return True
        return False

    def outer(self, node):
        return self.text[node.start:node.end]

    def inner(self, node):
        """The text inside an element; a packed block's JSON (unpacked)."""
        text = self.text[node.open_end:node.close_start]
        return unpack_text(text) if node.tag == 'script' and node.get('type') == PACKED_TYPE else text

    def banner_of(self, slide):
        """The SLIDE banner comment right before a slide (only whitespace between), as (start, end) or None."""
        before = self.text[:slide.start]
        stripped = before.rstrip()
        if not stripped.endswith('-->'):
            return None
        begin = stripped.rfind('<!--')
        if begin < 0 or 'SLIDE' not in stripped[begin:begin + 120]:
            return None
        return begin, len(stripped)

    def core_start(self, slide):
        """Where a slide begins with its SLIDE banner comment."""
        banner = self.banner_of(slide)
        return banner[0] if banner else slide.start

    def unit_span(self, slide):
        """The slide with its banner and all the blank space before them: what goes when it is taken out."""
        start = self.core_start(slide)
        while start > 0 and self.text[start - 1] in ' \t\r\n':
            start -= 1
        return start, slide.end

    # -- assets
    def assets(self):
        try:
            return self.block_json('assets')
        except SystemExit:
            return {}

    def asset_uses(self):
        """asset name -> list of slide names (or 'deck') that use it."""
        uses = {}
        for node in self.nodes:
            for value in asset_values(node.attrs):
                slide = None if node.in_template else self.slide_of(node)
                uses.setdefault(value, []).append('template' if node.in_template else slide.get('data-name') if slide else 'deck')
        css = [self.inner(n) for n in self.nodes if n.tag == 'style'] + [n.get('style') or '' for n in self.nodes] + [markup for _, markup in self.block_masters()]
        for match in re.finditer(r'url\(\s*(?:&quot;|["\'])?asset:([A-Za-z0-9_./-]+)', '\n'.join(css)):   # in custom CSS: url(asset:name)
            uses.setdefault(match.group(1), []).append('css')
        deck_node = next((n for n in self.nodes if n.get('id') == 'deck' and not n.in_template), None)
        try:   # a rehearsal recording kept in the file (data-rehearsal-audio on #deck: a JSON list of {"id", "asset", ...})
            kept = json.loads(deck_node.get('data-rehearsal-audio') or '[]') if deck_node else []
        except ValueError:
            kept = []
        for entry in kept if isinstance(kept, list) else []:
            if isinstance(entry, dict) and isinstance(entry.get('asset'), str) and entry['asset']:
                uses.setdefault(entry['asset'], []).append('deck')
        for block_name, markup in self.block_masters():   # a reusable block's master may hold the only picture or sound
            for node in walk(Locator(markup).root):
                for value in asset_values(node.attrs):
                    uses.setdefault(value, []).append('block "%s"' % block_name)
        return uses

    def block_masters(self):
        """[(block name, master html)] of the deckBlocks block (none when it is missing or damaged)."""
        node = next((n for n in self.nodes if n.get('id') == 'deckBlocks' and n.tag == 'script' and not n.in_template), None)
        if not node:
            return []
        try:
            value = json.loads(self.inner(node).strip() or '{}')
        except ValueError:
            return []
        listed = value.get('blocks') if isinstance(value, dict) else None
        return [(str(entry.get('name')), entry['html']) for entry in (listed if isinstance(listed, list) else []) if isinstance(entry, dict) and isinstance(entry.get('html'), str)]

    def slide_of(self, node):
        while node is not None and node is not self.tree.root:
            if node.tag == 'section' and 'scene' in node.classes() and node.parent is self.stage:
                return node
            node = node.parent
        return None


def asset_values(attrs):
    """The file names an element's attributes use (pictures, video, a slide's narration and captions in every language)."""
    for name, value in attrs.items():
        found = NARRATION_LANGUAGE.match(name)   # (a slide's narration in another language: data-narration-nl, data-narration-captions-nl)
        if value and (name == 'data-asset' or name.startswith('data-asset-') or name in ('data-narration', 'data-narration-captions', 'data-background-video', 'data-background-poster')
                      or (found and found.group(1) in ('data-narration', 'data-narration-captions'))):
            yield value


def themes_of(block):
    """The {name: theme} of the themes block ({} when "themes" is not an object)."""
    themes = block.get('themes')
    return themes if isinstance(themes, dict) else {}


# ---------------------------------------------------------------------------------------------- writing
def script_json(value, **options):
    """json.dumps for a <script> block: "<" written as \\u003c, so a value never ends the block (as the app writes it)."""
    return json.dumps(value, **options).replace('<', '\\u003c')


def assets_body(assets):
    """The ASSETS block's text, one file a line."""
    return '{\n' + ',\n'.join('  %s: %s' % (script_json(k), script_json(v)) for k, v in assets.items()) + '\n}'


def write_atomic(path, data):
    """Write bytes through a temporary file in the same folder, so a failed or stopped write leaves the old file whole."""
    target = os.path.realpath(path)   # (a link stays a link: the file it names is written)
    if not os.path.isdir(os.path.dirname(target)):
        raise FileNotFoundError(2, 'No such folder', path)
    handle, temporary = tempfile.mkstemp(suffix='.tmp', dir=os.path.dirname(target))
    try:
        with os.fdopen(handle, 'wb') as out:
            out.write(data)
        if os.path.exists(target):
            shutil.copymode(target, temporary)
        else:
            mask = os.umask(0)
            os.umask(mask)
            os.chmod(temporary, 0o666 & ~mask)
        os.replace(temporary, target)
    finally:
        if os.path.exists(temporary):
            os.chmod(temporary, 0o600)   # (it took over the file's own rights: read-only would stay behind)
            os.remove(temporary)


def read_bytes(path):
    """A file's bytes."""
    with open(path, 'rb') as handle:
        return handle.read()


class Edit:
    """Collects splices, applies them from the end, renumbers the banners, validates, writes."""

    def __init__(self, deck, args):
        self.deck, self.args = deck, args
        self.splices = []

    def replace(self, start, end, new):
        self.splices.append((start, end, new))

    def result(self):
        text = self.deck.text
        for start, end, new in sorted(self.splices, key=lambda s: (s[0], s[1]), reverse=True):
            text = text[:start] + new + text[end:]
        return text

    def commit(self, message):
        text = renumber_banners(self.result())
        if text != self.deck.text:
            text = without_sample_mark(text)
        out = self.args.get('--out') or self.deck.path
        candidate = Deck.__new__(Deck)
        candidate.path, candidate.text = out, text
        candidate.parse()
        errors, warnings = validate(candidate)
        old_errors, old_warnings = (list(found) for found in validate(self.deck))   # (once: a big deck with many warnings)
        old_keys = collections.Counter(problem_key(e) for e in old_errors)
        new_errors = []
        for error in errors:
            if old_keys[problem_key(error)] > 0:
                old_keys[problem_key(error)] -= 1
            else:
                new_errors.append(error)
        old_links = {problem_key(w) for w in old_warnings}
        new_errors += [w for w in warnings if w.endswith('which is no slide') and problem_key(w) not in old_links]
        if new_errors and not self.args.get('--force'):
            print('(dry run) Would be refused: the change would add these errors (use --force to write anyway):' if self.args.get('--dry-run') else 'Not written: the change would add these errors (use --force to write anyway):')
            for error in new_errors:
                print('  ERROR ' + error)
            if any('points to no slide' in error for error in new_errors):
                print('Another slide links to it: delete that slide first, or change its link (show-slide, replace-slide).')
            sys.exit(1)
        if self.args.get('--dry-run'):
            print('(dry run) ' + message + ' — nothing written.')
            return
        if os.path.exists(out):
            if not os.path.exists(out + '.orig'):   # (the file as it was before the first change: kept once, never overwritten)
                write_atomic(out + '.orig', read_bytes(out))
            write_atomic(out + '.bak', read_bytes(out))
        write_atomic(out, text.encode('utf-8'))
        print(message + '  [written: ' + os.path.basename(out) + ', previous version: ' + os.path.basename(out) + '.bak]')
        for warning in warnings:
            if warning not in old_warnings:
                print('  warning: ' + warning)


def problem_key(message):
    """An error without what moves when slides are added or removed: the slide's number and the list of places."""
    return re.sub(r'is used \(.*\) but', 'is used but', re.sub(r'slide \d+ \(', 'slide (', message))


def without_sample_mark(text):
    """The page without data-sample-deck on #deck: an edited file is someone's talk (build.py and Import must not replace it)."""
    deck = Deck.__new__(Deck)
    deck.path, deck.text = '', text
    deck.parse()
    node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    if node is None or 'data-sample-deck' not in node.attrs:
        return text
    return text[:node.start] + start_tag_with(deck, node, {}, ['data-sample-deck']) + text[node.open_end:]


def strict_json(text):
    """json.loads as the browser's JSON.parse reads it: no NaN, Infinity or numbers too big for it."""
    def refuse(word):
        raise ValueError('%s is not JSON' % word)

    def number(word):
        value = float(word)
        if value in (float('inf'), float('-inf')):
            refuse(word)
        return value
    return json.loads(text, parse_constant=refuse, parse_float=number)


def renumber_banners(text):
    deck = Deck.__new__(Deck)
    deck.path, deck.text = '', text
    deck.parse()
    edits = []
    for number, slide in enumerate(deck.slides(), 1):
        banner = deck.banner_of(slide)
        if not banner:
            continue
        old = text[banner[0]:banner[1]]
        lines = old[4:-3].split('\n')
        wanted = 'SLIDE %02d · %s' % (number, slide.get('data-name') or '?')
        if re.search(r'SLIDE \d+ · [^\s=]+', lines[0]):   # only the number and name change (a note after them stays)
            lines[0] = re.sub(r'SLIDE \d+ · [^\s=]+', wanted, lines[0], count=1)
        else:
            lines[0] = ' ==================== %s ====================%s' % (wanted, ' ' if len(lines) == 1 else '') + ('\r' if lines[0].endswith('\r') else '')
        new = '<!--' + '\n'.join(lines) + '-->'
        if new != old:
            edits.append((banner[0], banner[1], new))
    for start, end, new in reversed(edits):
        text = text[:start] + new + text[end:]
    return text


TAG_NAME = re.compile(r'<[^\s/>]+')
TAG_ATTRIBUTE = re.compile(r'[\s/]*([^\s/>][^\s/=>]*)(?:\s*=+\s*(?:"[^"]*"|\'[^\']*\'|(?![\'"])[^\s>]*))?')   # (as HTMLParser and browsers read them: a "/" before ">" is part of a value without quotes)


def attribute_span(raw, wanted):
    """(start, end) of the attribute `wanted` in a start tag, or None; words inside another attribute's value never count."""
    at = TAG_NAME.match(raw).end()
    while True:
        found = TAG_ATTRIBUTE.match(raw, at)
        if not found:
            return None
        if found.group(1).lower() == wanted.lower():
            return found.start(1), found.end()
        at = found.end()


def start_tag_with(deck, node, changes, removals=()):
    """The node's start tag with attributes set (value None: a bare attribute) or removed, keeping the others in place."""
    raw = deck.text[node.start:node.open_end]
    for name in removals:
        while True:   # (a doubled attribute goes too: a private note must not stay behind)
            span = attribute_span(raw, name)
            if not span:
                break
            start, end = span
            alone = raw[start - 1].isspace() and (raw[end].isspace() or raw[end] in '/>')   # (a="1"b="2" is allowed: the space before stays then)
            raw = raw[:start - 1 if alone else start] + raw[end:]
    for name, value in changes.items():
        piece = name if value is None else '%s="%s"' % (name, html.escape(value, quote=True))
        span = attribute_span(raw, name)
        if span:
            gap = '' if value is not None or raw[span[1]].isspace() or raw[span[1]] in '/>' else ' '
            raw = raw[:span[0]] + piece + gap + raw[span[1]:]
        else:
            raw = re.sub(r'\s*(/?>)$', lambda m, piece=piece: ' ' + piece + m.group(1), raw, count=1)
    return raw


def unique_name(deck, wanted):
    names = {s.get('data-name') for s in deck.slides()}
    if wanted not in names:
        return wanted
    number = 2
    while '%s-%d' % (wanted, number) in names:
        number += 1
    return '%s-%d' % (wanted, number)


def valid_name(name):
    return bool(NAME_RE.match(name)) and name == name.lower()


def slugify(text):
    plain = ''.join(c for c in unicodedata.normalize('NFD', text) if not unicodedata.category(c).startswith('M'))
    return re.sub(r'-+', '-', re.sub(r'[\W_]+', '-', plain.lower())).strip('-') or 'slide'


def closes_itself(text, node):
    """True when the section ends with its own </section> (not with the file, or with the tag of an element around it)."""
    return node.close_start is not None and text[node.close_start:node.close_start + 9].lower() == '</section'


def parse_section(fragment):
    """A fragment that must be exactly one <section class="scene">…</section>; returns its Node and text."""
    fragment = fragment.strip()
    tree = Locator(fragment)
    tops = list(tree.root.children)
    if len(tops) != 1 or tops[0].tag != 'section' or 'scene' not in tops[0].classes() or not closes_itself(fragment, tops[0]):
        raise SystemExit('The file must hold exactly one <section class="scene" …>…</section>.')
    return tops[0], fragment


# ---------------------------------------------------------------------------------------------- validation
def data_block(deck, element_id):
    """The JSON object of a data block, or None when the block is missing or damaged (validate reports a damaged one)."""
    node = next((n for n in deck.nodes if n.get('id') == element_id and n.tag == 'script' and not n.in_template), None)
    if not node:
        return None
    try:
        value = json.loads(deck.inner(node).strip() or '{}')
    except ValueError:
        return None
    return value if isinstance(value, dict) else None


def data_tables(deck, errors):
    """{name: {'columns', 'rows'}} of the deckTables block ({"tables": [{"name", "columns", "rows"}]}); problems go to `errors`."""
    value = data_block(deck, 'deckTables')
    tables = {}
    if value is None:
        return tables
    listed = value.get('tables', [])
    if not isinstance(listed, list):
        errors.append('tables block: "tables" must be a list of {"name", "columns", "rows"}')
        return tables
    for entry in listed:
        if not (isinstance(entry, dict) and isinstance(entry.get('name'), str) and isinstance(entry.get('columns'), list) and isinstance(entry.get('rows'), list)
                and all(isinstance(c, str) for c in entry['columns']) and all(isinstance(r, list) for r in entry['rows'])):
            errors.append('tables block: every table needs "name" (text), "columns" (a list of texts) and "rows" (a list of lists)')
            continue
        if entry['name'] in tables:
            errors.append('tables block: two tables are called "%s"' % entry['name'])
        if len(set(entry['columns'])) != len(entry['columns']):
            errors.append('tables block: the table "%s" has two columns with the same name' % entry['name'])
        if any(len(r) > len(entry['columns']) for r in entry['rows']):
            errors.append('tables block: a row of the table "%s" has more cells than the table has columns' % entry['name'])
        tables[entry['name']] = {'columns': entry['columns'], 'rows': entry['rows']}
    return tables


def reusable_blocks(deck, errors):
    """The names in the deckBlocks block ({"blocks": [{"name", "html", "own"}]}); problems go to `errors`."""
    value = data_block(deck, 'deckBlocks')
    names = []
    if value is None:
        return names
    listed = value.get('blocks', [])
    if not isinstance(listed, list):
        errors.append('blocks block: "blocks" must be a list of {"name", "html"}')
        return names
    for entry in listed:
        if not (isinstance(entry, dict) and isinstance(entry.get('name'), str) and isinstance(entry.get('html'), str)):
            errors.append('blocks block: every block needs "name" and "html" (text)')
            continue
        if entry['name'] in names:
            errors.append('blocks block: two blocks are called "%s"' % entry['name'])
        names.append(entry['name'])
    return names


NARRATION_LANGUAGE = re.compile(r'^(data-narration(?:-(?:length|steps|captions|tts|voice))?)-(?!(?:length|steps|captions|tts|voice|media)(?:-|$))([a-z]{2,3}(?:-[a-z0-9]{2,8})?)$')


def check_narration(slide, suffix, where, narration_assets, errors, warnings):
    """The narration of a slide in one language (suffix '' for the original, '-nl' for Dutch): sound, length, click times, captions."""
    name = lambda part: part + suffix
    narration = slide.get(name('data-narration'))
    for attribute in (name('data-narration-length'), name('data-narration-steps'), name('data-narration-captions')):
        if slide.get(attribute) is not None and not narration:
            warnings.append(where + ': %s without %s has no effect' % (attribute, name('data-narration')))
    if narration and narration in narration_assets and not str(narration_assets[narration]).startswith('data:audio/'):
        errors.append(where + ': %s="%s" is not a sound (audio) in the assets block' % (name('data-narration'), narration))
    captions = slide.get(name('data-narration-captions'))
    if captions and captions in narration_assets and not str(narration_assets[captions]).startswith('data:text/vtt'):
        errors.append(where + ': %s="%s" is not a WebVTT file in the assets block' % (name('data-narration-captions'), captions))
    length = slide.get(name('data-narration-length'))
    if length not in (None, ''):
        try:
            if float(length) <= 0:
                raise ValueError
        except ValueError:
            errors.append(where + ': %s="%s" is not a number of seconds above 0' % (name('data-narration-length'), length))
    times = slide.get(name('data-narration-steps'))
    if times not in (None, ''):
        try:
            numbers = [float(part) for part in times.split(',')]
            if any(number < 0 for number in numbers) or numbers != sorted(numbers):
                raise ValueError
        except ValueError:
            errors.append(where + ': %s="%s" must be seconds, smallest first, like "1.2,4.8"' % (name('data-narration-steps'), times))


def check_click_steps(deck, slide, where, warnings):
    """Click-step numbers of one slide: whole numbers from 1, no gap, and no note step beyond the last click."""
    steps = set()
    for node in walk(slide):
        for attribute in ('data-reveal-step', 'data-play-step'):
            value = node.get(attribute)
            if value is None:
                continue
            if not value.strip().isdecimal() or int(value) < 1:
                warnings.append(where + ': %s="%s" must be a whole number from 1' % (attribute, value))
            else:
                steps.add(int(value))
    if slide.get('data-steps') is None and steps and sorted(steps) != list(range(1, max(steps) + 1)):
        warnings.append(where + ': click steps %s skip %s (the clicks must count 1, 2, 3 ...)' % (', '.join(map(str, sorted(steps))), ', '.join(str(n) for n in range(1, max(steps)) if n not in steps)))
    clicks = clicks_of(deck, slide)
    for node in walk(slide):
        value = node.get('data-note-step')
        if value is not None and 'speaker-notes' in [c for a in ancestors(node) for c in a.classes()]:
            if not value.strip().isdecimal() or int(value) < 1:
                warnings.append(where + ': data-note-step="%s" must be a whole number from 1' % value)
            elif int(value) > clicks:
                warnings.append(where + ': data-note-step="%s" but the slide has only %d click(s) (the note never lights up)' % (value, clicks))


def check_slides(deck, slides, errors, warnings):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """Each slide: its name, title, speaker, production cues, numbers, narration, and what must not be inside it."""
    names = [s.get('data-name') for s in slides]
    narration_assets = deck.assets()   # (the sounds and captions the slides' narration names)
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    try:
        listed = json.loads(deck_node.get('data-languages') or '[]') if deck_node else []
    except ValueError:
        listed = []
    deck_languages = [str(entry.get('code') or '').lower() for entry in listed if isinstance(entry, dict)] if isinstance(listed, list) else []
    for index, slide in enumerate(slides, 1):
        name = slide.get('data-name')
        where = 'slide %d (%s)' % (index, name or 'no name')
        if not name:
            errors.append(where + ': no data-name')
        elif not valid_name(name):
            errors.append(where + ': data-name must be lower-case letters, digits and dashes')
        elif names.count(name) > 1:
            errors.append(where + ': data-name "%s" is used by %d slides' % (name, names.count(name)))
        if not slide.get('data-title'):
            warnings.append(where + ': no data-title (the chapter bar shows the name)')
        if slide.get('data-speaker') is not None:   # (round 27B) a speaker belongs to a chapter of the talk
            if not slide.get('data-speaker').strip():
                warnings.append(where + ': data-speaker is empty (it names no one)')
            elif slide.get('data-backup') is not None:
                warnings.append(where + ': a backup slide has no speaker (data-speaker is ignored)')
        cues = slide.get('data-cues')   # (round 34B) private production cues, one a line: "Sound: intro music | at click 2 | stand by 1 slide before"
        if cues is not None:
            lines = [line.strip() for line in cues.splitlines() if line.strip()]
            if not lines:
                warnings.append(where + ': data-cues is empty (it holds no cue)')
            for number, line in enumerate(lines, 1):
                for problem in cue_problems(line, clicks_of(deck, slide)):
                    warnings.append('%s: data-cues line %d: %s' % (where, number, problem))
        for attribute, kind in (('data-estimate', float), ('data-steps', int), ('data-advance', float)):
            value = slide.get(attribute)
            if value not in (None, ''):
                try:
                    if kind(value) < 0:
                        raise ValueError
                except ValueError:
                    errors.append(where + ': %s="%s" is not a number' % (attribute, value))
        check_click_steps(deck, slide, where, warnings)
        # the narration of a slide (round 24B): a sound in the assets block, its length, the times of its click steps, its captions;
        # each language of the slides may have its own, the same names plus "-<code>" (round 171)
        codes = sorted({found.group(2) for found in (NARRATION_LANGUAGE.match(attribute) for attribute in slide.attrs) if found})
        for code in codes:
            if code not in deck_languages:
                warnings.append(where + ': narration in "%s" but "%s" is not in data-languages on #deck (it is never played)' % (code, code))
        for suffix in [''] + ['-' + code for code in codes]:
            check_narration(slide, suffix, where, narration_assets, errors, warnings)
        if not closes_itself(deck.text, slide):
            errors.append(where + ': the <section> is never closed')
        for node in walk(slide):
            if node.tag == 'script' and node.get('type') != 'text/plain':
                errors.append(where + ': a <script> inside a slide runs at once; slide code goes in <script type="text/plain" data-slide-js>')
            if node.tag == 'section' and 'scene' in node.classes():
                errors.append(where + ': a slide inside a slide (a <section class="scene"> was not closed?)')


def check_runtime_markup(deck, slides, errors, warnings):
    """What only the running page or the editor makes, and unsafe markup, inside the slides."""
    # what only exists while the page runs (written by hand it doubles or breaks), and unsafe markup
    runtime_classes = {'slide-footer', 'deck-progress', 'split-part', 'split-word', 'is-editor-selected', 'is-sample-text', 'chart-drawing'}
    state_classes = {'is-active', 'is-visible', 'is-leaving', 'is-playing', 'is-finished', 'is-returning', 'is-revealed', 'is-dimmed'}
    for slide in slides:
        where = 'slide ' + (slide.get('data-name') or '?')
        if set(slide.classes()) & state_classes:
            warnings.append(where + ': has a state class (%s) that only the running page sets' % ', '.join(sorted(set(slide.classes()) & state_classes)))
        for node in walk(slide):
            found = set(node.classes()) & runtime_classes
            if found:
                warnings.append(where + ': <%s class="%s"> is made while the page runs; remove it (it would be there twice)' % (node.tag, ' '.join(sorted(found))))
            if 'contenteditable' in node.attrs or 'data-editor-wrap' in node.attrs:
                warnings.append(where + ': editor canvas markup (contenteditable / data-editor-wrap) left in the slide')
            for name, value in node.attrs.items():
                if name.startswith('on'):
                    errors.append(where + ': <%s %s=…>: event attributes are not allowed (the editor strips them)' % (node.tag, name))
                if value and isinstance(value, str) and value.strip().lower().startswith('javascript:'):
                    errors.append(where + ': <%s %s="javascript:…"> is not allowed' % (node.tag, name))
            if node.tag in ('iframe', 'object', 'embed', 'base', 'meta', 'link', 'noscript'):
                errors.append(where + ': <%s> is not allowed in a slide' % node.tag)
            if 'reveal' in node.classes() and node.get('data-reveal-step') is not None:
                warnings.append(where + ': an element with class "reveal" and data-reveal-step: its entrance fights the click reveal (use one)')
            if node.get('data-asset') and (node.get('src') or '').startswith('data:'):
                warnings.append(where + ': <%s data-asset> also has src="data:…" (overwritten at load; use the asset only)' % node.tag)
            if node.tag == 'aside' and 'speaker-notes' in node.classes() and node.parent is not slide:
                warnings.append(where + ': the speaker notes must be a direct child of the <section>')
        samples = sum(1 for node in walk(slide) if 'data-sample' in node.attrs)
        if samples:   # (round 252: a layout's example words still on the slide; the editor's Check my slides lists them too)
            warnings.append(where + ': %d example text%s of the layout left (data-sample): type over %s or delete %s' % (samples, '' if samples == 1 else 's', 'it' if samples == 1 else 'them', 'it' if samples == 1 else 'them'))


def check_marks(deck, slides, errors, warnings):
    """The EDITOR-ONLY and PRESENTER-ONLY marks come in pairs, and #deck and #stage are there."""
    for kind in ('EDITOR', 'PRESENTER'):
        starts = len(re.findall(r'/\* ' + kind + r'-ONLY-START|<!-- ' + kind + r'-ONLY-START -->', deck.text))   # (the marks the exports cut)
        ends = len(re.findall(kind + r'-ONLY-END \*/|<!-- ' + kind + r'-ONLY-END -->', deck.text))
        if starts != ends:
            warnings.append('%s-ONLY marks: %d START and %d END (a pair was broken: the exports without %s cut the wrong part)' % (kind, starts, ends, kind.lower()))
    for element_id in ('deck', 'stage'):
        if not any(n.get('id') == element_id for n in deck.nodes):
            errors.append('no element with id="%s": the presentation cannot start' % element_id)


def check_slide_links(deck, slides, errors, warnings):
    """Every attribute that names a slide names one that exists."""
    names = [s.get('data-name') for s in slides]
    # links between slides
    for node in deck.nodes:
        if node.in_template:
            continue
        for attribute in SLIDE_REFS:
            target = node.get(attribute)
            if target and target not in names:
                slide = deck.slide_of(node)
                errors.append('%s: %s="%s" points to no slide' % ((slide.get('data-name') if slide else 'deck'), attribute, target))
    # <a href="#name"> links: a slide, or another element of the page with that id
    ids = {n.get('id') for n in deck.nodes if n.get('id')}
    for node in deck.nodes:
        href = node.get('href') if node.tag == 'a' and not node.in_template else None
        if href and href.startswith('#') and len(href) > 1 and href[1:] not in names and href[1:] not in ids:
            slide = deck.slide_of(node)
            errors.append('%s: <a href="%s"> points to no slide' % ((slide.get('data-name') if slide else 'deck'), href))
    for node in deck.nodes:
        for attribute, value in node.attrs.items():
            if attribute.startswith('data-tr-') and value and not node.in_template:
                for target in re.findall(r'href="#([^"]+)"', value):
                    if target not in names and target not in ids:
                        slide = deck.slide_of(node)
                        warnings.append('%s: %s links to #%s, which is no slide' % ((slide.get('data-name') if slide else 'deck'), attribute, target))


QR_LINK = re.compile(r'^(?:wifi:.+|[a-z][a-z0-9+.-]*:\S+|[^\s@]+@[^\s@]+\.[a-z]{2,}|(?:[a-z0-9-]+\.)+[a-z]{2,}(?:[/:?#]\S*)?)$', re.I)


def check_qr_codes(deck, slides, errors, warnings):
    """A QR code holds a link or an address (the page's Check my slides has the same rule: qrIsLink), not sample words such as "Your link"."""
    for node in deck.nodes:
        text = node.get('data-qr')
        if node.in_template or text is None or QR_LINK.match(text.strip()):
            continue
        slide = deck.slide_of(node)
        warnings.append('%s: the QR code holds "%s", not a link (a scan opens nothing)' % ((slide.get('data-name') if slide else 'deck'), text.strip()))


def check_branches(deck, slides, errors, warnings):
    """Quiz answers send to backup or skipped slides, and the extra help never loops back."""
    # extra help after a quiz answer (data-branch): the target must be a backup or skipped slide, and its end (data-rejoin) must come after the quiz
    order = [sl for sl in slides if sl.get('data-backup') is None] + [sl for sl in slides if sl.get('data-backup') is not None]   # (the order the page plays: the talk, then the backup slides)
    position = {sl.get('data-name'): at for at, sl in enumerate(order)}
    branch_pairs = []   # (quiz slide, target name)
    for node in deck.nodes:
        if node.in_template or not node.get('data-branch'):
            continue
        quiz_slide = deck.slide_of(node)
        if quiz_slide is not None and node.get('data-branch') in position:
            branch_pairs.append((quiz_slide, node.get('data-branch')))
    branch_targets = {target for quiz_slide, target in branch_pairs if target != quiz_slide.get('data-name')}
    for quiz_slide, target in branch_pairs:
        if target == quiz_slide.get('data-name'):
            continue
        help_slide = order[position[target]]
        if help_slide.get('data-backup') is None and help_slide.get('data-skip') is None:
            errors.append('%s: an answer sends to "%s" (data-branch), a slide of the normal run: it would play twice and trap the learner. Make it a backup slide or tick Skip' % (quiz_slide.get('data-name'), target))
            continue
        run = [position[target]]   # (the extra help: from the target to the first slide with data-rejoin, through backup or skipped slides no other answer sends to)
        if help_slide.get('data-rejoin') is None:
            for at in range(run[0] + 1, min(len(order), run[0] + 12)):
                other = order[at]
                if other.get('data-name') in branch_targets or (other.get('data-skip') is None and other.get('data-backup') is None):
                    break
                if other.get('data-rejoin') is not None:
                    run = list(range(run[0], at + 1))
                    break
        end = order[run[-1]]
        goes_on = end.get('data-rejoin')
        if goes_on and goes_on in position and (position[goes_on] <= position[quiz_slide.get('data-name')] or position[goes_on] in run):
            errors.append('%s: its extra help ends with data-rejoin="%s" (on "%s"), which is at or before the quiz: the lesson would loop. Use a slide after the quiz, or leave it empty' % (quiz_slide.get('data-name'), goes_on, end.get('data-name')))


def check_deck_lists(deck, slides, errors, warnings):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """The JSON lists on #deck: kept rehearsal recordings, speaker roles and talk versions."""
    names = [s.get('data-name') for s in slides]
    # talk versions (data-routes on #deck): a JSON list of {"name", "slides": [data-name, ...], "order", "minutes"}
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    recordings = deck_node.get('data-rehearsal-audio') if deck_node else None   # a rehearsal voice recording kept in the file: [{"id", "asset", "at", "ms", "size", "cues"}]
    if recordings:
        try:
            listed = json.loads(recordings)
            if not isinstance(listed, list) or not all(isinstance(r, dict) and isinstance(r.get('id'), str) and isinstance(r.get('asset'), str) for r in listed):
                errors.append('data-rehearsal-audio on #deck: must be a list of {"id": "...", "asset": "audio file in the assets block"}')
            else:
                assets_now = deck.assets()
                for r in listed if not deck.unreadable('assets') else []:   # (a damaged block has its own error)
                    if r['asset'] not in assets_now or not str(assets_now[r['asset']]).startswith('data:audio/'):
                        errors.append('data-rehearsal-audio on #deck: "%s" is not a sound (audio) in the assets block' % r['asset'])
        except ValueError as error:
            errors.append('data-rehearsal-audio on #deck: not valid JSON (%s)' % error)
    camera_words = {'off', 'bottom-right', 'bottom-left', 'top-left', 'top-right', 'beside-right', 'beside-left', 'half', 'full', 's', 'm', 'l', 'circle', 'rounded', 'noframe', 'border', 'shadow', 'border-shadow'}
    for where, node in [('#deck', deck_node)] + [(s.get('data-name') or '?', s) for s in slides]:   # where the camera is in the OBS window: "place size shape frame"
        unknown = [word for word in (node.get('data-cam') or '').split() if word not in camera_words] if node else []
        if unknown:
            warnings.append('data-cam on %s: unknown word "%s" (use a place, s m l, circle or rounded, border, shadow or border-shadow)' % (where, unknown[0]))
    roles = deck_node.get('data-speaker-roles') if deck_node else None   # the speakers' roles for the broadcast overlay (round 34B): {"Anna": "Head of product"}
    if roles:
        try:
            listed = json.loads(roles)
            if not isinstance(listed, dict) or not all(isinstance(k, str) and isinstance(v, str) for k, v in listed.items()):
                errors.append('data-speaker-roles on #deck: must be {"Speaker name": "role", ...}')
            else:
                speaking = {(s.get('data-speaker') or '').strip() for s in slides}
                for name in listed:
                    if name not in speaking:
                        warnings.append('data-speaker-roles on #deck: "%s" is not the data-speaker of any slide' % name)
        except ValueError as error:
            errors.append('data-speaker-roles on #deck: not valid JSON (%s)' % error)
    routes = deck_node.get('data-routes') if deck_node else None
    backup_names = {s.get('data-name') for s in slides if s.get('data-backup') is not None}
    skipped_names = {s.get('data-name') for s in slides if s.get('data-skip') is not None}
    if routes:
        try:
            value = json.loads(routes)
            if not isinstance(value, list) or not all(isinstance(r, dict) and isinstance(r.get('name'), str) and isinstance(r.get('slides'), list) for r in value):
                errors.append('data-routes on #deck: must be a list of {"name": "...", "slides": ["slide-name", ...]}')
            else:
                ids = [r['id'] for r in value if isinstance(r.get('id'), str)]
                if len(ids) != len({i.lower() for i in ids}):
                    errors.append('data-routes on #deck: two talk versions have the same "id"')
                for route in value:
                    missing = [n for n in route['slides'] if n not in names]
                    if missing:
                        warnings.append('talk version "%s": no slide named %s (left out when it is presented)' % (route['name'], ', '.join(map(str, missing[:5]))))
                    played = [n for n in route['slides'] if n in names and n not in backup_names and n not in skipped_names]
                    if not played:
                        warnings.append('talk version "%s": has no slide to present (its slides are missing, backup or skipped slides): it is not offered and ?route= falls back to the full talk' % route['name'])
                    elif any(n in backup_names for n in route['slides']):
                        warnings.append('talk version "%s": names backup slides (%s): backup slides are in every version already' % (route['name'], ', '.join(n for n in route['slides'] if n in backup_names)))
        except ValueError as error:
            errors.append('data-routes on #deck: not valid JSON (%s)' % error)


def check_review_ids(deck, slides, errors, warnings):
    """data-rid-next on #deck is a whole number."""
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    # review ids: data-rid-next on #deck is the counter behind data-rid (a whole number; the editor only raises it)
    rid_next = deck_node.get('data-rid-next') if deck_node else None
    if rid_next is not None and not re.match(r'^\d+$', rid_next.strip()):
        errors.append('data-rid-next on #deck: must be a whole number (the counter of the review ids), not "%s"' % rid_next)


FRENCH_KEPT = re.compile(r'(?:https?://|www\.)\S+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|`[^`]*`')
FRENCH_RULES = (   # (what is wrong, pattern): the editor's frenchTypography (round 186) writes these right while typing
    ("a straight ' (write ’)", re.compile(r"[^\W\d_]'")),
    ('a plain space before ; ? ! (write a narrow no-break space, U+202F)', re.compile(r' [;?!]')),
    ('a plain space before : (write a no-break space, U+00A0)', re.compile(r' :')),
    ('a plain space inside « » (write a no-break space, U+00A0)', re.compile('« | »')),
    ('two spaces in a row', re.compile(r'(?<!\s)[ \u00a0]{2}(?=\S)')),   # (not the indent after a line break; a text may start with the two spaces, after a tag)
)


def french_typography_problems(text):
    """What French typography finds wrong in one text (addresses, e-mail and `code` left out): a list of rule names."""
    plain = FRENCH_KEPT.sub(' ', text)
    return [name for name, pattern in FRENCH_RULES if pattern.search(plain)]


def check_french_typography(deck, slides, errors, warnings):
    """In French slides (<html lang="fr">) and French translations (data-tr-fr): straight apostrophes and plain spaces before ; ? ! : (one warning per slide)."""
    html_node = next((n for n in deck.nodes if n.tag == 'html'), None)
    french = ((html_node.get('lang') if html_node else '') or '').lower().split('-')[0] == 'fr'
    for slide in slides:
        found = {}
        if french:
            for start, _end, owner, data in deck.tree.texts:
                if slide.start <= start < slide.end and owner.tag not in ('script', 'style', 'code', 'pre', 'kbd', 'samp') and not any(p.tag in ('code', 'pre', 'svg') for p in ancestors(owner)):
                    for name in french_typography_problems(html.unescape(data)):
                        found[name] = found.get(name, 0) + 1
        for node in walk(slide):
            value = node.get('data-tr-fr')
            if value and node.tag not in ('code', 'pre'):
                for name in french_typography_problems(re.sub(r'<[^>]*>', '', re.sub(r'<br\s*/?>', '\n', html.unescape(value), flags=re.I)) if node.tag != 'img' else value):
                    found[name] = found.get(name, 0) + 1
        if found:
            warnings.append('slide %s: French typography: %s (the editor writes it right as you type)' % (slide.get('data-name'), '; '.join('%s ×%d' % (name, count) for name, count in found.items())))


def check_languages(deck, slides, errors, warnings):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """data-languages on #deck and the data-tr-<code> translations on the elements."""
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    # languages of the slides (round 25A): data-languages on #deck lists them, data-tr-<code> on an element holds its translation
    html_node = next((n for n in deck.nodes if n.tag == 'html'), None)
    original_language = ((html_node.get('lang') if html_node else '') or 'en').lower()
    language_codes = set()
    languages = deck_node.get('data-languages') if deck_node else None
    if languages:
        try:
            value = json.loads(languages)
            if not isinstance(value, list) or not all(isinstance(entry, dict) and isinstance(entry.get('code'), str) for entry in value):
                errors.append('data-languages on #deck: must be a list of {"code": "nl", "name": "Nederlands"}')
            else:
                for entry in value:
                    code = entry['code'].lower()
                    if not re.match(r'^[a-z]{2,3}(-[a-z0-9]{2,8})?$', code):
                        errors.append('data-languages on #deck: "%s" is not a language code (like nl, fr or pt-br)' % entry['code'])
                        continue
                    if code == original_language:
                        warnings.append('data-languages on #deck: "%s" is the language the slides are written in (<html lang>): list only the other languages' % code)
                    elif code in language_codes:
                        warnings.append('data-languages on #deck: "%s" is listed twice' % code)
                    language_codes.add(code)
        except ValueError as error:
            errors.append('data-languages on #deck: not valid JSON (%s)' % error)
    translated, unknown = {}, {}
    for node in deck.nodes:
        if node.in_template:
            continue
        for attribute, value in node.attrs.items():
            found = re.match(r'^data-tr-(.+)$', attribute)
            if not found:
                continue
            code, slide = found.group(1), deck.slide_of(node)
            where = 'slide ' + ((slide.get('data-name') if slide else None) or 'deck')
            if code == 'orig':
                errors.append('%s: data-tr-orig is a mark of the editor canvas and must not be in a saved file' % where)
            elif code not in language_codes:
                unknown[code] = unknown.get(code, 0) + 1
            else:
                translated[code] = translated.get(code, 0) + 1
            if not value:
                warnings.append('%s: <%s %s=""> is empty (an empty translation shows the original: remove it)' % (where, node.tag, attribute))
            elif node.tag != 'img' and re.search(r'(?:href|src|action|formaction)\s*=\s*["\']?\s*(?:javascript|vbscript)\s*:|<[^>]*[\s/"\']srcdoc\s*=', re.sub(r'[\x00-\x1f]', '', html.unescape(value)), re.I):
                errors.append('%s: %s holds a script address' % (where, attribute))
            elif re.search(r'<\s*(script|iframe|object|embed)\b|<[^>]*[\s/"\']on[a-z]+\s*=', html.unescape(value) if node.tag != 'img' else '', re.I):
                errors.append('%s: %s holds a script or an event handler' % (where, attribute))
            elif node.tag not in ('img', 'section') and not (node.tag == 'aside' and 'speaker-notes' in node.classes()) and not re.sub(r'<[^>]*>', '', deck.inner(node)).strip():
                warnings.append('%s: <%s> has %s but no text of its own to translate' % (where, node.tag, attribute))
    for code, count in unknown.items():
        warnings.append('%d element(s) carry data-tr-%s but "%s" is not in data-languages on #deck (they are never shown)' % (count, code, code))
    # the editor's review marks (round 192): data-trans-state="nl:hash fr:hash:mt" (the original a translation was made from, :mt = machine, not checked)
    for node in deck.nodes:
        state = node.get('data-trans-state')
        if state is None or node.in_template:
            continue
        slide = deck.slide_of(node)
        where = 'slide ' + ((slide.get('data-name') if slide else None) or 'deck')
        for token in state.split():
            found = re.match(r'^([a-z]{2,3}(?:-[a-z0-9]{2,8})?):([0-9a-z]+)(:mt)?$', token)
            if not found:
                warnings.append('%s: data-trans-state "%s" is not "code:hash" or "code:hash:mt" (the editor writes it; remove it if in doubt)' % (where, token))
            elif node.get('data-tr-' + found.group(1)) is None:
                warnings.append('%s: data-trans-state names "%s" but the element has no data-tr-%s' % (where, found.group(1), found.group(1)))
    glossary = deck_node.get('data-glossary') if deck_node else None
    if glossary:
        try:
            value = json.loads(glossary)
            if not isinstance(value, dict) or not isinstance(value.get('keep', []), list) or not isinstance(value.get('terms', {}), dict) or not isinstance(value.get('register', {}), dict):
                errors.append('data-glossary on #deck: must be {"keep": [words], "terms": {"nl": [["from", "to"]]}, "register": {"nl": "je"}}')
            else:
                for code, pairs in value.get('terms', {}).items():
                    if not isinstance(pairs, list) or not all(isinstance(pair, list) and len(pair) == 2 and all(isinstance(word, str) for word in pair) for pair in pairs):
                        errors.append('data-glossary on #deck: terms of "%s" must be a list of ["from", "to"] pairs' % code)
                for code, register in value.get('register', {}).items():
                    if register not in ('je', 'u', 'tu', 'vous'):
                        warnings.append('data-glossary on #deck: register of "%s" is "%s" (je, u, tu or vous)' % (code, register))
        except ValueError as error:
            errors.append('data-glossary on #deck: not valid JSON (%s)' % error)
    for code in sorted(language_codes - {original_language}):
        if not translated.get(code):
            warnings.append('language "%s" (data-languages on #deck) has no translation yet' % code)


def check_ids(deck, slides, errors, warnings):
    """No id is used twice."""
    # ids
    seen = {}
    for node in deck.nodes:
        element_id = node.get('id')
        if element_id and not node.in_template:
            seen[element_id] = seen.get(element_id, 0) + 1
    for element_id, count in seen.items():
        if count > 1:
            errors.append('id="%s" is used %d times (ids must be unique)' % (element_id, count))


def check_data_blocks(deck, slides, errors, warnings):
    """The data blocks are there and their JSON is well formed."""
    # data blocks
    for short, (element_id, kind) in BLOCKS.items():
        node = next((n for n in deck.nodes if n.get('id') == element_id and n.tag in ('script', 'style') and not n.in_template), None)
        if not node and short in EDITOR_BLOCKS:
            continue
        if not node:
            (warnings if short in ('custom-css', 'custom-js', 'text-styles', 'tables', 'blocks', 'slide-texts') else errors).append('no %s block (id="%s")' % (short, element_id))
            continue
        if kind == 'json':
            try:
                value = strict_json(deck.inner(node).strip() or '{}')
                if not isinstance(value, dict):
                    errors.append('%s block: must be a JSON object' % short)
                elif short == 'themes' and not isinstance(value.get('themes'), dict):
                    errors.append('themes block: needs "themes": { name: {...} }')
                elif short == 'themes' and value.get('active') and value['active'] not in value['themes']:
                    errors.append('themes block: "active" names a theme that is not in "themes"')
            except ValueError as error:
                errors.append('%s block: not valid JSON (%s); the page runs without it and every save keeps its text as it is, so fix it here' % (short, error))
        if '</script' in deck.inner(node).lower() and node.tag == 'script':
            errors.append('%s block: contains "</script", which ends the block early' % short)


def check_tables_and_blocks(deck, slides, errors, warnings):
    """The data tables and reusable blocks the elements name exist."""
    # data tables and reusable blocks: the blocks are well formed and what the slides name is there
    tables, block_names = data_tables(deck, errors), reusable_blocks(deck, errors)
    for node in deck.nodes:
        if node.in_template:
            continue
        slide = deck.slide_of(node)
        where = 'slide ' + ((slide.get('data-name') if slide else None) or 'deck')
        table_name = node.get('data-from-table')
        if table_name:
            table = tables.get(table_name)
            columns = [c.strip() for c in (node.get('data-from-column') or '').split('|') if c.strip()]
            if tables is not None and table is None:
                errors.append('%s: data-from-table="%s" names no data table (the deckTables block has: %s)' % (where, table_name, ', '.join(tables) or 'none'))
            elif table is not None:
                for column in columns:
                    if column not in table['columns'][1:]:
                        errors.append('%s: data-from-column="%s" is not a column of the data table "%s"' % (where, column, table_name))
                row = node.get('data-from-row')
                if row and row not in [r[0] for r in table['rows'] if r]:
                    errors.append('%s: data-from-row="%s" is not a row of the data table "%s"' % (where, row, table_name))
                if not columns and 'fx-bar-race' not in node.classes():
                    warnings.append('%s: data-from-table="%s" without data-from-column: the numbers are not taken from the table' % (where, table_name))
        elif node.get('data-from-column') is not None or node.get('data-from-row') is not None:
            warnings.append('%s: data-from-column / data-from-row without data-from-table has no effect' % where)
        block_name = node.get('data-block')
        if block_name and block_name not in block_names:
            errors.append('%s: data-block="%s" names no reusable block (the deckBlocks block has: %s)' % (where, block_name, ', '.join(block_names) or 'none'))


FONT_DATA = ('data:font/', 'data:application/font', 'data:application/x-font')


def is_font(value):
    """An embedded font (by its type, never by its name): kept though no attribute names it."""
    return str(value).startswith(FONT_DATA)


def media_value(value):
    """True for a data: URL of a kind the page shows whose base64 body is whole (a cut one holds other characters)."""
    found = ALLOWED_MEDIA.match(value) if isinstance(value, str) else None
    if not found or not re.compile(r'[A-Za-z0-9+/\s]*={0,2}\s*').fullmatch(value, found.end()):
        return False
    body = re.sub(r'\s+', '', value[found.end():])
    return bool(body) and len(body) % 4 == 0   # (an empty or cut file never replaces a working one)


def check_assets(deck, slides, errors, warnings):
    """Every asset is a media data URL, every used asset is there, unused ones are noted."""
    # assets
    assets = deck.assets()
    for name, value in assets.items():
        if not media_value(value):
            errors.append('asset "%s": not a base64 data: URL of an image, video, sound, captions file (.vtt) or font' % name)
        elif len(value) * 3 / 4 > 8 * 1024 * 1024:
            warnings.append('asset "%s" is %.0f MB: the file opens and saves slowly (make it smaller)' % (name, len(value) * 3 / 4 / 1048576))
    uses, assets_read, blocks_read = deck.asset_uses(), not deck.unreadable('assets'), not deck.unreadable('blocks')
    for name, where in uses.items():
        if assets_read and name not in assets and not name.startswith(('data:', 'blob:')):
            errors.append('asset "%s" is used (%s) but not in the assets block' % (name, ', '.join(sorted(set(where)))))
    for name in assets:
        if name not in uses and not is_font(assets[name]) and blocks_read:
            warnings.append('asset "%s" is not used by any slide (it only makes the file bigger)' % name)


def check_offline(deck, slides, errors, warnings):
    """Nothing is loaded from the internet, and the file is not too big."""
    # offline: nothing loaded from the internet
    for node in deck.nodes:
        for attribute in ('src', 'href'):
            value = node.get(attribute) or ''
            if re.match(r'^(https?:)?//', value) and node.tag in ('script', 'link', 'img', 'video', 'audio', 'source', 'iframe'):
                errors.append('<%s %s="%s">: loaded from the internet; the file must work offline (embed it as an asset)' % (node.tag, attribute, value[:80]))
    for match in re.finditer(r'@import\s+url\(\s*[\'"]?https?:|url\(\s*[\'"]?https?:', deck.text):
        warnings.append('CSS loads something from the internet near character %d (it will be missing offline)' % match.start())
    size = len(deck.text.encode('utf-8'))
    if size > 60 * 1024 * 1024:
        warnings.append('the file is %.0f MB: large files open slowly and browsers may refuse to keep a draft' % (size / 1048576))


def packed_css_texts(text, name='css'):
    """The style sheet pieces (`name` 'js': the main script's) a built file holds packed (data-pack, gzip then base85 with "." for "<", as build.py packs them), unpacked; [] when it has none."""
    pieces = []
    for packed in re.findall(r'<script type="application/x-gzip-base85" data-pack="%s"[^>]*>([^<]*)</script>' % name, text):
        try:
            pieces.append(gzip.decompress(base64.b85decode(packed.strip().replace('.', '<'))).decode('utf-8'))
        except (ValueError, OSError, EOFError):
            continue
    return pieces


def check_packed(deck, slides, errors, warnings):
    """Every packed piece of the style sheet and main script unpacks (a damaged one means the file cannot start)."""
    for kind in ('css', 'js'):
        found = len(re.findall(r'<script type="application/x-gzip-base85" data-pack="%s"' % kind, deck.text))
        lost = found - len(packed_css_texts(deck.text, kind))
        if lost:
            errors.append('%d packed %s piece(s) are damaged: the file cannot start properly (restore it from a backup)' % (lost, kind))


def without_brackets(selector):
    """A selector list with what its brackets hold taken out (":is(.a, .b) i" as ":is() i"), so its commas part only the selectors."""
    while True:
        shorter = re.sub(r'\([^()]*\)', '', selector)
        if shorter == selector:
            return selector
        selector = shorter


def check_lean_effects(deck, slides, errors, warnings):
    """A copy that dropped the style sheet of effects no slide named (round 256, lean copies; data-fx pieces): a slide pasted in later that names one has no style for it."""
    packed = packed_css_texts(deck.text)
    if not packed:
        return
    styles = [deck.text[n.open_end:n.close_start] for n in deck.nodes if n.tag == 'style' and n.close_start is not None]
    css = re.sub(r'/\*.*?\*/', '', ' '.join(packed + styles), flags=re.S)
    preludes = [without_brackets(re.split(r'[};]', segment)[-1]) for segment in css.split('{')[:-1]]
    styled = {own.group(1) for prelude in preludes for part in prelude.split(',')   # (an effect with a rule of its own, ".fx-a { … }"; a shared rule that lists it, such as :is(.fx-a, .fx-b) or ".fx-a .x, .y", does not count)
              for own in [re.fullmatch(r'\s*\.(fx-[a-z0-9-]+)\s*', part)] if own}
    registered = {name for script in packed_css_texts(deck.text, 'js') for selector in re.findall(r"selector:\s*'([^']*)'", script) for name in re.findall(r'\.(fx-[a-z0-9-]+)', selector)}   # (the effects of the script: a part's class such as fx-cube-box is styled inside its effect's rules)
    kept = {n.get('data-fx') for n in deck.nodes if n.tag == 'script' and n.get('data-pack') == 'css' and n.get('data-fx')}
    for slide in slides:
        names = sorted({token for node in walk(slide) for token in node.classes() if token.startswith('fx-')})
        missing = [name for name in names if name in registered and name not in styled and not any(name == fx or (name.startswith(fx + '-') and name not in registered) for fx in kept)]
        if missing:
            warnings.append('slide %s: names %s, but this file has no style for it (a copy that left out the style of the effects it did not use); paste the slide into the full file instead' % (slide.get('data-name') or '?', ', '.join(missing)))


TRANSITIONS = ('fade', 'zoom', 'rise', 'blur', 'flip', 'push', 'cover', 'uncover', 'wipe', 'circle', 'split', 'cube', 'morph', 'none')   # (file-format / features.md: data-transition)


def check_slide_motion(deck, slides, errors, warnings):
    """A transition the page does not know, an fx-* class no effect has, a data-morph with no partner on the next or previous slide."""
    registered = {name for script in packed_css_texts(deck.text, 'js') for selector in re.findall(r"selector:\s*'([^']*)'", script) for name in re.findall(r'\.(fx-[a-z0-9-]+)', selector)}
    styles = [deck.text[n.open_end:n.close_start] for n in deck.nodes if n.tag == 'style' and n.close_start is not None]
    registered |= set(re.findall(r'\.(fx-[a-z0-9-]+)', ' '.join(packed_css_texts(deck.text) + styles + packed_css_texts(deck.text, 'js'))))   # (a part's class is styled or named inside its effect's code)
    morphs = [{n.get('data-morph') for n in walk(slide) if n.get('data-morph')} for slide in slides]
    for index, slide in enumerate(slides):
        where = 'slide %s' % (slide.get('data-name') or index + 1)
        transition = slide.get('data-transition')
        if transition and transition not in TRANSITIONS:
            warnings.append('%s: data-transition="%s" is not one of %s' % (where, transition, ', '.join(TRANSITIONS)))
        if registered:
            unknown = sorted({c for n in walk(slide) for c in n.classes() if c.startswith('fx-') and c not in registered and c != 'fx-live'})
            if unknown:
                warnings.append('%s: class %s is no effect of this page (no effect or layout makes it)' % (where, ', '.join(unknown)))
        for name in sorted(morphs[index]):
            if name.startswith('agenda-'):   # (a layout's name: its partner, the agenda, is made when the slide is added)
                continue
            if not any(name in morphs[other] for other in range(len(slides)) if other != index):
                warnings.append('%s: data-morph="%s" has no partner on another slide (nothing glides)' % (where, name))


def check_chart_tables(deck, slides, errors, warnings):
    """A chart that follows a data table (data-from-table, data-from-column) shows the table's numbers."""
    tables = data_tables(deck, [])
    for slide in slides:
        for node in walk(slide):
            name, column = node.get('data-from-table'), node.get('data-from-column')
            if node.tag != 'figure' or not name or not column or name not in tables or column not in tables[name]['columns']:
                continue
            at = tables[name]['columns'].index(column)
            want = {str(r[0]).strip(): str(r[at]).strip() for r in tables[name]['rows'] if len(r) > at}
            shown = {}
            for row in walk(node):
                if row.tag == 'tr':
                    cells = [c for c in row.children if c.tag in ('th', 'td')]
                    if len(cells) == 2 and cells[1].tag == 'td':
                        shown[text_of(deck, cells[0]).strip()] = text_of(deck, cells[1]).strip()
            def same(a, b):
                try:
                    return float(a.replace(',', '.')) == float(b.replace(',', '.'))
                except ValueError:
                    return a == b
            off = [label for label, value in shown.items() if label in want and not same(want[label], value)]
            if off:
                warnings.append('slide %s: the chart follows the table "%s" but %s differ from it (the editor rewrites them from the table)' % (slide.get('data-name'), name, ', '.join(off)))


VALIDATE_CHECKS = (   # the checks of validate, in the order their messages are listed
    check_slides,
    check_runtime_markup,
    check_marks,
    check_slide_links,
    check_qr_codes,
    check_branches,
    check_deck_lists,
    check_review_ids,
    check_languages,
    check_french_typography,
    check_ids,
    check_data_blocks,
    check_tables_and_blocks,
    check_assets,
    check_offline,
    check_lean_effects,
    check_packed,
    check_slide_motion,
    check_chart_tables,
)


def validate(deck):
    """(errors, warnings) of the file: every check in VALIDATE_CHECKS, in order."""
    errors, warnings = [], []
    if not deck.stage:
        return ['no <div id="stage">: this is not an animated presentation file'], warnings
    slides = deck.slides()
    if not slides:
        errors.append('no slides in #stage')
    for check in VALIDATE_CHECKS:
        check(deck, slides, errors, warnings)
    return errors, warnings


# ---------------------------------------------------------------------------------------------- commands
def text_of(deck, node):
    parts = []
    for start, _end, _owner, data in deck.tree.texts:
        if node.start <= start < node.end:
            parts.append(html.unescape(data))
    return ' '.join(' '.join(parts).split())


def cue_problems(line, clicks):
    """What is wrong in one production cue (data-cues line, the page's own rules): "Kind: text | at click N | stand by N slides before"."""
    parts = [part.strip() for part in line.split('|')]
    problems = []
    first = re.match(r'^([^:]{1,24}):\s*(.*)$', parts[0])
    kind, text = (first.group(1).strip(), first.group(2).strip()) if first else ('Cue', parts[0])
    if not text and not re.match(r'^(lower[ -]?third|overlay)$', kind, re.I):
        problems.append('no text after "%s:"' % kind)
    for part in parts[1:]:
        if not part or re.match(r'^[a-z]{2,3}(-[a-z0-9]+)?\s*=\s*[^:]{1,24}:\s*.+$', part, re.I):
            continue   # (a translation of the cue: "nl = Geluid: zachte muziek")
        if not part or re.match(r'^(at\s+(start|end)|no\s+stand[ -]?by|stand[ -]?by\s+\d{1,2}\s+(slide|click|step)s?(\s+before)?)$', part, re.I):
            continue
        click = re.match(r'^at\s+click\s+(\d{1,3})$', part, re.I)
        if click:
            if int(click.group(1)) > clicks:
                problems.append('"%s": the slide has only %d click(s), so the cue goes at its last click' % (part, clicks))
            continue
        problems.append('not understood: "%s" (use at start, at click N, at end, stand by N slides before, stand by N clicks before, no stand by)' % part)
    return problems


def step_number(value):
    """A click number as the page reads it (parseInt: the digits it starts with, else 0)."""
    found = re.match(r'\s*\+?([0-9]+)', value or '')
    return int(found.group(1)) if found else 0


def chart_last_step(figure):
    """A chart's last click: one more per series when it shows them one by one (or tells a story), and its callouts' and focus clicks (as chartSeriesLastStep)."""
    inside = list(walk(figure))[1:]
    notes = [step_number(n.get('data-note-step') or n.get('data-focus-step')) for n in inside if 'data-note-step' in n.attrs or 'data-focus-step' in n.attrs]
    if not notes and 'data-reveal-series' not in figure.attrs and 'data-story' not in figure.attrs:
        return 0
    cells = max([sum(c.tag in ('td', 'th') for c in row.children) for row in inside if row.tag == 'tr'] or [0])
    grows = 'data-reveal-series' in figure.attrs or 'data-story' in figure.attrs
    return max([step_number(figure.get('data-reveal-step')) + (max(0, cells - 2) if grows else 0)] + notes)


def clicks_of(deck, slide):
    """How many clicks a slide takes, as the page counts (stepsOf): data-steps, reveal and video steps, and a chart's clicks."""
    steps = [step_number(slide.get('data-steps'))]
    for node in walk(slide):
        steps += [step_number(node.get('data-reveal-step')), step_number(node.get('data-play-step'))]
        if 'chart' in node.classes():
            steps.append(chart_last_step(node))
    return max(steps)


def slide_row(deck, index, slide):
    flags = [flag for flag in ('data-skip', 'data-backup', 'data-hide-logo', 'data-end-state') if slide.get(flag) is not None]
    return {'number': index, 'name': slide.get('data-name'), 'title': slide.get('data-title'), 'estimate': slide.get('data-estimate'),
            'steps': str(clicks_of(deck, slide) or '') or None, 'transition': slide.get('data-transition'), 'flags': [f[5:] for f in flags],
            'own_script': any(n.tag == 'script' for n in walk(slide)), 'words': len(text_of(deck, slide).split()), 'heading': heading_of(deck, slide)}


def heading_of(deck, slide):
    """The words of a slide's first heading (h1 to h3, not in the notes): how people name a slide."""
    found = next((n for n in walk(slide) if n.tag in ('h1', 'h2', 'h3') and not any('speaker-notes' in a.classes() for a in ancestors(n))), None)
    return text_of(deck, found) if found else ''


def option(args, name, default=None):
    return args.get(name, default)


def parse_args(argv):
    positional, options = [], {}
    index = 0
    while index < len(argv):
        item = argv[index]
        if item.startswith('--'):
            if item in ('--json', '--dry-run', '--force', '--all', '--replace', '--first', '--last', '--missing', '--keep-morph'):
                options[item] = True
            elif item == '--remove':
                options.setdefault('--remove', [])
                while index + 1 < len(argv) and not argv[index + 1].startswith('--') and '=' not in argv[index + 1]:
                    index += 1
                    options['--remove'].append(argv[index])
            else:
                index += 1
                if index >= len(argv):
                    raise SystemExit(item + ' needs a value')
                options[item] = argv[index]
                if item == '--slide':   # (given more than once: all are kept in --slides)
                    options.setdefault('--slides', []).append(argv[index])
        else:
            positional.append(item)
        index += 1
    return positional, options


OPTIONS = set('--after --all --before --column --count --data --dry-run --file --first --force --json --keep-morph --kind --last --missing --name --out --remove --replace --slide --slides --table --template --text --theme --title --type --unit'.split())


def read_input(options):
    if '--file' in options:
        with open(options['--file'], 'rb') as handle:
            data = handle.read()
        # (Windows PowerShell starts a UTF-8 file with a BOM, and its ">" writes UTF-16: neither mark is part of the slide)
        try:
            text = data.decode('utf-16' if data[:2] in (b'\xff\xfe', b'\xfe\xff') else 'utf-8-sig')
        except UnicodeDecodeError:
            raise SystemExit('%s: not UTF-8 text. Save it as UTF-8.' % options['--file']) from None
        return text.replace('\r\n', '\n').replace('\r', '\n')
    if '--text' in options:
        return options['--text']
    raise SystemExit('Give --file F or --text "…".')


def insert_point(deck, options):
    """Where a slide goes: (offset, 'after' or 'before'): after a slide (default: the last) or before one (or the first)."""
    slides = deck.slides()
    if '--after' in options:
        return deck.slide(options['--after']).end, 'after'
    if '--before' in options:
        return deck.core_start(deck.slide(options['--before'])), 'before'
    if options.get('--first') and slides:
        return deck.core_start(slides[0]), 'before'
    return (slides[-1].end, 'after') if slides else (deck.stage.open_end, 'after')


def placed(core, side, nl='\n'):
    """A slide (banner + section) laid out like the others: a blank line between slides, two spaces in."""
    return nl + nl + '  ' + core if side == 'after' else core + nl + nl + '  '


def new_unit(section_text, name, nl='\n'):
    section_text = re.sub(r'\r?\n', nl, section_text.strip())
    return '<!-- ==================== SLIDE 00 · %s ==================== -->%s  %s' % (name, nl, section_text)


def cmd_info(deck, command, rest, options):
    """info: a summary of slides, assets, blocks and size."""
    slides = deck.slides()
    assets = deck.assets()
    print('%s: %.1f MB, %d slides, %d templates, %d assets' % (deck.path, len(deck.text.encode('utf-8')) / 1048576, len(slides), len(deck.templates()), len(assets)))
    try:
        themes = deck.block_json('themes')
        print('theme: %s (of %s)' % (themes.get('active'), ', '.join(themes_of(themes))))
    except SystemExit as problem:
        print('theme: %s' % problem)
    for short in ('animations', 'text-styles'):
        try:
            print('%s: %s' % (short, ', '.join(deck.block_json(short)) or '(none)'))
        except SystemExit:
            pass
    for short, key in (('tables', 'tables'), ('blocks', 'blocks')):   # data tables and reusable blocks: {"tables": [...]}, {"blocks": [...]}
        try:
            listed = deck.block_json(short).get(key, [])
            print('%s: %s' % (short, ', '.join(str(entry.get('name')) for entry in (listed if isinstance(listed, list) else []) if isinstance(entry, dict)) or '(none)'))
        except SystemExit:
            pass
    for short in ('custom-css', 'custom-js'):
        try:
            print('%s: %d characters' % (short, len(deck.block_text(short).strip())))
        except SystemExit:
            pass
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck'), None)
    if deck_node:
        print('deck settings: ' + ' '.join(attribute_text(k, v) for k, v in deck_node.attrs.items() if k.startswith('data-')))
    total = sum(float(s.get('data-estimate') or 0) for s in slides if s.get('data-backup') is None)
    print('planned time: %d:%02d' % (total // 60, total % 60))
    errors, warnings = validate(deck)
    print('validate: %d errors, %d warnings (python deck.py validate %s)' % (len(errors), len(warnings), deck.path))
    return 0


def attribute_text(name, value):
    """An attribute as HTML writes it: a bare one (data-sample-deck) by its name, else name="value" with the value escaped."""
    return name if value is None else '%s="%s"' % (name, html.escape(value, quote=True))


def json_rows(rows):
    """A list of objects as compact JSON, one object a line: still one JSON document (set-translations reads it back), about a fifth smaller than indented."""
    return '[\n' + ',\n'.join(json.dumps(row, ensure_ascii=False, separators=(',', ':')) for row in rows) + '\n]' if rows else '[]'


def cmd_slides(deck, command, rest, options):
    """slides: the slides in order with number, name, title, time, steps and flags."""
    rows = [slide_row(deck, i, s) for i, s in enumerate(deck.slides(), 1)]
    if options.get('--json'):
        print(json.dumps(rows, indent=1, ensure_ascii=False))
    else:
        for row in rows:
            print('%2d  %-14s %-20s %-34s %5ss %s%s%s' % (row['number'], row['name'], (row['title'] or '')[:20], ('"%s"' % row['heading'][:32]) if row['heading'] else '-', row['estimate'] or '-',
                  ('clicks=' + row['steps'] + ' ') if row['steps'] else '', ' '.join(row['flags']), ' [own script]' if row['own_script'] else ''))
    return 0


def cmd_show_slide(deck, command, rest, options):
    """show-slide: a slide's HTML."""
    print(deck.outer(deck.slide(rest[0])))
    return 0


def cmd_notes(deck, command, rest, options):
    """notes: a slide's speaker notes."""
    aside = next((n for n in deck.slide(rest[0]).children if n.tag == 'aside' and 'speaker-notes' in n.classes()), None)
    print(deck.inner(aside).strip() or '(no speaker notes)' if aside else '(no speaker notes)')
    return 0


def cmd_templates(deck, command, rest, options):
    """templates: the ready-made slide layouts."""
    for template in deck.templates():
        print('%-28s %s' % ((template.get('data-name') or '').replace('template-', ''), (template.get('data-title') or '').replace('Template: ', '')))
    return 0


def cmd_texts(deck, command, rest, options):
    """texts: every visible text on the slides, and the texts in attributes."""
    rows = []
    targets = [deck.slide(options['--slide'])] if '--slide' in options else deck.slides()
    for slide in targets:
        for start, _end, owner, data in deck.tree.texts:
            if slide.start <= start < slide.end and owner.tag not in ('script', 'style'):
                in_notes = any(p.tag == 'aside' and 'speaker-notes' in p.classes() for p in ancestors(owner))
                rows.append({'slide': slide.get('data-name'), 'tag': owner.tag, 'class': owner.get('class') or '', 'notes': in_notes, 'text': ' '.join(html.unescape(data).split())})
        rows.append({'slide': slide.get('data-name'), 'tag': '[attr] data-title', 'class': '', 'notes': False, 'text': slide.get('data-title') or ''})
        for node in walk(slide):
            for attribute in ('alt', 'aria-label', 'title', 'data-caption'):
                if node.get(attribute):
                    rows.append({'slide': slide.get('data-name'), 'tag': '[attr] %s on <%s>' % (attribute, node.tag), 'class': node.get('class') or '', 'notes': False, 'text': node.get(attribute)})
    if options.get('--json'):
        print(json_rows(rows))
    else:
        for row in rows:
            print('%-12s %-14s %s%s' % (row['slide'], row['tag'] + ('.' + row['class'].split()[0] if row['class'] else ''), '[notes] ' if row['notes'] else '', row['text']))
    return 0


def cmd_assets(deck, command, rest, options):
    """assets: the embedded files with type, size and where they are used."""
    assets, uses = deck.block_json('assets'), deck.asset_uses()
    rows = [{'name': name, 'type': value.split(';')[0][5:] if isinstance(value, str) else '?', 'kb': round(len(str(value)) * 3 / 4 / 1024), 'used_by': sorted(set(uses.get(name, [])))} for name, value in assets.items()]
    if options.get('--json'):
        print(json.dumps(rows, indent=1))
    else:
        for row in rows:
            print('%-28s %-16s %7d KB  %s' % (row['name'], row['type'], row['kb'], ', '.join(row['used_by']) or ('unknown (the reusable blocks cannot be read)' if deck.unreadable('blocks') else 'NOT USED')))
    return 0


def cmd_block(deck, command, rest, options):
    """block: one data block."""
    short = rest[0]
    if BLOCKS.get(short, (None, None))[1] == 'json' and short != 'assets':
        print(json.dumps(deck.block_json(short), indent=2, ensure_ascii=False))
    elif short == 'assets':
        print(json.dumps(deck.block_json('assets'), indent=1, ensure_ascii=False))   # (whole: what is read here may be written back with set-block; "assets" lists them short)
    else:
        print(deck.block_text(short))
    return 0


def cmd_validate(deck, command, rest, options):
    """validate: the errors and warnings of the file."""
    errors, warnings = validate(deck)
    if options.get('--json'):
        print(json.dumps({'errors': errors, 'warnings': warnings}, indent=1, ensure_ascii=False))
    else:
        for error in errors:
            print('ERROR   ' + error)
        shown = warnings if options.get('--all') else warnings[:12]
        for warning in shown:
            print('warning ' + warning)
        if len(shown) < len(warnings):
            print('warning ... %d more (validate --all lists them)' % (len(warnings) - len(shown)))
        print('%s: %d errors, %d warnings%s' % (deck.path, len(errors), len(warnings), '' if errors else ' (OK: warnings do not block a write)'))
    return 1 if errors else 0


def cmd_extract_asset(deck, command, rest, options):
    """extract-asset: write an embedded file back to disk."""
    value = deck.block_json('assets').get(rest[0])
    if not value:
        raise SystemExit('No asset "%s".' % rest[0])
    try:
        head, _, body = value.partition(',')
        data = b'' if not head.startswith('data:') else base64.b64decode(''.join(body.split()), validate=True) if head.endswith(';base64') else urllib.parse.unquote_to_bytes(body)
    except (AttributeError, ValueError):
        data = b''
    if not data:   # (never an empty or half file over one that is there)
        raise SystemExit('Asset "%s" is damaged: it holds no file.' % rest[0])
    if same_file(rest[1], deck.path):
        raise SystemExit('Give another file than the presentation itself: it stays as it is.')
    if options.get('--dry-run'):
        print('dry run: nothing written (%d bytes would go to %s)' % (len(data), rest[1]))
        return 0
    write_atomic(rest[1], data)
    print('wrote ' + rest[1])
    return 0


def chapter_heirs(deck, leaving, order):
    """[(first, heir)]: a slide of `leaving` that starts a chapter and the slide that takes over its marks, when it is no longer
    in front of its chapter in `order` (the slides afterwards)."""
    title = lambda slide: slide.get('data-title') or ''
    slides, found = deck.slides(), []
    for at, first in enumerate(slides):
        if first not in leaving or (at and title(slides[at - 1]) == title(first)):
            continue
        for heir in slides[at + 1:]:
            if title(heir) != title(first):
                break
            if heir in leaving:
                continue
            back = order.index(heir) - 1
            while back >= 0 and title(order[back]) == title(heir) and order[back] is not first:
                back -= 1
            if back < 0 or order[back] is not first:
                found.append((first, heir))
            break
    return found


def hand_over_marks(deck, edit, heirs):
    """The speaker of a chapter goes to its new first slide (the "can be left out" mark: update_deck_slide_lists)."""
    for first, heir in heirs:
        if first.get('data-speaker') and not heir.get('data-speaker'):
            edit.replace(heir.start, heir.open_end, start_tag_with(deck, heir, {'data-speaker': first.get('data-speaker')}))


def update_deck_slide_lists(deck, edit, rename=None, remove=None, copies=(), heirs=()):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """Keep data-optional-chapters and data-routes on #deck (and the slide names in kept transcripts and recordings) in step with
    a renamed, deleted, copied or moved slide (as the editor does)."""
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    if not deck_node:
        return
    changes, removals = {}, []
    optional = deck_node.get('data-optional-chapters')
    if optional:
        try:
            marks = json.loads(optional)
        except ValueError:
            marks = None
        if isinstance(marks, list):
            passed = {first.get('data-name'): heir.get('data-name') for first, heir in heirs if heir.get('data-name') not in marks}
            if any(m in passed for m in marks):
                marks = [passed.get(m, m) for m in marks]
                changes['data-optional-chapters'] = json.dumps(marks, ensure_ascii=False, separators=(',', ':'))
            if rename:
                old_name, new_name = rename
                if old_name in marks:
                    kept = [new_name if m == old_name else m for m in marks if m != new_name]
                    changes['data-optional-chapters'] = json.dumps(kept, ensure_ascii=False, separators=(',', ':'))
            elif remove:
                gone = set(remove)
                if any(m in gone for m in marks):
                    kept = [m for m in marks if m not in gone]
                    changes.pop('data-optional-chapters', None)
                    if kept:
                        changes['data-optional-chapters'] = json.dumps(kept, ensure_ascii=False, separators=(',', ':'))
                    else:
                        removals.append('data-optional-chapters')
    routes_raw = deck_node.get('data-routes')
    if routes_raw:
        try:
            routes = json.loads(routes_raw)
        except ValueError:
            routes = None
        if isinstance(routes, list):
            changed = False
            for route in routes:
                if not isinstance(route, dict) or not isinstance(route.get('slides'), list):
                    continue
                if rename:
                    old_name, new_name = rename
                    if old_name in route['slides'] or new_name in route['slides']:
                        updated = [new_name if s == old_name else s for s in route['slides'] if s != new_name]
                        if updated != route['slides']:
                            route['slides'] = updated
                            changed = True
                elif copies:
                    for source, copy in copies:
                        if source in route['slides'] and copy not in route['slides']:
                            route['slides'].insert(route['slides'].index(source) + 1, copy)
                            if isinstance(route.get('times'), dict) and source in route['times']:
                                route['times'][copy] = route['times'][source]
                            changed = True
                elif remove:
                    gone = set(remove)
                    updated = [s for s in route['slides'] if s not in gone]
                    if updated != route['slides']:
                        route['slides'] = updated
                        changed = True
                times = route.get('times')   # the planned times of the version follow; one left by a slide that is gone is given to nobody
                if isinstance(times, dict):
                    left = {name: seconds for name, seconds in times.items() if name not in (rename or remove or ())}
                    if rename and rename[0] in times and rename[1] in route['slides']:
                        left[rename[1]] = times[rename[0]]
                    if left != times:
                        route['times'] = left
                        changed = True
            if changed:
                changes['data-routes'] = json.dumps(routes, ensure_ascii=False, separators=(',', ':'))
    if rename:
        old_name, new_name = rename
        # (marks [ms, name, step] and lines {name} of a kept transcript; cues [name, click, ms] of a recording)
        for attribute, rows_of in (('data-transcripts', lambda item: [(row, 1) for row in item.get('marks') or []] + [(row, 'name') for row in item.get('lines') or []]),
                                   ('data-rehearsal-audio', lambda item: [(row, 0) for row in item.get('cues') or []])):
            try:
                kept = json.loads(deck_node.get(attribute) or '[]')
                found = [(row, at) for item in kept for row, at in rows_of(item) if row[at] == old_name]
            except (ValueError, TypeError, KeyError, IndexError, AttributeError):   # (a damaged list stays as written)
                continue
            for row, at in found:
                row[at] = new_name
            if found:
                changes[attribute] = json.dumps(kept, ensure_ascii=False, separators=(',', ':'))
    if changes or removals:
        edit.replace(deck_node.start, deck_node.open_end, start_tag_with(deck, deck_node, changes, removals))


def follow_rename(deck, edit, old_name, new_name, skip):
    """Links, slide references and the lists on #deck follow a slide's new name (nodes whose id() is in `skip` are rewritten elsewhere)."""
    for node in deck.nodes:
        if node.in_template or id(node) in skip:   # (the + Slide layouts stay as they are)
            continue
        node_changes = {attribute: new_name for attribute in SLIDE_REFS if node.get(attribute) == old_name}
        if node.tag == 'a' and node.get('href') == '#' + old_name:   # a link in the text follows too
            node_changes['href'] = '#' + new_name
        for attribute, value in node.attrs.items():   # (and the links inside its translations)
            if attribute.startswith('data-tr-') and value and 'href="#%s"' % old_name in value:
                node_changes[attribute] = value.replace('href="#%s"' % old_name, 'href="#%s"' % new_name)
        if node_changes:
            edit.replace(node.start, node.open_end, start_tag_with(deck, node, node_changes))
    update_deck_slide_lists(deck, edit, rename=(old_name, new_name))


def cmd_set_slide(deck, command, rest, options):
    """set-slide: set or remove a slide's attributes (links follow a new name)."""
    edit = Edit(deck, options)
    slide = deck.slide(rest[0])
    changes = {}
    for pair in rest[1:]:
        name, _, value = pair.partition('=')
        if name == 'data-name' and not valid_name(value):
            raise SystemExit('data-name: lower-case letters, digits and dashes only.')
        changes[name] = value if '=' in pair else None
    old_name = slide.get('data-name')
    if 'class' in options.get('--remove', []) or ('class' in changes and 'scene' not in (changes['class'] or '').split()):
        raise SystemExit('Keep the class "scene" on a slide: without it the slide is not shown.')
    edit.replace(slide.start, slide.open_end, start_tag_with(deck, slide, changes, options.get('--remove', [])))
    taken = any(s.get('data-name') == changes.get('data-name') for s in deck.slides())   # (a name in use is refused by validate; with --force the other slide keeps its place in the lists)
    if 'data-name' in changes and changes['data-name'] != old_name and not taken:   # links follow (as in the editor)
        follow_rename(deck, edit, old_name, changes['data-name'], {id(slide)})
    edit.commit('slide "%s": %s' % (rest[0], ', '.join(rest[1:] + ['-' + r for r in options.get('--remove', [])])))
    return 0


DECK_ENUMS = {   # file-format.md 3: attribute -> its allowed values
    'data-footer': ('number', 'text', 'both'), 'data-progress-line': ('top', 'bottom'), 'data-font-headings': ('body', 'mono', 'serif', 'system'),
    'data-font-text': ('display', 'mono', 'serif', 'system'), 'data-text-scale': ('bigger', 'biggest')}
DECK_ATTRIBUTES = set(DECK_ENUMS) | {   # file-format.md 3: every other attribute the page reads on #deck
    'data-deck-id', 'data-footer-text', 'data-loop', 'data-talk-minutes', 'data-routes', 'data-spotlight', 'data-editor-guides', 'data-saved-at',
    'data-preview-copy', 'data-no-editor', 'data-no-presenter', 'data-smart-transitions', 'data-optional-chapters', 'data-speaker-roles', 'data-sample-deck',
    'data-languages', 'data-decimal', 'data-thousands', 'data-review', 'data-review-of', 'data-narrated', 'data-narrated-id', 'data-rehearsal-audio',
    'data-transcripts', 'data-cues', 'style', 'data-booth', 'data-ai', 'data-backdrop', 'data-glossary', 'data-show-pack', 'data-open-language', 'data-cam', 'data-auto-zoom'}


def check_deck_setting(name, value):
    """Refuse a value outside the list of an attribute with a list (and a talk length outside 1-600); say so for a name the page does not read."""
    if name in DECK_ENUMS and value is not None and value not in DECK_ENUMS[name]:
        raise SystemExit('%s="%s": use one of %s (file-format.md 3).' % (name, value, ', '.join(DECK_ENUMS[name])))
    if name == 'data-talk-minutes' and value is not None and not (value.isdecimal() and 1 <= int(value) <= 600):
        raise SystemExit('data-talk-minutes="%s": whole minutes, 1 to 600.' % value)
    if name not in DECK_ATTRIBUTES and not name.startswith('data-tr-'):
        print('warning: "%s" is not a deck setting the page reads (file-format.md 3: %s)' % (name, ', '.join(sorted(DECK_ATTRIBUTES))))


def cmd_set_deck(deck, command, rest, options):
    """set-deck: set or remove the attributes of #deck."""
    edit = Edit(deck, options)
    node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    if not node:
        raise SystemExit('No <div id="deck">.')
    changes = {}
    for pair in rest:
        name, _, value = pair.partition('=')
        if name in ('id', 'class'):
            raise SystemExit('Keep id and class of #deck as they are.')
        changes[name] = value if '=' in pair else None
        check_deck_setting(name, changes[name])
    if set(options.get('--remove', [])) & {'id', 'class'}:
        raise SystemExit('Keep id and class of #deck as they are.')
    edit.replace(node.start, node.open_end, start_tag_with(deck, node, changes, options.get('--remove', [])))
    edit.commit('deck: ' + ', '.join(rest + ['-' + r for r in options.get('--remove', [])]))
    return 0


def cmd_set_title(deck, command, rest, options):
    """set-title: the browser-tab title."""
    edit = Edit(deck, options)
    node = next((n for n in deck.nodes if n.tag == 'title'), None)
    if not node:
        raise SystemExit('No <title>.')
    edit.replace(node.open_end, node.close_start, html.escape(rest[0], quote=False))
    edit.commit('title: ' + rest[0])
    return 0


def cmd_replace_slide(deck, command, rest, options):
    """replace-slide: a whole slide from a file or text."""
    edit = Edit(deck, options)
    slide = deck.slide(rest[0])
    node, fragment = parse_section(read_input(options))
    fragment = re.sub(r'\r?\n', deck.nl, fragment)   # (the file's own line ends, whatever the fragment had)
    edit.replace(slide.start, slide.end, fragment)
    old_name, new_name = slide.get('data-name'), node.get('data-name')
    if new_name and new_name != old_name and not any(s.get('data-name') == new_name for s in deck.slides()):   # (a name in use is refused by validate)
        follow_rename(deck, edit, old_name, new_name, {id(n) for n in [slide, *walk(slide)]})
    edit.commit('slide "%s" replaced' % rest[0])
    return 0


def cmd_add_or_duplicate_slide(deck, command, rest, options):
    """add-slide and duplicate-slide: a new slide from a layout, a file or other slides (duplicate-slide: several names and --count N copies each, in one write)."""
    edit = Edit(deck, options)
    taken = {s.get('data-name') for s in deck.slides()}
    if command == 'duplicate-slide':
        if not rest:
            raise SystemExit('Name the slide(s) to duplicate.')
        count = int(options.get('--count', 1)) if str(options.get('--count', 1)).isdecimal() else 0
        if not 1 <= count <= 500:
            raise SystemExit('--count: a number from 1 to 500.')
        sources = [deck.slide(name) for name in rest]   # (a missing name is told first)
        added = []
        groups = {}
        copies = []
        shared = bool(options.keys() & {'--after', '--before', '--first', '--last'})
        shared_point = insert_point(deck, options) if shared else None
        for source in sources:
            units = []
            for _ in range(count):
                name, fragment = new_slide_fragment(deck, command, deck.outer(source), options.get('--name') or source.get('data-name'), options, taken)
                units.append(new_unit(fragment, name, deck.nl))
                added.append(name)
                if source.get('data-backup') is None:
                    copies.append((source.get('data-name'), name))
            point = shared_point if shared else (source.end, 'after')
            groups.setdefault(point, []).extend(units)
        for (at, side), units in groups.items():
            edit.replace(at, at, ''.join(placed(unit, side, deck.nl) for unit in units))   # (one splice a place: the copies keep their order)
        update_deck_slide_lists(deck, edit, copies=copies)
        edit.commit('%s "%s" added' % ('slides' if len(added) > 1 else 'slide', '", "'.join(added) if len(added) <= 6 else '", "'.join(added[:3]) + '" … "' + added[-1]))
        return 0
    if '--template' in options:
        wanted = options['--template']
        source = next((t for t in deck.templates() if t.get('data-name') in (wanted, 'template-' + wanted)), None)
        if not source:
            raise SystemExit('No template "%s". Templates: %s' % (wanted, ', '.join((t.get('data-name') or '').replace('template-', '') for t in deck.templates())))
        fragment = deck.outer(source)
        base = options.get('--name') or slugify(options.get('--title') or wanted)
    else:
        source, fragment = parse_section(read_input(options))
        base = options.get('--name') or source.get('data-name') or slugify(options.get('--title') or 'slide')
    name, fragment = new_slide_fragment(deck, command, fragment, base, options, taken)
    at, side = insert_point(deck, options)
    if '--template' in options:
        fragment = from_layout(fragment, [s.get('data-name') for s in deck.slides() if s.start >= at])
    edit.replace(at, at, placed(new_unit(fragment, name, deck.nl), side, deck.nl))
    edit.commit('slide "%s" added' % name)
    return 0


def from_layout(fragment, following):
    """A slide made from a layout, as the editor makes it: no example notes, no pair marks; buttons that point to layouts point to the slides `following` it."""
    for node in reversed(list(walk(Locator(fragment).root))):
        if 'speaker-notes' in node.classes() and node.close_start is not None:
            fragment = fragment[:node.open_end] + fragment[node.close_start:]
    following = iter(following)
    edits = []
    for node in walk(Locator(fragment).root):
        changes, removals = {}, [name for name in ('data-then', 'data-pair-of') if name in node.attrs]
        for attribute in SLIDE_REFS:
            if (node.get(attribute) or '').startswith('template-'):
                target = next(following, None) if attribute == 'data-goto' else None
                if target:
                    changes[attribute] = target
                else:
                    removals.append(attribute)
        if changes or removals:
            edits.append((node, changes, removals))
    for node, changes, removals in reversed(edits):
        fragment = fragment[:node.start] + start_tag_with_text(fragment[node.start:node.open_end], changes, removals) + fragment[node.open_end:]
    return fragment


ID_LISTS = ('aria-labelledby', 'aria-describedby', 'aria-controls', 'for')   # (attributes that name ids)


def own_ids(deck, fragment):
    """The ids a new slide keeps: those its own drawing or labels point to (renamed, with the pointers, when the file has them); the others go."""
    if not hasattr(deck, 'new_ids'):
        deck.new_ids = {n.get('id') for n in deck.nodes if n.get('id') and not n.in_template}
    nodes = list(walk(Locator(fragment).root))
    pointed = set(re.findall(r'(?:url\(\s*(?:&quot;|["\'])?|href=["\'])#([\w.:-]+)', fragment))
    pointed |= {word for node in nodes for name in ID_LISTS for word in (node.get(name) or '').split()}
    renamed = {}
    for node in nodes:
        old = node.get('id')
        if old and old in pointed:
            new, number = old, 2
            while new in deck.new_ids:
                new, number = '%s-%d' % (old, number), number + 1
            renamed[old] = new
            deck.new_ids.add(new)
    for node in reversed(nodes):
        changes, removals = {}, []
        if 'id' in node.attrs:
            if node.get('id') in renamed:
                changes['id'] = renamed[node.get('id')]
            else:
                removals.append('id')
        for name in ID_LISTS:
            words = (node.get(name) or '').split()
            if any(renamed.get(word, word) != word for word in words):
                changes[name] = ' '.join(renamed.get(word, word) for word in words)
        if any(node.get(key) != value for key, value in changes.items()) or removals:
            fragment = fragment[:node.start] + start_tag_with_text(fragment[node.start:node.open_end], changes, removals) + fragment[node.open_end:]
    for old, new in renamed.items():
        if old != new:
            fragment = re.sub(r'((?:url\(\s*(?:&quot;|["\'])?|href=["\'])#)%s(?![\w.:-])' % re.escape(old), lambda found, new=new: found.group(1) + new, fragment)
    return fragment


def new_slide_fragment(deck, command, fragment, base, options, taken):
    """A new slide's name (unique among `taken`, which it joins) and its HTML: data-name and data-title set, ids, category, search words (and on a duplicate, data-morph) taken off."""
    node, fragment = parse_section(fragment)
    name = slugify(base)
    if name in taken:
        number = 2
        while '%s-%d' % (name, number) in taken:
            number += 1
        name = '%s-%d' % (name, number)
    taken.add(name)
    changes = {'data-name': name}
    title = options.get('--title') or (node.get('data-title') or '').replace('Template: ', '')
    if '--template' in options and not options.get('--title') and title[:1].islower():
        title = title[:1].upper() + title[1:]   # (the layout's label, as a heading of the chapter bar: "Quote")
    if title:
        changes['data-title'] = title
    tag_end = node.open_end
    fragment = start_tag_with_text(fragment[:tag_end], changes) + fragment[tag_end:]
    if '--template' in options:
        fragment = mark_samples(fragment)   # (the layout's example texts: examples until typed over, as the editor marks them)
    gone = ['data-category', 'data-keywords']   # (category and search words belong to the layouts in + Slide)
    if command == 'duplicate-slide':
        if '--keep-morph' not in options:
            gone.append('data-morph')
        gone += ['data-rid', 'data-editor-note', 'data-editor-note-done', 'data-review-ids']
        gone += sorted({n for each in walk(Locator(fragment).root) for n in each.attrs if n.startswith(('data-narration', 'data-transcript'))})
    return name, own_ids(deck, without_attributes(fragment, gone))


def without_attributes(fragment, names):
    """The fragment with these attributes taken off its elements (not from comments, scripts or other values)."""
    for node in reversed(list(walk(Locator(fragment).root))):   # (from the end, so the earlier offsets stay right)
        if any(name in node.attrs for name in names):
            fragment = fragment[:node.start] + start_tag_with_text(fragment[node.start:node.open_end], {}, names) + fragment[node.open_end:]
    return fragment


def cmd_delete_slide(deck, command, rest, options):
    """delete-slide: remove one or more slides in one write (never all of them)."""
    edit = Edit(deck, options)
    names = list(dict.fromkeys(rest))
    if not names:
        raise SystemExit('Name the slide(s) to delete.')
    found = [deck.slide(name) for name in names]   # (a missing name is told first)
    if len(names) >= len(deck.slides()):
        raise SystemExit('The last slide cannot go.')
    for slide in found:
        start, end = deck.unit_span(slide)
        edit.replace(start, end, '')
    heirs = chapter_heirs(deck, found, [s for s in deck.slides() if s not in found])
    hand_over_marks(deck, edit, heirs)
    update_deck_slide_lists(deck, edit, remove=names, heirs=heirs)
    edit.commit('%s "%s" deleted' % ('slides' if len(names) > 1 else 'slide', '", "'.join(names)))
    return 0


def cmd_move_slide(deck, command, rest, options):
    """move-slide: put a slide elsewhere."""
    edit = Edit(deck, options)
    slide = deck.slide(rest[0])
    start, end = deck.unit_span(slide)
    core = deck.text[deck.core_start(slide):end]
    at, side = insert_point(deck, options)
    if start <= at <= end:
        print('Already there.')
        return 0
    others = [s for s in deck.slides() if s is not slide]
    order = others[:]
    order.insert(sum(1 for s in others if s.start < at), slide)
    heirs = chapter_heirs(deck, [slide], order)
    hand_over_marks(deck, edit, heirs)
    update_deck_slide_lists(deck, edit, heirs=heirs)
    if heirs and slide.get('data-speaker'):
        begin = slide.start - deck.core_start(slide)
        stop = slide.open_end - deck.core_start(slide)
        core = core[:begin] + start_tag_with_text(core[begin:stop], {}, ['data-speaker']) + core[stop:]
    edit.replace(start, end, '')
    edit.replace(at, at, placed(core, side, deck.nl))
    edit.commit('slide "%s" moved' % rest[0])
    return 0


NOTES_HTML = re.compile(r'''</?(?:p|ul|ol|li|b|strong|em|i|u|s|a|span|br|mark|code|kbd|sub|sup|small|div|blockquote|h[1-6])(?:\s+[\w:-]+(?:=(?:"[^"]*"|'[^']*'))?)*\s*/?>''', re.I)   # (a real tag; "a<b" in plain words is none)


def cmd_set_notes(deck, command, rest, options):
    """set-notes: a slide's speaker notes."""
    edit = Edit(deck, options)
    slide = deck.slide(rest[0])
    value = read_input(options)
    if not NOTES_HTML.search(value):   # plain text: one paragraph per line; "2: text" lights up at click 2 (as the editor writes it)
        paragraphs = []
        for line in (value if '--file' in options else value.replace('\\n', '\n')).splitlines():   # (a typed \n is a line break; a file's is text)
            line = line.strip()
            step = re.match(r'^([1-9]\d*):(?!\d)\s*(.*)$', line)   # ("10:30 break" is a time, not click 10)
            if step:
                paragraphs.append('<p data-note-step="%s">%s</p>' % (step.group(1), html.escape(step.group(2))))
            elif line:
                paragraphs.append('<p>%s</p>' % html.escape(line))
        value = ''.join(paragraphs)
    aside = next((n for n in slide.children if n.tag == 'aside' and 'speaker-notes' in n.classes()), None)
    if aside and not value.strip() and not has_translations(aside):   # (translated notes stay: only the written words go)   # empty notes: no aside (as the editor does)
        start = aside.start
        while start > 0 and deck.text[start - 1] in ' \t':
            start -= 1
        edit.replace(start, aside.end, '')
    elif aside:
        edit.replace(aside.open_end, aside.close_start, value)
    elif value.strip():
        edit.replace(slide.close_start, slide.close_start, '  <aside class="speaker-notes">%s</aside>\n  ' % value)
    edit.commit('speaker notes of "%s" set' % rest[0])
    return 0


ENTITY = re.compile(r'&(?:#[0-9]+;?|#[xX][0-9a-fA-F]+;?|[A-Za-z][A-Za-z0-9]*;?)')


def entity_spans(raw):
    """(start, end) of every character reference in a text, as a browser reads it ("&T" is none, "&ampx" is "&amp" and "x")."""
    for found in ENTITY.finditer(raw):
        token = found.group(0)
        if token[1] != '#' and token[1:] not in html.entities.html5:   # (only the old names count without ";": the longest one)
            length = next((n for n in range(len(token) - 1, 1, -1) if token[1:n + 1] in html.entities.html5), 0)
            if not length:
                continue
            token = token[:length + 1]
        yield found.start(), found.start() + len(token)


def text_matches(raw, wanted):
    """(start, end) of `wanted` in a text, never starting or ending inside a character reference (so "amp" is not found in "&amp;")."""
    spans = list(entity_spans(raw))
    matches, at = [], raw.find(wanted)
    while at >= 0:
        stop = at + len(wanted)
        if any(a < at < b or a < stop < b for a, b in spans):
            at = raw.find(wanted, at + 1)
        else:
            matches.append((at, stop))
            at = raw.find(wanted, stop)
    return matches


def cmd_replace_text(deck, command, rest, options):
    """replace-text: change a text on the slides (never tags or attributes)."""
    edit = Edit(deck, options)
    old, new = rest[0], rest[1]
    if not old:
        raise SystemExit('The OLD text is empty: give the words to change.')
    targets = [deck.slide(options['--slide'])] if '--slide' in options else deck.slides()
    count = 0
    typed = set()   # (owners whose example mark goes: the words are typed over)
    for slide in targets:
        for start, end, owner, _data in deck.tree.texts:
            if not (slide.start <= start < slide.end) or owner.tag in ('script', 'style'):
                continue
            raw = deck.text[start:end]
            found = text_matches(raw, html.escape(old, quote=False))
            if found:
                if not options.get('--all'):
                    found = found[:1]
                times = len(found)
                for at, stop in found:
                    edit.replace(start + at, start + stop, html.escape(new, quote=False))
                marked = next((a for a in ancestors(owner) if 'data-sample' in a.attrs and a.tag != 'section'), None)   # (the nearest example mark within the slide)
                if marked is not None and id(marked) not in typed:
                    typed.add(id(marked))
                    edit.replace(marked.start, marked.open_end, start_tag_with(deck, marked, {}, ['data-sample']))
                count += times
                if not options.get('--all'):
                    break
        if count and not options.get('--all'):
            break
    if not count:
        raise SystemExit('"%s" not found in the slides%s (a text split by tags, e.g. <span>, is not one text: change it with show-slide / replace-slide).' % (old, ' of ' + options['--slide'] if '--slide' in options else ''))
    edit.commit('%d× "%s" → "%s"' % (count, old, new))
    return 0


MEDIA_TYPES = {'.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.avif': 'image/avif',
               '.mp4': 'video/mp4', '.webm': 'video/webm', '.ogv': 'video/ogg', '.mp3': 'audio/mpeg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.aac': 'audio/aac',
               '.opus': 'audio/ogg', '.vtt': 'text/vtt', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf'}


def sound_only_webm(data):
    """True for a .webm that names a sound codec and no picture codec (a recorded narration)."""
    head = data[:65536]
    return (b'A_OPUS' in head or b'A_VORBIS' in head) and not (b'V_VP8' in head or b'V_VP9' in head or b'V_AV1' in head)


def cmd_add_or_remove_asset(deck, command, rest, options):
    """add-asset and remove-asset: embed a file or take one out."""
    edit = Edit(deck, options)
    node = deck.block('assets')
    assets = deck.block_json('assets')   # (never deck.assets(): a damaged block read as empty would be overwritten)
    name = rest[0]
    if command == 'add-asset':
        if name in assets and not options.get('--replace'):
            raise SystemExit('Asset "%s" exists: add --replace to replace it.' % name)
        # (a fixed table first: what Python guesses differs between systems, e.g. audio/x-wav, or no .webp at all)
        mime = MEDIA_TYPES.get(os.path.splitext(rest[1])[1].lower()) or mimetypes.guess_type(rest[1])[0] or ''
        with open(rest[1], 'rb') as handle:
            raw = handle.read()
        if mime == 'video/webm' and sound_only_webm(raw):
            mime = 'audio/webm'
        data = 'data:%s;base64,%s' % (mime, base64.b64encode(raw).decode('ascii'))
        if not ALLOWED_MEDIA.match(data):
            raise SystemExit('"%s" (%s) is not an image, video, sound, captions file (.vtt) or font the presentation can show.' % (rest[1], mime or 'unknown type'))
        assets[name] = data
    else:
        if name not in assets:
            raise SystemExit('No asset "%s".' % name)
        if deck.unreadable('blocks') and not options.get('--force'):
            raise SystemExit('The blocks block cannot be read, so what uses "%s" is not known: fix it first, or add --force.' % name)
        if deck.asset_uses().get(name) and not options.get('--force'):
            raise SystemExit('Asset "%s" is used by %s: change those first, or add --force.' % (name, ', '.join(sorted(set(deck.asset_uses()[name])))))
        del assets[name]
    edit.replace(node.open_end, node.close_start, '\n' + assets_body(assets) + '\n')
    edit.commit('asset "%s" %s' % (name, 'added' if command == 'add-asset' else 'removed'))
    if command == 'add-asset':
        print('Use it with data-asset="%s" (an <img> or <video>), or data-asset-background="%s" on a slide.' % (name, name))
    return 0


def cmd_set_block(deck, command, rest, options):
    """set-block: replace a data block."""
    edit = Edit(deck, options)
    short = rest[0]
    node = deck.block(short)
    value = read_input(options)
    if BLOCKS[short][1] == 'json':
        try:
            value = (script_json if node.tag == 'script' else json.dumps)(strict_json(value), indent=2, ensure_ascii=False)
        except ValueError as error:
            raise SystemExit('Not valid JSON: %s' % error) from None
    if short == 'assets':
        try:
            old = deck.block_json('assets')
        except SystemExit:
            old = {}
        damaged = [name for name, data in json.loads(value).items() if data != old.get(name) and not media_value(data)]
        if damaged:
            raise SystemExit('Not written: %s not a whole file (use add-asset to add or replace a file).' % ', '.join('"%s"' % name for name in damaged[:8]))
    if '</script' in value.lower() or '</style' in value.lower():
        raise SystemExit('The block may not contain "</script" or "</style".')
    value = '\n' + value.strip('\n') + '\n'
    edit.replace(node.open_end, node.close_start, pack_text(value) if node.get('type') == PACKED_TYPE else value)   # (a packed block stays packed)
    edit.commit('block "%s" replaced' % short)
    return 0


OPTIONAL_THEME_KEYS = ('--color-accent-text', '--font-display', '--font-numbers', '--font-body', '--font-mono', '--radius-scale', '--title-tracking', '--display-stretch', '--title-scale')   # (file-format.md 7.1: the keys a theme may add)


def write_backdrop(deck, edit, color):
    """The first-paint background on #deck (data-backdrop) follows the active theme's background."""
    node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    if node and re.fullmatch(r'#[0-9a-fA-F]{6}', str(color)):
        edit.replace(node.start, node.open_end, start_tag_with(deck, node, {'data-backdrop': color}))


def cmd_set_theme_color(deck, command, rest, options):
    """set-theme-color: one colour of a theme."""
    edit = Edit(deck, options)
    node = deck.block('themes')
    themes = deck.block_json('themes')
    name = options.get('--theme') or themes.get('active')
    if name not in themes_of(themes):
        raise SystemExit('No theme "%s". Themes: %s' % (name, ', '.join(themes_of(themes))))
    known_options = {'--theme', '--out', '--dry-run', '--force'}
    dashed = [k for k in options if k not in known_options]   # (written as --color-accent VALUE: read as an option)
    variable, value = (dashed[0], options[dashed[0]]) if not rest and dashed else (rest[0], rest[1])
    if not variable.startswith('--'):
        variable = '--' + variable
    known = themes['themes'][name]
    if not isinstance(known, dict):
        raise SystemExit('Theme "%s" is damaged: it is not a list of colours.' % name)
    if variable.startswith('--color-') and not re.fullmatch(r'#[0-9a-fA-F]{6}', str(value)):
        raise SystemExit('"%s" is not a colour: write it as #rrggbb, like #e86a92.' % value)
    if variable not in known and variable not in OPTIONAL_THEME_KEYS:
        if '--force' not in options:
            raise SystemExit('Theme "%s" has no %s (it has: %s). Use --force to add it anyway.' % (name, variable, ', '.join(k for k in known if k.startswith('--'))))
        print('note: %s is new in theme "%s"' % (variable, name))
    known[variable] = value
    edit.replace(node.open_end, node.close_start, '\n' + script_json(themes, indent=2, ensure_ascii=False) + '\n')
    if variable == '--color-background' and name == themes.get('active'):
        write_backdrop(deck, edit, value)
    edit.commit('theme "%s": %s = %s' % (name, variable, value))
    return 0


def cmd_activate_theme(deck, command, rest, options):
    """activate-theme: make one theme the active one."""
    edit = Edit(deck, options)
    node = deck.block('themes')
    themes = deck.block_json('themes')
    name = rest[0] if rest else ''
    if name not in themes_of(themes):
        raise SystemExit('No theme "%s". Themes: %s' % (name, ', '.join(themes_of(themes))))
    if not isinstance(themes['themes'][name], dict):
        raise SystemExit('Theme "%s" is damaged: it is not a list of colours.' % name)
    themes['active'] = name
    edit.replace(node.open_end, node.close_start, '\n' + script_json(themes, indent=2, ensure_ascii=False) + '\n')
    write_backdrop(deck, edit, themes['themes'][name].get('--color-background'))
    edit.commit('active theme: ' + name)
    return 0


CHART_TYPES = ('bar', 'line', 'pie', 'hbar', 'area', 'stacked', 'hstacked')


def cmd_add_chart(deck, command, rest, options):
    """add-chart: a chart figure at the end of a slide (before its notes), from --data "Q1=12,Q2=20" or from a data table (--table NAME [--column NAME])."""
    if len(rest) < 1:
        raise SystemExit('add-chart FILE SLIDE --type bar --data "Q1=12,Q2=20" [--unit %] [--title TEXT] [--table NAME [--column NAME]]')
    slide = deck.slide(rest[0])
    kind = options.get('--type', 'bar')
    if kind not in CHART_TYPES:
        raise SystemExit('--type: one of %s.' % ', '.join(CHART_TYPES))
    attrs = ''
    if '--table' in options:
        tables = data_tables(deck, [])
        table = tables.get(options['--table'])
        if not table:
            raise SystemExit('No data table "%s". Tables: %s' % (options['--table'], ', '.join(tables) or 'none'))
        column = options.get('--column') or (table['columns'][1] if len(table['columns']) > 1 else '')
        if column not in table['columns'][1:]:
            raise SystemExit('No number column "%s" in the table. Columns: %s' % (column, ', '.join(table['columns'][1:])))
        at = table['columns'].index(column)
        pairs = [(str(r[0]), str(r[at])) for r in table['rows'] if len(r) > at]
        attrs = ' data-from-table="%s" data-from-column="%s"' % (html.escape(options['--table']), html.escape(column))
    else:
        pairs = []
        for part in (options.get('--data') or '').split(','):
            label, sep, value = part.rpartition('=')
            if not sep or not label.strip():
                raise SystemExit('--data: label=number pairs, like "Q1=12,Q2=20".')
            try:
                float(value.replace(',', '.'))
            except ValueError:
                raise SystemExit('--data: "%s" is not a number.' % value) from None
            pairs.append((label.strip(), value.strip()))
    if not pairs:
        raise SystemExit('No rows: give --data or --table.')
    unit = ' data-unit="%s"' % html.escape(options['--unit']) if options.get('--unit') else ''
    order = max([int(n) for n in re.findall(r'--order:\s*(\d+)', deck.outer(slide))] + [0]) + 1
    caption = '<figcaption>%s</figcaption>' % html.escape(options['--title']) if options.get('--title') else ''
    rows = ''.join('<tr><th>%s</th><td>%s</td></tr>' % (html.escape(label, quote=False), html.escape(value, quote=False)) for label, value in pairs)
    figure = '<figure class="chart reveal" style="--order:%d" data-chart="%s"%s%s>%s<table>%s</table></figure>' % (order, kind, unit, attrs, caption, rows)
    notes = next((c for c in slide.children if c.tag == 'aside' and 'speaker-notes' in c.classes()), None)
    content = [c for c in slide.children if 'content' in c.classes() and c.close_start is not None]
    at = content[-1].close_start if content else (notes.start if notes else slide.close_start)   # (inside the last .content, where the layout's flow keeps it on the slide)
    edit = Edit(deck, options)
    edit.replace(at, at, figure + deck.nl)
    edit.commit('chart (%s, %d rows) added to "%s"' % (kind, len(pairs), rest[0]))
    return 0


TRANSLATE_SKIP_TAGS = ('svg', 'style', 'script', 'template')
TRANSLATE_SKIP_CLASSES = ('count-up', 'qr-code', 'slide-footer')
TRANSLATE_SKIP_ATTRS = ('data-no-edit', 'data-edit-attr', 'data-fx-runtime', 'data-editor-wrap')
INLINE_TAGS = ('span', 'b', 'i', 'em', 'strong', 'small', 'br', 'sup', 'sub', 'mark', 'code', 'a', 's', 'u',
               'abbr', 'bdi', 'bdo', 'cite', 'del', 'dfn', 'ins', 'kbd', 'q', 'samp', 'var')   # (not time and data: in the agenda layouts they are cells of their own; not wbr: it stands in web addresses)
LANGUAGE_NAMES = {'en': 'English', 'nl': 'Nederlands', 'fr': 'Français', 'de': 'Deutsch', 'es': 'Español', 'it': 'Italiano', 'pt': 'Português',
                  'pt-br': 'Português (Brasil)', 'da': 'Dansk', 'sv': 'Svenska', 'nb': 'Norsk bokmål', 'fi': 'Suomi', 'pl': 'Polski', 'cs': 'Čeština'}


def has_translations(node):
    return any(name.startswith('data-tr-') and name != 'data-tr-orig' and value for name, value in node.attrs.items())


def translation_units(deck, slide):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """The slide's texts to translate, as the editor's Translations window finds them (editorLanguages.unitsOf): [(node, kind)]."""
    own = {}
    for start, _end, owner, data in deck.tree.texts:
        if slide.start <= start < slide.end:
            own.setdefault(id(owner), []).append(html.unescape(data))
    letter = re.compile(r'[^\W\d_]')
    inline_only = lambda node: all(c.tag in INLINE_TAGS and not ({'count-up'} & set(c.classes())) and 'data-edit-attr' not in c.attrs and 'data-no-edit' not in c.attrs for c in node.children)
    units = []
    if (slide.get('data-title') or '').strip() or has_translations(slide):
        units.append((slide, 'title'))

    def visit(node):
        classes = node.classes()
        if 'chart' in classes:   # (a chart: its caption, its row and series names and its callouts; never its numbers)
            for child in node.children:
                if child.tag == 'figcaption':
                    visit(child)
            for cell in walk(node):
                if cell.tag == 'th' and (text_of(deck, cell) or has_translations(cell)):
                    units.append((cell, 'text'))
                elif cell.tag == 'td' and 'data-note' in cell.attrs:
                    units.append((cell, 'note'))
            return
        if node.tag in TRANSLATE_SKIP_TAGS or set(classes) & set(TRANSLATE_SKIP_CLASSES) or any(a in node.attrs for a in TRANSLATE_SKIP_ATTRS) \
                or (node.tag == 'time' and any('break-timer' in a.classes() for a in ancestors(node.parent))):
            return
        if node.tag == 'aside' and 'speaker-notes' in classes:
            if letter.search(text_of(deck, node)) or has_translations(node):
                units.append((node, 'notes'))
            return
        if node.tag == 'img':
            if (node.get('alt') or '').strip() or has_translations(node):
                units.append((node, 'alt'))
            return
        words = ''.join(own.get(id(node), []))
        heading = node.tag in ('h1', 'h2', 'h3', 'h4', 'h5', 'h6') and node.children and letter.search(text_of(deck, node))
        if ((letter.search(words) or heading) and inline_only(node)) or (has_translations(node) and (not node.children or inline_only(node))):
            units.append((node, 'text'))
            return
        for child in node.children:
            visit(child)
    for child in slide.children:
        visit(child)
    return units


def unit_value(deck, node, kind):
    """What a unit shows in the original language (the editor's readUnit)."""
    if node.tag == 'title':
        return html.unescape(deck.text[node.open_end:node.close_start]).strip()
    if kind == 'title':
        return node.get('data-title') or ''
    if kind == 'alt':
        return node.get('alt') or ''
    if kind == 'note':
        return node.get('data-note') or ''
    return deck.text[node.open_end:node.close_start].strip()


def translation_key(code):
    """The row key of the translation: the language code, unless a row already has a key of that name (Indonesian is "id")."""
    return 'translation' if code in ('id', 'kind', 'original') else code


def translation_rows(deck, code, names):
    rows = []
    key_of = translation_key(code)
    if not names or 'deck-title' in names:   # (the deck's title, the browser tab: first, as the editor lists it)
        title = next((n for n in deck.nodes if n.tag == 'title' and not n.in_template and not any(a.tag == 'svg' for a in ancestors(n))), None)
        if title is not None and title.close_start is not None and (unit_value(deck, title, 'title') or has_translations(title)):
            rows.append({'id': 'deck-title', 'kind': 'title', 'original': unit_value(deck, title, 'title'), key_of: title.get('data-tr-' + code) or '', '_node': title})
    only_title = bool(names) and all(n == 'deck-title' for n in names)
    names = [n for n in names if n != 'deck-title']
    for slide in [] if only_title else [deck.slide(n) for n in names] if names else deck.slides():
        for at, (node, kind) in enumerate(translation_units(deck, slide), 1):
            if any('data-sample' in a.attrs for a in ancestors(node)):
                continue   # (round 252: a layout's example words are not translated; the ids of the other texts stay as they were)
            rows.append({'id': '%s#%d' % (slide.get('data-name'), at), 'kind': kind, 'original': unit_value(deck, node, kind), key_of: node.get('data-tr-' + code) or '', '_node': node})
    return rows


def language_code(deck, code):
    code = (code or '').lower()
    if not re.match(r'^[a-z]{2,3}(-[a-z0-9]{2,8})?$', code):
        raise SystemExit('Give a language code, like de, nl or pt-br.')
    html_node = next((n for n in deck.nodes if n.tag == 'html'), None)
    if ((html_node.get('lang') if html_node else '') or '').lower() == code:
        raise SystemExit('"%s" is the language the slides are written in (<html lang>): change the texts themselves (replace-text, replace-slide).' % code)
    return code


def cmd_translations(deck, command, rest, options):
    """translations: the texts to translate (the editor's Translations rows) as JSON, with the language's translation so far."""
    code = language_code(deck, rest[0] if rest else '')
    rows = translation_rows(deck, code, rest[1:] + options.get('--slides', []))
    if options.get('--missing'):
        rows = [row for row in rows if not row[translation_key(code)]]
    print(json_rows([{k: v for k, v in row.items() if k != '_node'} for row in rows]))
    return 0


def cmd_set_translations(deck, command, rest, options):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """set-translations: write data-tr-<code> on the units of a filled-in translations list, and list the language on #deck."""
    code = language_code(deck, rest[0] if rest else '')
    if not options.get('--file'):
        raise SystemExit('set-translations FILE LANGUAGE --file list.json (the filled-in list that "translations" prints)')
    with open(options['--file'], encoding='utf-8-sig') as handle:   # (a BOM is fine)
        try:
            given = json.load(handle)
        except ValueError as error:
            raise SystemExit('%s: not valid JSON (%s).' % (options['--file'], error)) from None
    shape = '%s: give {"slide#1": "text", ...} or the list of rows that "translations" prints.' % options['--file']
    if not isinstance(given, (dict, list)):
        raise SystemExit(shape)
    wanted = {str(k): v for k, v in given.items()} if isinstance(given, dict) else {str(row.get('id')): row.get(translation_key(code)) for row in given if isinstance(row, dict)}
    if any(isinstance(value, (dict, list, bool)) for value in wanted.values()):
        raise SystemExit(shape)
    rows = {row['id']: row for row in translation_rows(deck, code, sorted({key.split('#')[0] for key in wanted}))}
    unknown = [key for key in wanted if key not in rows]
    if unknown:
        raise SystemExit('Unknown id(s): %s (run: deck.py translations FILE %s --slide NAME)' % (', '.join(unknown), code))
    if isinstance(given, list) and not options.get('--force'):   # (the ids count the texts of a slide: one added or removed since moves them all)
        moved = [str(row['id']) for row in given if isinstance(row, dict) and isinstance(row.get('original'), str) and row.get(translation_key(code)) is not None and str(row.get('id')) in rows and row['original'].strip() != rows[str(row['id'])]['original'].strip()]
        if moved:
            raise SystemExit('Not written: the slides changed after this list was made, so %d id(s) now name another text: %s. Make the list again (deck.py translations FILE %s), or use --force.' % (len(moved), ', '.join(moved[:8]) + (', …' if len(moved) > 8 else ''), code))
    edit = Edit(deck, options)
    written = kept = 0
    for key, value in wanted.items():
        if value is None:
            continue
        node = rows[key]['_node']
        current = node.get('data-tr-' + code) or ''
        same, marked = current in (str(value), str(value).strip()), any(token.split(':')[0] == code for token in (node.get('data-trans-state') or '').split())
        if same and not marked:   # (unchanged: the tag stays as written, entities too)
            kept += bool(current)
            continue
        changes, removals = {}, []
        if same:
            pass   # (only its review mark goes, below)
        elif str(value).strip():
            changes['data-tr-' + code] = str(value).strip()
        else:
            removals.append('data-tr-' + code)
        state = [token for token in (node.get('data-trans-state') or '').split() if token.split(':')[0] != code]   # (a hand translation counts as checked)
        if node.get('data-trans-state') is not None:
            if state:
                changes['data-trans-state'] = ' '.join(state)
            else:
                removals.append('data-trans-state')
        edit.replace(node.start, node.open_end, start_tag_with(deck, node, changes, removals))
        written += 1
    if not written and not kept:
        raise SystemExit('Nothing to write: the file holds no translation for "%s" (fill in its "%s" values first).' % (code, code))
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    try:
        listed = json.loads(deck_node.get('data-languages') or '[]') if deck_node else []
    except ValueError as error:
        raise SystemExit('data-languages on #deck: not valid JSON (%s). Fix it before running set-translations.' % error) from None
    if not isinstance(listed, list):
        raise SystemExit('data-languages on #deck: must be a list of {"code": "nl", "name": "Nederlands"}. Fix it before running set-translations.')
    added = ''
    if deck_node and not any(isinstance(entry, dict) and (entry.get('code') or '').lower() == code for entry in listed):
        listed.append({'code': code, 'name': options.get('--name') or LANGUAGE_NAMES.get(code, code)})
        edit.replace(deck_node.start, deck_node.open_end, start_tag_with(deck, deck_node, {'data-languages': json.dumps(listed, ensure_ascii=False, separators=(',', ':'))}))
        added = '; "%s" added to data-languages' % code
    if not edit.splices and not options.get('--out'):
        print('Nothing changed: the file already holds these %d text(s) in "%s".' % (kept, code))
        return 0
    edit.commit('%d text(s) in "%s"%s' % (written, code, added))
    return 0


def cmd_set_lang(deck, command, rest, options):
    """set-lang: the language the slides are written in (<html lang>); refused for a language the deck lists as a translation."""
    code = rest[0] if rest else ''
    if not re.match(r'^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$', code):
        raise SystemExit('Give a language code, like fr, nl or en-GB.')
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    try:
        listed = json.loads(deck_node.get('data-languages') or '[]') if deck_node else []
    except ValueError:
        listed = []
    codes = {str(entry.get('code') or '').lower() for entry in listed if isinstance(entry, dict)} if isinstance(listed, list) else set()
    if code.lower() in codes or code.lower().split('-')[0] in codes:
        raise SystemExit('"%s" is a translation of the slides (data-languages on #deck): the slides would be in it twice. Change the texts themselves first (replace-text, replace-slide), or remove the translation in the editor.' % code)
    html_node = next((n for n in deck.nodes if n.tag == 'html'), None)
    if not html_node:
        raise SystemExit('No <html> tag.')
    edit = Edit(deck, options)
    edit.replace(html_node.start, html_node.open_end, start_tag_with(deck, html_node, {'lang': code}))
    edit.commit('<html lang="%s">' % code)
    return 0


# The interface texts no code of a lean copy reads (the app's COPY_UNUSED_TEXTS, src/js/13-copy-texts.js; tests/test_deck_253.py fails when the two differ).
COPY_UNUSED_TEXTS = {
    'view': ' '.join([
        'fit. web. copy. grid. menu. pptx. take. brand. scope. skill. video. fx.play fx.row. fx.stop capEdit. data.row fitTalk. fx.kind. fx.note.',
        'linkmap. welcome. carousel. data.size fx.group. versions. block.made block.make block.name data.empty media.goTo media.none notesPane.',
        'ready.done ready.late ready.left ready.more route.make route.over block.empty data.addRow data.column data.noRows data.unlink media.fonts',
        'media.intro media.merge media.nthOf media.parts media.title media.total notesStart. reading.day ready.title route.later route.spare',
        'route.title shrinkFile. slides.hint block.delete block.detach block.manage block.notOne block.partOf block.update block.useOne data.cutRows',
        'data.newName data.section data.typedIn data.usedOne media.blocks media.relink media.remove media.sameAs media.shrink media.shrunk',
        'media.unused media.usedOn reading.colX reading.colY reading.made reading.save reading.week ready.notYet ready.spread route.delete',
        'route.manage block.newName block.section block.unknown block.useMany chapters.hint data.imported data.kindPoll data.newTable data.noColumn',
        'data.noNumber data.noTables data.pasteNew data.useTable data.usedMany data.usedNone media.credits media.layouts media.replace media.section',
        'officeImport. pictures.pack pictures.save pictures.size reading.colTo reading.intro reading.notes ready.history ready.preview route.compare',
        'route.earlier route.newName block.inserted block.reusable cuesheet.intro cuesheet.print cuesheet.title data.addColumn data.badNumber',
        'data.deleteRow data.editTable data.fromTable data.kindChart data.kindDonut data.kindStats data.nameEmpty data.nameTaken data.panelNote',
        'data.pasteNote data.tabsLabel fx.previewNote outlineThumbs. pictures.intro pictures.state pictures.title reading.colGap reading.colLow',
        'reading.saving reading.whatif ready.noLength ready.seeNotes ready.timeFits ready.tooShort ready.undoHint rehearse.title route.deckNone',
        'route.dragHint route.fullNote route.noSlides block.masterOne data.historyNew data.keepColumn data.kindFunnel data.kindNumber data.missingRow',
        'data.needColumn data.pasteEmpty data.pasteTitle data.pastedName data.windowNote fx.previewLabel media.elsewhere media.panelNote',
        'media.wrongKind pictures.failed reading.backups reading.barRace reading.colFrom reading.colHigh reading.colRank reading.colSize',
        'reading.colWeek ready.setLength ready.timeUnder route.fileOrder route.nameEmpty route.nameTaken route.tabsLabel block.alreadyOne',
        'block.editMaster block.groupFirst block.insertHere block.masterNote block.windowNote cuesheet.version data.deleteTable data.historyCell',
        'data.historyLink data.kindBarRace data.labelColumn data.linkedField data.skippedRows data.tooManyRows data.valueColumn media.kind_audio',
        'media.kind_image media.kind_other media.kind_video pictures.stopped pictures.zipType reading.baseline reading.colFirst reading.colGroup',
        'reading.contents reading.quadrant ready.unfinished route.historyAdd route.historyNew route.inVersions route.newVersion route.pickSlides',
        'route.windowNote settings.menusOn block.applyMaster block.historyMake data.deleteColumn data.historyPaste data.kindLineDraw',
        'data.missingTable data.panelSection data.pasteReplace media.missingFlag media.missingNote pictures.notDrawn pictures.progress',
        'reading.colSecond reading.gap_media reading.withNotes reading.wordCloud settings.kw.menus data.confirmDelete data.historyAddRow',
        'data.historyColumn data.historyDelete data.historyRename data.historyUnlink data.missingColumn data.missingOption media.historyMerge',
        'reading.effectWith reading.gap_effect reading.slideCount ready.cleanedEmpty ready.yoursHeading route.historyOrder settings.menusHint',
        'block.confirmDelete block.historyDelete block.historyDetach block.historyInsert block.historyMaster block.historyRename block.historyUpdate',
        'cuesheet.startLabel data.tooManyColumns media.historyRelink media.historyRemove media.historyShrink reading.colEstimate reading.gap_drawing',
        'reading.gap_picture reading.notIncluded route.confirmDelete route.historyDelete route.historyRemove route.historyRename media.historyReplace',
        'reading.gap_embedded ready.cleanedSamples ready.nothingCleaned route.historyMinutes cuesheet.withPictures data.historyAddColumn',
        'speaker.historyAssign toast.popupBlockedTab ready.cleanedSampleOne ready.deleteUnfinished route.historyFileOrder cuesheet.noPresenterView',
    ]),
    'noPresenter': ' '.join([
        'qa. ear. log. chip. more. pace. setup. voice. checks. states. upnext. recover. runshow. summary. timebar. ai.follow chapters. conf.held',
        'conf.left conf.lost conf.over cue.glows cue.hides cue.jumps cue.shows cue.ticks duration. tech.open tech.skip conf.blank conf.clear',
        'conf.close conf.white connect.go cue.goesOn cue.goesTo cue.pulses cue.shakes tech.again tech.micNo tech.start tech.step. tech.title',
        'conf.button cue.circles cue.clickOf cue.fxWaits cue.strikes hold.button hold.hintOn operator.go second.only second.open tech.button',
        'tech.micAsk tech.micYes tech.where. clicker.skip coach.button conf.elapsed conf.noNotes conf.slideOf conf.speaker conf.tooltip connect.isOn',
        'connect.show cue.fxStarts devices.none hold.tooltip operator.log operator.now screens.back screens.gone screens.hint screens.size',
        'second.split second.title tech.allGood tech.cueFail tech.cuePass tech.logLine tech.micFail tech.micPass tech.soundNo tech.status.',
        'tech.summary tech.tooltip texts.tabTip coach.tooltip connect.more. devices.ready operator.beep operator.done operator.lost operator.next',
        'prompter.help prompter.lost remote.button screens.allow screens.offer screens.title second.button second.layout speaker.label speaker.opens',
        'tech.cueShown tech.failedAt tech.soundAsk tech.soundYes conf.showNotes connect.button cue.highlights cue.underlines devices.button',
        'devices.forget devices.motion operator.ready prompter.close prompter.where ready.building rehearse.askNo remote.tooltip screens.button',
        'screens.denied screens.placed second.tooltip tech.audience. tech.soundFail tech.soundPass connect.tooltip cue.selfRunning devices.action.',
        'devices.connect devices.logCopy devices.notHere devices.opening devices.techAsk devices.tooltip hold.hintBefore hold.noAudience',
        'operator.button operator.copied operator.noCues presenter.ghost presenter.reset prompter.button prompter.paused readview.button',
        'ready.readySaid rehearse.askYes rehearse.button screens.askNote screens.primary second.language second.listOnly second.stateOut',
        'tech.audienceOk tech.captionsNo tech.clickerAsk tech.offlineAsk tech.soundAgain toast.openAgain devices.backHold devices.firmware',
        'devices.gestures devices.hapticOn devices.logClear devices.logEmpty devices.nextHold devices.noteMore devices.techNone hold.placeholder',
        'narrated.tooltip operator.awayOne operator.copyLog operator.eventGo operator.lightGo operator.slideOf operator.standBy operator.tooltip',
        'operator.waiting prompter.noNotes prompter.tooltip readview.tooltip rehearse.askText screens.identify screens.keepHere second.listSplit',
        'second.stateLost settings.colPlan settings.colTook settings.kw.tech speaker.timeUsed speaker.totalTip tech.captionsAsk tech.captionsOff',
        'tech.captionsYes tech.clickerNone tech.clickerPass tech.offlinePair conf.messageLabel cuesheet.speakers cuesheet.startEnd devices.fixedKeys',
        'devices.hidppNone devices.logCopied hold.messageLabel hold.messageShort operator.awayMany operator.cueSlide prompter.mirrored',
        'prompter.rowLabel settings.colSlide settings.cueStart settings.kw.ready settings.kw.texts settings.kw.times speaker.handoffIn',
        'tech.captionsFail tech.captionsPass tech.clickerOther tech.offlineLater tech.offlineReady tech.settingsNote confirm.resetTimer',
        'devices.backDouble devices.brightness devices.hapticNone devices.hapticOver devices.hapticTest devices.nextDouble devices.openFailed',
        'hold.messageButton operator.eventDone presenter.breakEnd presenter.heldSays presenter.roomHeld presenter.roomLive presenter.talkTime',
        'screens.thisScreen screens.whereLabel second.closeWindow second.noLanguages settings.cueThumbs settings.printCues settings.readyNote',
        'settings.resetTalk settings.textsNote settings.timesEach settings.timesNote tech.captionSample tech.needsAudience tech.offlineCannot',
        'tech.projectorFull tech.projectorPass toast.soloAudience connect.clickerNote connect.moreWindows connect.needsSecond devices.diagnostics',
        'devices.hapticSlide devices.patternAuto devices.patternLong devices.techNoPress hold.messageTooltip hold.needsPresenter operator.eventReady',
        'operator.lightAcked operator.nothingNow operator.slideLabel presenter.clicksOne presenter.endOfTalk presenter.holdShort presenter.lastSlide',
        'presenter.nextEnded presenter.nextLabel presenter.penButton presenter.sideLabel presenter.timeLabel prompter.paceManual screens.unsupported',
        'settings.exportPlan settings.kw.clicker settings.kw.connect settings.kw.devices settings.resetTexts speaker.handoffNext speaker.handoffPlan',
        'tech.clickerNothing tech.clickerSkipped tech.offlineMissing tech.projectorRatio tech.projectorSmall toast.oneScreenOnly toast.windowBlocked',
        'connect.captionsNote connect.checkHeading connect.settingsNote devices.hapticTimeUp devices.modelUnknown devices.notSupported',
        'devices.patternShort operator.eventMissed operator.noPresenter operator.nothingNext presenter.afterClick presenter.breakLabel',
        'presenter.clicksLast presenter.exitButton presenter.moreButton presenter.notesLabel presenter.penTooltip presenter.previewBig',
        'presenter.sheetClose presenter.toolsLabel presenter.zoomButton prompter.nothingHere prompter.pacePlanned prompter.paceReading',
        'prompter.pauseButton rehearse.voiceButton screens.fallbackName settings.clickerNote settings.exportTexts settings.kw.rehearse',
        'settings.talkMinutes settings.usePlanFrom settings.voicePhrase tech.offlineDownload tech.offlineNoSpeech tech.soundInAudience',
        'toast.moveNotAllowed connect.captionsLabel devices.hapticChapter devices.hapticHeading devices.hapticMinutes devices.hapticPattern',
        'devices.hapticUnknown devices.patternDouble operator.eventStandby operator.lightStandby presenter.blackButton presenter.blankScreen',
        'presenter.chapterLeft presenter.moreTooltip presenter.nextChapter presenter.nextShowAll presenter.notesBigger presenter.whiteButton',
        'presenter.whiteScreen presenter.windowTitle presenter.zoomTooltip prompter.resumeButton settings.clickerSetup settings.kw.projector',
        'settings.kw.voiceNext settings.resetDevices tech.projectorNotFull toast.audienceNotOpen toast.sentToProjector connect.devicesHeading',
        'connect.screensHeading connect.windowsHeading presenter.audienceSees presenter.blackTooltip presenter.breakMinutes presenter.notesSmaller',
        'presenter.phoneShowAll presenter.previewSmall presenter.releaseShort presenter.timerTooltip presenter.whiteTooltip prompter.paceRehearsed',
        'screens.audienceWindow screens.windowsHeading settings.presenterLook settings.projectorNote settings.voiceNextHint conf.messagePlaceholder',
        'presenter.fullscreenTip presenter.heldNoMessage presenter.nextClicksOne presenter.nextClicksTip presenter.phoneNavLabel',
        'settings.printKindNotes settings.projectorCheck presenter.afterNextSlide presenter.afterThisSlide presenter.chaptersButton',
        'presenter.nextClickLabel presenter.nextClicksMany presenter.notesPaneLabel presenter.notesTextLabel presenter.settingsButton',
        'screens.fullscreenButton settings.cueSheetHeading settings.exportReportCsv toast.presenterInPreview toast.presenterNeedsFile',
        'presenter.chaptersTooltip presenter.lastBackupSlide presenter.projectorButton presenter.settingsTooltip presenter.spotlightButton',
        'settings.exportReportJson presenter.projectorTooltip presenter.spotlightTooltip settings.printWhiteHandout settings.ignoreNextBuilding',
        'toast.audienceDidNotConnect presenter.openAudienceButton presenter.openAudienceTooltip',
    ]),
    'lean': ' '.join([
        'ui. notes. screens. hold.note tech.note block.html countdown. share.full share.left share.note share.open share.save share.size devices.key',
        'second.note share.again share.intro share.print share.small share.title connect.note devices.note overlay.help overlay.hide overlay.show',
        'share.button share.custom share.region share.video. slides.title overlay.close share.heading share.images. share.inNotes share.privInk',
        'share.private share.quarter share.tooltip cue.playsSound cue.playsVideo overlay.button share.inEditor share.inSlides share.includes',
        'share.lastMade share.notReady share.privCues share.reading. overlay.autoOff overlay.seconds overlay.tooltip overlay.waiting share.audience.',
        'share.feedback. share.language. share.privNotes share.themeOnly cuesheet.planned overlay.captions overlay.rowLabel share.colleague.',
        'share.elsewhere. share.inCueSheet share.mostPeople share.privTables slides.buttonTip overlay.autoLabel overlay.autoSlide share.inPresenter',
        'share.moreFormats share.morePrivate share.privComments share.selfrunning. toast.popupBlocked operator.copyFailed overlay.autoChapter',
        'route.leftOutHeading share.lastDownloaded share.nothingPrivate share.privRecordings slides.backupHeading rehearse.voiceTooltip',
        'share.privTranscripts presenter.clockTooltip presenter.countdownTooltip',
    ]),
}


# What stays private: the app's COPY_POLICY (src/js/13-copy-policy.js), row for row; tests/test_deck_253.py fails when the two differ.
COPY_POLICY = [
    ('all', 'remove', 'script#deckUiTextsLang'),
    ('view slidesOnly noPresenter preview new', 'attr', 'data-rehearsal-audio'),
    ('view slidesOnly noPresenter preview new', 'attr', 'data-transcripts'),
    ('view slidesOnly noPresenter new slideCopy', 'attr', 'data-cues data-speaker-roles'),
    ('new noNarration', 'attr', 'data-talk-minutes'),
    ('new', 'attr', 'data-languages'),
    ('new slidesOnly', 'attr', 'data-routes'),
    ('new slidesOnly', 'attr', 'data-optional-chapters'),
    ('noNarration', 'attr', 'data-estimate', 'section.scene'),
    ('view slidesOnly noPresenter', 'attr', 'data-spotlight'),
    ('view new slideCopy', 'attr', 'data-editor-note data-editor-note-done data-review-ids data-editor-home data-editor-guides'),
    ('view', 'attr', 'data-editor-name'),
    ('view new slideCopy', 'attr', 'data-trans-state'),
    ('view new', 'attr', 'data-glossary'),
    ('share new slideCopy', 'attr', 'data-rid data-rid-next'),
    ('view new', 'attr', 'data-from-table data-from-column data-from-row data-block data-office-table'),
    ('view preview', 'remove', '.speaker-notes [data-sample]'),
    ('view slidesOnly preview', 'attr', 'data-sample data-samples data-editor-step-added'),
    ('slideCopy', 'attr', 'data-note-step', '.speaker-notes '),
    ('slidesOnly slideCopy', 'attr', 'data-speaker'),
    ('narrated', 'spoken', 'data-narration-tts'),
    ('noNarration slideCopy', 'attrs', 'data-narration data-transcript', 'section.scene'),
    ('slideCopy', 'attr', 'data-advance data-branch data-rejoin data-estimate', 'section.scene'),
    ('slideCopy', 'attrs', 'data-tr', '.speaker-notes'),
    ('view new', 'json', 'deckTables deckBlocks'),
    ('new', 'json', 'deckAnimations'),
    ('new', 'empty', 'deckCustomJs'),
    ('view', 'remove', 'template#slideTemplates'),
    ('view', 'remove', '[data-needs="editor"]'),
    ('view noPresenter', 'remove', '[data-needs="both"]'),
    ('noPresenter', 'remove', '[data-needs="presenter"]'),
    ('slidesOnly', 'remove', '.speaker-notes'),
    ('noInk slideCopy', 'remove', 'svg[data-ink]'),
    ('view', 'texts', COPY_UNUSED_TEXTS['view']),
    ('noPresenter', 'texts', COPY_UNUSED_TEXTS['noPresenter']),
    ('lean', 'texts', COPY_UNUSED_TEXTS['lean']),
    ('view', 'texts', 'editor. cmd. fx.set. fx.hint. ai.'),
]
EXPORT_KINDS = {   # --kind -> the destinations of the app's copyDestinations: view = withoutEditor, no-presenter = withoutPresenter, slides-only = withoutNotes
    'view': {'all', 'view', 'share'},
    'no-presenter': {'all', 'noPresenter'},
    'slides-only': {'all', 'slidesOnly', 'noNarration'},
}
EXPORT_KINDS['audience'] = EXPORT_KINDS['view'] | EXPORT_KINDS['no-presenter'] | EXPORT_KINDS['slides-only'] | {'lean'}   # (round 253: the app's Send to the audience, all three at once)


def simple_selector_match(node, simple):
    """True when the node matches one compound selector: tag, #id, .class and [attr] or [attr="value"] parts."""
    found = re.match(r'^([a-z][a-z0-9-]*)?((?:[#.][\w-]+|\[[^\]]+\])*)$', simple)
    if not found or (found.group(1) and node.tag != found.group(1)):
        return False
    for part in re.findall(r'#[\w-]+|\.[\w-]+|\[[^\]]+\]', found.group(2)):
        if part[0] == '#' and node.get('id') != part[1:]:
            return False
        if part[0] == '.' and part[1:] not in node.classes():
            return False
        if part[0] == '[':
            name, equals, value = part[1:-1].partition('=')
            if node.get(name) is None or (equals and node.get(name) != value.strip('"\'')):
                return False
    return True


def selector_match(node, selector):
    """True when the node matches a selector of compound parts joined by spaces (descendants)."""
    parts = selector.split()
    if not simple_selector_match(node, parts[-1]):
        return False
    wanted, parent = len(parts) - 2, node.parent
    while wanted >= 0 and parent is not None:
        if simple_selector_match(parent, parts[wanted]):
            wanted -= 1
        parent = parent.parent
    return wanted < 0


def translation_without(markup, hidden):
    """HTML written as text (a translation) without the attributes named in `hidden`."""
    # tags are read as the browser reads them (as in the app): only \t\n\f\r and space split, an unquoted value may hold < quotes and =, a stray quote or bare = is a name of its own
    tags = r"""(<!--(?:-?>|[\s\S]*?(?:--!?>|$))|<[!?][^>]*>?|</(?![a-z])[^>]*>?)|</?[a-z][^\t\n\f\r />]*(?![^\t\n\f\r />])(?:[\t\n\f\r /]*[^\t\n\f\r />][^\t\n\f\r />=]*(?![^\t\n\f\r />=])(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"]*"|'[^']*'|[^\t\n\f\r >"'][^\t\n\f\r >]*(?![^\t\n\f\r >])|(?=>))|(?![\t\n\f\r ]*=)))*[\t\n\f\r /]*>"""
    attribute = r"""(^</?[^\t\n\f\r />]*)|[\t\n\f\r /]*([^\t\n\f\r />][^\t\n\f\r />=]*)(?:[\t\n\f\r ]*=[\t\n\f\r ]*(?:"[^"]*"|'[^']*'|[^\t\n\f\r >"'][^\t\n\f\r >]*)?)?"""

    def drop(found):
        if found.group(1) or found.group(2).lower() not in hidden:
            return found.group(0)
        return '' if re.match(r'[\t\n\f\r />]|$', found.string[found.end():]) else ' '

    return re.sub(tags, lambda tag: '<!---->' if tag.group(1) else re.sub(attribute, drop, tag.group(0)), markup, flags=re.I)


def export_text(deck, kind, stamp):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """The text of a copy of `deck` for --kind (EXPORT_KINDS), as the editor's serialize makes it: the COPY_POLICY rows of its destinations, the marks on #deck, a new deck id, the EDITOR-ONLY or PRESENTER-ONLY parts cut."""
    destinations = EXPORT_KINDS[kind]
    rows = [row for row in COPY_POLICY if set(row[0].split()) & destinations]
    removed, drops, splices = [], {}, []
    inside = lambda node: any(start <= node.start and node.end <= end for start, end in removed)
    for row in rows:
        if row[1] == 'remove':
            for node in deck.nodes:
                if selector_match(node, row[2]) and not inside(node):
                    removed.append((node.start, node.end))
    removed = [span for span in removed if not any(other != span and other[0] <= span[0] and span[1] <= other[1] for other in removed)]   # (round 255: a part inside another removed part (a [data-sample] in the notes) goes with it: two cuts of one place would cut the slide after it)
    for row in rows:
        names, only = row[2].split(), (row[3] if len(row) > 3 else '')
        if row[1] not in ('attr', 'attrs'):
            continue
        for node in deck.nodes:
            hit = [name for name in node.attrs if name in names or (row[1] == 'attrs' and any(name.startswith(prefix + '-') for prefix in names))]
            if hit and (not only or selector_match(node, only)):
                drops.setdefault(id(node), (node, set()))[1].update(hit)
    # (a translation holds its words as HTML in an attribute: the private attributes go from that text too, as in the app)
    hidden = {name for row in rows if row[1] == 'attr' and len(row) < 4 for name in row[2].split()}
    translated = {}
    for node in deck.nodes:
        for name, value in node.attrs.items():
            if hidden and name.startswith('data-tr-') and value and 'data-' in value.lower():
                cleaned = translation_without(value, hidden)
                if cleaned != value:
                    translated.setdefault(id(node), {})[name] = cleaned
                    drops.setdefault(id(node), (node, set()))
    deck_node = next((n for n in deck.nodes if n.get('id') == 'deck' and not n.in_template), None)
    if deck_node is None:
        raise SystemExit('No <div id="deck">.')
    marks = {'data-deck-id': re.sub(r'-copy-[a-z0-9]+$', '', deck_node.get('data-deck-id') or 'deck') + '-copy-' + stamp}
    if 'view' in destinations:
        marks['data-no-editor'] = None
    if 'noPresenter' in destinations:
        marks['data-no-presenter'] = None
    drops.setdefault(id(deck_node), (deck_node, set()))[1].add('data-sample-deck')   # (round 254: every file the app writes drops the shipped example's mark)
    for node, names in drops.values():
        if not inside(node):
            splices.append((node.start, node.open_end, start_tag_with(deck, node, dict(translated.get(id(node), {}), **(marks if node is deck_node else {})), sorted(names))))
    for row in rows:
        if row[1] in ('json', 'empty'):
            for element_id in row[2].split():
                block = next((n for n in deck.nodes if n.get('id') == element_id and n.tag in ('script', 'style') and not n.in_template), None)
                if block is not None and not inside(block):
                    splices.append((block.open_end, block.close_start, '\n{}\n' if row[1] == 'json' else ''))
        elif row[1] == 'texts' and row is next(other for other in rows if other[1] == 'texts'):   # (round 283: several rows, one pass: the prefixes of all of them)
            prefixes = [prefix for other in rows if other[1] == 'texts' for prefix in other[2].split()]
            block = next((n for n in deck.nodes if n.get('id') == 'deckUiTexts' and n.tag == 'script' and not n.in_template), None)
            if block is not None and not inside(block):
                packed = block.get('type') == PACKED_TYPE   # (round 254: a packed block is read, as the app writes a copy's texts plain, then packs them again: packedTextsOf)
                try:
                    body = deck.text[block.open_end:block.close_start]
                    table = json.loads((unpack_text(body) if packed else body).strip() or '{}')
                except (ValueError, OSError, EOFError):
                    table = None   # (a block that cannot be read is left as it is, as in the app)
                if isinstance(table, dict):
                    kept = {key: value for key, value in table.items() if not any(key.startswith(prefix) for prefix in prefixes)}
                    plain = '\n' + json.dumps(kept, indent=2, ensure_ascii=False).replace('<', '\\u003c') + '\n'
                    splices.append((block.open_end, block.close_start, pack_text(plain) if packed else plain))
    splices += [(start, end, '') for start, end in removed]
    text = deck.text
    for start, end, new in sorted(splices, key=lambda splice: (splice[0], splice[1]), reverse=True):
        text = text[:start] + new + text[end:]
    if 'view' in destinations:
        text = drop_unused_effect_css(text, deck.path)[0]   # (round 256, lean copies: as the app's dropUnusedEffectCss, before the marked parts go)
    for part in (['EDITOR'] if 'view' in destinations else []) + (['PRESENTER'] if 'noPresenter' in destinations else []):
        text = re.sub(r'/\* ' + part + r'-ONLY-START[\s\S]*?' + part + r'-ONLY-END \*/|<!-- ' + part + r'-ONLY-START -->[\s\S]*?<!-- ' + part + r'-ONLY-END -->', '', text)
    if 'view' in destinations:
        text = only_used_fonts(text, deck.path)   # (round 254: a copy for others keeps the active theme and only the fonts it uses, as the app's keepActiveThemeOnly and usedFontFaces)
    return without_unused_assets(text, deck.path, deck)


EASY_READING_FONTS = ('Red Hat Display', 'Red Hat Text', 'Red Hat Mono')   # the app's default fonts and Easy reading's: they stay in every copy
THEME_FONT_TOKENS = ('--font-display', '--font-numbers', '--font-body', '--font-mono')


def default_font_tokens(text):
    """The style sheet's own font tokens (--font-display: "Bricolage Grotesque", …) as one text, read from the plain style sheet or its packed pieces (gzip then base85, "." for "<", as build.py packs it)."""
    found = re.findall(r'(--font-(?:display|numbers|body|mono)\s*:[^;}]*)', text[:text.find('id="deck"')] if 'id="deck"' in text else text)
    if found:
        return ','.join(found)
    return ','.join(re.findall(r'(--font-(?:display|numbers|body|mono)\s*:[^;}]*)', ''.join(packed_css_texts(text))))


def font_names_in(text):
    """The words a text holds between its quotes, commas, colons and brackets, and the family after the size in a font shorthand, as the app's fontNamesIn."""
    names = set()
    for part in re.split(r"&quot;|&#39;|&apos;|&amp;|[,;:='\"\\<>{}()\[\]\n]+", text):
        name = re.sub(r'\s+', ' ', part).strip()
        if not name:
            continue
        names.add(name)
        family = re.search(r'(?:^| )[\d.]+(?:px|r?em|pt|%|vw|vh|vmin|vmax|ch|ex|cqw|cqh)(?:/\S+)? (.+)$', name)
        if family:
            names.add(family.group(1))
    return names


def copy_theme_names(themes, active):
    """The themes a copy for others keeps (round 255, as the app's copyThemeNames): the active one, one of the other kind ("Light" for a dark one, "Dark" for a light one, else the first of that kind) so Light, Dark and Auto each have a theme, and High contrast."""
    def dark(name):
        theme = themes.get(name)
        colour = str(theme.get('--color-background') or '') if isinstance(theme, dict) else ''
        if re.match(r'^#[0-9a-fA-F]{6}$', colour):
            value = int(colour[1:], 16)
            return (0.299 * ((value >> 16) & 255) + 0.587 * ((value >> 8) & 255) + 0.114 * (value & 255)) / 255 < 0.5
        return name != 'Light'
    want = not dark(active)
    names = [name for name in themes if name != 'High contrast' and isinstance(themes[name], dict)]
    other = next((name for name in names if name == ('Dark' if want else 'Light')), None) or next((name for name in names if name != active and dark(name) == want), None)
    kept = []
    for name in (active, other, 'High contrast'):
        if name and name in themes and name not in kept:
            kept.append(name)
    return kept


def only_used_fonts(text, path):
    """The text of a copy for others with only the active theme, one of the other kind and High contrast in its THEMES block (copy_theme_names), and only the @font-face rules of the fonts that theme, the slides, the text styles or the kept themes name."""
    copy = Deck.__new__(Deck)
    copy.path, copy.text = path, text
    copy.parse()
    node = lambda element_id: next((n for n in copy.nodes if n.get('id') == element_id and not n.in_template), None)
    themes_node, fonts_node, deck_node, styles_node, custom_css_node = node('deckThemes'), node('deckFonts'), node('deck'), node('deckTextStyles'), node('deckCustomCss')
    splices, themes_text, tokens = [], '', ''
    if themes_node is not None and themes_node.get('type') != PACKED_TYPE:
        try:
            data = json.loads(text[themes_node.open_end:themes_node.close_start].strip() or '{}')
        except ValueError:
            data = None
        if isinstance(data, dict) and isinstance(data.get('themes'), dict) and data.get('active') in data['themes']:
            kept = {name: data['themes'][name] for name in copy_theme_names(data['themes'], data['active'])}
            themes_text = json.dumps({'active': data['active'], 'themes': kept}, indent=2, ensure_ascii=False).replace('<', '\\u003c')
            splices.append((themes_node.open_end, themes_node.close_start, '\n' + themes_text + '\n'))
            active = data['themes'][data['active']] if isinstance(data['themes'][data['active']], dict) else {}
            tokens = ','.join(str(active.get(token, '')) for token in THEME_FONT_TOKENS)
            if any(not theme.get(token) for theme in kept.values() if isinstance(theme, dict) for token in ('--font-display', '--font-body', '--font-mono')):
                tokens += ',' + default_font_tokens(text)   # (a kept theme without its own fonts shows the style sheet's, as the app's themeWithBaseFonts)
        else:
            themes_text = text[themes_node.open_end:themes_node.close_start]
    if not tokens:
        tokens = default_font_tokens(text)   # (no readable THEMES, or its active theme is not listed: the style sheet's fonts show)
    if fonts_node is not None:
        outer = lambda n: text[n.start:n.end] if n is not None else ''
        named = font_names_in(tokens + ',' + outer(deck_node) + ',' + outer(styles_node) + ',' + themes_text + ',' + outer(custom_css_node) + ',' + ','.join(outer(node(extra)) for extra in ('deckBlocks', 'deckCustomJs', 'deckAnimations'))) | set(EASY_READING_FONTS)
        faces = text[fonts_node.open_end:fonts_node.close_start]
        kept = re.sub(r'@font-face\s*\{[^}]*\}\s*', lambda rule: rule.group(0) if (lambda family: not family or family.group(1) in named)(re.search(r"font-family:\s*'([^']+)'", rule.group(0))) else '', faces)
        splices.append((fonts_node.open_end, fonts_node.close_start, kept))
    for start, end, new in sorted(splices, reverse=True):
        text = text[:start] + new + text[end:]
    return text


def effect_names_in(texts):
    """The words "fx-..." the texts name, as a set; None when a text builds such a name ('fx-' and a quote, a backtick or $), as the app's effectNamesIn."""
    named = set()
    for text in texts:
        if re.search(r"fx-['\"`$]", text):
            return None
        named.update(re.findall(r'fx-[a-z0-9-]+', text))
    return named


def drop_unused_effect_css(text, path):
    """(text, count, bytes): the text of a copy without the style sheet pieces (data-fx="fx-NAME", packed by build.py) of the effects nothing in it names,
    as the app's dropUnusedEffectCss (round 256, lean copies): the names are read from every attribute and from the scripts, styles and templates that are not packed."""
    copy = Deck.__new__(Deck)
    copy.path, copy.text = path, text
    copy.parse()
    pieces = [n for n in copy.nodes if n.tag == 'script' and n.get('data-pack') == 'css' and n.get('data-fx')]
    if not pieces:
        return text, 0, 0
    texts = []
    for node in copy.nodes:
        if 'data-pack' in node.attrs:
            continue   # (the packed code itself, and the pieces' own data-fx)
        texts += [value for value in node.attrs.values() if value]
        if node.tag in ('script', 'style', 'template') and 'gzip' not in (node.get('type') or '') and node.close_start is not None:
            texts.append(text[node.open_end:node.close_start])
    named = effect_names_in(texts)
    if named is None:
        return text, 0, 0
    names = [node.get('data-fx') for node in pieces]
    own = lambda fx, token: not any(len(other) > len(fx) and other.startswith(fx + '-') and (token == other or token.startswith(other + '-')) for other in names)   # (fx-code-diff is the code diff's, not fx-code's)
    used = lambda fx: fx in named or any(token.startswith(fx + '-') and own(fx, token) for token in named)
    gone = [node for node in pieces if not used(node.get('data-fx'))]
    for node in sorted(gone, key=lambda n: n.start, reverse=True):
        text = text[:node.start] + text[node.end:]
    return text, len(gone), sum(node.end - node.start for node in gone)


def without_unused_assets(text, path, source=None):
    """The text of a copy with the ASSETS entries nothing in it uses any more left out (as the app drops unused files from a copy: round 253, a rehearsal recording whose
    data-rehearsal-audio went, a narration of a copy without narration); fonts stay (validate's asset-usage scan, Deck.asset_uses, decides).
    When the masters of the reusable blocks cannot be read, only the files go that `source` used and the copy does not, unless the masters' text names them (as the app's pruneAssetsOf)."""
    copy = Deck.__new__(Deck)
    copy.path, copy.text = path, text
    copy.parse()
    node = next((n for n in copy.nodes if n.get('id') == 'deckAssets' and n.tag == 'script' and not n.in_template), None)
    if node is not None and copy.unreadable('assets'):   # (what it holds cannot be told: a copy for others gets none of it, as the app's withoutUnusedFiles)
        return text[:node.open_end] + '\n{}\n' + text[node.close_start:]
    assets = copy.assets() if node is not None else {}
    if not assets:
        return text
    uses = copy.asset_uses()
    if copy.unreadable('blocks'):
        words = ''.join(copy.text[n.open_end:n.close_start] for n in copy.nodes if n.get('id') == 'deckBlocks' and n.tag == 'script' and n.close_start is not None)
        named = lambda name: any(form in words for form in (name, html.escape(name), json.dumps(name)[1:-1], json.dumps(name, ensure_ascii=False)[1:-1]))
        before = source.asset_uses() if source is not None else {}
        kept = {name: value for name, value in assets.items() if name in uses or name not in before or is_font(value) or named(name)}
    else:
        kept = {name: value for name, value in assets.items() if name in uses or is_font(value)}
    if len(kept) == len(assets):
        return text
    return text[:node.open_end] + '\n' + assets_body(kept) + '\n' + text[node.close_start:]


def cmd_export(deck, command, rest, options):
    """export: a copy to share (--kind view, no-presenter, slides-only or audience: all three) written to --out, as the editor's Share and export makes it."""
    kind, out = options.get('--kind'), options.get('--out')
    if kind not in EXPORT_KINDS:
        raise SystemExit('Give --kind view, no-presenter, slides-only or audience (no editor, no presenter view, no notes: a copy for the audience).')
    if not out or same_file(out, deck.path):
        raise SystemExit('Give --out COPY.html (another file: the original stays as it is).')
    stamp = ''
    number = int(time.time() * 1000)
    while number:
        number, digit = divmod(number, 36)
        stamp = '0123456789abcdefghijklmnopqrstuvwxyz'[digit] + stamp
    text = export_text(deck, kind, stamp)
    candidate = Deck.__new__(Deck)
    candidate.path, candidate.text = out, text
    candidate.parse()
    errors, had = validate(candidate)[0], validate(deck)[0]
    made = [error for error in errors if error not in had]
    if deck.unreadable('assets'):   # (the copy holds no files at all: said, not a reason to refuse it)
        made = [error for error in made if not error.startswith('asset "')]
        print('The assets block cannot be read, so the copy holds no pictures, sounds or videos.')
    if made:   # (round 255: a copy the export itself broke is not written; the errors are listed)
        print('Not written: the %s copy would have %d validation error(s) the original does not have:' % (kind, len(made)), file=sys.stderr)
        for error in made:
            print('  ' + str(error), file=sys.stderr)
        return 1
    if options.get('--dry-run'):
        print('dry run: nothing written (the %s copy would hold %d slides)' % (kind, len(candidate.slides())))
        return 0
    write_atomic(out, text.encode('utf-8'))
    print('%s copy written: %s (%d slides)' % (kind, os.path.basename(out), len(candidate.slides())))
    if errors:   # (the original's own errors stay in its copy: said, one a line)
        print('The original has %d validation error(s), and so does the copy:' % len(errors))
        for error in errors:
            print('  ' + str(error))
    return 0


def same_file(one, other):
    """True when the paths `one` and `other` name the same file: also through another spelling (case on Windows, ..\\, a link): samefile when both exist, else the normalised real paths."""
    try:
        if os.path.exists(one) and os.path.exists(other):
            return os.path.samefile(one, other)
    except OSError:
        pass
    return os.path.normcase(os.path.realpath(one)) == os.path.normcase(os.path.realpath(other))


def cmd_renumber(deck, command, rest, options):
    """renumber: renumber the SLIDE banner comments."""
    edit = Edit(deck, options)
    edit.commit('banners renumbered')
    return 0


COMMANDS = {   # command -> its function (python deck.py COMMAND file.html ...)
    'info': cmd_info,
    'slides': cmd_slides,
    'show-slide': cmd_show_slide,
    'notes': cmd_notes,
    'templates': cmd_templates,
    'texts': cmd_texts,
    'assets': cmd_assets,
    'block': cmd_block,
    'validate': cmd_validate,
    'extract-asset': cmd_extract_asset,
    'set-slide': cmd_set_slide,
    'set-deck': cmd_set_deck,
    'set-title': cmd_set_title,
    'set-lang': cmd_set_lang,
    'export': cmd_export,
    'replace-slide': cmd_replace_slide,
    'add-slide': cmd_add_or_duplicate_slide,
    'duplicate-slide': cmd_add_or_duplicate_slide,
    'delete-slide': cmd_delete_slide,
    'move-slide': cmd_move_slide,
    'set-notes': cmd_set_notes,
    'replace-text': cmd_replace_text,
    'add-asset': cmd_add_or_remove_asset,
    'remove-asset': cmd_add_or_remove_asset,
    'set-block': cmd_set_block,
    'set-theme-color': cmd_set_theme_color,
    'activate-theme': cmd_activate_theme,
    'add-chart': cmd_add_chart,
    'renumber': cmd_renumber,
    'translations': cmd_translations,
    'set-translations': cmd_set_translations,
}


def main(argv):
    for stream in (sys.stdout, sys.stderr):   # (Windows consoles: arrows, quotes and accents print too)
        try:
            stream.reconfigure(encoding='utf-8')
        except (AttributeError, ValueError):
            pass
    if not argv or argv[0] in ('help', '-h', '--help'):
        print(__doc__)
        return 0
    command = argv[0]
    if command not in COMMANDS:
        raise SystemExit('Unknown command "%s". Commands: %s (python deck.py help).' % (command, ', '.join(COMMANDS)))
    positional, options = parse_args(argv[1:])
    unknown = sorted(set(options) - OPTIONS)
    dashed_colour = command == 'set-theme-color' and len(positional) == 1 and len(unknown) == 1 and unknown[0].startswith('--color-')
    if unknown and not dashed_colour:   # (a mistyped option would otherwise change more than asked)
        raise SystemExit('Unknown option %s (python deck.py help). Nothing was written.' % ', '.join(unknown))
    if not positional:
        raise SystemExit('Give the presentation file: python deck.py %s <file.html> …' % command)
    deck = Deck(positional[0])
    rest = positional[1:]
    handler = COMMANDS.get(command)
    if not handler:
        raise SystemExit('Unknown command "%s" (python deck.py help).' % command)
    return handler(deck, command, rest, options)


def ancestors(node):
    while node is not None:
        yield node
        node = node.parent


def mark_samples(fragment):
    """The layout's example texts of a slide made from a template get data-sample, as the editor marks them (Check my slides lists them until typed over)."""
    scene = parse_section(fragment)[0]
    fragment = fragment.strip()
    starts = []
    for node in walk(scene):
        if node.children or node.tag in VOID or 'data-sample' in node.attrs:
            continue
        chain = list(ancestors(node))
        if any(n.tag in ('svg', 'script', 'style') or 'speaker-notes' in n.classes() for n in chain):
            continue
        words = html.unescape(re.sub(r'<!--.*?-->', '', fragment[node.open_end:node.close_start], flags=re.S)).strip()
        if len(words) >= 3 and not re.fullmatch(r'[\d\s.,:%+-]+', words):
            starts.append(node.open_end - 2 if fragment[node.open_end - 2:node.open_end] == '/>' else node.open_end - 1)
    for at in sorted(starts, reverse=True):
        fragment = fragment[:at] + ' data-sample=""' + fragment[at:]
    if starts and 'data-samples' not in scene.attrs:   # the slide itself says it came with examples (they stay examples only while marked)
        at = scene.open_end - 1
        fragment = fragment[:at] + ' data-samples=""' + fragment[at:]
    return fragment


def start_tag_with_text(raw_tag, changes, removals=()):
    """start_tag_with for a start tag on its own."""
    fake = Node('x', {}, 0, len(raw_tag), None, False)
    holder = Deck.__new__(Deck)
    holder.text = raw_tag
    return start_tag_with(holder, fake, changes, removals)


if __name__ == '__main__':
    try:
        sys.exit(main(sys.argv[1:]))
    except BrokenPipeError:
        pass
    except FileNotFoundError as error:
        sys.exit('File not found: %s (the order is: python deck.py <command> <file.html> …)' % error.filename)
    except IndexError:
        sys.exit('Missing an argument (python deck.py help shows each command with its arguments).')
