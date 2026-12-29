"""Unit tests of build.py's extract helpers: canon, clean_saved, find_part, the packed data blocks and the packed style sheet and main script (python -m unittest discover -s tests -p "test_*.py")."""
import os
import sys
import unittest
from typing import ClassVar

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build


class SourceIndex(unittest.TestCase):
    def test_the_index_stays_short_enough_to_read_whole(self):
        index = build.index_text()
        self.assertLess(len(index), 20000, 'move detail to src/PARTS.md, which is searched and not read')
        self.assertIn('src/PARTS.md', index)
        self.assertNotIn('## The parts', index)
        self.assertIn('\n- css/base.css, ', build.parts_text(build.part_info()))


class Canon(unittest.TestCase):
    """canon: what the editor writes its own way counts as unchanged."""

    def test_self_closing_tags_open_and_close(self):
        self.assertEqual(build.canon('<path d="M0"/>'), build.canon('<path d="M0"></path>'))

    def test_void_tags_stay(self):
        self.assertEqual(build.canon('<br/>'), '<br/>')

    def test_empty_attributes_and_escapes(self):
        self.assertEqual(build.canon('<p hidden="">\\u003cb\\u003e &gt;</p>'), '<p hidden><b> ></p>')

    def test_less_than_in_values_and_stamps(self):
        self.assertEqual(build.canon('<p title="a &lt;b&gt; c" data-trans-state="nl:1:mt">x</p>'), build.canon('<p title="a <b> c">x</p>'))
        self.assertNotEqual(build.canon('<p>&lt;b&gt;</p>'), build.canon('<p><b></p>'))   # (in text it stays a difference)

    def test_extract_of_an_unchanged_save_changes_nothing(self):
        import shutil
        import subprocess
        import tempfile
        folder = tempfile.mkdtemp()
        try:
            shutil.copytree(build.SRC, os.path.join(folder, 'src'))
            shutil.copy(os.path.join(build.ROOT, 'build.py'), folder)
            page = build.build().decode('utf-8')
            # (the editor's way: &lt; in values, a stamp on a text, no sample mark)
            page = build.re.sub(r'( data-tr-[a-z]+=")([^"]*)"', lambda m: m.group(1) + m.group(2).replace('<', '&lt;').replace('>', '&gt;') + '"', page)
            self.assertIn('data-tr-nl="', page)
            page = page.replace('<section class="scene', '<section data-trans-state="nl:abc:mt" class="scene', 1)
            self.assertRegex(page, r'data-tr-[a-z]+="[^"]*&lt;')
            saved = os.path.join(folder, 'saved.html')
            with open(saved, 'w', encoding='utf-8', newline='\n') as handle:
                handle.write(page.replace('<div class="deck" id="deck" data-sample-deck', '<div class="deck" id="deck"', 1))
            result = subprocess.run([sys.executable, os.path.join(folder, 'build.py'), '--extract', saved], cwd=folder, check=False, capture_output=True, text=True, encoding='utf-8', stdin=subprocess.DEVNULL, timeout=120, env=dict(os.environ, BUILD_CACHE=build.CACHE))   # (round 253: never wait for ever; nothing to read from this terminal)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn('extract: 0 part(s) changed', result.stdout)
        finally:
            shutil.rmtree(folder, ignore_errors=True)

    def test_chrome_quotes_and_nbsp_are_the_same_text(self):
        self.assertEqual(build.canon("<div data-languages='[{\"code\":\"nl\"}]' data-cues=\"Son\u00a0: x\">"), build.canon('<div data-languages="[{&quot;code&quot;:&quot;nl&quot;}]" data-cues="Son&nbsp;: x">'))

    def test_single_quoted_value_with_markup_round_trips(self):
        self.assertEqual(build.canon("<p data-tr-nl='<span class=\"sr-only\">x</span>'>"), build.canon('<p data-tr-nl="<span class=&quot;sr-only&quot;>x</span>">'))
        self.assertEqual(build.canon("<p data-tr-nl='<span class=\"sr-only\">x</span>'>"), build.canon('<p data-tr-nl="&lt;span class=&quot;sr-only&quot;&gt;x&lt;/span&gt;">'))

    def test_nbsp_stays_in_script_and_style(self):
        self.assertNotEqual(build.canon('<script>var a = "&nbsp;";</script>'), build.canon('<script>var a = "\u00a0";</script>'))
        self.assertNotEqual(build.canon('<style>a::after{content:"&nbsp;"}</style>'), build.canon('<style>a::after{content:"\u00a0"}</style>'))
        self.assertEqual(build.canon('<p>a&nbsp;b</p><script>x</script>'), build.canon('<p>a\u00a0b</p><script>x</script>'))

    def test_single_quoted_value_with_entities_matches_chrome(self):
        self.assertEqual(build.canon("<p title='a \"b\"'>x</p>"), build.canon('<p title="a &quot;b&quot;">x</p>'))

    def test_tbody_is_left_out(self):
        self.assertEqual(build.canon('<table><tbody><tr></tr></tbody></table>'), '<table><tr></tr></table>')


