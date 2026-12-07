#!/usr/bin/env python3
"""Finds what the source no longer needs (Python standard library only).

  python tools/find_unused.py                 all checks, a report; exit 1 when a RELIABLE check finds something
  python tools/find_unused.py ui css symbols methods config images
                                              only the named checks
  python tools/find_unused.py css --fix       remove the dead CSS rules (and the dead alternatives of a selector list) from src/css

Checks (R = reliable, fails the exit code; W = a warning, a list to look at):
  ui       R  keys of the interface texts (src/data/ui-texts.html) that no quoted string, data-ui attribute or dynamic prefix names,
              and the reverse: a ui('key') in src/js that the texts do not hold (the page would show the raw key)
  images   R  docs/*.png that no *.md, source part or skill file names
  css      W  rules with a class, id or data- attribute that no html or script in src names (classes built from string
              pieces such as 'fx-' + name are never called dead: they are listed as uncertain with --uncertain)
  symbols  W  top-level functions and consts of the main script that nothing else names
  methods  W  methods of the script's objects whose name appears once in all of src (their definition)
  config   W  CONFIG entries that nothing reads

Comments are left out of the script text before names are counted, so a name that only a comment or a part header
mentions counts as unused. Tests and the skill's scripts count as users.
"""
import functools
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
sys.path.insert(0, ROOT)
from build import DATA_BLOBS, manifest_items   # noqa: E402  (the big data parts and the build order: one list, in build.py)
UI_FILE = 'data/ui-texts.html'
UI_LANG_FILE = 'data/ui-texts-lang.html'   # the same keys in Dutch and French: never counts as a use of a key


def read(path):
    """The text of a file (UTF-8, line ends kept)."""
    with open(path, encoding='utf-8', newline='') as handle:
        return handle.read()


@functools.lru_cache(maxsize=None)
def parts(*extensions):
    """[(path relative to src, text)] of the source parts with these extensions, big data parts left out."""
    found = []
    for folder, _, names in os.walk(SRC):
        for name in sorted(names):
            path = os.path.join(folder, name)
            relative = os.path.relpath(path, SRC).replace(os.sep, '/')
            if name.endswith(extensions) and relative not in DATA_BLOBS:
                found.append((relative, read(path)))
    # in the build's order (src/manifest.txt): an object that one part opens and a later part closes stays one piece
    # (alphabetical, 13-settings-panel.js once came before the part that opens settingsPanel, and its methods looked like another object's)
    order = {}
    for item in manifest_items():
        order.setdefault(item, len(order))
    return sorted(found, key=lambda item: (order.get(item[0], len(order)), item[0]))


@functools.lru_cache(maxsize=None)
def other_files(*extensions):
    """Texts of the files outside src that may use names: tests and the skill's scripts."""
    found = []
    for base in ('tests', os.path.join('.claude', 'skills'), os.path.join('.agents', 'skills')):
        for folder, _, names in os.walk(os.path.join(ROOT, base)):
            found += [read(os.path.join(folder, name)) for name in names if name.endswith(extensions)]
    return found


def strip_comments(text):
    """The script text without whole-line // comments and block comments that start a line."""
    text = re.sub(r'(?m)^[ \t]*/\*.*?\*/[ \t]*$', '', text, flags=re.S)
    text = re.sub(r'(?m)^[ \t]*/\*.*?\*/', '', text, flags=re.S)
    return re.sub(r'(?m)^[ \t]*//.*$', '', text)


@functools.lru_cache(maxsize=None)
def script_text():
    """All of the main script's parts joined, without comments."""
    return strip_comments('\n'.join(text for path, text in parts('.js')))


@functools.lru_cache(maxsize=None)
def everything_but_css():
    """What may name a class, an attribute or a text key: scripts and html parts without their comments, tests, skill scripts."""
    texts = []
    for path, text in parts('.js', '.html'):
        if path not in (UI_FILE, UI_LANG_FILE):
            texts.append(re.sub(r'<!--.*?-->', '', strip_comments(text), flags=re.S))
    return '\n'.join(texts + other_files('.py', '.mjs', '.js'))


@functools.lru_cache(maxsize=None)
def code_text():
    """The script without comments, plus every other text that may name a function (markup, tests, skill scripts)."""
    markup = '\n'.join(text for path, text in parts('.html') if path not in (UI_FILE, UI_LANG_FILE))
    return script_text() + '\n' + markup + '\n' + '\n'.join(other_files('.py', '.mjs', '.js'))


def words(text):
    """The set of identifier-like words (letters, digits, - and _) in a text."""
    return set(re.findall(r'[\w$-]+', text))


