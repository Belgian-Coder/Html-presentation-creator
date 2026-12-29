#!/usr/bin/env python3
"""Builds Presentation.html from src/ (Python standard library only).

  python build.py                 write Presentation.html (stops when the editor saved that file; --force writes over it),
                                  then run the analyzers (scripts/check.py): exit 1 when they are red
  python build.py --check         exit 1 when Presentation.html is not what a fresh build gives
  python build.py --extract FILE [PREFIX ...] [--force]
                                  take a Presentation.html saved by the editor back into src/
                                  (only the parts whose path starts with a PREFIX, e.g. slides data)
  python build.py --index         write src/INDEX.md (reading notes and task map), src/PARTS.md (one line per part) and src/NAMES.md; a plain build writes them too
  python build.py --index --check exit 1 when src/INDEX.md, PARTS.md or NAMES.md is missing or out of date, a part's header says another "where:" or "inside:" than the code,
                                  a name is declared in two parts, or src/tasks.md (the task map, copied into INDEX.md) names something that does not exist

src/manifest.txt lists the parts in order, one path per line (# starts a comment). The line @slides stands for
the slides in src/slides/order.txt: each slide is one file holding its <section>; the numbered banner comment
in front of it is made here. The build only joins bytes, so the parts hold the file exactly as it is written
(the EDITOR-ONLY and PRESENTER-ONLY marks are in the parts).

A part may start with header lines for readers (`//@ ...` in JS, `/*@ ... */` in CSS, `<!--@ ... -->` in HTML): what it
holds, what it uses, where it sits. The build drops them, so Presentation.html does not grow.

The large editor-only JSON blocks (PACKED_IDS: icon library, starters, sample words) stay readable JSON in src/; the
build writes them packed (gzip, then base64) in a <script type="application/x-gzip-base64">, and the page unpacks
them when the editor needs them (readPackedJson). --extract unpacks them again, so src/ never holds the packed form.

The page's own style sheet and its MAIN SCRIPT are written packed too (pack_code: gzip, then base85, cut into pieces at the
EDITOR-ONLY and PRESENTER-ONLY marks, so a copy without the editor still cuts them out); the unpack script src/shell/unpack.js
(not a manifest part) puts them back in the page at start-up, and --extract and --check unpack them (unpack_page). The packed copy
holds no comments and less white space (strip_js, strip_css: src/ keeps them), so --extract takes the code of a packed file from src/
(restore_code). The INTERFACE
TEXTS block is packed like the editor's blocks; the unpack script unpacks it at start-up for dataBlocks.

One part is made, not written: src/data/ai-skill.html holds the AI skill (.claude/skills/animated-presentation, without
evals/ and __pycache__/) packed the same way, for Help > Use with an AI assistant (Save the skill as a .zip). A build writes
it again when the skill changed; --check fails when it is out of date. It is compared by its files, not its bytes.
"""
import base64
import collections
import gzip
import hashlib
import itertools
import json
import os
import re
import subprocess
import sys
import time

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
OUTPUT = os.path.join(ROOT, 'Presentation.html')
INDEX = os.path.join(SRC, 'INDEX.md')
PARTS = os.path.join(SRC, 'PARTS.md')   # one line per part: grep it too, a reader gets too much when it takes all of it
NAMES = os.path.join(SRC, 'NAMES.md')   # the names each part defines: grep it, kept out of INDEX.md so the index stays short to read
HEADER = re.compile(rb'\A(?:(?://@|/\*@|<!--@)[^\n]*\n)+')
SLIDE_BANNER = '  <!-- ==================== TEMPLATE SLIDE %02d · %s ==================== -->\n'


def read(path):
    """The bytes of a file."""
    with open(path, 'rb') as handle:
        return handle.read()


CACHE = os.environ.get('BUILD_CACHE') or os.path.join(ROOT, '.work', 'build-cache')   # (BUILD_CACHE: another folder, e.g. the tests' copies of src/ share one) results of the slow steps (strip, pack, effect cuts) by the hash of their input and of this file; delete the folder any time
_CACHE_STAMP = []


def cached(kind, text, make):
    """make(text), kept in CACHE under the hash of `kind`, `text` and build.py itself (so a changed build.py never reads an old result); a folder that cannot be written is left out."""
    if not _CACHE_STAMP:
        _CACHE_STAMP.append(hashlib.sha1(read(os.path.abspath(__file__))).hexdigest())
    key = hashlib.sha1(('%s\0%s\0' % (kind, _CACHE_STAMP[0])).encode() + text.encode('utf-8')).hexdigest()
    path = os.path.join(CACHE, key)
    try:
        with open(path, encoding='utf-8', newline='') as handle:
            return handle.read()
    except OSError:
        pass
    result = make(text)
    try:
        os.makedirs(CACHE, exist_ok=True)
        temporary = '%s.%d.tmp' % (path, os.getpid())
        with open(temporary, 'w', encoding='utf-8', newline='') as handle:
            handle.write(result)
        os.replace(temporary, path)
    except OSError:
        pass
    return result


def write(path, data):
    """Write bytes to a file through a temporary file beside it, so a failed write leaves the old file whole (a few tries: on Windows another program may hold it for a moment)."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    temporary = '%s.%d.tmp' % (path, os.getpid())
    try:
        for attempt in range(5):
            try:
                with open(temporary, 'wb') as handle:
                    handle.write(data)
                os.replace(temporary, path)
                return
            except OSError:
                if attempt == 4:
                    raise
                time.sleep(0.3 * (attempt + 1))
    finally:
        if os.path.exists(temporary):
            os.remove(temporary)


def split_header(data):
    """(the header lines at the start of a part, the rest): the header is for readers, the build leaves it out."""
    found = HEADER.match(data)
    return (data[:found.end()], data[found.end():]) if found else (b'', data)


def read_part(path):
    """A part without its header lines: what the build puts in the file."""
    return split_header(read(path))[1]


def manifest_items():
    """The manifest as a list: a part's path, or '@slides'."""
    lines = read(os.path.join(SRC, 'manifest.txt')).decode('utf-8').splitlines()
    return [line.strip() for line in lines if line.strip() and not line.startswith('#')]


def slide_files():
    """The slide files in the order of src/slides/order.txt."""
    return [line.strip() for line in read(os.path.join(SRC, 'slides', 'order.txt')).decode('utf-8').splitlines() if line.strip()]


def slide_name(section):
    """The data-name of a slide's section."""
    return re.search(r'data-name="([^"]+)"', section).group(1)


PACKED_IDS = ('deckStarters', 'deckSampleWords', 'deckIconLibrary', 'deckUiTexts')   # (deckUiTexts: the unpack script unpacks it at start-up)
PACKED_TYPE = 'application/x-gzip-base64'
PLAIN_BLOCK = re.compile(r'<script type="application/json" id="(%s)">(.*?)</script>' % '|'.join(PACKED_IDS), re.S)
PACKED_BLOCK = re.compile(r'<script type="%s" id="(%s)">([A-Za-z0-9+/=\s]*)</script>' % (re.escape(PACKED_TYPE), '|'.join(PACKED_IDS)))


def pack_text(text):
    """A block's JSON text as gzip (no time stamp, so the same text always gives the same bytes) in base64."""
    return base64.b64encode(gzip.compress(text.encode('utf-8'), compresslevel=9, mtime=0)).decode('ascii')


def unpack_text(packed):
    """The JSON text of a packed block (pack_text the other way); a block that holds plain JSON is returned as it is."""
    stripped = packed.strip()
    if not stripped or stripped[0] in '{[':
        return packed
    return gzip.decompress(base64.b64decode(stripped)).decode('utf-8')