class CleanSaved(unittest.TestCase):
    """clean_saved: the editor's file formatting and baked-in settings are taken out."""

    def test_saved_file(self):
        saved = '<!doctype html>\n<html lang="en"><div id="deck" data-spotlight="on" data-saved-at="2026"></div><script></script></body></html>'
        self.assertEqual(build.clean_saved(saved), '<!doctype html><html lang="en"><div id="deck"></div><script></script>\n</body></html>')

    def test_only_the_deck_tag(self):
        saved = '<div class="deck" id="deck" data-spotlight="on" data-built-from="1"><section class="scene"><code>x data-spotlight="kept" data-saved-at="kept"</code></section></div>'
        self.assertIn('<code>x data-spotlight="kept" data-saved-at="kept"</code>', build.clean_saved(saved))
        self.assertNotIn('data-built-from', build.clean_saved(saved))


class CleanSavedCustomCode(unittest.TestCase):
    """The deck tag written as text in custom code is not the deck."""

    def test_deck_tag_in_a_script(self):
        saved = '<script>const x = \'<div id="deck">\';</script><div class="deck" id="deck" data-saved-at="2026"></div>'
        cleaned = build.clean_saved(saved)
        self.assertNotIn('data-saved-at', cleaned)
        self.assertIn("'<div id=\"deck\">'", cleaned)


class RealDeckTag(unittest.TestCase):
    """Text that looks like the deck tag, in a comment, a template or a value, is not the deck."""

    def test_look_alikes_are_skipped(self):
        fake = '<div class="deck" id="deck">'
        for before in ('<!-- %s -->' % fake, '<template>%s</template>' % fake, '<STYLE>a::after{content:\'%s\'}</STYLE>' % fake, '<meta content="<script>">'):
            page = before + '<div class="deck" id="deck" data-saved-at="2026"><p>data-sample-deck</p></div><script></script>'
            self.assertEqual(build.deck_tag(page).start(2), len(before), before)
            cleaned = build.clean_saved(page)
            self.assertIn('<div class="deck" id="deck" data-sample-deck>', cleaned, before)
            self.assertTrue(cleaned.startswith(before), before)


class FindPart(unittest.TestCase):
    """find_part: a part is found by its first two lines, or by its banner."""

    lines: ClassVar[list] = ['one', 'start of the part', 'x', 'second line', '/* ==== banner ==== */', 'body']

    def test_first_lines(self):
        self.assertEqual(build.find_part(self.lines, ['start of the part', 'second line'], 0), 1)

    def test_from_the_given_line(self):
        with self.assertRaises(SystemExit):
            build.find_part(self.lines, ['start of the part', 'second line'], 2)

    def test_by_banner(self):
        self.assertEqual(build.find_part(self.lines, ['changed', 'lines', '/* ==== banner ==== */'], 0), 2)

    def test_missing(self):
        with self.assertRaises(SystemExit):
            build.find_part(self.lines, ['nothing', 'here'], 0)