# ---------------------------------------------------------------- interface texts

def ui_keys():
    """The keys of the interface texts (deckUiTexts), in file order."""
    block = re.search(r'id="deckUiTexts">\s*(\{.*?\n\})\s*</script>', read(os.path.join(SRC, UI_FILE)), re.S)
    return list(json.loads(block.group(1)))


def ui_lang_keys():
    """{language: [keys]} of the translated audience texts (deckUiTextsLang)."""
    path = os.path.join(SRC, UI_LANG_FILE)
    if not os.path.exists(path):
        return {}
    block = re.search(r'id="deckUiTextsLang">\s*(\{.*\})\s*</script>', read(path), re.S)
    return {code: list(table) for code, table in json.loads(block.group(1)).items()}


def dynamic_prefixes(text):
    """Pieces of names built at run time: 'fx-' + x, `fx-${x}`, '<i class="c' + i, x + '-active'. (prefixes, suffixes)"""
    prefixes = set(re.findall(r'''([\w.-]+)['"`]\s*\+''', text)) | set(re.findall(r'([\w.-]+)\$\{', text))
    suffixes = set(re.findall(r'''\+\s*['"`]([\w.-]+)''', text)) | set(re.findall(r'\}([\w.-]+)', text))
    return prefixes, suffixes


def built_from_pieces(name, prefixes, suffixes):
    """True when a name may be made at run time from a known piece: a longer prefix or suffix, or a short prefix and digits.
    (Looks up each start and end of the name in the sets: as many lookups as the name has letters, not one per piece.)"""
    for cut in range(1, len(name)):
        if name[:cut] in prefixes and (cut > 2 or name[cut:].isdigit()):
            return True
        if len(name) - cut > 3 and name[cut:] in suffixes:
            return True
    return False


def piece_candidates(key, prefixes, suffixes):
    """The part of a key a run-time piece would not supply: 'editor.key_' + id + 'Text' for editor.key_ctrlKText gives ctrlK."""
    rests = [key[len(p):].lstrip('_.') for p in prefixes if key.startswith(p) and len(key) > len(p) and (len(p) > 2 or key[len(p):].isdigit())]
    rests += [key.split('.')[-1]] if any(key.endswith(s) and len(s) > 3 and key != s for s in suffixes) else []
    cut = [r[:-len(s)] for r in rests for s in suffixes if len(s) > 3 and r.endswith(s) and r != s]
    return [r for r in rests + cut if r]


def ui_call_keys(script):
    """The key literals inside ui( ... ) calls, also in a ternary ui(a ? 'x.y' : 'x.z'); a literal that a + continues is only a prefix."""
    found = []
    for call in re.finditer(r'\bui\(', script):
        depth, end = 1, call.end()
        while depth and end < len(script):
            depth += {'(': 1, ')': -1}.get(script[end], 0)
            end += 1
        found += re.findall(r"""['"]([a-z]\w*\.\w*[A-Za-z0-9])['"](?!\s*\+)""", script[call.end():end])
    return found


def check_ui(_unused=False):
    """(keys nothing names, keys that run-time pieces may name). The second list only holds the keys whose own word never
    appears in any script or markup either: a key a piece such as 'editor.effect' + name could make from a name that exists is left out."""
    text = everything_but_css()
    lowered = text.lower()
    quoted = set(re.findall(r'''['"`]([\w.-]+)['"`]''', text))
    prefixes, suffixes = dynamic_prefixes(text)
    dead, likely = [], []
    for key in ui_keys():
        if key in quoted:
            continue
        if not built_from_pieces(key, prefixes, suffixes):
            dead.append(key)
        elif not any(word.lower() in lowered for word in piece_candidates(key, prefixes, suffixes)):
            likely.append(key)
    keys = set(ui_keys())
    missing = sorted({key for _, part in parts('.js') for key in ui_call_keys(strip_comments(part)) if key not in keys})
    strays = sorted({code + ': ' + key for code, names in ui_lang_keys().items() for key in names if key not in keys or key in dead})
    return dead + ['missing from the texts: ' + key for key in missing] + ['translated but not in the English texts (or unused): ' + key for key in strays], likely


# ---------------------------------------------------------------- docs pictures

def check_images(_unused=False):
    """Lists the pictures in docs/ that no text file of the repository names (Presentation.html left out)."""
    names = [name for name in os.listdir(os.path.join(ROOT, 'docs')) if name.lower().endswith(('.png', '.jpg', '.gif', '.webp'))]
    texts = []
    for folder, _, files in os.walk(ROOT):
        if re.match(r'(\.git|\.work|node_modules)\b', os.path.relpath(folder, ROOT)):
            continue
        texts += [read(os.path.join(folder, f)) for f in files if f.endswith(('.md', '.html', '.py', '.mjs', '.js', '.yaml', '.txt'))
                  and not f == 'Presentation.html']
    joined = '\n'.join(texts)
    return sorted(name for name in names if name not in joined), []


