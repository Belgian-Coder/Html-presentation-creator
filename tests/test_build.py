"""Unit tests of build.py's extract helpers: canon, clean_saved, find_part, the packed data blocks and the packed style sheet and main script (python -m unittest discover -s tests -p "test_*.py")."""
import os
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
import build  # noqa: E402


class Canon(unittest.TestCase):
    """canon: what the editor writes its own way counts as unchanged."""

    def test_self_closing_tags_open_and_close(self):
        self.assertEqual(build.canon('<path d="M0"/>'), build.canon('<path d="M0"></path>'))

    def test_void_tags_stay(self):
        self.assertEqual(build.canon('<br/>'), '<br/>')

    def test_empty_attributes_and_escapes(self):
        self.assertEqual(build.canon('<p hidden="">\\u003cb\\u003e &gt;</p>'), '<p hidden><b> ></p>')

    def test_tbody_is_left_out(self):
        self.assertEqual(build.canon('<table><tbody><tr></tr></tbody></table>'), '<table><tr></tr></table>')


class CleanSaved(unittest.TestCase):
    """clean_saved: the editor's file formatting and baked-in settings are taken out."""

    def test_saved_file(self):
        saved = '<!doctype html>\n<html lang="en"><div id="deck" data-spotlight="on" data-saved-at="2026"></div><script></script></body></html>'
        self.assertEqual(build.clean_saved(saved), '<!doctype html><html lang="en"><div id="deck"></div><script></script>\n</body></html>')


class FindPart(unittest.TestCase):
    """find_part: a part is found by its first two lines, or by its banner."""

    lines = ['one', 'start of the part', 'x', 'second line', '/* ==== banner ==== */', 'body']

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

    def test_built_file_holds_them_packed(self):
        data = build.build().decode('utf-8')
        for block_id in build.PACKED_IDS:
            self.assertIn('<script type="application/x-gzip-base64" id="%s">' % block_id, data)
        self.assertEqual(build.unpack_page(data), build.join_parts().decode('utf-8'))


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
        self.assertEqual(build.unpack_code(packed), self.page)
        self.assertEqual(build.unpack_code(self.page), self.page)   # (a plain page stays as it is)

    def test_no_less_than_in_a_piece(self):
        for piece in build.re.findall(r'data-pack="(?:css|js)">([^<]*)</script>', build.pack_code(self.page)):
            self.assertEqual(build.unpack_code_text(piece)[:0], '')
        self.assertEqual(build.PACK_ALPHABET.count('<'), 0)
        self.assertEqual(len(set(build.PACK_ALPHABET)), 85)

    def test_a_copy_cuts_the_same_code_packed_or_plain(self):
        packed = build.pack_code(self.page)
        for kind in ('EDITOR', 'PRESENTER'):
            self.assertEqual(build.unpack_code(self.cut(packed, kind)), self.cut(self.page, kind), kind)

    def test_white_space_between_marked_parts_is_not_a_piece(self):
        css = 'a {}\n/* PRESENTER-ONLY-START: p */\n.p {}\n/* PRESENTER-ONLY-END */\n/* PRESENTER-ONLY-START: q */\n.q {}\n/* PRESENTER-ONLY-END */\n'
        page = self.page.replace(self.css, css)
        packed = build.pack_code(page)
        pieces = build.re.findall(r'data-pack="css">([^<]*)</script>', packed)
        self.assertEqual(len(pieces), 3)
        self.assertTrue(all(build.unpack_code_text(piece).strip() for piece in pieces))
        self.assertIn('<!-- PRESENTER-ONLY-END -->\n<!-- PRESENTER-ONLY-START -->', packed)
        self.assertIn('<!-- PRESENTER-ONLY-END -->\n<script data-deck-unpack', packed)
        self.assertEqual(build.unpack_code(packed), page)
        self.assertEqual(build.unpack_code(self.cut(packed, 'PRESENTER')), self.cut(page, 'PRESENTER'))

    def test_extract_of_the_built_file_changes_nothing(self):
        import shutil, subprocess, tempfile
        folder = tempfile.mkdtemp()
        try:
            shutil.copytree(build.SRC, os.path.join(folder, 'src'))
            shutil.copy(os.path.join(build.ROOT, 'build.py'), folder)
            saved = os.path.join(folder, 'saved.html')
            data = build.build().decode('utf-8').replace('<div class="deck" id="deck" data-sample-deck', '<div class="deck" id="deck"', 1)
            slide = build.re.search(r'<h1[^>]*>([^<]+)</h1>', data[data.index('<section class="scene'):])
            with open(saved, 'w', encoding='utf-8', newline='\n') as handle:   # (a file saved by the editor: one title changed, the code still packed)
                handle.write(data.replace(slide.group(0), slide.group(0).replace(slide.group(1), 'Changed title'), 1))
            run = lambda *args: subprocess.run([sys.executable, os.path.join(folder, 'build.py')] + list(args), cwd=folder, capture_output=True, text=True, encoding='utf-8')
            result = run('--extract', saved)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn('extract: 1 part(s) changed', result.stdout)
            self.assertIn('slides/', result.stdout)
            run()
            with open(os.path.join(folder, 'Presentation.html'), encoding='utf-8') as handle:
                rebuilt = handle.read()
            self.assertIn('Changed title', rebuilt)
            self.assertEqual(build.unpack_page(rebuilt).replace('Changed title', slide.group(1), 1), build.join_parts().decode('utf-8'))
        finally:
            shutil.rmtree(folder, ignore_errors=True)


if __name__ == '__main__':
    unittest.main()