def pack_blocks(html):
    """The page with the PACKED_IDS blocks packed."""
    return PLAIN_BLOCK.sub(lambda m: '<script type="%s" id="%s">%s</script>' % (PACKED_TYPE, m.group(1), pack_text(m.group(2))), html)


def unpack_blocks(html):
    """The page with the packed blocks back as plain JSON (as src/ holds them)."""
    return PACKED_BLOCK.sub(lambda m: '<script type="application/json" id="%s">%s</script>' % (m.group(1), unpack_text(m.group(2))), html)



# ---- the style sheet and the main script, packed ----
# The page's own CSS (the <style> after the title) and the MAIN SCRIPT are written packed: gzip (mtime 0, level 9: the same
# text always gives the same bytes), then base85 (PACK_ALPHABET: Python's b85 alphabet with "." for "<", so no "</script" can
# appear). Each is cut at its EDITOR-ONLY and PRESENTER-ONLY marks: every piece is one <script type=PACK_TYPE data-pack="css|js">,
# and a marked piece sits between HTML comment marks, so a copy without the editor or the presenter view still cuts it out
# (markedPart). The unpack script (src/shell/unpack.js, put right after the CSS pieces) joins the pieces at start-up.

PACK_TYPE = 'application/x-gzip-base85'
B85_ALPHABET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~'
PACK_ALPHABET = B85_ALPHABET.replace('<', '.')
TO_PACKED, FROM_PACKED = str.maketrans(B85_ALPHABET, PACK_ALPHABET), str.maketrans(PACK_ALPHABET, B85_ALPHABET)
CODE_MARK = re.compile(r'/\* (EDITOR|PRESENTER)-ONLY-START|(EDITOR|PRESENTER)-ONLY-END \*/')
UNPACK_PART = 'shell/unpack.js'
UNPACK_SCRIPT = re.compile(r'<script data-deck-unpack(?:="")?>.*?</script>', re.S)   # (written with ="", as the editor's save writes it)
MAIN_SCRIPT_BANNER = '<!-- ==================== MAIN SCRIPT ==================== -->\n'


# ---- the packed copy of the code without comments ----
# The packed style sheet and main script leave out comments and the white space a reader needs (src/ keeps both): a scanner that
# knows strings, template literals and regular expressions (strip_js) or strings (strip_css) drops each run of white space and
# comments, writing one newline when the run held one (so automatic semicolons stay as they were), else one space, or nothing
# next to a bracket or separator. The EDITOR-ONLY / PRESENTER-ONLY marks stay (short), so the unpacked text cuts as before.

JS_REGEX_AFTER = {'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await'}
JS_TIGHT = set('{}()[];,')
CSS_TIGHT = set('{};')
CSS_WORD_CHAR = re.compile(r'[\w%-]')
JS_CONTROL_HEAD = {'if', 'while', 'for', 'with'}   # (a ) that closes the head of one of these: a regular expression may follow)
JS_NO_LINE_AFTER, JS_NO_LINE_BEFORE = set('{;,(['), set(')]}')   # (a line end there never ends a statement: it may go)
JS_WORD = re.compile(r'[A-Za-z0-9_$\u0080-\U0010ffff]+')
CODE_MARK_COMMENT = re.compile(r'/\* (EDITOR|PRESENTER)-ONLY-START\b[^*]*(?:\*(?!/)[^*]*)*\*/|/\*(?:[^*]|\*(?!/))*?\b(EDITOR|PRESENTER)-ONLY-END \*/')


def gap(text, at, css=False):
    """(the end of the run of white space and comments at `at`, what stands for it): in a script a newline when it held one (also one
    inside a comment: a line end for automatic semicolons) unless it follows { ; , ( [ or comes before ) ] }; else nothing next to a
    bracket or separator inside the text, else a newline or a space. In a style sheet a run of comments only is nothing (.a/**/.b is
    .a.b). A mark comment ends the run."""
    end, newline, space = at, False, False
    while end < len(text):
        if text[end] in ' \t\r\n\f':
            newline, space = newline or text[end] == '\n', True
            end += 1
        elif text.startswith('/*', end) and not CODE_MARK_COMMENT.match(text, end):
            close = text.find('*/', end + 2)
            if close < 0:
                raise ValueError('a comment without its end at %d' % end)
            newline = newline or (not css and '\n' in text[end:close])
            end = close + 2
        elif not css and text.startswith('//', end):
            close = text.find('\n', end)
            end = len(text) if close < 0 else close
        else:
            break
    inside = at > 0 and end < len(text)
    if newline and not css and not (inside and (text[at - 1] in JS_NO_LINE_AFTER or text[end] in JS_NO_LINE_BEFORE)):
        return end, '\n'
    tight = CSS_TIGHT if css else JS_TIGHT
    if css and not space and inside and CSS_WORD_CHAR.match(text[at - 1]) and CSS_WORD_CHAR.match(text[end]):
        return end, ' '   # (1px/**/solid: a comment still separates two words)
    if (css and not space) or (inside and (text[at - 1] in tight or text[end] in tight)):
        return end, ''
    return end, '\n' if newline else ' '


def mark_comment(text, at):
    """(the end of a mark comment at `at`, its short form) or None."""
    found = CODE_MARK_COMMENT.match(text, at)
    if not found:
        return None
    return found.end(), '/* %s-ONLY-START */' % found.group(1) if found.group(1) else '/* %s-ONLY-END */' % found.group(2)


def string_end(text, at):
    """The place of the quote that ends the string that starts at `at` (a ValueError when the line or the text ends first)."""
    end = at + 1
    while end < len(text) and text[end] != text[at]:
        if text[end] == '\n':
            break
        end += 2 if text[end] == '\\' else 1
    if end >= len(text) or text[end] != text[at]:
        raise ValueError('a string without its end at %d' % at)
    return end


def strip_js(text):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """The script without comments and the white space it does not need (strings, template literals and regular expressions as written)."""
    out, at, start, size = [], 0, 0, len(text)
    last = ''          # the last token that decides what a "/" is: a word, ")" / "]" (then division), or another sign (then a regular expression)
    heads = []         # for each open ( : True when it opened the head of if / while / for / with
    templates = []     # for each open ${ of a template literal: how many { are open inside it

    def template(at):
        """The end of a template literal's text from `at` (after ` or the } of a ${ }), and True when it stopped at a ${."""
        while at < size:
            char = text[at]
            if char == '\\':
                at += 2
            elif char == '`':
                return at + 1, False
            elif text.startswith('${', at):
                return at + 2, True
            else:
                at += 1
        raise ValueError('a template literal without its end')

    def after_template(at):
        """Goes on after a template literal's text: into a ${ or past its end."""
        nonlocal last
        at, opened = template(at)
        if opened:
            templates.append(0)
        last = '{' if opened else 'x'
        return at

    while at < size:
        char = text[at]
        mark = mark_comment(text, at) if char == '/' else None
        if mark:
            out += [text[start:at], mark[1]]
            at = start = mark[0]
        elif char in ' \t\r\n\f' or text.startswith('//', at) or text.startswith('/*', at):
            end, instead = gap(text, at)
            out += [text[start:at], instead]
            at = start = end
        elif char == '/' and (last in JS_REGEX_AFTER or not (JS_WORD.fullmatch(last) or last in (')', ']'))):
            end, in_class = at + 1, False
            while end < size and text[end] != '\n' and (in_class or text[end] != '/'):
                in_class = (in_class and text[end] != ']') or text[end] == '['
                end += 2 if text[end] == '\\' else 1
            if end >= size or text[end] != '/':
                raise ValueError('a regular expression without its end at %d: %r' % (at, text[at:at + 60]))
            at, last = JS_WORD.match(text, end + 1).end() if JS_WORD.match(text, end + 1) else end + 1, 'x'
        elif char in '\'"':
            end = string_end(text, at)
            at, last = end + 1, 'x'
        elif char == '`':
            at = after_template(at + 1)
        elif char == '}' and templates and templates[-1] == 0:
            templates.pop()
            at = after_template(at + 1)
        elif char in '{}':
            if templates:
                templates[-1] += 1 if char == '{' else -1
            at, last = at + 1, char
        elif char in '+-' and text.startswith(char * 2, at):
            at, last = at + 2, 'x'   # (x++ / 2 divides)
        elif char == '(':
            heads.append(last in JS_CONTROL_HEAD)
            at, last = at + 1, char
        elif char == ')':
            at, last = at + 1, ')if' if heads and heads.pop() else ')'
        else:
            word = JS_WORD.match(text, at)
            if word:   # (a word after a dot is a property name, never a keyword: a.in / 2 divides)
                at, last = word.end(), 'x' if last == '.' else word.group(0)
            else:
                at, last = at + 1, char
    if templates:
        raise ValueError('a ${ of a template literal without its end')
    return ''.join(out) + text[start:]