# ---------------------------------------------------------------- CSS

def css_rules(text):
    """[(start, end, prelude)] of every style rule (also inside @media and the like); keyframes, font-face and so on are skipped."""
    rules, stack, i, start = [], [], 0, 0
    while i < len(text):
        two = text[i:i + 2]
        if two == '/*':
            i = text.index('*/', i) + 2
            continue
        char = text[i]
        if char in '"\'':
            i += 1
            while text[i] != char:
                i += 2 if text[i] == '\\' else 1
        elif char == '{':
            prelude = re.sub(r'/\*.*?\*/', '', text[start:i], flags=re.S).strip()
            if prelude.startswith('@') and re.match(r'@(media|supports|container|layer|scope)\b', prelude):
                stack.append(None)
            else:
                stack.append((start, prelude))
        elif char == '}':
            opened = stack.pop() if stack else None
            if opened and not opened[1].startswith('@'):
                rules.append((opened[0], i + 1, opened[1]))
            start = i + 1
        elif char == ';':
            start = i + 1
        if char == '{':
            start = i + 1 if stack[-1] is None else start
        i += 1
    return rules


def split_alternatives(prelude):
    """The comma separated selectors of a rule, not splitting inside ( ) or [ ]."""
    parts_, depth, current = [], 0, ''
    for char in prelude:
        depth += char in '([' and 1 or (char in ')]' and -1 or 0)
        if char == ',' and depth == 0:
            parts_.append(current)
            current = ''
        else:
            current += char
    return parts_ + [current]


def selector_names(alternative):
    """(classes, ids, data attributes) a selector needs: pieces inside :not( ), :is( ), :where( ) and :has( ) are left out."""
    plain = alternative
    while True:
        smaller = re.sub(r':(?:not|is|where|has|nth-child|nth-of-type|nth-last-child|nth-last-of-type|host|lang|dir)\([^()]*\)', '', plain)
        if smaller == plain:
            break
        plain = smaller
    plain = re.sub(r'"[^"]*"|\'[^\']*\'', '""', plain)
    classes = re.findall(r'\.(-?[_a-zA-Z][\w-]*)', plain)
    ids = re.findall(r'#([_a-zA-Z][\w-]*)', plain)
    attributes = re.findall(r'\[\s*(data-[\w-]+)', plain)
    return classes, ids, attributes


def camel(name):
    """data-foo-bar as dataset.fooBar."""
    return re.sub(r'-(\w)', lambda found: found.group(1).upper(), name[5:])


def name_status(name, kind, lowered, known, prefixes, suffixes):
    """'used', 'dead', 'uncertain' or 'likely' (could be built from pieces, but the word that would be added appears nowhere)."""
    if name in known or (kind == 'attribute' and camel(name) in known):
        return 'used'
    if built_from_pieces(name, prefixes, suffixes):
        return 'uncertain' if any(word.lower() in lowered for word in piece_candidates(name, prefixes, suffixes)) else 'likely'
    return 'dead'


def rule_head(text, start):
    """Where a rule's selector starts: after the blanks and comments that follow `start`."""
    i = start
    while True:
        while i < len(text) and text[i].isspace():
            i += 1
        if not text.startswith('/*', i):
            return i
        i = text.index('*/', i) + 2


def check_css(fix=False):
    """Lists CSS selectors whose class, id or attribute nothing else names (fix: removes the dead ones); unsure ones apart."""
    pool = everything_but_css()
    known, lowered = words(pool), pool.lower()
    prefixes, suffixes = dynamic_prefixes(pool)
    dead, uncertain, removed = [], [], 0
    for path, text in parts('.css'):
        edits = []
        for start, end, prelude in css_rules(text):
            alternatives, keep, doomed = split_alternatives(prelude), [], []
            for alternative in alternatives:
                classes, ids, attributes = selector_names(alternative)
                states = [name_status(n, k, lowered, known, prefixes, suffixes)
                          for k, names in (('class', classes), ('id', ids), ('attribute', attributes)) for n in names]
                if 'dead' in states:
                    doomed.append(alternative.strip())
                else:
                    keep.append(alternative)
                    if 'uncertain' in states or 'likely' in states:
                        uncertain.append('%s%s: %s' % ('likely dead ' if 'likely' in states else '', path, alternative.strip()[:110]))
            if doomed:
                dead.append('%s: %s' % (path, ' | '.join(doomed)[:130]))
                edits.append((start, end, prelude, keep))
        if fix and edits:
            for start, end, prelude, keep in reversed(edits):
                first = rule_head(text, start)
                if not keep:
                    cut_from = text.rfind('\n', 0, first) + 1
                    cut_to = end + 1 if text[end:end + 1] == '\n' else end
                    text = text[:cut_from] + text[cut_to:]
                else:
                    brace = text.index('{', start)
                    head_start = text.rfind('\n', 0, first) + 1
                    text = text[:head_start] + (',\n' if '\n' in prelude else ', ').join(a.strip() for a in keep) + ' ' + text[brace:]
                removed += 1
            with open(os.path.join(SRC, path), 'w', encoding='utf-8', newline='') as handle:
                handle.write(text)
    if fix:
        print('removed or shortened %d rules' % removed)
    return dead, uncertain