class PackedBlocks(unittest.TestCase):
    """The editor's large JSON blocks: packed by the build (gzip in base64), unpacked by extract, the same bytes both ways."""

    page = ('<p>before</p>\n  <script type="application/json" id="deckIconLibrary">\n{"a": {"svg": "<path d=\\"M0\\"/>"}, "é": "œ « » \u202f €"}\n</script>\n'
            '<script type="application/json" id="deckThemes">{"themes": {}}</script>\n')

    def test_round_trip(self):
        packed = build.pack_blocks(self.page)
        self.assertIn('<script type="application/x-gzip-base64" id="deckIconLibrary">H4sI', packed)
        self.assertIn('<script type="application/json" id="deckThemes">', packed)   # (only the PACKED_IDS blocks)
        self.assertNotIn('svg', packed)
        self.assertEqual(build.unpack_blocks(packed), self.page)

    def test_same_text_same_bytes(self):
        self.assertEqual(build.pack_blocks(self.page), build.pack_blocks(self.page))

    def test_plain_json_in_a_packed_block(self):
        self.assertEqual(build.unpack_text('\n{}\n'), '\n{}\n')

    def test_every_part_has_its_own_key_in_the_source_stamp(self):
        keys = [entry.split(':')[0] for entry in build.source_stamp().split()]
        self.assertEqual(len(keys), len(set(keys)))

    def test_built_file_holds_them_packed(self):
        data = build.build().decode('utf-8')
        for block_id in build.PACKED_IDS:
            self.assertIn('<script type="application/x-gzip-base64" id="%s">' % block_id, data)
        source = build.join_parts().decode('utf-8')
        self.assertTrue(build.code_is_current(build.unpack_page(data), source))   # (the code as packed: without comments)
        self.assertEqual(build.BUILT_FROM.sub('', build.restore_code(build.unpack_page(data), source)), source)