def strip_css(text):
    """The style sheet without comments and the white space it does not need (strings as written)."""
    out, at, start, size = [], 0, 0, len(text)
    while at < size:
        char = text[at]
        mark = mark_comment(text, at) if char == '/' else None
        if mark:
            out += [text[start:at], mark[1]]
            at = start = mark[0]
        elif char in ' \t\r\n\f' or text.startswith('/*', at):
            end, instead = gap(text, at, css=True)
            out += [text[start:at], instead]
            at = start = end
        elif char in '\'"':
            at = string_end(text, at) + 1
        elif char == '\\':
            at += 2   # (an escaped character outside a string, as \' in a selector)
        else:
            at += 1
    return ''.join(out) + text[start:]


def pack_code_text(text):
    """A piece of CSS or script as gzip in base85 (PACK_ALPHABET)."""
    return cached('pack', text, lambda plain: base64.b85encode(gzip.compress(plain.encode('utf-8'), compresslevel=9, mtime=0)).decode('ascii').translate(TO_PACKED))


def unpack_code_text(packed):
    """The text of a packed piece (pack_code_text the other way)."""
    return gzip.decompress(base64.b85decode(packed.translate(FROM_PACKED))).decode('utf-8')


def code_pieces(text, page=''):
    """The text cut at its EDITOR-ONLY / PRESENTER-ONLY marks: [(kind or None, piece)], a marked piece from the start of its START
    comment to the end of its END comment (what markedPart cuts), no empty pieces. With `page` (the plain page the style sheet `text` is
    part of), an effect's own block of the style sheet (fx_css_cuts) is a piece of its own too, of kind 'fx:NAME' (round 256: lean copies)."""
    pieces, at = [], 0
    for mark in CODE_MARK.finditer(text):
        if mark.group(1):
            pieces.append((None, text[at:mark.start()]))
        else:
            pieces.append((mark.group(2), text[at:mark.end()]))
        at = mark.start() if mark.group(1) else mark.end()
    pieces.append((None, text[at:]))
    if page:
        cuts, split, offset = fx_css_cuts(text, page), [], 0
        for kind, piece in pieces:
            start, end = offset, offset + len(piece)
            offset = end
            inside = [cut for cut in cuts if start <= cut[0] and cut[1] <= end] if kind is None else []
            for cut_start, cut_end, fx in inside:
                split += [(None, text[start:cut_start]), ('fx:' + fx, text[cut_start:cut_end])]
                start = cut_end
            split.append((kind, text[start:end]))
        pieces = split
    return [piece for piece in pieces if piece[1]]


def stripped_pieces(text, name, page=''):
    """code_pieces of `text` (data-pack `name`; `page`: the plain page, for the effects' blocks of the style sheet), each without comments
    (strip_js or strip_css), and 'space' as the kind of a piece of white space only between two marked parts (it stays as it is, between the pieces)."""
    strip = strip_js if name == 'js' else strip_css
    return [(kind, cached('strip-' + name, piece, strip)) if kind or piece.strip() else ('space', piece) for kind, piece in code_pieces(text, page if name == 'css' else '')]


def packed_pieces(text, name, page=''):
    """The HTML of the packed pieces of `text` (data-pack `name`, stripped_pieces), the marked ones between HTML comment marks, an effect's
    own block with data-fx="fx-NAME" (a copy without the editor drops the ones no slide uses: dropUnusedEffectCss); a piece of
    white space only (a newline between two marked parts) stays as it is, between the pieces (no script of its own)."""
    html = ''
    for kind, piece in stripped_pieces(text, name, page):
        if kind == 'space':
            html += piece
            continue
        fx = kind[3:] if kind and kind.startswith('fx:') else ''
        tag = '<script type="%s" data-pack="%s"%s>%s</script>' % (PACK_TYPE, name, ' data-fx="%s"' % fx if fx else '', pack_code_text(piece))
        html += '<!-- %s-ONLY-START -->%s<!-- %s-ONLY-END -->' % (kind, tag, kind) if kind and not fx else tag
    return html


# ---- lean copies: each effect's own block of the style sheet is a piece of its own (round 256) ----
# Inside the EFFECTS CSS block, a block from a "/* ---- fx-NAME" header to the next section header ("/* ----", "/* ====") is the effect's
# own when every rule in it styles .fx-NAME or a part of it (.fx-NAME-legend: its selectors all hold such a class), its braces close, and
# the @keyframes and @property it defines are named nowhere else in the page. build.py packs such a block as its own piece, data-fx="fx-NAME"; a copy without the editor (the app's
# dropUnusedEffectCss, deck.py's drop_unused_effect_css) drops the pieces of the effects nothing in the copy names. A block that is not
# the effect's own alone stays in the shared pieces: it is in every copy.
FX_REGION = ('/* ==== EFFECTS CSS START ==== */', '/* ==== EFFECTS CSS END ==== */')
FX_HEADER = re.compile(r'/\* ---- (fx-[a-z0-9-]+)\b')
SECTION_HEADER = re.compile(r'/\* (?:----|====)')


def css_rules(text):
    """The rules of a style sheet without comments: [(prelude, depth)] for every block opened, or None when its braces do not close."""
    rules, depth, start, at, size = [], 0, 0, 0, len(text)
    while at < size:
        char = text[at]
        if char in '\'"':
            at = string_end(text, at) + 1
            continue
        if char == '{':
            rules.append((text[start:at].strip(), depth))
            depth += 1
            start = at + 1
        elif char == '}':
            depth -= 1
            if depth < 0:
                return None
            start = at + 1
        elif char == ';':
            start = at + 1
        at += 1
    return rules if depth == 0 else None


def selector_parts(selector):
    """A selector list cut at its top-level commas."""
    parts, depth, current = [], 0, ''
    for char in selector:
        depth += (char == '(') - (char == ')')
        if char == ',' and not depth:
            parts.append(current)
            current = ''
        else:
            current += char
    return [part.strip() for part in parts + [current] if part.strip()]


def required_part(selector):
    """A selector without its groups that do not require their classes: :not(...), and :is / :where / :matches / :has with a choice
    (a comma) in them; what is left must all match for the rule to apply."""
    out, at = '', 0
    for found in re.finditer(r':(not|is|where|matches|has)\(', selector):
        if found.start() < at:
            continue
        depth, end = 0, found.end() - 1
        for end in range(found.end() - 1, len(selector)):
            depth += (selector[end] == '(') - (selector[end] == ')')
            if not depth:
                break
        inner = selector[found.end():end]
        out += selector[at:found.start()]
        if found.group(1) != 'not' and len(selector_parts(inner)) == 1:
            out += ':' + found.group(1) + '(' + required_part(inner) + ')'
        at = end + 1
    return out + selector[at:]