# ---------------------------------------------------------------- script names

TOP_DECLARATION = re.compile(r'(?:async\s+)?(?:function\s*\*?\s*(\w+)|(?:const|let|var)\s+(\w+)\s*=|class\s+(\w+))')
TOP_DESTRUCTURE = re.compile(r'(?:const|let|var)\s+[\[{]([^\]}=\n]+)[\]}]\s*=')


def count_words(text):
    """{word: how often} of the names and words in `text`."""
    counts = {}
    for word in re.findall(r'[\w$]+', text):
        counts[word] = counts.get(word, 0) + 1
    return counts


def top_level_chunks(script):
    """[(names declared, text)] of the script at the main indentation: a chunk starts at a line with two spaces and a letter."""
    chunks = []
    for line in script.split('\n'):
        if re.match(r'  [A-Za-z_$]', line):
            found = TOP_DECLARATION.match(line.strip())
            names = [n for n in found.groups() if n] if found else []
            grouped = TOP_DESTRUCTURE.match(line.strip())
            if grouped:
                names = [re.split(r'[:\s]', piece.strip())[-1] for piece in grouped.group(1).split(',') if piece.strip()]
            chunks.append((names, [line]))
        elif chunks:
            chunks[-1][1].append(line)
    return [(names, '\n'.join(lines)) for names, lines in chunks]


def check_symbols(_unused=False):
    """Top-level names that no live code reaches: a name is live when markup, a test or a statement that declares nothing names it,
    or a live declaration does (so two dead functions that call each other are found, and a function that only calls itself)."""
    script = script_text()
    chunks = top_level_chunks(script)
    owner = {name: index for index, (names, text) in enumerate(chunks) for name in names}
    outside = words(code_text().replace(script, ''))
    live, queue = set(), [i for i, (names, text) in enumerate(chunks) if not names]
    queue += [owner[name] for name in owner if name in outside]
    while queue:
        index = queue.pop()
        if index in live:
            continue
        live.add(index)
        used = set(re.findall(r'[\w$]+', chunks[index][1]))
        queue += [owner[name] for name in used if name in owner and owner[name] not in live]
    return sorted(name for name, index in owner.items() if index not in live), []


OWNER = re.compile(r'(?:const|let|var)\s+(\w+)\s*=\s*\{\s*$|Object\.assign\(\s*(\w+)\s*,\s*\{\s*$')
METHOD = re.compile(r'(?m)^    (?:async\s+)?(?:get\s+|set\s+)?(\w+)\s*\([^()\n]*\)\s*\{|^    (\w+):\s*(?:async\s*)?(?:function\b|\([^()\n]*\)\s*=>|\w+\s*=>)')


def check_methods(_unused=False):
    """Methods of the script's objects (const owner = { ... } and Object.assign(owner, { ... })) that nothing calls:
    no owner.name, no this.name inside the owner, no quoted 'name' and no name built from a run-time piece."""
    code = code_text()
    prefixes, suffixes = dynamic_prefixes(everything_but_css())
    members = set(re.findall(r'\b(\w+)\.(\w+)', code))
    on_this = set(re.findall(r'\b(?:this|self)\.(\w+)', code))
    quoted = set(re.findall(r"""['"`](\w+)['"`]""", code))
    handed = set(re.findall(r'[{,(]\s*(\w+)\s*[,})]', code))
    dead = []
    for path, text in parts('.js'):
        inside = re.search(r'^//@ inside: const (\w+) = \{', text, re.M)
        chunks = top_level_chunks(('  const %s = {\n' % inside.group(1) if inside else '') + strip_comments(text))
        for names, chunk in chunks:
            found = OWNER.match(chunk.split('\n', 1)[0].strip())
            if not found:
                continue
            owner = found.group(1) or found.group(2)
            for a, b in METHOD.findall(chunk):
                name = a or b
                if name in ('if', 'for', 'while', 'switch', 'catch', 'constructor') or built_from_pieces(name, prefixes, suffixes):
                    continue
                used = (owner, name) in members or name in on_this or name in quoted or name in handed
                if not used:
                    dead.append('%s.%s' % (owner, name))
    return sorted(set(dead)), []