class PackedCode(unittest.TestCase):
    """The style sheet and the main script: packed by the build (gzip in base85, in pieces cut at the marks), unpacked by extract."""

    css = 'a { b: c; }\n/* PRESENTER-ONLY-START: p */\n.p { x: y; }\n/* PRESENTER-ONLY-END */\n.d { é: "<\\u00e9>"; }\n/* EDITOR-ONLY-START: e */\n.e {}\n/* EDITOR-ONLY-END */\n'
    js = '\n(function () {\n  const a = "</p>";\n  /* EDITOR-ONLY-START: e */\n  const e = 1;\n  /* EDITOR-ONLY-END */\n})();\n'
    page = ('<!doctype html><html><head></head><body><title>T</title>\n<style>' + css + '</style>\n<div id="deck"></div>\n'
            '<!-- ==================== MAIN SCRIPT ==================== -->\n<script>' + js + '</script>\n</body></html>')
    marked = r'/\* KIND-ONLY-START[\s\S]*?KIND-ONLY-END \*/|<!-- KIND-ONLY-START -->[\s\S]*?<!-- KIND-ONLY-END -->'   # (js/03-helpers markedPart)

    def cut(self, html, kind):
        return build.re.sub(self.marked.replace('KIND', kind), '', html)

    def test_round_trip_and_same_bytes(self):
        packed = build.pack_code(self.page)
        self.assertNotIn('.p {', packed)
        self.assertNotIn('const e', packed)
        self.assertIn('<script data-deck-unpack="">', packed)
        self.assertEqual(packed, build.pack_code(self.page))
        self.assertTrue(build.code_is_current(build.unpack_code(packed), self.page))
        self.assertEqual(build.restore_code(build.unpack_code(packed), self.page), self.page)
        self.assertIn('<style>a{b: c;}\n/* PRESENTER-ONLY-START */\n.p{x: y;}/* PRESENTER-ONLY-END */\n.d{é: "<\\u00e9>";}\n/* EDITOR-ONLY-START */', build.unpack_code(packed))
        self.assertIn('<script>\n(function(){const a = "</p>";\n/* EDITOR-ONLY-START */\nconst e = 1;/* EDITOR-ONLY-END */\n})();\n</script>', build.unpack_code(packed))
        self.assertEqual(build.unpack_code(self.page), self.page)   # (a plain page stays as it is)

    def test_no_less_than_in_a_piece(self):
        for piece in build.re.findall(r'data-pack="(?:css|js)">([^<]*)</script>', build.pack_code(self.page)):
            self.assertEqual(build.unpack_code_text(piece)[:0], '')
        self.assertEqual(build.PACK_ALPHABET.count('<'), 0)
        self.assertEqual(len(set(build.PACK_ALPHABET)), 85)

    def test_a_copy_cuts_the_same_code_packed_or_plain(self):
        packed = build.pack_code(self.page)
        for kind in ('EDITOR', 'PRESENTER'):
            self.assertEqual(build.unpack_code(self.cut(packed, kind)), self.cut(build.unpack_code(packed), kind), kind)   # (the code as packed: marks kept, comments not)
            self.assertNotEqual(self.cut(build.unpack_code(packed), kind), build.unpack_code(packed), kind)

    def test_extract_keeps_the_code_of_src(self):
        import contextlib
        import io
        other = self.page.replace('const e = 1;', 'const e = 2;   // another version')
        said = io.StringIO()
        with contextlib.redirect_stdout(said):
            self.assertEqual(build.restore_code(build.unpack_code(build.pack_code(self.page)), self.page), self.page)
        self.assertEqual(said.getvalue(), '')
        with contextlib.redirect_stdout(said):
            self.assertEqual(build.restore_code(build.unpack_code(build.pack_code(other)), self.page), self.page)   # (a file of another version: src/ keeps its code)
        self.assertIn('not what src/ builds', said.getvalue())
        self.assertFalse(build.code_is_current(build.unpack_code(build.pack_code(other)), self.page))

    def test_effect_blocks_are_found_against_the_plain_data_blocks(self):
        # (round 256 final: pack_code gets the page with its data blocks packed; a keyframes name used only in a packed block still counts as named elsewhere, as in code_is_current)
        css = 'a {}\n/* ==== EFFECTS CSS START ==== */\n/* ---- fx-spin: turns */\n.fx-spin { animation-name: spin-turn; }\n@keyframes spin-turn { to { rotate: 1turn; } }\n/* ==== EFFECTS CSS END ==== */\n'
        page = self.page.replace(self.css, css)
        alone = build.pack_code(build.pack_blocks(page))
        self.assertIn('data-fx="fx-spin"', alone)
        named = page.replace('<div id="deck"></div>', '<div id="deck"></div>\n<script type="application/json" id="deckStarters">{"css": "spin-turn"}</script>')
        packed = build.pack_code(build.pack_blocks(named))
        self.assertNotIn('data-fx="fx-spin"', packed)   # (the name is used in the data block: the block is not the effect's own)
        self.assertEqual([cut[2] for cut in build.fx_css_cuts(css, named)], [])
        self.assertTrue(build.code_is_current(build.unpack_page(packed), named))
        self.assertTrue(build.code_is_current(build.unpack_page(alone), page))

    def test_white_space_between_marked_parts_is_not_a_piece(self):
        css = 'a {}\n/* PRESENTER-ONLY-START: p */\n.p {}\n/* PRESENTER-ONLY-END */\n/* PRESENTER-ONLY-START: q */\n.q {}\n/* PRESENTER-ONLY-END */\n'
        page = self.page.replace(self.css, css)
        packed = build.pack_code(page)
        pieces = build.re.findall(r'data-pack="css">([^<]*)</script>', packed)
        self.assertEqual(len(pieces), 3)
        self.assertTrue(all(build.unpack_code_text(piece).strip() for piece in pieces))
        self.assertIn('<!-- PRESENTER-ONLY-END -->\n<!-- PRESENTER-ONLY-START -->', packed)
        self.assertIn('<!-- PRESENTER-ONLY-END -->\n<script data-deck-unpack', packed)
        self.assertEqual(build.restore_code(build.unpack_code(packed), page), page)
        self.assertEqual(build.unpack_code(self.cut(packed, 'PRESENTER')), self.cut(build.unpack_code(packed), 'PRESENTER'))
        self.assertNotIn('.p', self.cut(build.unpack_code(packed), 'PRESENTER'))

    def test_extract_of_the_built_file_changes_nothing(self):
        import shutil
        import subprocess
        import tempfile
        folder = tempfile.mkdtemp()
        try:
            shutil.copytree(build.SRC, os.path.join(folder, 'src'))
            shutil.copy(os.path.join(build.ROOT, 'build.py'), folder)
            saved = os.path.join(folder, 'saved.html')
            data = build.build().decode('utf-8').replace('<div class="deck" id="deck" data-sample-deck', '<div class="deck" id="deck"', 1)
            slide = build.re.search(r'<h1[^>]*>([^<]+)</h1>', data[data.index('<section class="scene'):])
            with open(saved, 'w', encoding='utf-8', newline='\r\n') as handle:   # (a file saved by the editor: one title changed, the code still packed; then through a tool that writes Windows line ends)
                handle.write(data.replace(slide.group(0), slide.group(0).replace(slide.group(1), 'Changed title'), 1))
            run = lambda *args: subprocess.run([sys.executable, os.path.join(folder, 'build.py')] + list(args), cwd=folder, check=False, capture_output=True, text=True, encoding='utf-8', stdin=subprocess.DEVNULL, timeout=120, env=dict(os.environ, BUILD_CACHE=build.CACHE))   # (round 253: never wait for ever; nothing to read from this terminal)
            result = run('--extract', saved)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn('extract: 1 part(s) changed', result.stdout)
            self.assertIn('slides/', result.stdout)
            run()
            with open(os.path.join(folder, 'Presentation.html'), encoding='utf-8') as handle:
                rebuilt = handle.read()
            self.assertIn('Changed title', rebuilt)
            self.assertEqual(build.BUILT_FROM.sub('', build.unpack_page(rebuilt).replace('Changed title', slide.group(1), 1)), build.BUILT_FROM.sub('', build.unpack_page(build.build().decode('utf-8'))))   # (the stamp names the changed source)
        finally:
            shutil.rmtree(folder, ignore_errors=True)