def named_in(name, text):
    """True when `text` holds `name` as a whole word (no letter, digit, _ or - on either side)."""
    at = text.find(name)
    while at >= 0:
        before, after = text[at - 1:at], text[at + len(name):at + len(name) + 1]
        if not re.match(r'[\w-]', before) and not re.match(r'[\w-]', after):
            return True
        at = text.find(name, at + 1)
    return False


def fx_block_problem(block, fx, elsewhere):
    """Why the style sheet block `block` is not effect `fx`'s own alone (None when it is): `elsewhere` is the rest of the plain page (or an Elsewhere, that asks the page without cutting it)."""
    def named_elsewhere(name):
        return elsewhere.named(name) if isinstance(elsewhere, Elsewhere) else named_in(name, elsewhere)
    rules = css_rules(strip_css(block))
    if rules is None:
        return 'its braces do not close'
    own = re.compile(r'\.' + re.escape(fx) + r'(?:-[\w-]*)?(?![\w-])')   # (.fx-NAME or one of its own parts, .fx-NAME-legend: a copy keeps the block when it names either)
    in_keyframes = -1
    for prelude, depth in rules:
        if in_keyframes >= 0 and depth > in_keyframes:
            continue
        in_keyframes = -1
        if prelude.startswith('@'):
            frames = re.match(r'@(?:-webkit-)?keyframes\s+([\w-]+)', prelude)
            if frames:
                in_keyframes = depth
                if named_elsewhere(frames.group(1)):
                    return '@keyframes %s is named elsewhere' % frames.group(1)
            elif prelude.startswith('@property '):
                if named_elsewhere(prelude.split()[1]):
                    return '%s is used elsewhere' % prelude
                in_keyframes = depth
            elif not re.match(r'@(media|supports|container)\b', prelude):
                return 'it holds %s' % prelude.split()[0]
            continue
        for part in selector_parts(prelude):
            if not own.search(required_part(part)):
                return 'a rule styles %s' % part
    return None


class Elsewhere:
    """The plain page without its first `block` (the whole page when it holds none), asked without cutting 12 MB for every block: named() is named_in on the cut page."""

    def __init__(self, page, block):
        self.page, self.at = page, page.find(block)
        self.end = self.at + len(block)

    def named(self, name):
        """named_in(name, the page without the block)."""
        page, at, end = self.page, self.at, self.end
        word = re.compile(r'[\w-]')
        if at <= 0 or not re.fullmatch(r'[\w-]+', name) or end >= len(page) or any(word.match(page[k]) for k in (at - 1, at, end - 1, end)):
            return named_in(name, page if at < 0 else page[:at] + page[end:])   # (a word could cross the cut: ask the cut page itself)
        found = page.find(name)
        while found >= 0:
            if not at <= found < end and not word.match(page[found - 1:found]) and not word.match(page[found + len(name):found + len(name) + 1]):
                return True
            found = page.find(name, found + 1)
        return False


def fx_css_cuts(css, page):
    """[(start, end, fx)] in the plain style sheet `css` of the effects' own blocks (see above; `page`: the whole plain page, for the names used elsewhere)."""
    return [tuple(cut) for cut in json.loads(cached('fx-cuts', '%d\0%s%s' % (len(css), css, page), lambda joined: json.dumps(fx_css_cuts_of(css, page))))]


def fx_css_cuts_of(css, page):
    """fx_css_cuts without the cache."""
    begin, finish = css.find(FX_REGION[0]), css.find(FX_REGION[1])
    if begin < 0 or finish < begin:
        return []
    cuts = []
    for header in FX_HEADER.finditer(css, begin, finish):
        following = SECTION_HEADER.search(css, header.end(), finish)
        end = following.start() if following else finish
        block, fx = css[header.start():end], header.group(1)
        if CODE_MARK.search(block) or fx_block_problem(block, fx, Elsewhere(page, block)):
            continue
        cuts.append((header.start(), end, fx))
    return cuts


def code_spans(html):
    """Where the style sheet and the main script of a plain page are: [(start, end) of the text in <style>, of the text in the main <script>]."""
    css = html.index('<style>') + 7
    js = html.index(MAIN_SCRIPT_BANNER) + len(MAIN_SCRIPT_BANNER) + 8
    return [(css, html.index('</style>', css)), (js, html.rindex('</script>'))]


def code_is_current(html, source):
    """True when the style sheet and main script of an unpacked page (`html`) are those of `source` (a plain page from src/) as the build packs them."""
    return all(html[start:end] == ''.join(piece for kind, piece in stripped_pieces(source[at:to], name, source))
               for (start, end), (at, to), name in zip(code_spans(html), code_spans(source), ('css', 'js'), strict=False))


def restore_code(html, source):
    """A page that was packed, unpacked (`html`), with the style sheet and main script of `source` (a plain page from src/, with its
    comments) in place of its own: the packed code holds no comments, so they come from src/. Says so when the file's code is not
    what src/ builds (a file from another version): then too src/'s code is kept, the rest of the file is taken."""
    if not code_is_current(html, source):
        what = 'a copy without the editor or the presenter view' if any(
            kind + '-ONLY-START' in source and kind + '-ONLY-START' not in html for kind in ('EDITOR', 'PRESENTER')) else 'another version'
        print('extract: the style sheet or the main script of the file is not what src/ builds (%s): src/ keeps its own' % what)
    for (start, end), (at, to) in reversed(list(zip(code_spans(html), code_spans(source), strict=False))):
        html = html[:start] + source[at:to] + html[end:]
    return html

def pieces_run(name):
    """A regular expression for a run of packed pieces (with their marks and the white space between them) of data-pack `name`."""
    item = r'(?:<!-- (?:EDITOR|PRESENTER)-ONLY-(?:START|END) -->|<script type="%s" data-pack="%s"(?: data-fx="[a-z0-9-]+")?>[^<]*</script>)' % (re.escape(PACK_TYPE), name)
    return re.compile(item + r'(?:\s*' + item + ')*')


def joined_pieces(run, name):
    """The text of a run of packed pieces, joined in order (the white space between them too)."""
    token = re.compile(r'<!-- (?:EDITOR|PRESENTER)-ONLY-(?:START|END) -->|<script type="%s" data-pack="%s"(?: data-fx="[a-z0-9-]+")?>([^<]*)</script>|(\s+)' % (re.escape(PACK_TYPE), name))
    return ''.join(unpack_code_text(m.group(1)) if m.group(1) is not None else (m.group(2) or '') for m in token.finditer(run))


def pack_code(html):
    """The page with its style sheet and main script packed, the unpack script right after the style sheet. The effects' own blocks
    are found against the page with its data blocks plain (unpack_blocks), as code_is_current finds them in src/'s page."""
    start = html.index('<style>')
    end = html.index('</style>', start)
    loader = '<script data-deck-unpack="">%s</script>' % strip_js(read_part(os.path.join(SRC, UNPACK_PART)).decode('utf-8'))   # (without comments, like the main script it starts)
    html = html[:start] + packed_pieces(html[start + 7:end], 'css', unpack_blocks(html)) + loader + html[end + 8:]
    start = html.index(MAIN_SCRIPT_BANNER) + len(MAIN_SCRIPT_BANNER)
    if not html.startswith('<script>', start):
        raise SystemExit('build: no <script> after the MAIN SCRIPT banner')
    end = html.rindex('</script>')
    return html[:start] + packed_pieces(html[start + 8:end], 'js') + html[end + 9:]