# ---------------------------------------------------------------- CONFIG

def config_leaves():
    """[dotted path] of every entry of CONFIG (01-config.js)."""
    text = read(os.path.join(SRC, 'js', '01-config.js'))
    body = text[text.index('const CONFIG = {'):]
    body = body[:body.index('\n  };')]
    leaves, path = [], []
    for line in body.splitlines()[1:]:
        code = re.sub(r"'[^']*'|\"[^\"]*\"", "''", re.sub(r'//.*$', '', line))
        for found in re.finditer(r'(\w+):\s*(\{)?|(\{)|(\})', code):
            name, opens, bare, closes = found.groups()
            if closes:
                path.pop()
            elif bare or opens:
                path.append(name if opens else None)
            elif None not in path:
                leaves.append('.'.join(path + [name]))
    return leaves


def config_used(corpus):
    """The set of dotted CONFIG paths the script reads. CONFIG.a.b.c reads a.b.c (and every entry below it when a whole object is
    handed on); `const x = CONFIG.a.b` and `const { b } = CONFIG.a` make x and b stand for that object, so x.c reads a.b.c."""
    used, aliases = set(), []
    for found in re.finditer(r'(?:(?:const|let|var)\s+(\w+)\s*=\s*|(?:const|let|var)\s*\{([^{}]*)\}\s*=\s*)CONFIG((?:\.\w+)*)(?![\w.\[])', corpus):
        alias, grouped, path = found.groups()
        path = path.lstrip('.')
        if alias:
            aliases.append((alias, path))
        for item in (grouped or '').split(','):
            if item.strip():
                name, _, local = item.strip().partition(':')
                aliases.append((local.strip() or name.strip(), (path + '.' if path else '') + name.strip()))
    for found in re.finditer(r'\bCONFIG((?:\.\w+)+)', corpus):
        used.add(found.group(1).lstrip('.'))
    for alias, path in aliases:
        for found in re.finditer(r'\b' + re.escape(alias) + r'((?:\.\w+)+)', corpus):
            used.add((path + '.' if path else '') + found.group(1).lstrip('.'))
    return used


def check_config(_unused=False):
    """Lists CONFIG entries that no script, test or tool reads."""
    corpus = script_text() + '\n' + '\n'.join(other_files('.mjs', '.py'))
    used = config_used(corpus)
    return [leaf for leaf in config_leaves() if not any(leaf == u or leaf.startswith(u + '.') or u.startswith(leaf + '.') for u in used)], []


CHECKS = {
    'ui': ('interface text keys', True, check_ui),
    'images': ('docs pictures', True, check_images),
    'css': ('CSS rules', False, check_css),
    'symbols': ('top-level functions and consts', False, check_symbols),
    'methods': ('methods', False, check_methods),
    'config': ('CONFIG entries', False, check_config),
}


def run_check(name, fix):
    """One check's (dead, uncertain); a module-level function, so the checks can run in separate processes."""
    return CHECKS[name][2](fix)


def main():
    """Run the checks the arguments name (all when none), print the report; return the exit code."""
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    chosen = args or list(CHECKS)
    fix = '--fix' in sys.argv
    if fix or len(chosen) == 1:
        results = [run_check(name, fix) for name in chosen]
    else:   # (the checks side by side: about 3 s each, so the whole run takes as long as the slowest one)
        from concurrent.futures import ProcessPoolExecutor
        with ProcessPoolExecutor(max_workers=len(chosen)) as pool:
            results = list(pool.map(run_check, chosen, [fix] * len(chosen)))
    failed = False
    for name, (dead, uncertain) in zip(chosen, results):
        label, reliable, _ = CHECKS[name]
        print('%s %s: %d unused%s' % ('FAIL' if dead and reliable else ('warn' if dead else 'ok  '), label, len(dead),
                                      ', %d uncertain' % len(uncertain) if uncertain else ''))
        for line in dead:
            print('    ' + line)
        if '--uncertain' in sys.argv:
            for line in uncertain:
                print('  ? ' + line)
        failed = failed or bool(dead and reliable)
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main())