class StripCode(unittest.TestCase):
    """The packed copy of the code without comments: strings, template literals and regular expressions stay as written, line ends that end a statement stay."""

    def test_script(self):
        cases = [
            ('a /* c */ b', 'a b'),
            ('return /* c\n */ x', 'return\nx'),   # (a line end in a comment still ends the return)
            ('x = 1 // c\ny = 2', 'x = 1\ny = 2'),
            ('f(a ,  b) ;\n  g()', 'f(a,b);g()'),
            ("s = '/* no */ // no'", "s = '/* no */ // no'"),
            ('r = /\\/\\/ [/*] x/g.test(t)', 'r = /\\/\\/ [/*] x/g.test(t)'),
            ('t = `a  // ${ b /* c */ + `  ${ {d: 1}.d }  ` }  /* e */`', 't = `a  // ${b + `  ${{d: 1}.d}  `}  /* e */`'),
            ('n = i++ / 2 / k', 'n = i++ / 2 / k'),
            ('if (a) return /x/.test(b)', 'if(a)return /x/.test(b)'),
            ('if (a) /x  y/.test(b)', 'if(a)/x  y/.test(b)'),   # (a regular expression after the head of an if, while, for or with)
            ('while (a) /x  y/.test(b)', 'while(a)/x  y/.test(b)'),
            ('n = a.in / 2 / k', 'n = a.in / 2 / k'),   # (a keyword as a property name: a division)
            ('n = (a) / 2 / k', 'n =(a)/ 2 / k'),
            ('x = {}\nfoo()', 'x ={}\nfoo()'),   # (no semicolon of its own: the line end stays)
            ('a\n++b', 'a\n++b'),
            ('  /* EDITOR-ONLY-START: why */\n  e();\n  /* why EDITOR-ONLY-END */\n', ' /* EDITOR-ONLY-START */\ne();/* EDITOR-ONLY-END */\n'),
        ]
        for text, stripped in cases:
            self.assertEqual(build.strip_js(text), stripped, text)
            self.assertEqual(build.strip_js(stripped), stripped, text)

    def test_style_sheet(self):
        cases = [
            ('.a/**/.b { x: 1 }', '.a.b{x: 1}'),
            ('.a  >\n  .b {\n  content: "/* no */  x";\n}\n', '.a >\n.b{content: "/* no */  x";}\n'),
            ('a { b: c; }\n/* PRESENTER-ONLY-START: p */\n.p {}\n', 'a{b: c;}/* PRESENTER-ONLY-START */\n.p{}\n'),
            ('a, b { x: rgb(1, 2, 3) }', 'a, b{x: rgb(1, 2, 3)}'),
            ('a { b: 1px/**/solid }', 'a{b: 1px solid}'),
            ("a\\' { b: c }", "a\\'{b: c}"),   # (an escaped quote outside a string)
        ]
        for text, stripped in cases:
            self.assertEqual(build.strip_css(text), stripped, text)

    def test_unclosed_parts_stop_the_build(self):
        for text in ('a = "x\n', 'a = `x', 'a = /x\n/', 'a /* x', 'a = "x', "a = 'x\\"):
            self.assertRaises(ValueError, build.strip_js, text)
        for text in ('a { b: "x', "a { b: 'x\\"):
            self.assertRaises(ValueError, build.strip_css, text)


class OldBrowserLoader(unittest.TestCase):
    def test_unpack_loader_keeps_catch_bindings(self):
        # A bare `catch {` does not parse in an old browser, which must still show "use a newer browser".
        text = build.read(os.path.join(build.SRC, 'shell', 'unpack.js')).decode('utf-8')
        self.assertNotRegex(text, r'\bcatch\s*\{')


if __name__ == '__main__':
    unittest.main()