def unpack_code(html):
    """The page with its style sheet and main script plain again (pack_code the other way; a plain page is returned as it is)."""
    loader = UNPACK_SCRIPT.search(html)
    if not loader:
        return html
    css = re.compile(pieces_run('css').pattern + r'\s*(?=<script data-deck-unpack)').search(html, 0, loader.end())
    css_start = css.start() if css else loader.start()
    html = html[:css_start] + '<style>' + (joined_pieces(css.group(0), 'css') if css else '') + '</style>' + html[loader.end():]
    banner = html.find(MAIN_SCRIPT_BANNER)
    js = pieces_run('js').match(html, banner + len(MAIN_SCRIPT_BANNER)) if banner >= 0 else None
    if js:
        html = html[:js.start()] + '<script>' + joined_pieces(js.group(0), 'js') + '</script>' + html[js.end():]
    return html


def unpack_page(html):
    """The page as src/ holds it: style sheet, main script and data blocks plain."""
    return unpack_blocks(unpack_code(html))

# ---- the AI skill, packed into an editor-only data part ----

SKILL_DIR = os.path.join(ROOT, '.claude', 'skills', 'animated-presentation')
SKILL_PART = 'data/ai-skill.html'
SKILL_SKIP = ('evals', '__pycache__')
SKILL_BLOCK = re.compile(r'<script type="(%s|%s)" id="deckAiSkill">([^<]*)</script>' % (re.escape(PACK_TYPE), re.escape(PACKED_TYPE)))   # (round 251 L7: base85 as the code, 7% smaller; an older file's base64 still reads)
SKILL_HEAD = ('<!--@ AI SKILL: the animated-presentation skill (its SKILL.md, references/ and scripts/), packed (gzip, then base85) for Help > Use with an AI assistant. Made by build.py: do not edit. -->\n'
              '<!--@ used by: js/20e-editor-skill.js (editorSkill) -->\n'
              '<!--@ where: editor-only -->\n')


def in_checkout(folder):
    """True when `folder` or a folder above it is a git checkout, as git looks for it (never past a folder of GIT_CEILING_DIRECTORIES)."""
    ceilings = [os.path.normcase(os.path.realpath(path)) for path in os.environ.get('GIT_CEILING_DIRECTORIES', '').split(os.pathsep) if path]
    folder = os.path.realpath(folder)
    while not os.path.exists(os.path.join(folder, '.git')):
        above = os.path.dirname(folder)
        if above == folder or os.path.normcase(above) in ceilings:
            return False
        folder = above
    return True


def skill_paths():
    """The skill's files, relative with /: the ones git tracks (so a stray or untracked file never goes in), or every file when there is no git."""
    try:
        if not os.path.isdir(SKILL_DIR):
            raise OSError('no skill folder here')   # (a copy of build.py elsewhere, as the tests make: git is not asked at all)
        listed = subprocess.run(['git', 'ls-files', '-z', '--', '.'], cwd=SKILL_DIR, capture_output=True, check=True, stdin=subprocess.DEVNULL, timeout=60,
                                env=dict(os.environ, GIT_TERMINAL_PROMPT='0', GIT_OPTIONAL_LOCKS='0')).stdout   # (round 253: git never waits for a terminal or a lock)
        paths = [path for path in listed.decode('utf-8').split('\0') if path and os.path.isfile(os.path.join(SKILL_DIR, path))]
    except (OSError, subprocess.CalledProcessError, subprocess.TimeoutExpired) as error:
        if os.path.isdir(SKILL_DIR) and in_checkout(SKILL_DIR):   # (in a checkout an untracked note must never go into the product)
            raise SystemExit('build: git cannot list the skill files (%s). Try again.' % error) from None
        paths = []
        for folder, subfolders, names in os.walk(SKILL_DIR):
            subfolders[:] = [name for name in subfolders if name not in SKILL_SKIP]
            paths += [os.path.relpath(os.path.join(folder, name), SKILL_DIR).replace(os.sep, '/') for name in names]
    return sorted(path for path in paths if not set(path.split('/')[:-1]) & set(SKILL_SKIP) and not path.endswith(('.pyc', '.bak')))


def skill_files():
    """The skill's files as {"name", "files": [[path, text], ...]}, paths with / in a fixed order (evals/ and __pycache__/ left out); stops on a file that is not UTF-8 text."""
    files = []
    for path in skill_paths():
        try:
            text = read(os.path.join(SKILL_DIR, path)).decode('utf-8').replace('\r\n', '\n')
        except UnicodeDecodeError:
            raise SystemExit('build: the skill file %s is not UTF-8 text (only text files go into src/%s)' % ('.claude/skills/animated-presentation/' + path, SKILL_PART)) from None
        files.append([path, text])
    return {'name': os.path.basename(SKILL_DIR), 'files': files}


def skill_part():
    """The text of src/data/ai-skill.html for the skill as it is now (gzip in base85 as the packed code, PACK_ALPHABET, in lines of 120, so a diff stays readable)."""
    packed = pack_code_text(json.dumps(skill_files(), ensure_ascii=False, separators=(',', ':')))
    lines = '\n'.join(packed[at:at + 120] for at in range(0, len(packed), 120))
    return (SKILL_HEAD + '  <!-- ==================== AI SKILL (editor only): made by build.py from .claude/skills/animated-presentation ==================== -->\n'
            '  <script type="%s" id="deckAiSkill">\n%s\n</script>\n' % (PACK_TYPE, lines))


def packed_skill(text, kind=False):
    """The skill files a part or page holds (unpacked), or None when it holds none; with `kind`, (files, its script type)."""
    found = SKILL_BLOCK.search(text)
    if not found:
        return (None, None) if kind else None
    body = re.sub(r'\s+', '', found.group(2))
    files = json.loads(unpack_code_text(body) if found.group(1) == PACK_TYPE else unpack_text(body))
    return (files, found.group(1)) if kind else files


def skill_part_current():
    """True when src/data/ai-skill.html holds the skill folder as it is now (also when there is no skill folder: a copy of src/ alone keeps its part)."""
    path = os.path.join(SRC, SKILL_PART)
    if not os.path.isfile(os.path.join(SKILL_DIR, 'SKILL.md')):
        return os.path.exists(path)
    return os.path.exists(path) and packed_skill(read(path).decode('utf-8'), kind=True) == (skill_files(), PACK_TYPE)   # (an older base64 part is made again)


def refresh_skill_part():
    """Writes src/data/ai-skill.html again when the skill changed (true when it did)."""
    if skill_part_current():
        return False
    write(os.path.join(SRC, SKILL_PART), skill_part().encode('utf-8'))
    return True


def build():
    """The whole file as bytes (the PACKED_IDS blocks, the style sheet and the main script packed)."""
    page = join_parts().decode('utf-8')
    deck = deck_tag(page)
    if deck:
        page = '%s data-built-from="%s">%s' % (page[:deck.end(2) - 1], source_stamp(), page[deck.end(2):])   # (last in the tag: tools and tests find the deck by how it starts)
    return pack_code(pack_blocks(page)).encode('utf-8')


BUILT_FROM = re.compile(r' data-built-from="([^"]*)"')


def short_print(text, length):
    return hashlib.sha1(text.replace(b'\r\n', b'\n')).hexdigest()[:length]


def part_print(path):
    """(the key, the print) of a part of src/ in the source stamp; the print is '' when the part is not there."""
    full = os.path.join(SRC, path)
    return short_print(path.encode('utf-8'), 8), short_print(read_part(full), 6) if os.path.exists(full) else ''


def source_stamp():
    """Which text every part that --extract writes had when the file was built, so an older save never writes over newer source."""
    paths = [item for item in manifest_items() if item != '@slides'] + ['slides/' + name for name in slide_files()] + ['slides/order.txt']
    return ' '.join(':'.join(part_print(path)) for path in paths)


def newer_parts(stamp, paths):
    """The parts of `paths` that src/ changed or added after the file with `stamp` was built (without a stamp: every part that is there)."""
    then = dict(entry.split(':') for entry in stamp.split())
    return [path for path in paths if then.get(part_print(path)[0], '') != part_print(path)[1]]


def join_parts():
    """The parts joined as bytes, every block as src/ holds it."""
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
SCENE = r'''<section(?:\s+[^\s<>"'=/]+(?:="[^"]*"|='[^']*')?)*?\s+class="(?:[^"<>]*\s)?scene[ "]'''   # (a slide's opening tag, its attributes in any order)
SLIDE_START = re.compile(r'^  (?:<!-- =+ (?:TEMPLATE )?SLIDE \d+ · |' + SCENE + ')')
DECK_TAG = re.compile(r'''<div class="deck" id="deck"(?:[^>"']|"[^"]*"|'[^']*')*>''')


def drop_empty_values(text):
    """hidden="" -> hidden, in the start tags only: in a script or a style `x=""` is code and stays."""
    def plain(found):
        return found.group(1) or re.sub(r' ([\w-]+)=""', r' \1', found.group(0))
    return re.sub(r'''(<(script|style)\b.*?</\2>)|<[A-Za-z](?:[^<>"']|"[^"]*"|'[^']*')*>''', plain, text, flags=re.S)


def canon(text, markup=True):
    """The text with what the editor's own writing changes left out: a part that is the same after this is not rewritten."""
    text = text.replace('\\u003c', '<').replace('\\u003e', '>').replace('\\u0026', '&').replace('&gt;', '>')
    text = re.sub(r'(<(script|style)\b.*?</\2>)|&nbsp;', lambda found: found.group(1) or '\u00a0', text, flags=re.S)   # (&nbsp; is the same as its character in markup, never inside script or style data)
    text = re.sub(r'<(?!(?:%s)\b)([A-Za-z][\w:-]*)((?:\s[^<>]*?)?)\s*/>' % VOID, r'<\1\2></\1>', text)   # <path/> -> <path></path>
    text = re.sub(r'="[^"]*"', lambda found: found.group(0).replace('&lt;', '<').replace('&gt;', '>'), text)   # (Chrome writes < and > inside values as &lt; and &gt;)
    text = re.sub(r" ([\w-]+)='([^']*)'", lambda found: ' %s="%s"' % (found.group(1), found.group(2).replace('"', '&quot;')), text)   # (a value in single quotes, as the source writes JSON: Chrome writes it in double quotes with &quot;)
    text = re.sub(r' data-trans-state="[^"]*"', '', text)   # (a stamp the editor writes again on a save: kept when the part is rewritten, never the reason to)
    if markup:
        text = drop_empty_values(text)
    return re.sub(r'</?tbody>', '', text)


def first_tag(text, pattern):
    """The first tag of the page that matches `pattern`: the same words in a comment, a script or a style are text."""
    other = r'''<[a-zA-Z](?:[^>"']|"[^"]*"|'[^']*')*>'''   # (any other tag, whole: a value may hold "<script>")
    for found in re.finditer(r'<!--.*?-->|(?i:<(script|style|title|template)\b.*?</\1\s*>)|(%s)|%s' % (pattern, other), text, flags=re.S):
        if found.group(2):
            return found
    return None


def deck_tag(text):
    """The page's own deck tag (as the build writes it), or None."""
    return first_tag(text, DECK_TAG.pattern)


def clean_saved(text):
    """The saved text without the editor's formatting of the file and the settings it bakes in."""
    text = text.replace('<!doctype html>\n<html', '<!doctype html><html', 1)
    text = text.replace('</script></body></html>', '</script>\n</body></html>')
    # (only in the #deck tag: a slide may hold the same words as text of its own)
    deck = first_tag(text, r'''<div\b(?:[^>"']|"[^"]*"|'[^']*')*?\sid="deck"(?:[^>"']|"[^"]*"|'[^']*')*>''')
    if deck:
        tag = re.sub(r' data-(?:saved-at|spotlight|built-from)="[^"]*"', '', deck.group(0))
        if ' data-sample-deck' not in tag:   # (every file the page writes drops the sample's mark; the source is the sample: it keeps it)
            tag = tag.replace('<div class="deck" id="deck"', '<div class="deck" id="deck" data-sample-deck', 1)
        text = text[:deck.start(2)] + tag + text[deck.end(2):]
    return text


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


def saved_by_editor(kept, fresh):
    """True when the file `kept` was written by the editor (its save stamp, or the sample's mark gone), so that building `fresh` over it loses work."""
    old, new = deck_tag(kept), deck_tag(fresh)
    if not old:
        return False
    return ' data-saved-at=' in old.group(0) or bool(new and ' data-sample-deck' in new.group(0) and ' data-sample-deck' not in old.group(0))


def machine_marks(text):
    """How many translations the text marks as made by a machine and not yet checked."""
    return sum(entry.endswith(':mt') for value in re.findall(r'data-trans-state="([^"]*)"', text) for entry in value.split())


def keeps_marks(old, new):
    """False when a translation mark of `old` is gone or names another original in `new` (a translation checked again must be extracted)."""
    def marks(text):
        return collections.Counter(entry.replace(':mt', '') for value in re.findall(r'data-trans-state="([^"]*)"', text) for entry in value.split())
    return not marks(old) - marks(new)


def check_slide_names(sections):
    """The file names of the slides' sections; stops before anything is written when two would share a file or a name cannot be one."""
    names, seen = [], set()
    for section in sections:
        found = re.search(r'data-name="([^"]*)"', section)
        name = found.group(1) if found else ''
        if len(re.findall(SCENE, section)) != 1 or not re.fullmatch(r'(?!(?:con|prn|aux|nul|com\d|lpt\d)$)[\w-]+', name, re.I):
            raise SystemExit('extract: nothing written. A slide has no usable data-name ("%s"): use letters, numbers and -' % name)
        if name.lower() in seen:
            raise SystemExit('extract: nothing written. Two slides are named "%s": give one another data-name' % name)
        seen.add(name.lower())
        names.append(name + '.html')
    return names


def extract(saved_path, prefixes, force=False):  # noqa: C901 (already above 15 on 2026-12-29; make it no worse)
    """Write what a file saved by the editor changed back into src/ (only the folders in prefixes, when given).
    It stops when a part it would write changed in src/ after the file was built; `force` writes over it."""
    text = read(saved_path).decode('utf-8').replace('\r\n', '\n')   # (a file that went through a tool with Windows line ends)
    tag = deck_tag(text)
    found = tag and BUILT_FROM.search(tag.group(0))
    stamp = found.group(1) if found else ''
    saved = clean_saved(text)
    page = unpack_page(saved)
    if UNPACK_SCRIPT.search(saved):
        page = restore_code(page, join_parts().decode('utf-8'))
    lines = page.split('\n')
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
    changed, pending, gone_slides, slide_paths = [], [], [], []
    prefixes = [re.sub(r'^(?:\./)?(?:src/)?', '', prefix.replace('\\', '/')) for prefix in prefixes]
    wanted = lambda path: not prefixes or any(path.startswith(prefix) for prefix in prefixes)

    def keep(path, new_text):
        """Notes `new_text` for part `path` (its header kept), unless only the editor's own way of writing differs."""
        old_path = os.path.join(SRC, path)
        header, old_body = split_header(read(old_path)) if os.path.exists(old_path) else (b'', None)
        old_text = old_body.decode('utf-8') if old_body is not None else None
        markup = path.endswith('.html')
        if old_text is not None and (old_text == new_text or canon(old_text, markup) == canon(new_text, markup)
                                     and machine_marks(new_text) >= machine_marks(old_text) and keeps_marks(old_text, new_text)):
            return
        pending.append((old_path, header + new_text.encode('utf-8')))
        changed.append(path)

    for index, (item, first) in enumerate(starts):
        last = starts[index + 1][1] if index + 1 < len(starts) else len(lines)
        text = '\n'.join(lines[first:last]) + ('\n' if index + 1 < len(starts) else '')
        if item != '@slides':
            if wanted(item):
                keep(item, text)
            continue
        text = re.sub(r'(?m)^  <!-- =+ (?:TEMPLATE )?SLIDE .*-->\n', '', text)
        sections = [part.rstrip() + '\n' for part in re.split(r'(?m)^(?=  ' + SCENE + ')', text) if part.strip()]
        names, old_names = check_slide_names(sections), slide_files()
        slide_paths = ['slides/' + name for name in names + old_names] + ['slides/order.txt']
        ordered = wanted('slides/order.txt')
        for name, section in zip(names, sections, strict=False):
            if wanted('slides/' + name):
                if not ordered and name not in old_names:
                    raise SystemExit('extract: nothing written. %s is a new slide: extract "slides", so the order takes it too' % name)
                keep('slides/' + name, section)
        if ordered:
            outside = sorted(name for name in set(names) ^ set(old_names) if not wanted('slides/' + name))
            if outside:
                raise SystemExit('extract: nothing written. The order takes slides in or out (%s): extract "slides", so their files follow' % ', '.join(outside))
            keep('slides/order.txt', '\n'.join(names) + '\n')
            gone_slides = sorted(set(old_names) - set(names))
    known = [item for item in items if item != '@slides'] + slide_paths
    unknown = [prefix for prefix in prefixes if not any(path.startswith(prefix) for path in known)]
    if unknown:
        raise SystemExit('extract: nothing written. No part of src/ starts with %s' % ', '.join(unknown))
    if not force:
        newer = newer_parts(stamp, changed + ['slides/' + name for name in gone_slides])
        if newer:
            why = ('src/ changed after this file was built' if stamp else 'This file does not say which source it was built from')
            raise SystemExit('extract: nothing written. %s, and extract would write over:\n  %s\n'
                             'Extract other parts by prefix, or add --force to take the file\'s text (after git diff shows nothing to keep). '
                             'A page that stayed open keeps the source of when it was loaded: reload it after a build.' % (why, '\n  '.join(newer)))
    for path, data in pending:   # (in order: order.txt is written before a slide file goes, so it never names a file that is gone)
        write(path, data)
    for gone in gone_slides:
        os.remove(os.path.join(SRC, 'slides', gone))
        changed.append('slides/' + gone + ' (removed)')
    if not prefixes and os.path.isfile(OUTPUT) and os.path.samefile(saved_path, OUTPUT):   # (all of it is in src/ now: the next build may write over it)
        data = read(OUTPUT).decode('utf-8')
        tag = deck_tag(data)
        if tag:
            plain = re.sub(r' data-saved-at="[^"]*"', '', tag.group(2))
            if ' data-sample-deck' not in plain:
                plain = plain.replace('id="deck"', 'id="deck" data-sample-deck', 1)
            plain = BUILT_FROM.sub(lambda _: ' data-built-from="%s"' % source_stamp(), plain)   # (src/ is what the file holds now)
            write(OUTPUT, (data[:tag.start(2)] + plain + data[tag.end(2):]).encode('utf-8'))
    print('extract: %d part(s) changed%s' % (len(changed), ''.join('\n  ' + path for path in changed)))


# ---- INDEX.md, PARTS.md and NAMES.md, made from the parts' headers and their top-level names ----

MARK = re.compile(r'(?:/\*|<!--)\s*(EDITOR|PRESENTER)-ONLY-(START|END)\b')
DATA_BLOBS = ('data/fonts.html', 'data/assets.html', 'data/icon-library.html', 'data/ai-skill.html')
BIG_BYTES = 100 * 1024
JS_DEF = re.compile(r'^  (?:async\s+)?(?:function\*?\s+([A-Za-z_$][\w$]*)|(?:const|let|var|class)\s+([A-Za-z_$][\w$]*))')
JS_MEMBER = re.compile(r'^    (?:async\s+)?([A-Za-z_$][\w$]*)\([^)]*\)\s*\{')
JS_OPEN = re.compile(r'^  (?:async\s+)?(?:function\*?\s+|(?:const|let|var|class)\s+)([A-Za-z_$][\w$]*)')
JS_OBJECT = re.compile(r'^  (?:const|let|var)\s+[A-Za-z_$][\w$]*\s*=\s*\{\s*(?://.*)?$')
TASK_MAP = os.path.join(SRC, 'tasks.md')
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
    return scan_js(infos)


def scan_js(infos):
    """Walks the JS parts in build order and notes on each: the object it starts inside (an object opened in an earlier part), whether it closes that object,
    its top-level names, and its methods as Owner.method. A top-level statement is a line indented 2 that ends in an opening bracket; the next line at 2 that starts with a closing one ends it."""
    current, previous = None, None   # the open statement: (name, is it an object, the part it was opened in)
    for info in infos:
        if not info['path'].endswith('.js'):
            continue
        info.update(top=[], members=[], starts_in=current and current[0], from_part=previous, closes=False, opens=None)
        for line in info['body'].split('\n'):
            if current is None:
                found = JS_OPEN.match(line)
                if found:
                    info['top'].append(found.group(1))
                    if re.sub(r'\s*(//.*|/\*.*\*/)\s*$', '', line).endswith(('{', '[', '(')):
                        current = (found.group(1), bool(JS_OBJECT.match(line)))
                        info['opens'] = found.group(1)
            elif re.match(r'^  [}\])]', line):
                current, info['closes'] = None, True
            elif current[1]:
                member = JS_MEMBER.match(line)
                if member:
                    info['members'].append(current[0] + '.' + member.group(1))
        previous = info['path']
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
        inside = any(end - start >= 300 for start, end in itertools.pairwise(starts)) or not marks or any(line.startswith('inside:') for line in info['header'])
        members = info['members'] if inside else []
        found = [', '.join(cap(names, 14))] if names else []
        if effects:
            found.append('Effects: ' + ', '.join(effects))
        if members:
            found.append('Methods: ' + ', '.join(cap(members, 30)))
        return '. '.join(found)
    if path.endswith('.css'):
        titles = [(m.group(1) or m.group(2))[:36] for m in map(CSS_TITLE.match, lines) if m]
        fx = [t for t in titles if t.startswith('fx-')]
        return ', '.join(cap(fx if len(fx) > 3 else titles, 12))
    return ', '.join(cap(re.findall(r'<script[^>]* id="(\w+)"', body), 8))


def cap(items, limit):
    """The first items up to limit, and "+N more" for the rest."""
    return items[:limit] + (['+%d more' % (len(items) - limit)] if len(items) > limit else [])


def size_text(size):
    """A size in bytes as KB or MB."""
    return '%.1f MB' % (size / 1048576) if size >= 1048576 else '%d KB' % round(size / 1024)


def index_text():
    """The text of src/INDEX.md: the reading notes and the task map. Short on purpose, so a reader can take all of it."""
    out = ['# src/INDEX.md', '',
           'Made by `python build.py --index` (a plain build writes it too). Do not edit. Start here, then open only the part you need.', '',
           '- Parts are in build order. All `js/` parts are ONE script: a name defined in an earlier part is visible in every later one.',
           '- Each part starts with header lines (`//@`, `/*@`, `<!--@`): what it holds, what it uses, where it sits. The build drops them.',
           '- Tags: `[editor]` and `[presenter]` are between the EDITOR-ONLY / PRESENTER-ONLY marks (left out of a copy without them).',
           '- A part marked DATA is a big block of encoded data: never read it, search it with grep if you must.',
           '- What a part holds: `grep -n "word" src/PARTS.md` (one line per part, in build order, with its size). Do not read PARTS.md whole.',
           '- Which part defines a name: `grep -n "name" src/NAMES.md` (one line per part; methods as `Owner.method`). Do not read NAMES.md whole.', '']
    tasks = task_text().strip()
    if tasks:
        out += [tasks, '']
    return '\n'.join(out).rstrip('\n') + '\n'


def parts_text(infos):
    """src/PARTS.md: one line per part in build order: its size and what it holds, for grep."""
    out = ['# src/PARTS.md', '', 'Made by `python build.py --index`. Do not edit. Grep it for a word; do not read it whole.', '']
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
        out.append('- %s%s, %d lines%s: %s' % (path, tag, info['lines'], big, summary))
    return '\n'.join(out) + '\n'


def names_text(infos):
    """src/NAMES.md: the names each part defines (methods as Owner.method), one line per part, for grep."""
    out = ['# src/NAMES.md', '', 'Made by `python build.py --index`. Do not edit. Grep it for a name; do not read it whole.', '']
    for info in infos:
        if info['path'] == 'slides/' or info['path'] in DATA_BLOBS:
            continue
        names = names_of(info)
        if names:
            out.append('- %s: %s' % (info['path'], names))
    return '\n'.join(out) + '\n'


def index_problems(infos):
    """What is wrong with the index or the headers (an empty list when all is well)."""
    problems = []
    for path, text in ((INDEX, index_text()), (PARTS, parts_text(infos)), (NAMES, names_text(infos))):
        if not os.path.exists(path) or read(path).decode('utf-8') != text:
            problems.append('src/%s is out of date: run python %s --index' % (os.path.basename(path), os.path.join(ROOT, 'build.py')))
    for info in infos:
        if info['path'] == 'slides/':
            continue
        if not info['header']:
            problems.append('%s has no header (//@ summary, uses, where)' % info['path'])
            continue
        says = [line[6:].strip() for line in info['header'] if line.startswith('where:')]
        if says != [info['where']]:
            problems.append('%s: header says where "%s", the marks say "%s"' % (info['path'], ', '.join(says), info['where']))
        if info['path'].endswith('.js'):
            problems += inside_problems(info)
    problems += duplicate_problems(infos) + task_problems(infos)
    return problems


def inside_problems(info):
    """A part that continues an object opened in an earlier part says so: `inside: const NAME = { ... } (from PREVIOUS PART[; the object ends here])`; no other part has an inside: line."""
    says = [line for line in info['header'] if line.startswith('inside:')]
    wanted = ['inside: const %s = { ... } (from %s%s)' % (info['starts_in'], re.sub(r'^js/|\.js$', '', info['from_part']), '; the object ends here' if info['closes'] else '')] if info['starts_in'] else []
    return [] if says == wanted else ['%s: header says %s, the code needs %s' % (info['path'], says or 'no inside: line', wanted or 'no inside: line')]


def duplicate_problems(infos):
    """One script, so two top-level declarations of a name hide each other (the later wins), whatever the syntax check says."""
    places = {}
    for info in infos:
        for name in info.get('top', []):
            places.setdefault(name, []).append(info['path'])
    return ['%s is declared in %s: the later one hides the earlier' % (name, ' and '.join(paths)) for name, paths in places.items() if len(paths) > 1]


def task_problems(infos):
    """The task map names real things: each `Name` or `Owner.method` is defined in a part (in the part named right after it, as `Name` (part.js)), each `tests/x.test.mjs` exists."""
    known = {name for info in infos for name in info.get('top', []) + info.get('members', [])}
    wrong = []
    for name in re.findall(r'`([^`]+)`', task_text()):
        if name.startswith('tests/'):
            if not os.path.exists(os.path.join(ROOT, name)):
                wrong.append(name)
        elif re.fullmatch(r'[\w$]+(\.[\w$]+)?', name) and not name.endswith(('.py', '.md', '.js', '.mjs', '.html', '.css')) and name not in known:
            wrong.append(name)
    wrong = ['src/tasks.md names %s, which does not exist' % name for name in wrong]
    here = {os.path.basename(info['path']): info.get('top', []) + info.get('members', []) for info in infos}
    for names, part in re.findall(r'((?:`[^`]+`(?:, | and )?)+)\s*\((\d[\w-]*\.js)', task_text()):   # `a`, `b` and `c` (part.js ...): each is defined in that part
        wrong += ['src/tasks.md says %s is in %s, which does not define it' % (name, part) for name in re.findall(r'`([^`]+)`', names) if name not in here.get(part, [])]
    return wrong


def task_text():
    """The text of the task map src/tasks.md (empty when it is missing)."""
    return read(TASK_MAP).decode('utf-8') if os.path.exists(TASK_MAP) else ''


def write_index(infos):
    """Write src/INDEX.md, src/PARTS.md and src/NAMES.md from the parts' information."""
    write(INDEX, index_text().encode('utf-8'))
    write(PARTS, parts_text(infos).encode('utf-8'))
    write(NAMES, names_text(infos).encode('utf-8'))


def main(args):
    """Run the command the arguments name; return the exit code."""
    if args[:1] == ['--extract'] and len(args) >= 2:
        extract(args[1], [arg for arg in args[2:] if arg != '--force'], '--force' in args[2:])
    elif args == ['--index', '--check']:
        problems = index_problems(part_info())
        print('\n'.join(problems) or 'src/INDEX.md, PARTS.md, NAMES.md and the headers are current')
        return 1 if problems else 0
    elif args == ['--index']:
        write_index(part_info())
        print('wrote %s, %s and %s' % (INDEX, PARTS, NAMES))
    elif args == ['--check']:
        if not skill_part_current():
            print('src/%s does not hold the skill as it is now. Run: python %s' % (SKILL_PART, os.path.join(ROOT, 'build.py')))
            return 1
        built, kept = build(), read(OUTPUT)
        new, old = built.decode('utf-8'), kept.decode('utf-8', 'replace')
        same = built == kept or (UNPACK_SCRIPT.findall(new) == UNPACK_SCRIPT.findall(old) and unpack_page(new) == unpack_page(old))   # (another zlib may pack the same text in other bytes; unpacking takes the start-up script out, so it is compared by itself)
        if not same:
            print('Presentation.html is not what build.py makes from src/. Run: python %s' % os.path.join(ROOT, 'build.py'))
            return 1
        print('Presentation.html matches src/')
    elif args in ([], ['--force']):
        if refresh_skill_part():
            print('wrote src/%s (the AI skill changed)' % SKILL_PART)
        data = build()
        if not args and os.path.isfile(OUTPUT) and saved_by_editor(read(OUTPUT).decode('utf-8', 'replace'), data.decode('utf-8')):
            print('build: stopped, nothing written. %s was saved by the editor and building would lose that work.\n'
                  'Keep the changes: python %s --extract %s (then build again).\nThrow them away: python %s --force'
                  % (OUTPUT, os.path.join(ROOT, 'build.py'), OUTPUT, os.path.join(ROOT, 'build.py')))
            return 1
        write(OUTPUT, data)
        print('wrote %s (%d bytes)' % (OUTPUT, len(data)))
        write_index(part_info())
    else:
        print(__doc__)
        return 2
    return 0


def run_cli(args):
    """main(args), then the analyzers after a build that wrote the file; the exit code."""
    status = main(args)
    check = os.path.join(ROOT, 'scripts', 'check.py')
    if not status and args in ([], ['--force']) and os.path.exists(check) and in_checkout(ROOT):   # (a copy of build.py alone has no checks, a source archive nothing to compare with)
        from test import keep_base  # (a copy without origin/main gets one for this run)
        sys.stdout.flush()   # (the answer of the checks comes after the line of the build)
        with keep_base():
            status = subprocess.run([sys.executable, '-B', check], cwd=ROOT, check=False).returncode
    return status


if __name__ == '__main__':
    sys.exit(run_cli(sys.argv[1:]))
